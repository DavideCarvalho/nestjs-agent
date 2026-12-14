// An AG-UI stream that has nothing to send for a while (a long tool call) writes SSE comments, as the
// native chat stream does, so a proxy that closes idle connections does not cut it.
import type { ModelProvider, ModelTurnArgs, ModelTurnResult } from '@dudousxd/nestjs-agent-core';
import { FakeModelProvider, InMemoryAgentStore } from '@dudousxd/nestjs-agent-testing';
import { Injectable } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { AgentModule } from '../agent.module.js';
import { Agent } from '../decorator/agent.decorator.js';
import { HeaderActorResolver } from '../resolver/header-actor-resolver.js';
import { agUiAdapter } from './ag-ui.adapter.js';

@Agent({ name: 'default', systemPrompt: 'keepalive test agent', model: 'fake-1' })
@Injectable()
class DefaultAgent {}

/** Says nothing for `silentMs`, as a turn running a long tool call, then answers. */
class SlowModelProvider implements ModelProvider {
  constructor(private readonly silentMs: number) {}

  async runTurn(args: ModelTurnArgs): Promise<ModelTurnResult> {
    await new Promise((resolve) => setTimeout(resolve, this.silentMs));
    await args.sink.write(
      new TextEncoder().encode(`${JSON.stringify({ kind: 'text', text: 'done' })}\n`),
    );
    return { text: 'done', toolCalls: [], usage: { inputTokens: 1, outputTokens: 1 } };
  }
}

let app: NestExpressApplication | undefined;

async function boot(model: ModelProvider, streamKeepAliveMs?: number) {
  const moduleRef = await Test.createTestingModule({
    imports: [
      AgentModule.forRoot({
        model,
        store: new InMemoryAgentStore(),
        actorResolver: new HeaderActorResolver(),
        defaultAgent: 'default',
        adapters: [agUiAdapter()],
        ...(streamKeepAliveMs !== undefined ? { streamKeepAliveMs } : {}),
      }),
    ],
    providers: [DefaultAgent],
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>();
  await app.init();
  return app;
}

afterEach(async () => {
  await app?.close();
  app = undefined;
});

const run = (server: NestExpressApplication) =>
  request(server.getHttpServer())
    .post('/agent/ag-ui')
    .set('x-actor-id', 'u1')
    .send({
      threadId: 'thread-keepalive',
      runId: 'run-keepalive',
      messages: [{ id: 'm1', role: 'user', content: 'hi' }],
      tools: [],
      context: [],
      state: {},
      forwardedProps: {},
    });

describe('AG-UI stream keepalive', () => {
  it('writes SSE comments while the run is silent, and still ends with RUN_FINISHED', async () => {
    const res = await run(await boot(new SlowModelProvider(200), 20));

    expect(res.status).toBe(200);
    expect(res.text).toContain(': keepalive\n\n');
    expect(res.text).toContain('"type":"RUN_FINISHED"');
  });

  it('writes none with streamKeepAliveMs 0', async () => {
    const res = await run(await boot(new SlowModelProvider(100), 0));

    expect(res.text).not.toContain(': keepalive');
  });

  it('writes none on a stream that never goes quiet for that long', async () => {
    const res = await run(await boot(new FakeModelProvider(() => ({ text: 'hello' }))));

    expect(res.text).not.toContain(': keepalive');
  });
});
