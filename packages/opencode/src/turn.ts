import {
  type AgentRunInput,
  type AgentStore,
  type AgentStreamEvent,
  type AgentUiComponent,
  type ApprovalRequirement,
  type CostSource,
  type Decision,
  type ElicitationReply,
  type ElicitationRequest,
  encodeStreamEvent,
  type HumanReply,
  type MessageUsage,
  resolveToolConfirmation,
  type SinkWriter,
  settleElicitation,
  type ToolCallRequest,
  type ToolPresentation,
  type ToolResult,
} from '@dudousxd/nestjs-agent-core';
import { ConflictException, type Logger } from '@nestjs/common';
import type {
  OpenCodeClient,
  OpenCodeEvent,
  OpenCodeForm,
  OpenCodeMessage,
  OpenCodeMessagePart,
  OpenCodePermissionRequest,
  OpenCodeTokens,
} from './client.js';
import { toElicitation, toFormAnswer } from './forms.js';
import type { OpenCodeTurnStop } from './turn-limits.js';

/**
 * How an OpenCode execution ended. `stop` is set when a stop landed on the turn (a limit, or
 * `stopTurn`): on a `failed` outcome the stop aborted it; on a `succeeded` one the answer was
 * already settling and was kept.
 */
export type TurnOutcome =
  | { status: 'succeeded'; stop?: OpenCodeTurnStop }
  | { status: 'failed'; error: string; stop?: OpenCodeTurnStop }
  | { status: 'interrupted' };

/**
 * Something the turn put to a person, with everything needed to hand the answer back to OpenCode
 * later — serializable, so a durable run journals it and replies from another process.
 */
export type PendingAsk =
  | {
      kind: 'approval';
      /** The OpenCode permission request id — also the tool-call id the decision is signalled under. */
      id: string;
      action: string;
      approver: string;
      expiresAt?: string;
      /** The assistant message the call hangs on (absent for a request recovered after a restart). */
      messageId?: string;
    }
  | {
      kind: 'form';
      id: string;
      form: OpenCodeForm;
      request: ElicitationRequest;
      messageId?: string;
    };

/**
 * What a turn spent. `inputTokens` is the whole input side, cached input included (as the library's
 * `MessageUsage` counts it — OpenCode's own `tokens.input` leaves the cache out); `cacheReadTokens`,
 * `cacheWriteTokens` and `reasoningTokens` are subsets. `costUsd` sums every priced call.
 */
export interface OpenCodeUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  costUsd: number;
}

export function emptyUsage(): OpenCodeUsage {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    costUsd: 0,
  };
}

/** `a + b`; a missing side (a milestone journaled before usage travelled) counts as nothing. */
export function addUsage(
  a: OpenCodeUsage | undefined,
  b: OpenCodeUsage | undefined,
): OpenCodeUsage {
  const x = a ?? emptyUsage();
  const y = b ?? emptyUsage();
  return {
    inputTokens: x.inputTokens + (y.inputTokens ?? 0),
    outputTokens: x.outputTokens + (y.outputTokens ?? 0),
    cacheReadTokens: (x.cacheReadTokens ?? 0) + (y.cacheReadTokens ?? 0),
    cacheWriteTokens: (x.cacheWriteTokens ?? 0) + (y.cacheWriteTokens ?? 0),
    reasoningTokens: (x.reasoningTokens ?? 0) + (y.reasoningTokens ?? 0),
    costUsd: x.costUsd + (y.costUsd ?? 0),
  };
}

function subUsage(a: OpenCodeUsage, b: OpenCodeUsage): OpenCodeUsage {
  return {
    inputTokens: a.inputTokens - b.inputTokens,
    outputTokens: a.outputTokens - b.outputTokens,
    cacheReadTokens: a.cacheReadTokens - b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens - b.cacheWriteTokens,
    reasoningTokens: a.reasoningTokens - b.reasoningTokens,
    costUsd: a.costUsd - b.costUsd,
  };
}

/**
 * What a turn took from the session's assistant messages (by OpenCode message id), so a turn rebuilt
 * after a restart takes only the rest. Journaled with every `ask` milestone: what was taken up to
 * there is persisted (the message the ask hangs on) and its usage reported.
 */
export interface TurnProgress {
  /** Characters of text taken, per assistant message. */
  text: Record<string, number>;
  /** Characters of reasoning taken, per assistant message. */
  reasoning: Record<string, number>;
  /** Tool calls taken (OpenCode's call ids), and those whose result was taken too. */
  called: string[];
  settled: string[];
  /** Assistant messages whose step's usage was counted. */
  steps: string[];
  /** The rounds and compactions the turn's limits counted so far (absent before limits travelled). */
  counts?: { steps: number; compactions: number };
}

/** Metadata of a prompt the engine sent mid-turn, to a session whose step got stuck: not the turn's start. */
export const NUDGE = 'nudge';

/** What a turn says when it was rebuilt after a restart and the session left no answer for it. */
export const LOST_ANSWER_ERROR = 'The answer was lost while the agent restarted; ask again.';

/** How many pages of the session's messages a resumed turn reads looking for its prompt. */
const RECOVER_PAGES = 10;
const RECOVER_PAGE_SIZE = 100;

/** The model a step ran on, as OpenCode names it (`session.step.started`). */
export interface StepModel {
  providerID: string;
  id: string;
}

/** What a model call cost, and where the figure came from. */
export interface StepCost {
  costUsd?: number;
  costSource?: CostSource;
}

/**
 * Where a turn stands: it needs a person, or it is over. `usage` is what the turn spent since its
 * previous milestone — journaled with the milestone, so a run resumed in another process still adds
 * up what every process saw.
 */
export type Milestone =
  | {
      kind: 'ask';
      ask: PendingAsk;
      timeoutMs?: number;
      usage?: OpenCodeUsage;
      progress?: TurnProgress;
    }
  | { kind: 'finished'; outcome: TurnOutcome; usage?: OpenCodeUsage };

export interface OpenCodeTurnArgs {
  runId: string;
  input: AgentRunInput;
  client: OpenCodeClient;
  sessionId: string;
  writer: SinkWriter;
  store: AgentStore;
  /** What an action needs before it runs (the module's `ApprovalPolicy`). */
  approvalFor: (action: string) => Promise<ApprovalRequirement>;
  /**
   * The app tool a permission `action` names, with its presentation: its `confirm` templates (filled
   * from the call's arguments) word the approval card. `undefined` (or omitted) → an OpenCode
   * built-in, worded from its name.
   */
  approvalPresentation?: (
    action: string,
  ) => { name: string; presentation?: ToolPresentation } | undefined;
  /** The model label usage is recorded under until OpenCode names the step's model. */
  modelLabel: string;
  /**
   * What a model call cost: OpenCode's reported figure, or the library's estimate. Omit → OpenCode's
   * figure as reported.
   */
  priceStep?: (step: {
    model: StepModel | undefined;
    usage: MessageUsage;
    reportedCostUsd: number | undefined;
  }) => Promise<StepCost>;
  /** What the run spent before this turn object existed (an earlier process, an earlier session). */
  carried?: OpenCodeUsage;
  /** What the turn took before this turn object existed (the last `ask` milestone's progress). */
  progress?: TurnProgress;
  /**
   * Rebuilt in a process that was not listening while the session ran (a durable `observe` re-run
   * after a restart): when the execution ends, what the session said in between is read back from
   * its messages.
   */
  resumed?: boolean;
  logger: Logger;
  /**
   * An action OpenCode was allowed to run (a person approved it, or the policy did): the approval
   * the tools endpoint spends when OpenCode calls it. Called BEFORE OpenCode is told yes.
   */
  onGranted?: (action: string, permissionId: string) => void;
}

const ASK_TOOL_NAME = 'ask';
const FAILED_STATUSES = new Set(['error', 'failed', 'denied', 'cancelled']);

interface ToolState {
  name: string;
  announced: boolean;
  available: boolean;
  settled: boolean;
  input: Record<string, unknown>;
  innerAnnounced: Set<number>;
  innerSettled: Set<number>;
}

/** One message's worth of the turn, persisted when a person is asked something and at the end. */
interface Segment {
  text: string;
  reasoning: string;
  reasoningMs: number;
  calls: ToolCallRequest[];
  results: ToolResult[];
  /** Components tools pushed (`ctx.emitUi`), last props per id. */
  ui: AgentUiComponent[];
}

function emptySegment(): Segment {
  return { text: '', reasoning: '', reasoningMs: 0, calls: [], results: [], ui: [] };
}

export function isDecision(reply: HumanReply): reply is Decision {
  return typeof (reply as Decision).approved === 'boolean';
}

/**
 * Answers (a form reply, a skip) sent to a call waiting for an approve/reject. They say nothing
 * about whether the action should run — and treating them as a "no" would record a rejection the
 * person never made — so the reply is refused (409) and the call keeps waiting.
 */
export class OpenCodeReplyMismatchError extends ConflictException {
  constructor(
    readonly runId: string,
    readonly toolCallId: string,
  ) {
    super(
      `Tool call "${toolCallId}" on run "${runId}" is waiting for an approve/reject, not for answers`,
    );
    this.name = 'OpenCodeReplyMismatchError';
  }
}

/**
 * The arguments of the call a permission is about. OpenCode puts a built-in tool's arguments
 * straight in `metadata` (`webfetch` → `{ url, format }`); calls that wrap others nest them under
 * `input` or `args`.
 */
function permissionArgs(req: OpenCodePermissionRequest): Record<string, unknown> {
  const metadata = req.metadata ?? {};
  const nested = metadata.input ?? metadata.args;
  if (nested !== null && typeof nested === 'object') return nested as Record<string, unknown>;
  return metadata;
}

/**
 * OpenCode tools the stream does not show as calls: the question tool IS the form, which streams as
 * an `elicitation` of its own.
 */
const HIDDEN_TOOLS = new Set(['question']);

export function errorText(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.length > 0) return error;
  const message = (error as { message?: unknown } | undefined)?.message;
  return typeof message === 'string' && message.length > 0 ? message : fallback;
}

/**
 * One turn of an OpenCode session, as the library's stream and store see it. Fed the session's
 * events in order, it writes the protocol's frames (`docs/stream-protocol.md`) and persists what the
 * loop would have — the assistant messages with their tool calls and results, the calls put to a
 * person (so the approve/answer routes find their run), usage per model step — and reports
 * {@link Milestone}s: a person was asked something, or the execution ended.
 *
 * The turn does not wait for people itself. Whoever drives it (`OpenCodeTurns`, under an in-memory
 * or a durable runner) takes the `ask` milestone, waits however it waits, and hands the answer back
 * with {@link decide} — which is what lets a durable run wait across a restart and reply from
 * another process, with a fresh turn object fed the journaled {@link PendingAsk}.
 */
export class OpenCodeTurn {
  /** Serializes the handling of events, so frames and rows land in the order OpenCode sent them. */
  private chain: Promise<void> = Promise.resolve();
  private segment = emptySegment();
  private readonly tools = new Map<string, ToolState>();
  /** Results already persisted per message, so a late settlement adds to them rather than replacing. */
  private readonly messageResults = new Map<string, ToolResult[]>();
  private readonly asked = new Set<string>();
  /** Calls of {@link HIDDEN_TOOLS}, by id. */
  private readonly hidden = new Set<string>();
  private readonly milestones: Milestone[] = [];
  private waiting: ((m: Milestone) => void) | undefined;
  /** What this turn object saw spent, and how much of it a milestone already reported. */
  private spent = emptyUsage();
  private reported = emptyUsage();
  private priced = false;
  private model: StepModel | undefined;
  /** What the session had spent when this turn prompted it; what OpenCode reported since. */
  private baseline: { cost: number; tokens: OpenCodeTokens } | undefined;
  private readonly seen = { cost: 0, input: 0, output: 0, reasoning: 0, read: 0, write: 0 };
  private compacted = false;
  private stepOpen = false;
  private sawText = false;
  private separator = false;
  private reasoningSince: number | undefined;
  private wroteMessage = false;
  private ended = false;
  private stepError: string | undefined;
  /** What this turn object took from the session's assistant messages (see {@link TurnProgress}). */
  private readonly took = {
    text: new Map<string, number>(),
    reasoning: new Map<string, number>(),
    called: new Set<string>(),
    settled: new Set<string>(),
    steps: new Set<string>(),
  };

  constructor(private readonly a: OpenCodeTurnArgs) {
    this.model = modelOfLabel(a.input.model);
  }

  /**
   * What the session had spent before this turn prompted it (`session.get`). When the execution
   * ends, what the session spent since that this turn's events did not report — the title OpenCode
   * generates, a compaction: OpenCode records those calls on the session without streaming them — is
   * recorded as a usage row of its own.
   */
  setBaseline(info: { cost?: number; tokens?: OpenCodeTokens } | undefined): void {
    if (info?.tokens === undefined) return;
    this.baseline = { cost: Number(info.cost) || 0, tokens: info.tokens };
  }

  /** What the turn took so far: carried from before this turn object, plus what it took. */
  progress(): TurnProgress {
    const before = this.a.progress;
    const merged = (carried: Record<string, number> | undefined, own: Map<string, number>) => {
      const out = { ...(carried ?? {}) };
      for (const [id, n] of own) out[id] = (out[id] ?? 0) + n;
      return out;
    };
    const union = (carried: string[] | undefined, own: Set<string>) => [
      ...new Set([...(carried ?? []), ...own]),
    ];
    return {
      text: merged(before?.text, this.took.text),
      reasoning: merged(before?.reasoning, this.took.reasoning),
      called: union(before?.called, this.took.called),
      settled: union(before?.settled, this.took.settled),
      steps: union(before?.steps, this.took.steps),
    };
  }

  /** What the run spent so far: carried from before this turn object, plus what it saw. */
  totalUsage(): OpenCodeUsage {
    return addUsage(this.a.carried, this.spent);
  }

  get sessionId(): string {
    return this.a.sessionId;
  }

  get finished(): boolean {
    return this.ended;
  }

  /** Feed one of the session's events. */
  handle(event: OpenCodeEvent): void {
    this.enqueue(() => this.onEvent(event));
  }

  /** End the turn as failed without an event (the prompt was refused, the stream is gone). */
  fail(error: string): void {
    this.enqueue(() => this.end({ status: 'failed', error }));
  }

  /**
   * The session went idle without this turn hearing its execution end (its event stream dropped):
   * end it as that execution did, reading back from the session's messages what was not heard. A
   * session that left nothing for the turn fails it ({@link LOST_ANSWER_ERROR}).
   */
  endMissed(): void {
    this.enqueue(() => this.end({ status: 'succeeded' }, true));
  }

  /**
   * A component a tool pushed (`ctx.emitUi`, through the MCP surface): streamed as a `ui` frame and
   * persisted on the message being written, in the order it arrived. Pushing the same id again
   * replaces it.
   */
  pushUi(component: AgentUiComponent): Promise<void> {
    return new Promise((resolve, reject) => {
      this.chain = this.chain
        .then(async () => {
          await this.step();
          const ui = this.segment.ui;
          const at = ui.findIndex((c) => c.id === component.id);
          if (at >= 0) ui[at] = component;
          else ui.push(component);
          await this.write({ kind: 'ui', ...component });
        })
        .then(resolve, reject);
    });
  }

  /** The next milestone: one already reached, or the next one to come. */
  next(): Promise<Milestone> {
    const ready = this.milestones.shift();
    if (ready !== undefined) return Promise.resolve(ready);
    return new Promise((resolve) => {
      this.waiting = resolve;
    });
  }

  /** Whether a milestone is waiting to be taken. */
  hasMilestone(): boolean {
    return this.milestones.length > 0;
  }

  /**
   * Requests OpenCode raised while nobody listened (this process started after them, or the event
   * stream dropped): its open permissions and forms, handled as if their events had just arrived.
   * One already recorded in the store is reported without being recorded or streamed again.
   */
  async catchUp(): Promise<void> {
    const { client, sessionId } = this.a;
    const permissions = (await client.permission.list?.({ sessionID: sessionId })) ?? [];
    const forms = (await client.session.form.list?.({ sessionID: sessionId })) ?? [];
    await new Promise<void>((resolve) => {
      this.enqueue(async () => {
        for (const p of permissions) await this.onPermission(p, true);
        for (const f of forms) await this.onForm(f, true);
        resolve();
      });
    });
  }

  /**
   * Hand a person's answer to what the turn asked, and let OpenCode go on. `tellOpenCode: false`
   * only settles the call (stream and store): the request died with a restarted server, and the
   * new session is told the answer in its prompt instead.
   */
  decide(ask: PendingAsk, reply: HumanReply, opts: { tellOpenCode?: boolean } = {}): Promise<void> {
    const tell = opts.tellOpenCode ?? true;
    return new Promise((resolve, reject) => {
      this.chain = this.chain
        .then(() =>
          ask.kind === 'approval'
            ? this.decided(ask, reply, tell)
            : this.answered(ask, reply, tell),
        )
        .then(resolve, reject);
    });
  }

  private reach(reached: Milestone): void {
    const usage = subUsage(this.spent, this.reported);
    this.reported = { ...this.spent };
    const milestone: Milestone =
      reached.kind === 'ask'
        ? { ...reached, usage, progress: this.progress() }
        : { ...reached, usage };
    const waiting = this.waiting;
    if (waiting !== undefined) {
      this.waiting = undefined;
      waiting(milestone);
    } else {
      this.milestones.push(milestone);
    }
  }

  private enqueue(work: () => Promise<void>): void {
    this.chain = this.chain.then(work).catch((error: unknown) => {
      this.a.logger.error(`run ${this.a.runId}: ${errorText(error, 'event handling failed')}`);
      // A turn whose bookkeeping broke can't be trusted to finish on its own.
      if (!this.ended) {
        this.ended = true;
        this.reach({
          kind: 'finished',
          outcome: { status: 'failed', error: errorText(error, 'event handling failed') },
        });
      }
    });
  }

  private async write(event: AgentStreamEvent): Promise<void> {
    await this.a.writer.write(encodeStreamEvent(event));
  }

  private async step(): Promise<void> {
    if (this.stepOpen) return;
    this.stepOpen = true;
    await this.write({ kind: 'step-start' });
  }

  private endReasoning(): void {
    if (this.reasoningSince === undefined) return;
    this.segment.reasoningMs += Date.now() - this.reasoningSince;
    this.reasoningSince = undefined;
  }

  private tool(id: string, name = 'tool'): ToolState {
    let state = this.tools.get(id);
    if (state === undefined) {
      state = {
        name,
        announced: false,
        available: false,
        settled: false,
        input: {},
        innerAnnounced: new Set(),
        innerSettled: new Set(),
      };
      this.tools.set(id, state);
      this.took.called.add(id);
      this.segment.calls.push({ id, name, input: state.input, kind: 'read' });
    }
    return state;
  }

  private async announce(id: string, name: string): Promise<ToolState> {
    const state = this.tool(id, name);
    if (!state.announced) {
      state.announced = true;
      await this.write({ kind: 'tool-input-start', id, name: state.name, toolKind: 'read' });
    }
    return state;
  }

  private async makeAvailable(id: string): Promise<ToolState> {
    const state = await this.announce(id, this.tools.get(id)?.name ?? 'tool');
    if (!state.available) {
      state.available = true;
      await this.write({
        kind: 'tool-input-available',
        id,
        name: state.name,
        input: state.input,
        toolKind: 'read',
      });
    }
    return state;
  }

  private setInput(id: string, input: unknown, name?: string): void {
    const state = this.tool(id, name);
    if (input === null || typeof input !== 'object') return;
    Object.assign(state.input, input as Record<string, unknown>);
  }

  private async innerCalls(parentId: string, raw: unknown): Promise<void> {
    if (!Array.isArray(raw)) return;
    const parent = this.tool(parentId);
    for (const [index, call] of raw.entries()) {
      const id = `${parentId}.${index}`;
      const name = String(call?.tool ?? 'tool');
      const input =
        call?.input !== null && typeof call?.input === 'object'
          ? (call.input as Record<string, unknown>)
          : {};
      if (!parent.innerAnnounced.has(index)) {
        parent.innerAnnounced.add(index);
        this.segment.calls.push({ id, name, input, kind: 'read', parentId });
        await this.write({
          kind: 'tool-input-available',
          id,
          name,
          input,
          toolKind: 'read',
          parentId,
        });
      }
      const status = String(call?.status ?? '').toLowerCase();
      if (
        parent.innerSettled.has(index) ||
        status === 'running' ||
        status === 'pending' ||
        !status
      ) {
        continue;
      }
      parent.innerSettled.add(index);
      if (FAILED_STATUSES.has(status)) {
        this.segment.results.push({ id, name, output: { status }, error: status });
        await this.write({ kind: 'tool-output-error', id, error: status });
      } else {
        this.segment.results.push({ id, name, output: { status } });
        await this.write({ kind: 'tool-output', id, output: { status } });
      }
    }
  }

  private async onEvent(e: OpenCodeEvent): Promise<void> {
    const d = e.data ?? {};
    // A title or a compaction OpenCode ran is spent even when it lands after the execution ended.
    if (e.type === 'session.usage.recorded') {
      await this.usageRecorded(d);
      return;
    }
    if (this.ended) return;
    switch (e.type) {
      case 'session.compaction.started':
      case 'session.compaction.ended':
        this.compacted = true;
        return;
      case 'session.step.started':
      case 'session.model.selected': {
        const model = d.model as Partial<StepModel> | undefined;
        if (typeof model?.id === 'string' && typeof model.providerID === 'string')
          this.model = { providerID: model.providerID, id: model.id };
        return;
      }
      case 'session.text.delta': {
        const delta = typeof d.delta === 'string' ? d.delta : '';
        if (!delta) return;
        this.count(this.took.text, d.assistantMessageID, delta.length);
        this.endReasoning();
        // Whitespace before anything was said is noise.
        if (!this.sawText && !delta.trim()) return;
        await this.step();
        const text = this.separator && this.sawText ? `\n\n${delta}` : delta;
        this.separator = false;
        this.sawText = true;
        this.segment.text += text;
        await this.write({ kind: 'text', text });
        return;
      }
      case 'session.text.ended':
        // The next step's text starts a new paragraph.
        this.separator = true;
        return;
      case 'session.reasoning.delta': {
        const delta = typeof d.delta === 'string' ? d.delta : '';
        if (!delta) return;
        this.count(this.took.reasoning, d.assistantMessageID, delta.length);
        this.reasoningSince ??= Date.now();
        await this.step();
        this.segment.reasoning += delta;
        await this.write({ kind: 'reasoning', text: delta });
        return;
      }
      case 'session.tool.input.started':
        this.endReasoning();
        if (HIDDEN_TOOLS.has(String(d.name))) {
          this.hidden.add(String(d.id));
          return;
        }
        await this.step();
        await this.announce(String(d.id), String(d.name ?? 'tool'));
        return;
      case 'session.tool.called':
        if (this.hidden.has(String(d.id))) return;
        await this.step();
        this.setInput(String(d.id), d.input, typeof d.name === 'string' ? d.name : undefined);
        await this.makeAvailable(String(d.id));
        return;
      case 'session.skill.activated': {
        const name = String(d.id ?? d.name ?? 'skill');
        const id = `skill:${name}:${this.tools.size}`;
        await this.step();
        await this.announce(id, 'skill');
        this.setInput(id, { name });
        await this.makeAvailable(id);
        await this.settleTool(id, true);
        return;
      }
      case 'session.tool.progress':
        if (this.hidden.has(String(d.id))) return;
        await this.step();
        await this.makeAvailable(String(d.id));
        await this.innerCalls(String(d.id), d.metadata?.toolCalls);
        return;
      case 'session.tool.success':
      case 'session.tool.failed': {
        const id = String(d.id);
        if (this.hidden.has(id)) return;
        await this.step();
        await this.makeAvailable(id);
        await this.innerCalls(id, d.metadata?.toolCalls);
        await this.settleTool(
          id,
          e.type === 'session.tool.success',
          errorText(d.error, 'tool failed'),
        );
        return;
      }
      case 'session.step.ended':
        this.endReasoning();
        if (typeof d.assistantMessageID === 'string') this.took.steps.add(d.assistantMessageID);
        await this.stepEnded(d);
        return;
      case 'session.step.failed':
        this.stepError = errorText(d.error, 'the model call failed');
        return;
      case 'session.renamed':
        if (typeof d.title === 'string' && d.title.trim()) {
          await this.a.store.setTitle(this.a.input.threadId, d.title.trim());
          await this.write({ kind: 'title', title: d.title.trim() });
        }
        return;
      case 'permission.asked':
        await this.onPermission(d as OpenCodePermissionRequest, false);
        return;
      case 'form.created':
        await this.onForm((d.form ?? d) as OpenCodeForm, false);
        return;
      case 'session.execution.succeeded':
        await this.end({ status: 'succeeded' });
        return;
      case 'session.execution.failed':
        await this.end({
          status: 'failed',
          error: errorText(d.error, this.stepError ?? 'the execution failed'),
        });
        return;
      case 'session.execution.interrupted':
        await this.end({ status: 'interrupted' });
        return;
      default:
        return;
    }
  }

  /** Characters taken from an assistant message's text or reasoning. */
  private count(into: Map<string, number>, messageId: unknown, n: number): void {
    if (typeof messageId !== 'string') return;
    into.set(messageId, (into.get(messageId) ?? 0) + n);
  }

  private async settleTool(id: string, ok: boolean, error = 'failed'): Promise<void> {
    const state = this.tool(id);
    if (state.settled) return;
    state.settled = true;
    this.took.settled.add(id);
    if (ok) {
      this.segment.results.push({ id, name: state.name, output: { ok: true } });
      await this.write({ kind: 'tool-output', id, output: { ok: true } });
    } else {
      this.segment.results.push({ id, name: state.name, output: { ok: false }, error });
      await this.write({ kind: 'tool-output-error', id, error });
    }
  }

  private modelId(): string {
    return this.model !== undefined
      ? `${this.model.providerID}/${this.model.id}`
      : this.a.modelLabel;
  }

  /** One model call's usage and cost, into the ledger and the run's total. */
  private async spend(
    d: Record<string, any>,
    purpose: 'chat' | 'title' | 'history_summary',
  ): Promise<{ usage: MessageUsage; cost: StepCost }> {
    const usage = usageOf(d.tokens);
    const reportedCostUsd =
      typeof d.cost === 'number' && Number.isFinite(d.cost) && d.cost >= 0 ? d.cost : undefined;
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    this.seen.cost += reportedCostUsd ?? 0;
    this.seen.input += n(d.tokens?.input);
    this.seen.output += n(d.tokens?.output);
    this.seen.reasoning += n(d.tokens?.reasoning);
    this.seen.read += n(d.tokens?.cache?.read);
    this.seen.write += n(d.tokens?.cache?.write);
    const fallback: StepCost =
      reportedCostUsd !== undefined ? { costUsd: reportedCostUsd, costSource: 'provider' } : {};
    let cost = fallback;
    if (this.a.priceStep !== undefined) {
      cost = await this.a
        .priceStep({ model: this.model, usage, reportedCostUsd })
        .catch(() => fallback);
    }
    this.spent = addUsage(this.spent, {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens ?? 0,
      cacheWriteTokens: usage.cacheWriteTokens ?? 0,
      reasoningTokens: usage.reasoningTokens ?? 0,
      costUsd: cost.costUsd ?? 0,
    });
    if (cost.costUsd !== undefined) this.priced = true;
    await this.a.store.recordUsage({
      threadId: this.a.input.threadId,
      actorRef: this.a.input.actor.id,
      modelId: this.modelId(),
      purpose,
      usage,
      ...cost,
    });
    return { usage, cost };
  }

  /** `session.usage.recorded`: a call OpenCode made besides the steps (the title, a compaction). */
  private async usageRecorded(d: Record<string, any>): Promise<void> {
    await this.spend(d, d.source === 'title' ? 'title' : 'history_summary');
  }

  private async stepEnded(d: Record<string, any>): Promise<void> {
    const { usage, cost } = await this.spend(d, 'chat');
    if (!this.stepOpen) return;
    this.stepOpen = false;
    await this.write({
      kind: 'step-finish',
      usage,
      costUsd: cost.costUsd ?? null,
      ...(this.segment.reasoningMs > 0 ? { reasoningMs: this.segment.reasoningMs } : {}),
      model: this.modelId(),
    });
  }

  /**
   * Persist what the turn produced since the last flush as one assistant message — the message a
   * call put to a person hangs on, or the turn's last one. Returns its id.
   */
  private async flush(final: boolean): Promise<string | undefined> {
    this.endReasoning();
    const s = this.segment;
    const empty = !s.text && !s.reasoning && s.calls.length === 0 && s.ui.length === 0;
    // A turn always leaves an answer behind, even an empty one, so the thread reads as answered.
    if (empty && !(final && !this.wroteMessage)) return undefined;
    this.segment = emptySegment();
    const message = await this.a.store.appendMessage({
      threadId: this.a.input.threadId,
      role: 'assistant',
      content: s.text,
      runId: this.a.runId,
      ...(final ? { usage: this.messageUsage() } : {}),
      ...(this.a.input.agentName !== undefined ? { agentName: this.a.input.agentName } : {}),
      ...(this.a.input.persona !== undefined ? { persona: this.a.input.persona } : {}),
      ...(s.reasoning ? { reasoning: s.reasoning, reasoningMs: s.reasoningMs } : {}),
      ...(s.calls.length > 0 ? { toolCalls: s.calls } : {}),
      ...(s.results.length > 0 ? { toolResults: s.results } : {}),
      ...(s.ui.length > 0 ? { ui: s.ui } : {}),
    });
    this.wroteMessage = true;
    this.messageResults.set(message.id, [...s.results]);
    return message.id;
  }

  /** The run's usage as its last message carries it: the whole run, cache tokens included. */
  private messageUsage(): MessageUsage {
    const total = this.totalUsage();
    return {
      inputTokens: total.inputTokens,
      outputTokens: total.outputTokens,
      ...(total.cacheReadTokens > 0 ? { cacheReadTokens: total.cacheReadTokens } : {}),
      ...(total.cacheWriteTokens > 0 ? { cacheWriteTokens: total.cacheWriteTokens } : {}),
      ...(total.reasoningTokens > 0 ? { reasoningTokens: total.reasoningTokens } : {}),
      ...(this.priced || (this.a.carried?.costUsd ?? 0) > 0 ? { costUsd: total.costUsd } : {}),
    };
  }

  /** A request recorded by an earlier process (a turn resumed after a restart). */
  private async alreadyRecorded(id: string): Promise<boolean> {
    return ((await this.a.store.toolCallApproval?.(id)) ?? null) !== null;
  }

  /** The persisted assistant message carrying call `id`, so its result lands on the same message. */
  private async messageOf(id: string): Promise<string | undefined> {
    const thread = await this.a.store.getThread(this.a.input.threadId);
    return thread?.messages.find((m) => m.toolCalls?.some((call) => call.id === id))?.id;
  }

  private async onPermission(req: OpenCodePermissionRequest, recovering: boolean): Promise<void> {
    if (this.asked.has(req.id)) return;
    this.asked.add(req.id);
    const { client, sessionId, input, store } = this.a;
    const action = String(req.action);
    const args = permissionArgs(req);

    if (recovering && (await this.alreadyRecorded(req.id))) {
      const state = await store.toolCallApproval?.(req.id);
      const messageId = await this.messageOf(req.id);
      this.reach({
        kind: 'ask',
        ask: {
          kind: 'approval',
          id: req.id,
          action,
          approver: state?.approver ?? 'requester',
          ...(state?.expiresAt ? { expiresAt: state.expiresAt } : {}),
          ...(messageId !== undefined ? { messageId } : {}),
        },
        ...(state?.expiresAt
          ? { timeoutMs: Math.max(0, Date.parse(state.expiresAt) - Date.now()) }
          : {}),
      });
      return;
    }

    await this.step();
    const requirement = await this.a.approvalFor(action);
    const remembered = requirement.required
      ? ((await store.rememberedApprovals?.(input.threadId)) ?? []).includes(action)
      : false;
    // No one needs to decide: the policy does not require it, or it was approved "for this
    // conversation" earlier. OpenCode asked because a rule said `ask`; the answer is yes.
    if (!requirement.required || remembered) {
      this.a.onGranted?.(action, req.id);
      await client.permission.reply({ sessionID: sessionId, requestID: req.id, decision: 'once' });
      this.segment.calls.push({ id: req.id, name: action, input: args, kind: 'action' });
      this.segment.results.push({ id: req.id, name: action, output: { approved: true } });
      await this.write({
        kind: 'tool-input-available',
        id: req.id,
        name: action,
        input: args,
        toolKind: 'action',
      });
      await this.write({
        kind: 'approval-settled',
        id: req.id,
        status: 'approved',
        approver: requirement.approver,
        decidedVia: remembered ? 'remembered' : 'policy',
        ...(remembered ? { remember: true } : {}),
      });
      await this.write({ kind: 'tool-output', id: req.id, output: { approved: true } });
      return;
    }

    const ttlMs =
      requirement.ttlMs !== undefined && Number.isFinite(requirement.ttlMs) && requirement.ttlMs > 0
        ? Math.floor(requirement.ttlMs)
        : undefined;
    const expiresAt = ttlMs !== undefined ? new Date(Date.now() + ttlMs).toISOString() : undefined;
    // An app tool's own prompt, as the loop would carry it ("Refund order #7?") — else its label or
    // name in words: the call reaches clients under OpenCode's prefixed name (`aviary_refund_order`),
    // which no tool catalog knows. A built-in (`bash`) carries none; adapters word it from its name.
    const tool = this.a.approvalPresentation?.(action);
    const confirmation =
      tool !== undefined ? resolveToolConfirmation(tool.name, args, tool.presentation) : undefined;
    this.segment.calls.push({ id: req.id, name: action, input: args, kind: 'action' });
    const messageId = (await this.flush(false)) as string;
    await store.recordToolCall({
      toolCallId: req.id,
      messageId,
      toolName: action,
      toolType: 'action',
      input: args,
      status: 'pending_approval',
      ...(confirmation !== undefined ? { confirmation } : {}),
      runId: this.a.runId,
      approver: requirement.approver,
      ...(expiresAt !== undefined ? { expiresAt } : {}),
    });
    await this.write({
      kind: 'tool-input-available',
      id: req.id,
      name: action,
      input: args,
      toolKind: 'action',
    });
    await this.write({
      kind: 'approval-requested',
      id: req.id,
      approver: requirement.approver,
      ...(confirmation !== undefined ? { confirmation } : {}),
      ...(expiresAt !== undefined ? { expiresAt } : {}),
    });
    this.reach({
      kind: 'ask',
      ask: {
        kind: 'approval',
        id: req.id,
        action,
        approver: requirement.approver,
        messageId,
        ...(expiresAt !== undefined ? { expiresAt } : {}),
      },
      ...(ttlMs !== undefined ? { timeoutMs: ttlMs } : {}),
    });
  }

  private async decided(
    ask: Extract<PendingAsk, { kind: 'approval' }>,
    reply: HumanReply,
    tell: boolean,
  ) {
    // Answers are not a decision: the runners refuse them before they get here.
    if (!isDecision(reply)) throw new OpenCodeReplyMismatchError(this.a.runId, ask.id);
    const decision: Decision = reply;
    const { client, sessionId, store } = this.a;
    const { id, action } = ask;
    const status = decision.approved ? 'approved' : decision.expired ? 'expired' : 'rejected';
    if (decision.approved) this.a.onGranted?.(action, id);
    if (tell)
      await client.permission.reply({
        sessionID: sessionId,
        requestID: id,
        decision: decision.approved ? 'once' : 'reject',
        ...(decision.approved
          ? {}
          : {
              message: decision.expired
                ? 'Nobody approved this action in time, so it was not run.'
                : `The user denied this action${decision.reason ? `: ${decision.reason}` : ''}. Do not retry it; tell the user what you would have done.`,
            }),
      });
    const result: ToolResult = decision.approved
      ? { id, name: action, output: { approved: true } }
      : {
          id,
          name: action,
          output: { rejected: true, ...(decision.reason ? { reason: decision.reason } : {}) },
          error: decision.expired ? 'approval expired' : 'rejected by the user',
          denied: true,
          ...(decision.expired ? { expired: true } : {}),
        };
    await store.updateToolCall({
      toolCallId: id,
      status: decision.approved ? 'executed' : status === 'expired' ? 'expired' : 'rejected',
      output: result.output,
      ...(result.error !== undefined ? { error: result.error } : {}),
      ...(decision.executedByRef !== undefined ? { executedByRef: decision.executedByRef } : {}),
      ...(decision.remember === true ? { remember: true } : {}),
      ...(decision.decidedVia !== undefined ? { decidedVia: decision.decidedVia } : {}),
    });
    await this.addResult(ask.messageId, result);
    await this.write({
      kind: 'approval-settled',
      id,
      status,
      approver: ask.approver,
      ...(decision.executedByRef !== undefined ? { decidedBy: decision.executedByRef } : {}),
      ...(decision.decidedVia !== undefined ? { decidedVia: decision.decidedVia } : {}),
      ...(decision.remember === true ? { remember: true } : {}),
      ...(decision.reason !== undefined ? { reason: decision.reason } : {}),
    });
    if (decision.approved)
      await this.write({ kind: 'tool-output', id, output: { approved: true } });
    else
      await this.write({
        kind: 'tool-output-denied',
        id,
        ...(decision.expired
          ? { reason: 'approval expired' }
          : decision.reason
            ? { reason: decision.reason }
            : {}),
      });
  }

  private async onForm(form: OpenCodeForm, recovering: boolean): Promise<void> {
    if (this.asked.has(form.id)) return;
    this.asked.add(form.id);
    const request = toElicitation(form.id, form);
    if (recovering && (await this.alreadyRecorded(form.id))) {
      const messageId = await this.messageOf(form.id);
      this.reach({
        kind: 'ask',
        ask: {
          kind: 'form',
          id: form.id,
          form,
          request,
          ...(messageId !== undefined ? { messageId } : {}),
        },
      });
      return;
    }
    const input = {
      ...(request.preamble !== undefined ? { preamble: request.preamble } : {}),
      questions: request.questions,
    };
    await this.step();
    this.segment.calls.push({ id: form.id, name: ASK_TOOL_NAME, input, kind: 'ask' });
    const messageId = (await this.flush(false)) as string;
    // The store knows read/action only: a question waiting on a person is what `action` +
    // `pending_approval` already mean (the loop records its own questions the same way).
    await this.a.store.recordToolCall({
      toolCallId: form.id,
      messageId,
      toolName: ASK_TOOL_NAME,
      toolType: 'action',
      input,
      status: 'pending_approval',
      runId: this.a.runId,
    });
    await this.write({ kind: 'elicitation', id: form.id, request });
    this.reach({ kind: 'ask', ask: { kind: 'form', id: form.id, form, request, messageId } });
  }

  private async answered(
    ask: Extract<PendingAsk, { kind: 'form' }>,
    reply: HumanReply,
    tell: boolean,
  ) {
    const { client, sessionId } = this.a;
    const { form, request } = ask;
    const answer: ElicitationReply = isDecision(reply) ? { answers: {}, skipped: true } : reply;
    if (!tell) {
      // The form died with the server; the new session is told the answer.
    } else if (answer.skipped === true) {
      await client.session.form.cancel({ sessionID: sessionId, formID: form.id });
    } else {
      await client.session.form.reply({
        sessionID: sessionId,
        formID: form.id,
        answer: toFormAnswer(form, answer.answers),
      });
    }
    const result = settleElicitation(request, answer);
    await this.a.store.updateToolCall({
      toolCallId: form.id,
      status: result.skipped ? 'rejected' : 'executed',
      output: result,
      ...(result.skipped ? { error: 'skipped by the user' } : {}),
      ...(answer.answeredByRef !== undefined ? { executedByRef: answer.answeredByRef } : {}),
      ...(answer.answeredVia !== undefined ? { decidedVia: answer.answeredVia } : {}),
    });
    await this.addResult(ask.messageId, { id: form.id, name: ASK_TOOL_NAME, output: result });
    await this.write({ kind: 'tool-output', id: form.id, output: result });
  }

  private async addResult(messageId: string | undefined, result: ToolResult): Promise<void> {
    if (messageId === undefined) return;
    // A message persisted by an earlier process: its results are in the store, not in this map.
    let known = this.messageResults.get(messageId);
    if (known === undefined) {
      const thread = await this.a.store.getThread(this.a.input.threadId);
      known = [...(thread?.messages.find((m) => m.id === messageId)?.toolResults ?? [])];
    }
    const results = [...known.filter((r) => r.id !== result.id), result];
    this.messageResults.set(messageId, results);
    await this.a.store.setMessageToolResults(messageId, results);
  }

  /** What the session spent since the baseline that no event of this turn reported. */
  private async unreported(): Promise<void> {
    const baseline = this.baseline;
    if (baseline === undefined) return;
    this.baseline = undefined;
    const info = await this.a.client.session
      .get?.({ sessionID: this.a.sessionId })
      .catch(() => undefined);
    const after = info?.tokens;
    if (after === undefined) return;
    const before = baseline.tokens;
    const left = (now: unknown, then: unknown, seen: number) =>
      Math.max(0, (Number(now) || 0) - (Number(then) || 0) - seen);
    const tokens = {
      input: left(after.input, before.input, this.seen.input),
      output: left(after.output, before.output, this.seen.output),
      reasoning: left(after.reasoning, before.reasoning, this.seen.reasoning),
      cache: {
        read: left(after.cache?.read, before.cache?.read, this.seen.read),
        write: left(after.cache?.write, before.cache?.write, this.seen.write),
      },
    };
    const total =
      tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write;
    if (total === 0) return;
    // Below a millionth of a cent is float noise from the subtraction, not a price.
    const cost = left(info?.cost, baseline.cost, this.seen.cost);
    await this.spend(
      { tokens, cost: cost < 1e-9 ? 0 : cost },
      this.compacted ? 'history_summary' : 'title',
    );
  }

  /**
   * The session's messages since this turn's prompt, oldest first: everything after its newest user
   * message, a nudge ({@link NUDGE}) aside. `undefined` when they cannot be read (no `message.list`, no prompt within reach); empty
   * when the newest prompt is another run's (this turn's never reached the session).
   */
  private async messagesSincePrompt(): Promise<OpenCodeMessage[] | undefined> {
    const messages = this.a.client.message;
    if (messages === undefined) return undefined;
    const since: OpenCodeMessage[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < RECOVER_PAGES; page += 1) {
      const listed = await messages.list({
        sessionID: this.a.sessionId,
        order: 'desc',
        limit: RECOVER_PAGE_SIZE,
        ...(cursor !== undefined ? { cursor } : {}),
      });
      for (const message of listed.data) {
        if (message.type === 'user') {
          const runId = message.metadata?.runId;
          // The turn began before a nudge: what it said until then is the turn's too.
          if (runId === this.a.runId && message.metadata?.[NUDGE] === true) continue;
          if (typeof runId === 'string' && runId !== this.a.runId) return [];
          return since.reverse();
        }
        since.push(message);
      }
      const next = listed.cursor?.next;
      if (typeof next !== 'string' || next.length === 0 || listed.data.length === 0) break;
      cursor = next;
    }
    return undefined;
  }

  /**
   * A turn rebuilt after a restart, or one whose event stream dropped, heard only part of what the
   * session said: the rest — read back from the session's messages since the prompt, less what an
   * earlier process already took ({@link TurnProgress}) and what this one heard — is taken now, as its
   * events would have been: text, reasoning, tool calls and results, each step's usage. A session
   * that left nothing for the turn fails it ({@link LOST_ANSWER_ERROR}) rather than reading as an
   * empty answer.
   */
  private async recover(outcome: TurnOutcome): Promise<TurnOutcome> {
    const messages = await this.messagesSincePrompt().catch((error: unknown) => {
      this.a.logger.warn(
        `run ${this.a.runId}: ${errorText(error, 'could not read the session messages')}`,
      );
      return undefined;
    });
    const before = this.a.progress;
    // A rebuilt turn heard the end of each message (from when it re-attached); one that followed the
    // session from the start, until its stream dropped, heard the beginning.
    const heardTail = this.a.resumed === true;
    const lacking = (parts: OpenCodeMessagePart[], type: 'text' | 'reasoning', id: string) => {
      const head = (type === 'text' ? before?.text : before?.reasoning)?.[id] ?? 0;
      const heard = (type === 'text' ? this.took.text : this.took.reasoning).get(id) ?? 0;
      return heardTail ? missed(parts, type, head, heard) : missed(parts, type, head + heard, 0);
    };
    const text: Piece[] = [];
    let reasoning = '';
    let lastError: string | undefined;
    for (const message of messages ?? []) {
      if (message.type !== 'assistant') continue;
      const id = message.id;
      const parts = message.content ?? [];
      text.push(...lacking(parts, 'text', id));
      reasoning += lacking(parts, 'reasoning', id)
        .map((piece) => piece.text)
        .join('');
      for (const part of parts) if (part.type === 'tool') await this.missedTool(part);
      if (message.tokens !== undefined && !before?.steps.includes(id) && !this.took.steps.has(id)) {
        this.took.steps.add(id);
        const model = message.model;
        if (typeof model?.id === 'string' && typeof model.providerID === 'string')
          this.model = { providerID: model.providerID, id: model.id };
        await this.spend({ tokens: message.tokens, cost: message.cost }, 'chat');
      }
      if (message.error?.message) lastError = message.error.message;
    }
    // A part's pieces start a paragraph, as the next part's text does live (`session.text.ended`).
    const recovered = text
      .map((piece) => piece.text)
      .join('\n\n')
      .trimStart();
    if (recovered.trim() && heardTail) {
      await this.step();
      const joint = this.segment.text && !text.at(-1)?.continues ? '\n\n' : '';
      this.segment.text = `${recovered}${joint}${this.segment.text}`;
      this.sawText = true;
      await this.write({ kind: 'text', text: recovered });
    } else if (recovered.trim()) {
      await this.step();
      const joint = this.segment.text && !text[0]?.resumes ? '\n\n' : '';
      this.segment.text = `${this.segment.text}${joint}${recovered}`;
      this.sawText = true;
      await this.write({ kind: 'text', text: `${joint}${recovered}` });
    }
    if (reasoning) {
      await this.step();
      this.segment.reasoning = heardTail
        ? `${reasoning}${this.segment.reasoning}`
        : `${this.segment.reasoning}${reasoning}`;
      await this.write({ kind: 'reasoning', text: reasoning });
    }
    if (outcome.status !== 'succeeded') return outcome;
    // The session's own record of how the execution ended, when the ending was inferred (idle).
    const idle = (messages ?? []).filter((m) => m.type === 'idle').at(-1);
    if (idle?.outcome === 'failed')
      return { status: 'failed', error: lastError ?? this.stepError ?? 'the execution failed' };
    if (idle?.outcome === 'interrupted') return { status: 'interrupted' };
    if (this.saidNothing()) return { status: 'failed', error: LOST_ANSWER_ERROR };
    return outcome;
  }

  /** Nothing of the turn, this process's or an earlier one's: no text, call, step or message. */
  private saidNothing(): boolean {
    const s = this.segment;
    const said = s.text || s.reasoning || s.calls.length > 0 || s.ui.length > 0;
    const progress = this.progress();
    const tookAny =
      Object.keys(progress.text).length > 0 ||
      progress.called.length > 0 ||
      progress.steps.length > 0;
    return !said && !this.wroteMessage && !tookAny;
  }

  /** A tool part of a message the turn did not hear: its call, its result, whichever it lacks. */
  private async missedTool(part: OpenCodeMessagePart): Promise<void> {
    const id = part.id;
    const name = part.name ?? 'tool';
    if (id === undefined || HIDDEN_TOOLS.has(name)) return;
    const state = (part.state ?? {}) as { status?: unknown; input?: unknown; error?: unknown };
    const before = this.a.progress;
    if (!before?.called.includes(id) && !this.tools.has(id)) {
      await this.step();
      this.setInput(id, state.input, name);
      await this.makeAvailable(id);
    }
    const ok = state.status === 'completed';
    if ((!ok && state.status !== 'error') || before?.settled.includes(id)) return;
    const error = errorText(state.error, 'tool failed');
    if (this.tools.has(id)) {
      await this.settleTool(id, ok, error);
      return;
    }
    // Called before the restart: its result goes on the message persisted with the call.
    this.took.settled.add(id);
    const result: ToolResult = ok
      ? { id, name, output: { ok: true } }
      : { id, name, output: { ok: false }, error };
    const messageId = await this.messageOf(id);
    if (messageId !== undefined) await this.addResult(messageId, result);
    else this.segment.results.push(result);
    await this.write(
      ok
        ? { kind: 'tool-output', id, output: { ok: true } }
        : { kind: 'tool-output-error', id, error },
    );
  }

  /** `missed`: the turn did not hear how the execution ended, so it may lack what led there. */
  private async end(ended: TurnOutcome, missed = false): Promise<void> {
    if (this.ended) return;
    this.ended = true;
    const outcome =
      this.a.resumed === true || missed
        ? await this.recover(ended).catch((error: unknown): TurnOutcome => {
            this.a.logger.warn(
              `run ${this.a.runId}: ${errorText(error, 'could not recover the turn')}`,
            );
            return ended.status === 'succeeded' && this.saidNothing()
              ? { status: 'failed', error: LOST_ANSWER_ERROR }
              : ended;
          })
        : ended;
    await this.unreported().catch((error: unknown) =>
      this.a.logger.warn(
        `run ${this.a.runId}: ${errorText(error, 'could not read the session usage')}`,
      ),
    );
    if (
      outcome.status !== 'failed' ||
      this.segment.text ||
      this.segment.calls.length > 0 ||
      this.segment.ui.length > 0
    ) {
      await this.flush(true);
    }
    if (this.stepOpen) {
      this.stepOpen = false;
      await this.write({ kind: 'step-finish' });
    }
    this.reach({ kind: 'finished', outcome });
  }
}

/**
 * A piece of a part the turn lacks. `continues`: it stops inside its part (the heard tail goes on
 * with it). `resumes`: it starts inside its part (it goes on with the heard head).
 */
interface Piece {
  text: string;
  continues: boolean;
  resumes: boolean;
}

/**
 * The `type` parts' characters a turn lacks: those after the `head` already taken and before the
 * `tail` this turn heard, one piece per part.
 */
function missed(
  parts: OpenCodeMessagePart[],
  type: 'text' | 'reasoning',
  head: number,
  tail: number,
): Piece[] {
  const texts = parts.flatMap((p) =>
    p.type === type && typeof p.text === 'string' ? [p.text] : [],
  );
  const total = texts.reduce((n, t) => n + t.length, 0);
  const end = total - tail;
  const out: Piece[] = [];
  let at = 0;
  for (const t of texts) {
    const from = Math.max(head, at);
    const to = Math.min(end, at + t.length);
    if (to > from)
      out.push({
        text: t.slice(from - at, to - at),
        continues: to < at + t.length,
        resumes: from > at,
      });
    at += t.length;
  }
  return out;
}

/** `provider/model` (the send's `model`) as a step model; `undefined` for a bare label. */
function modelOfLabel(label: string | undefined): StepModel | undefined {
  const slash = label?.indexOf('/') ?? -1;
  if (label === undefined || slash <= 0 || slash === label.length - 1) return undefined;
  return { providerID: label.slice(0, slash), id: label.slice(slash + 1) };
}

/**
 * OpenCode's token counts as the library's `MessageUsage`. OpenCode reports the uncached input in
 * `input` and the cache reads and writes beside it; the library counts the whole input side in
 * `inputTokens`, the cache counts being subsets of it.
 */
export function usageOf(tokens: any): MessageUsage {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  const read = n(tokens?.cache?.read);
  const write = n(tokens?.cache?.write);
  const reasoning = n(tokens?.reasoning);
  return {
    inputTokens: n(tokens?.input) + read + write,
    outputTokens: n(tokens?.output),
    ...(read > 0 ? { cacheReadTokens: read } : {}),
    ...(write > 0 ? { cacheWriteTokens: write } : {}),
    ...(reasoning > 0 ? { reasoningTokens: reasoning } : {}),
  };
}
