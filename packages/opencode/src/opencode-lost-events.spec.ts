import 'reflect-metadata';
import type { Actor, AgentRunInput } from '@dudousxd/nestjs-agent-core';
import { afterEach, describe, expect, it } from 'vitest';
import { openCode } from './engine.js';
import type { FakeScript } from './testing/fake-opencode.js';
import { bootEngine, type Harness } from './testing/harness.js';
import { emptyUsage, LOST_ANSWER_ERROR, type Milestone } from './turn.js';
import { OpenCodeTurns } from './turns.js';

const actor: Actor = { id: 'u1', roles: ['ADMIN'] };
const model = { providerID: 'anthropic', id: 'claude-sonnet' };
const tokens = (input: number, output: number) => ({
  input,
  output,
  reasoning: 0,
  cache: { read: 0, write: 0 },
});

/** `begin` and `prompt` of a durable turn, in the process that goes on to observe it. */
async function prompted(h: Harness, message: string) {
  const turns = h.app.get(OpenCodeTurns);
  const thread = await h.store.createThread({ actor });
  const input: AgentRunInput = { threadId: thread.id, actor, userText: message };
  const runId = `run-${thread.id}`;
  const handle = await turns.begin(runId, input);
  await turns.prompt(runId, input, handle, emptyUsage());
  return { turns, input, runId, handle, threadId: thread.id };
}

async function boot(script: (box: { h?: Harness }) => FakeScript, turnTimeoutMs?: number) {
  const box: { h?: Harness } = {};
  const h = await bootEngine({
    engine: (host) => openCode({ host, ...(turnTimeoutMs !== undefined ? { turnTimeoutMs } : {}) }),
    script: script(box),
  });
  box.h = h;
  return h;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function eventually(check: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    if (check()) return;
    await pause(10);
  }
  throw new Error(`timed out: ${what}`);
}

describe('a turn whose event stream dropped', () => {
  let h: Harness | undefined;
  afterEach(async () => {
    await h?.app.close();
    h = undefined;
  });

  it('reads the answer it did not hear back from the session', async () => {
    h = await boot((box) => async (t) => {
      t.emit('session.step.started', { model });
      t.emit('session.text.delta', { delta: 'The report ' });
      // The stream drops here: the rest is said to nobody.
      t.unheard('session.text.delta', { delta: 'is ready.' });
      t.unheard('session.tool.called', { id: 'call_1', name: 'read', input: { path: 'r.md' } });
      t.unheard('session.tool.success', { id: 'call_1' });
      t.unheard('session.step.ended', { tokens: tokens(100, 20), cost: 0.26 });
      t.unheard('session.execution.succeeded');
      box.h?.fake.goIdle();
    });
    const { turns, input, runId, handle, threadId } = await prompted(h, 'write the report');

    const milestone = await turns.observe(runId, input, handle, emptyUsage());

    expect(milestone).toMatchObject({
      kind: 'finished',
      outcome: { status: 'succeeded' },
      usage: { inputTokens: 100, outputTokens: 20, costUsd: 0.26 },
    });
    if (milestone.kind !== 'finished') throw new Error('not finished');
    await turns.settle(runId, input, milestone.outcome, 0, milestone.usage);
    const answer = (await h.store.getThread(threadId))?.messages.at(-1);
    expect(answer).toMatchObject({
      role: 'assistant',
      content: 'The report is ready.',
      toolCalls: [{ id: 'call_1', name: 'read', input: { path: 'r.md' } }],
      toolResults: [{ id: 'call_1', output: { ok: true } }],
    });
  });

  it('fails with LOST_ANSWER_ERROR, never an empty reply, when the session left no answer', async () => {
    h = await boot((box) => async (t) => {
      t.unheard('session.execution.succeeded');
      box.h?.fake.goIdle();
    });
    const { turns, input, runId, handle, threadId } = await prompted(h, 'hello?');

    const milestone = await turns.observe(runId, input, handle, emptyUsage());

    expect(milestone).toMatchObject({
      kind: 'finished',
      outcome: { status: 'failed', error: LOST_ANSWER_ERROR },
    });
    if (milestone.kind !== 'finished') throw new Error('not finished');
    await turns.settle(runId, input, milestone.outcome, 0, milestone.usage);
    const messages = (await h.store.getThread(threadId))?.messages ?? [];
    expect(messages.filter((m) => m.role === 'assistant' && m.content === '')).toEqual([]);
  });
});

describe('a turn whose wait for idle failed', () => {
  let h: Harness | undefined;
  afterEach(async () => {
    await h?.app.close();
    h = undefined;
  });

  it('asks again, and still reads back the answer it did not hear', async () => {
    h = await boot((box) => async (t) => {
      t.emit('session.step.started', { model });
      // Give the first waits time to fail before the session goes idle.
      await pause(600);
      t.unheard('session.text.delta', { delta: 'Done.' });
      t.unheard('session.step.ended', { tokens: tokens(10, 2) });
      t.unheard('session.execution.succeeded');
      box.h?.fake.goIdle();
    });
    h.fake.waitFailures = 2;
    const { turns, input, runId, handle, threadId } = await prompted(h, 'hello?');

    const milestone = await turns.observe(runId, input, handle, emptyUsage());

    expect(milestone).toMatchObject({ kind: 'finished', outcome: { status: 'succeeded' } });
    expect(h.fake.callsOf('session.wait').length).toBe(3);
    if (milestone.kind !== 'finished') throw new Error('not finished');
    await turns.settle(runId, input, milestone.outcome, 0, milestone.usage);
    const answer = (await h.store.getThread(threadId))?.messages.at(-1);
    expect(answer).toMatchObject({ role: 'assistant', content: 'Done.' });
  });
});

describe('a turn released on shutdown', () => {
  let h: Harness | undefined;
  afterEach(async () => {
    await h?.app.close();
    h = undefined;
  });

  /** Observe a turn, then shut the process down while it waits; `whileDown` runs after. */
  async function releasedWhileObserving(whileDown: () => void, waitMs: number) {
    if (h === undefined) throw new Error('not booted');
    const { turns, input, runId, handle, threadId } = await prompted(h, 'write the report');
    let reached: Milestone | 'rejected' | undefined;
    void turns.observe(runId, input, handle, emptyUsage()).then(
      (milestone) => {
        reached = milestone;
      },
      () => {
        reached = 'rejected';
      },
    );
    const fake = h.fake;
    await eventually(() => fake.callsOf('session.wait').length > 0, 'the turn observes');
    turns.onApplicationShutdown();
    whileDown();
    await pause(waitMs);
    return { reached, threadId };
  }

  it('does not end when the session goes idle after it was let go', async () => {
    h = await boot(() => async (t) => {
      t.emit('session.step.started', { model });
      t.emit('session.text.delta', { delta: 'Working' });
    });
    const fake = h.fake;
    const { reached, threadId } = await releasedWhileObserving(() => {
      // OpenCode finishes during the drain, with nobody listening.
      fake.emitUnheard({
        type: 'session.text.delta',
        data: { sessionID: 'ses_1', delta: ' on it.' },
      });
      fake.goIdle();
    }, 2_600);

    // The step stays pending: the next worker resumes the session and reads the answer back.
    expect(reached).toBeUndefined();
    const messages = (await h.store.getThread(threadId))?.messages ?? [];
    expect(messages.filter((m) => m.role === 'assistant')).toEqual([]);
  });

  it('does not time out in the process that let it go', async () => {
    h = await boot(
      () => async (t) => {
        t.emit('session.step.started', { model });
      },
      300,
    );
    const { reached, threadId } = await releasedWhileObserving(() => undefined, 600);

    expect(reached).toBeUndefined();
    const messages = (await h.store.getThread(threadId))?.messages ?? [];
    expect(messages.filter((m) => m.role === 'assistant')).toEqual([]);
  });
});
