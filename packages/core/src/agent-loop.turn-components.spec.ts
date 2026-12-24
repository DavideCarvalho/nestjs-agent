import {
  FakeModelProvider,
  InMemoryAgentStore,
  InMemoryTokenStreamSink,
} from '@dudousxd/nestjs-agent-testing';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  type AgentLoopDeps,
  type AiToolCtx,
  DefaultRolesPolicy,
  runAgentLoop,
  type ToolDescribeScope,
  ToolRegistry,
} from './index.js';

const ACTOR = { id: 'u1', roles: ['ADMIN'] };

/** Checkpoints by position, as a durable engine keeps them; `rewind` replays from the first. */
class Journal {
  readonly entries: Array<{ name: string; output: string }> = [];
  private seq = 0;
  rewind() {
    this.seq = 0;
  }
  async at<T>(name: string, produce: () => Promise<T>): Promise<T> {
    const position = this.seq++;
    const recorded = this.entries[position];
    if (recorded !== undefined) {
      expect(name).toBe(recorded.name);
      return JSON.parse(recorded.output).value as T;
    }
    const output = JSON.stringify({ value: await produce() });
    this.entries[position] = { name, output };
    return JSON.parse(output).value as T;
  }
}

async function harness(turnComponents: AgentLoopDeps['turnComponents']) {
  const store = new InMemoryAgentStore();
  const sink = new InMemoryTokenStreamSink();
  const threadId = (await store.createThread({ actor: ACTOR })).id;
  const described: ToolDescribeScope[] = [];
  const called: AiToolCtx[] = [];
  const registry = new ToolRegistry();
  registry.register(
    { name: 'draw', kind: 'read', description: 'draw', inputSchema: z.object({}) },
    {
      describe: async (scope) => {
        described.push(scope);
        return {};
      },
      execute: async (_input: unknown, ctx: AiToolCtx) => {
        called.push(ctx);
        return {};
      },
    },
  );
  const deps: AgentLoopDeps = {
    model: new FakeModelProvider((_args, turn) =>
      turn === 0
        ? { text: '', toolCalls: [{ id: 'c1', name: 'draw', input: {} }] }
        : { text: 'ok' },
    ),
    store,
    registry,
    rolesPolicy: new DefaultRolesPolicy(),
    modelId: 'fake-1',
    day: '2026-12-24',
    systemPrompt: 'Draw.',
    ...(turnComponents !== undefined ? { turnComponents } : {}),
  };
  const journal = new Journal();
  const run = () => {
    journal.rewind();
    return runAgentLoop(
      deps,
      { threadId, actor: ACTOR, userText: 'hi' },
      {
        runId: 'run-1',
        openSink: () => sink.open('run-1'),
        awaitApproval: async () => ({ approved: true }),
        step: (name, fn) => journal.at(name, async () => fn()),
      },
    );
  };
  return { run, journal, described, called };
}

describe("agent loop: a turn's components", () => {
  it('asks once, journals the answer, and hands it to the offer and to the call', async () => {
    const choose = vi.fn(async () => ['Card']);
    const { run, journal, described, called } = await harness(choose);
    await run();
    expect(choose).toHaveBeenCalledTimes(1);
    expect(journal.entries[0]?.name).toBe('components:resolve');
    expect(described.length).toBeGreaterThan(0);
    expect(described.every((scope) => scope.uiComponents?.join() === 'Card')).toBe(true);
    expect(called[0]?.uiComponents).toEqual(['Card']);
  });

  it('keeps a resumed run to its first answer, whatever the agent would answer now', async () => {
    let answer: string[] | undefined = ['Card'];
    const { run, described } = await harness(async () => answer);
    await run();
    described.length = 0;
    answer = undefined;
    await run();
    expect(described.length).toBeGreaterThan(0);
    expect(described.every((scope) => scope.uiComponents?.join() === 'Card')).toBe(true);
  });

  it('replays an answer of "every component" as that', async () => {
    let answer: string[] | undefined;
    const { run, described } = await harness(async () => answer);
    await run();
    answer = ['Card'];
    await run();
    expect(described.every((scope) => scope.uiComponents === undefined)).toBe(true);
  });

  it('fails the run when the choice fails, before the model is asked anything', async () => {
    const { run, described } = await harness(async () => {
      throw new Error('no such section');
    });
    await expect(run()).rejects.toThrow('no such section');
    expect(described).toEqual([]);
  });

  it('spends no checkpoint for an agent that makes no choice', async () => {
    const { run, journal } = await harness(undefined);
    await run();
    expect(journal.entries.map((entry) => entry.name)).not.toContain('components:resolve');
  });
});
