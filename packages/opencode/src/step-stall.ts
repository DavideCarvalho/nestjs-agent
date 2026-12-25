import type { OpenCodeEvent } from './client.js';

/** The part of the step an event is about: a tool call by its id, a text or reasoning by its place. */
function partOf(event: OpenCodeEvent): string {
  const data = event.data ?? {};
  return data.id !== undefined
    ? `tool:${String(data.id)}`
    : `${kindOf(event)}:${String(data.ordinal)}`;
}

function kindOf(event: OpenCodeEvent): string {
  return event.type.split('.')[1] ?? '';
}

/**
 * Tells a step that is stuck: a part of it ended, nothing in it is open, and no event of the session
 * has come for `ms`. Fed every event of the session; calls `stalled` once per silence.
 */
export class StepStall {
  private readonly open = new Set<string>();
  private inStep = false;
  /** A part of the step ended, so its next word or its end is due. */
  private spoke = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly ms: number,
    private readonly stalled: () => void,
  ) {}

  saw(event: OpenCodeEvent): void {
    this.cancel();
    this.follow(event);
    if (!this.inStep || !this.spoke || this.open.size > 0) return;
    this.timer = setTimeout(this.stalled, this.ms);
    this.timer.unref?.();
  }

  cancel(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private follow(event: OpenCodeEvent): void {
    if (event.type.startsWith('session.execution.')) {
      this.enter(false);
      return;
    }
    switch (event.type) {
      case 'session.step.started':
        this.enter(true);
        return;
      case 'session.step.ended':
      case 'session.step.failed':
        this.enter(false);
        return;
      case 'session.text.started':
      case 'session.reasoning.started':
      case 'session.tool.input.started':
      case 'session.tool.called':
        this.open.add(partOf(event));
        return;
      case 'session.text.ended':
      case 'session.reasoning.ended':
      case 'session.tool.success':
      case 'session.tool.failed':
        this.open.delete(partOf(event));
        this.spoke = true;
        return;
    }
  }

  private enter(inStep: boolean): void {
    this.open.clear();
    this.inStep = inStep;
    this.spoke = false;
  }
}
