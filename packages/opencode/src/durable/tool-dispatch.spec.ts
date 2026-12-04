import 'reflect-metadata';
import { AiTool } from '@dudousxd/nestjs-agent';
import type { Actor, AiToolCtx } from '@dudousxd/nestjs-agent-core';
import { DurableModule } from '@dudousxd/nestjs-durable';
import { InMemoryStateStore } from '@dudousxd/nestjs-durable-core';
import { EventEmitterTransport } from '@dudousxd/nestjs-durable-transport-event-emitter';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { FakeTurn } from '../testing/fake-opencode.js';
import { type Harness, bootEngine, frames, framesUntil } from '../testing/harness.js';
import { OpenCodeTurns } from '../turns.js';
import { openCodeDurable } from './index.js';
import { OPENCODE_TOOL_WORKFLOW } from './tool-workflow.js';

const actor: Actor = { id: 'u1', roles: ['ADMIN'] };
const SECRET = 'test-secret';
const ENDPOINT = '/agent/opencode/mcp';

/** Each call of `chart`: what it was given, and the turn it was told it belongs to. */
const charted: Array<{ n: number; threadId: string; runId: string }> = [];

@AiTool({
  name: 'chart',
  kind: 'read',
  description: 'draw a chart',
  input: z.object({ n: z.number() }),
})
@Injectable()
class ChartTool {
  async execute(input: { n: number }, ctx: AiToolCtx) {
    charted.push({ n: input.n, threadId: ctx.threadId, runId: ctx.runId });
    await ctx.emitUi('Chart', { n: input.n }, { id: `chart-${input.n}` });
    return { drawn: input.n };
  }
}

@AiTool({ name: 'broken', kind: 'read', description: 'always fails', input: z.object({}) })
@Injectable()
class BrokenTool {
  async execute(): Promise<never> {
    throw new Error('the chart service is down');
  }
}

/** A turn that stays open until the test lets it end, so the test's MCP calls land while it runs. */
function holdOpen() {
  const gate: { turn?: FakeTurn; release?: () => void } = {};
  const script = async (t: FakeTurn) => {
    gate.turn = t;
    t.emit('session.text.delta', { delta: 'Working.' });
    await new Promise<void>((resolve) => {
      gate.release = resolve;
    });
    t.succeed();
  };
  return { gate, script };
}

/** The durable runs of the app under test. */
let store = new InMemoryStateStore();

function boot(script: (t: FakeTurn) => Promise<void>) {
  store = new InMemoryStateStore();
  return bootEngine({
    engine: (host) =>
      openCodeDurable({
        host,
        tools: { url: 'https://app.test/agent/opencode/mcp', secret: SECRET },
      }),
    script,
    providers: [ChartTool, BrokenTool],
    imports: [
      DurableModule.forRoot({
        store,
        transport: new EventEmitterTransport(new EventEmitter2()),
      }),
    ],
  });
}

/** The bearer the engine registered the session's tools endpoint with. */
function registeredAuth(h: Harness): string {
  const config = h.fake.callsOf('mcp.add').at(-1)?.args.config as {
    headers: Record<string, string>;
  };
  return config.headers.Authorization as string;
}

async function callTool(h: Harness, name: string, args: Record<string, unknown>) {
  const res = await request(h.app.getHttpServer())
    .post(ENDPOINT)
    .set('accept', 'application/json, text/event-stream')
    .set('content-type', 'application/json')
    .set('authorization', registeredAuth(h))
    .send({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args, _meta: { 'ai.opencode/sessionID': 'ses_1' } },
    });
  expect(res.status).toBe(200);
  return res.body.result as { content: Array<{ text: string }>; isError?: boolean };
}

/** The tool-call runs the engine knows of. */
async function toolRuns() {
  return store.listRuns({ workflow: OPENCODE_TOOL_WORKFLOW });
}

describe('openCodeDurable: tool calls as durable steps', () => {
  let h: Harness | undefined;
  afterEach(async () => {
    charted.length = 0;
    await h?.app.close();
    h = undefined;
  });

  it("runs a tool OpenCode calls as a run of its own, with the turn's context", async () => {
    const { gate, script } = holdOpen();
    h = await boot(script);
    const { runId, threadId } = await h.service.chat({ actor, message: 'draw it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'text');

    const result = await callTool(h, 'chart', { n: 3 });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(result.content[0]?.text ?? '{}')).toEqual({ drawn: 3 });
    expect(charted).toEqual([{ n: 3, threadId, runId }]);
    const runs = await toolRuns();
    expect(runs).toHaveLength(1);
    expect(runs[0]?.status).toBe('completed');

    // The tool's component still lands in the turn's stream.
    gate.release?.();
    const fs = await frames(h.service, runId);
    expect(fs).toContainEqual(
      expect.objectContaining({ kind: 'ui', component: 'Chart', props: { n: 3 } }),
    );
  });

  it("answers a tool's failure as the call's error, and the run completes", async () => {
    const { gate, script } = holdOpen();
    h = await boot(script);
    const { runId } = await h.service.chat({ actor, message: 'draw it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'text');

    const result = await callTool(h, 'broken', {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('the chart service is down');
    expect((await toolRuns())[0]?.status).toBe('completed');
    gate.release?.();
    await frames(h.service, runId);
  });

  it('dispatches nothing for a call the endpoint refuses', async () => {
    const { gate, script } = holdOpen();
    h = await boot(script);
    const { runId } = await h.service.chat({ actor, message: 'draw it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'text');

    const result = await callTool(h, 'no_such_tool', {});

    expect(result.isError).toBe(true);
    expect(await toolRuns()).toEqual([]);
    gate.release?.();
    await frames(h.service, runId);
  });

  it('registers the dispatch on the turns, so the endpoint never runs the tool itself', async () => {
    h = await boot(holdOpen().script);
    expect(h.app.get(OpenCodeTurns).dispatchTool).toBeTypeOf('function');
  });
});
