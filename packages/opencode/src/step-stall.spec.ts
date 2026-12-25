import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StepStall } from './step-stall.js';

describe('a step that got stuck', () => {
  let stalls: number;
  let stall: StepStall;
  const see = (type: string, data: Record<string, unknown> = {}) =>
    stall.saw({ type: `session.${type}`, data: { sessionID: 'ses_1', ...data } });

  beforeEach(() => {
    vi.useFakeTimers();
    stalls = 0;
    stall = new StepStall(1_000, () => {
      stalls += 1;
    });
  });
  afterEach(() => vi.useRealTimers());

  it('is one whose tools returned and that says nothing more', () => {
    see('step.started');
    see('reasoning.started', { ordinal: 0 });
    see('reasoning.ended', { ordinal: 0 });
    see('tool.input.started', { id: 'a', name: 'save' });
    see('tool.called', { id: 'a' });
    see('tool.success', { id: 'a' });
    vi.advanceTimersByTime(999);
    expect(stalls).toBe(0);
    vi.advanceTimersByTime(1);
    expect(stalls).toBe(1);
  });

  it('is not one that waits for its first word, writes a long call or runs a slow tool', () => {
    see('step.started');
    vi.advanceTimersByTime(60_000);
    see('text.started', { ordinal: 0 });
    see('text.ended', { ordinal: 0 });
    see('tool.input.started', { id: 'a', name: 'show_screen' });
    vi.advanceTimersByTime(60_000);
    see('tool.called', { id: 'a' });
    see('tool.input.started', { id: 'b', name: 'save' });
    see('tool.called', { id: 'b' });
    see('tool.success', { id: 'b' });
    vi.advanceTimersByTime(60_000);
    expect(stalls).toBe(0);
  });

  it('is not one that went on or ended', () => {
    see('step.started');
    see('text.started', { ordinal: 0 });
    see('text.ended', { ordinal: 0 });
    vi.advanceTimersByTime(900);
    see('step.streamed');
    vi.advanceTimersByTime(900);
    see('step.ended');
    vi.advanceTimersByTime(60_000);
    see('step.started');
    see('text.started', { ordinal: 0 });
    see('text.ended', { ordinal: 0 });
    see('execution.succeeded');
    vi.advanceTimersByTime(60_000);
    expect(stalls).toBe(0);
  });
});
