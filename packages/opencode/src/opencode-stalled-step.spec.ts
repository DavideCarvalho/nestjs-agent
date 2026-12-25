import 'reflect-metadata';
import type { Actor } from '@dudousxd/nestjs-agent-core';
import { afterEach, describe, expect, it } from 'vitest';
import { openCode } from './engine.js';
import type { FakeScript } from './testing/fake-opencode.js';
import { bootEngine, eventually, frames, type Harness, textOf } from './testing/harness.js';
import { emptyUsage } from './turn.js';
import { OpenCodeTurns } from './turns.js';

const actor: Actor = { id: 'u1', roles: ['ADMIN'] };
const usage = { tokens: { input: 1, output: 1 } };

/** A step that saves something and then never says another word. */
const stuck = (t: Parameters<FakeScript>[0], id: string) => {
  t.emit('session.step.started');
  t.emit('session.tool.input.started', { id, name: 'save' });
  t.emit('session.tool.called', { id, input: {} });
  t.emit('session.tool.success', { id });
};

describe('limits.stalledStepMs', () => {
  let h: Harness | undefined;
  afterEach(async () => {
    await h?.app.close();
    h = undefined;
  });

  const boot = (script: FakeScript, stalledStepMs = 60) =>
    bootEngine({ engine: (host) => openCode({ host, limits: { stalledStepMs } }), script });

  it('interrupts a stuck step once and carries the turn on in the same run', async () => {
    let prompts = 0;
    h = await boot(async (t) => {
      prompts += 1;
      if (prompts === 1) {
        stuck(t, 'call_1');
        return;
      }
      t.emit('session.step.started');
      t.emit('session.text.started', { ordinal: 0 });
      t.emit('session.text.delta', { ordinal: 0, delta: 'Saved.' });
      t.emit('session.text.ended', { ordinal: 0 });
      t.emit('session.step.ended', usage);
      t.succeed();
    });
    const { runId, threadId } = await h.service.chat({ actor, message: 'save it' });
    expect(textOf(await frames(h.service, runId))).toBe('Saved.');

    expect(h.fake.callsOf('session.interrupt')).toHaveLength(1);
    const sent = h.fake.callsOf('session.prompt').map((call) => call.args);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ metadata: { runId } });
    // The person's thread shows their message and one answer: the nudge is OpenCode's alone.
    const messages = (await h.store.getThread(threadId))?.messages ?? [];
    expect(messages.filter((m) => m.role === 'user').map((m) => m.content)).toEqual(['save it']);
    expect(messages.at(-1)).toMatchObject({ role: 'assistant', runId });
    expect(messages.flatMap((m) => m.toolCalls ?? []).map((call) => call.id)).toEqual(['call_1']);
  });

  it('stops the turn when it gets stuck again', async () => {
    let prompts = 0;
    h = await boot(async (t) => {
      prompts += 1;
      stuck(t, `call_${prompts}`);
    });
    const { runId } = await h.service.chat({ actor, message: 'save it' });
    await expect(frames(h.service, runId)).rejects.toMatchObject({ code: 'opencode_stopped' });
    expect(h.fake.callsOf('session.prompt')).toHaveLength(2);
    expect(h.fake.callsOf('session.interrupt')).toHaveLength(2);
  });

  it('keeps an answer that settles by itself', async () => {
    h = await boot(async (t) => {
      stuck(t, 'call_1');
      await new Promise((resolve) => setTimeout(resolve, 30));
      t.emit('session.step.ended', usage);
      t.emit('session.step.started');
      t.emit('session.text.delta', { delta: 'Done.' });
      t.emit('session.step.ended', usage);
      t.succeed();
    }, 150);
    const { runId } = await h.service.chat({ actor, message: 'save it' });
    expect(textOf(await frames(h.service, runId))).toBe('Done.');
    expect(h.fake.callsOf('session.interrupt')).toEqual([]);
  });

  it('reads back what a turn said before its nudge when another process takes it over', async () => {
    let prompts = 0;
    h = await boot(async (t) => {
      prompts += 1;
      if (prompts === 1) {
        stuck(t, 'call_1');
        return;
      }
      t.unheard('session.step.started');
      t.unheard('session.text.delta', { delta: 'Saved.' });
      t.unheard('session.step.ended', usage);
      t.unheard('session.execution.succeeded');
    });
    const turns = h.app.get(OpenCodeTurns);
    const { id: threadId } = await h.store.createThread({ actor });
    const input = { threadId, actor, userText: 'save it' };
    const handle = await turns.begin('run-1', input);
    await turns.prompt('run-1', input, handle, emptyUsage());
    void turns.observe('run-1', input, handle, emptyUsage());
    await eventually(() => prompts === 2, 'the nudge');
    // This process dies: another one follows the run from nothing.
    turns.drop('run-1');
    h.fake.goIdle();
    const milestone = await turns.observe('run-1', input, handle, emptyUsage());
    if (milestone.kind !== 'finished') throw new Error('not finished');
    await turns.settle('run-1', input, milestone.outcome, 0, milestone.usage);
    const messages = (await h.store.getThread(threadId))?.messages ?? [];
    expect(messages.flatMap((m) => m.toolCalls ?? []).map((call) => call.id)).toContain('call_1');
    expect(messages.map((m) => m.content).join(' ')).toContain('Saved.');
  });
});
