import 'reflect-metadata';
import { AiTool } from '@dudousxd/nestjs-agent';
import type { Actor, AiToolCtx } from '@dudousxd/nestjs-agent-core';
import { DurableModule, WorkflowService } from '@dudousxd/nestjs-durable';
import { InMemoryStateStore } from '@dudousxd/nestjs-durable-core';
import { EventEmitterTransport } from '@dudousxd/nestjs-durable-transport-event-emitter';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { FakeTurn } from '../testing/fake-opencode.js';
import { type Harness, bootEngine, eventually, frames, framesUntil } from '../testing/harness.js';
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

const sent: string[] = [];

@AiTool({
  name: 'send',
  kind: 'action',
  description: 'send it',
  input: z.object({ to: z.string() }),
})
@Injectable()
class SendTool {
  async execute(input: { to: string }) {
    sent.push(input.to);
    return { sent: true };
  }
}

@AiTool({ name: 'quiet', kind: 'read', description: 'returns nothing', input: z.object({}) })
@Injectable()
class QuietTool {
  async execute(): Promise<void> {}
}

/** A tool that answers only when the test lets it. */
const slow: { release?: () => void } = {};

@AiTool({ name: 'slow', kind: 'read', description: 'takes its time', input: z.object({}) })
@Injectable()
class SlowTool {
  async execute() {
    await new Promise<void>((resolve) => {
      slow.release = resolve;
    });
    return { done: true };
  }
}

/** A turn that asks for `send` (an `ask` rule), then stays open until the test lets it end. */
function askThenHold() {
  const gate: { release?: () => void } = {};
  const script = async (t: FakeTurn) => {
    t.emit('session.text.delta', { delta: 'Working.' });
    t.emit('permission.asked', { id: 'per_1', action: 'aviary_send' });
    await t.next('permission.reply');
    await new Promise<void>((resolve) => {
      gate.release = resolve;
    });
    t.succeed();
  };
  return { gate, script };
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

function boot(script: (t: FakeTurn) => Promise<void>, turnTimeoutMs?: number) {
  store = new InMemoryStateStore();
  return bootEngine({
    engine: (host) =>
      openCodeDurable({
        host,
        tools: { url: 'https://app.test/agent/opencode/mcp', secret: SECRET },
        ...(turnTimeoutMs !== undefined ? { turnTimeoutMs } : {}),
      }),
    script,
    providers: [ChartTool, BrokenTool, SendTool, SlowTool, QuietTool],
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
    sent.length = 0;
    slow.release?.();
    vi.restoreAllMocks();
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

  it('answers a tool that returns nothing with null, a result OpenCode accepts', async () => {
    const { gate, script } = holdOpen();
    h = await boot(script);
    const { runId } = await h.service.chat({ actor, message: 'do it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'text');

    const result = await callTool(h, 'quiet', {});

    expect(result.isError).toBeFalsy();
    expect(result.content[0]?.text).toBe('null');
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

  it('runs an approved action once, as a run of its own, and refuses a second call', async () => {
    const { gate, script } = askThenHold();
    h = await boot(script);
    const { runId } = await h.service.chat({ actor, message: 'send it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'approval-requested');
    // In process, the signal drives the turn until it parks again, which this turn does only once
    // the test lets it end: the approval is sent without waiting for it.
    const approved = h.service.approve(actor, 'per_1');
    await eventually(
      () => h?.fake.callsOf('permission.reply').length === 1,
      'the approval reached OpenCode',
    );

    const first = await callTool(h, 'send', { to: 'boss@example.com' });
    const second = await callTool(h, 'send', { to: 'boss@example.com' });

    expect(first.isError).toBeFalsy();
    expect(second.isError).toBe(true);
    expect(second.content[0]?.text).toContain('nobody approved');
    expect(sent).toEqual(['boss@example.com']);
    expect((await toolRuns()).map((r) => r.status)).toEqual(['completed']);
    gate.release?.();
    await approved;
    await frames(h.service, runId);
  });

  it('gives the approval back when the run cannot be started', async () => {
    const { gate, script } = askThenHold();
    h = await boot(script);
    const { runId } = await h.service.chat({ actor, message: 'send it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'approval-requested');
    // In process, the signal drives the turn until it parks again, which this turn does only once
    // the test lets it end: the approval is sent without waiting for it.
    const approved = h.service.approve(actor, 'per_1');
    await eventually(
      () => h?.fake.callsOf('permission.reply').length === 1,
      'the approval reached OpenCode',
    );
    vi.spyOn(h.app.get(WorkflowService), 'start').mockRejectedValueOnce(new Error('store down'));

    const refused = await callTool(h, 'send', { to: 'boss@example.com' });
    const retried = await callTool(h, 'send', { to: 'boss@example.com' });

    expect(refused.isError).toBe(true);
    expect(refused.content[0]?.text).toContain('could not be started');
    expect(retried.isError).toBeFalsy();
    expect(sent).toEqual(['boss@example.com']);
    gate.release?.();
    await approved;
    await frames(h.service, runId);
  });

  it('cancels a tool run that does not end in time, and answers the call so', async () => {
    const { gate, script } = holdOpen();
    h = await boot(script, 300);
    const { runId } = await h.service.chat({ actor, message: 'wait for it' });
    await framesUntil(h.service, runId, (f) => f.kind === 'text');

    const result = await callTool(h, 'slow', {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('did not answer in time');
    await eventually(
      async () =>
        (await toolRuns()).every((r) => r.status === 'cancelled' || r.status === 'cancelling'),
      'the tool run was cancelled',
    );
    gate.release?.();
  });

  it('registers the dispatch on the turns, so the endpoint never runs the tool itself', async () => {
    h = await boot(holdOpen().script);
    expect(h.app.get(OpenCodeTurns).dispatchTool).toBeTypeOf('function');
  });
});
