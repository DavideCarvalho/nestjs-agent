import { randomUUID } from 'node:crypto';
import {
  AGENT_CHAT_QUEUE,
  type AgentDepsFactory,
  type ChatQueueService,
} from '@dudousxd/nestjs-agent';
import {
  type Actor,
  AGENT_DEPS_FACTORY,
  AGENT_MEMORY,
  AGENT_OPTIONS,
  AGENT_PRICING_STORE,
  AGENT_SINK,
  AGENT_SKILLS,
  AGENT_STORE,
  AGENT_TOOL_REGISTRY,
  type AgentPricingStore,
  type AgentRunInput,
  type AgentStore,
  type AgentUiComponent,
  type AiToolCtx,
  type ApprovalRequirement,
  actorScope,
  agentRunContext,
  buildMemoryBlock,
  DEFAULT_MAX_FACT_CHARS,
  DefaultApprovalPolicy,
  defaultScopeResolver,
  encodeStreamEvent,
  findPersona,
  GenuiRunRecorder,
  type HumanReply,
  type MemoryConfig,
  type MessageUsage,
  ModelPriceResolver,
  memoryWriteVerdict,
  type PriceCatalogOptions,
  type PromptBuilder,
  type PromptContext,
  parseBedrockModelId,
  publishAgentRunCancelled,
  publishAgentRunFailed,
  type RememberToolInput,
  type RolesPolicy,
  RUN_ENDED_BEFORE_TOOL_CALL,
  releaseThreadRun,
  resolveMemoryDigest,
  resolveSkillCatalog,
  resolveUsageCost,
  type ScopeContext,
  type SkillsConfig,
  type StoredMessage,
  streamFailure,
  type TokenStreamSink,
  type ToolPresentation,
  type ToolRegistry,
} from '@dudousxd/nestjs-agent-core';
import { turnChannel } from '@dudousxd/nestjs-agent-core/genui';
import { Inject, Injectable, Logger, type OnApplicationShutdown, Optional } from '@nestjs/common';
import type { OpenCodeClient, OpenCodeEvent, OpenCodePermissionRule } from './client.js';
import { OpenCodeEventHub, sessionOf } from './event-hub.js';
import type {
  OpenCodeAmendment,
  OpenCodeHost,
  OpenCodeRunResult,
  OpenCodeServer,
  OpenCodeSessionRef,
  OpenCodeSessionStore,
  OpenCodeTurnComponents,
} from './host.js';
import { LOOP_SERVED_KINDS, type OpenCodeToolsTokens } from './mcp.js';
import { StepStall } from './step-stall.js';
import {
  OPENCODE_HOST,
  OPENCODE_OPTIONS,
  OPENCODE_SESSIONS,
  OPENCODE_TOOLS_TOKENS,
} from './tokens.js';
import {
  emptyUsage,
  errorText,
  type Milestone,
  NUDGE,
  OpenCodeTurn,
  type OpenCodeUsage,
  type PendingAsk,
  type StepCost,
  type StepModel,
  type TurnOutcome,
  type TurnProgress,
} from './turn.js';
import {
  cleanLimits,
  type OpenCodeStopReason,
  type OpenCodeStopResult,
  type OpenCodeTurnCounts,
  type OpenCodeTurnEndStatus,
  type OpenCodeTurnHooks,
  type OpenCodeTurnLimits,
  type OpenCodeTurnLimitsOption,
  type OpenCodeTurnStop,
  STOPPED_ERROR_CODE,
  stopErrorText,
} from './turn-limits.js';

/**
 * The module's `@AiTool`s, served to sessions over the engine's own MCP endpoint
 * (`POST <agent path>/opencode/mcp`, mounted by the engine — not `AgentMcpServerModule`).
 */
export interface OpenCodeToolsOptions {
  /**
   * The URL the OpenCode server calls that endpoint at, passed to it verbatim (no default, nothing
   * derived). It is resolved from where OpenCode runs, not from the app: e.g.
   * `http://127.0.0.1:3000/agent/opencode/mcp` on the same machine, the app's Compose service or
   * Kubernetes Service name otherwise. `/agent` is `AgentModule`'s `path`; it must reach a process
   * that mounts controllers (not `surface: 'engine'`).
   */
  url: string;
  /** The MCP server's name in OpenCode; its tools are `<server>.<tool>` / `<server>_<tool>`. Default `'aviary'`. */
  server?: string;
  /**
   * The secret the endpoint's bearer tokens are signed with — the same in every process that serves
   * the agent. Omit → a random per-process secret (one process only; a warning says so).
   */
  secret?: string;
  /**
   * How long a token OpenCode is given stays valid. A token only ever reaches a turn of its own
   * actor that is running on the session that calls, and it is re-issued on a kept session's turns
   * once it is half-way through. Default 7 days.
   */
  ttlMs?: number;
}

export interface OpenCodeEngineSettings extends OpenCodeTurnHooks {
  /** The id a run gets (e.g. a tenant prefix your durable store partitions by). Default: a random UUID. */
  runId?: (input: AgentRunInput) => string;
  /**
   * `openCodeDurable()` only: how each turn's workflow run starts — tags, search attributes, a
   * concurrency quota (`WorkflowService.start` options) — and what a refused start becomes (e.g. a
   * concurrency limit → a 429 for the person sending).
   */
  durable?: {
    start?: (
      input: AgentRunInput,
      runId: string,
    ) => Record<string, unknown> | Promise<Record<string, unknown>>;
    startError?: (error: unknown, input: AgentRunInput) => unknown;
  };
  /** How many earlier messages a NEW session is told about (a thread whose session was lost). Default 20. */
  historyMessages?: number;
  /** The instructions key the agent's own prompt is put under. Default `'aviary.system'`. */
  systemKey?: string;
  /** Serve the module's `@AiTool`s to the sessions. Omit → the session has the host's tools only. */
  tools?: OpenCodeToolsOptions;
  /** Where skills are written, relative to the session's directory. Default `'.opencode/skills'`. */
  skillsDir?: string;
  /**
   * How long `observe` waits for a milestone before failing the turn. Default 30 minutes. A turn
   * parked on a person is not observing: this bounds one stretch of OpenCode working on its own.
   */
  turnTimeoutMs?: number;
  /**
   * Bounds on each turn: model rounds, compactions, wall-clock time — fixed, or per turn. A turn that
   * passes one is stopped: its session is aborted (while the turn still owns it) and the turn ends
   * failed with `outcome.stop` (code `opencode_stopped`), or, when its answer was already settling,
   * succeeded with the answer kept and `outcome.stop` set. Omit → no bounds besides `turnTimeoutMs`.
   */
  limits?: OpenCodeTurnLimitsOption;
  /**
   * How long a step waits for `onTurnStart` before going on. The other hooks are not waited for (they
   * observe); each is still given this long before a warning is logged. Default 5 seconds; it must
   * be a positive number (anything else is refused when the module starts).
   */
  hookTimeoutMs?: number;
  /**
   * Whose figure a model call is recorded at. OpenCode prices each call itself, off its model
   * catalog (the `cost` its config declares, else models.dev's list price):
   *
   * - `'reported'` (default) — OpenCode's figure when it has one (`cost_source` `'provider'`); a call
   *   OpenCode priced at 0 (no price for the model) is estimated from the library's price instead
   *   (`priceCatalog`, the pricing store, the built-in GovCloud Bedrock table, models.dev;
   *   `cost_source` `'estimate'`).
   * - `'estimate'` — the library's price whenever it has one, OpenCode's figure otherwise. For
   *   models OpenCode prices at a list price that is not yours (Bedrock in GovCloud, a negotiated
   *   rate) when you would rather not declare `cost` in OpenCode's config.
   */
  cost?: 'reported' | 'estimate';
}

/** A thread's session, as the steps of a turn pass it along (and a durable run journals it). */
export interface SessionHandle {
  sessionId: string;
  serverKey: string;
  bootId?: string;
  directory?: string;
  /** When the turn began (epoch ms): what `limits.wallClockMs` is measured from, in any process. */
  startedAt?: number;
}

/** What the engine's MCP endpoint tells the turns about the call it is serving. */
export interface OpenCodeToolCall {
  actor: Actor;
  /** The OpenCode server the endpoint's token was issued for. */
  serverKey: string;
  /** The MCP request id, so two calls' unnamed components stay apart. */
  requestId?: string;
  /** The call's `_meta` — OpenCode names its session there (`ai.opencode/sessionID`). */
  meta: Readonly<Record<string, unknown>> | undefined;
}

/** The turn a tool call over MCP belongs to — see {@link OpenCodeTurns.callContext}. */
export interface OpenCodeCallContext {
  input: AgentRunInput;
  runId: string;
  ctx: Pick<AiToolCtx, 'threadId' | 'runId' | 'emitUi'>;
}

/**
 * A tool call the MCP endpoint admitted (the turn it belongs to found, its allow-list and an
 * action's approval checked), as it travels to wherever the tool runs: this process, or a durable
 * step on a worker ({@link OpenCodeTurns.dispatchTool}). Plain data, so it can be a run's input.
 */
export interface OpenCodeToolDispatch {
  name: string;
  args: unknown;
  /** The turn's run, and the id the call is known by in it. */
  runId: string;
  requestId: string;
  /** What the call knows of the turn: who it runs for, as which agent and persona, on what page. */
  input: Pick<
    AgentRunInput,
    'threadId' | 'actor' | 'agentName' | 'persona' | 'pageContext' | 'model' | 'uiComponents'
  >;
}

/** A tool call that was admitted but whose durable run could not be started: the tool never ran. */
export class OpenCodeToolNotStartedError extends Error {
  override readonly name = 'OpenCodeToolNotStartedError';

  constructor(tool: string, cause: unknown) {
    super(`the tool "${tool}" could not be started: ${errorText(cause, 'error')}`, { cause });
  }
}

/**
 * What the session is told of the turn's components, every turn its agent chooses: OpenCode lists the
 * tools once per session, so their descriptions cannot say it. An entry stays until it is replaced:
 * emptied once the thread moves to an agent that makes no choice.
 */
function componentsNote(
  turn: OpenCodeTurnComponents | undefined,
  known: OpenCodeSessionRef | null,
): string | undefined {
  if (turn === undefined) return known?.turn !== undefined ? '' : undefined;
  const names = turn.uiComponents;
  if (names === undefined)
    return 'On this turn you may use every UI component your tools describe.';
  if (names.length === 0) return 'On this turn no UI component is available: do not draw any.';
  return `On this turn you may use only these UI components: ${names.join(', ')}. A call that uses any other is refused, whatever a tool's description lists.`;
}

interface LiveTurn {
  turn: OpenCodeTurn;
  input: AgentRunInput;
  handle: SessionHandle;
  client: OpenCodeClient;
  stop: () => void;
}

/**
 * A turn this process executes: its counts for the limits, the stop that landed on it, and whether
 * it is observing OpenCode now (a stop only aborts then; a parked turn takes it when it observes).
 */
interface TurnWatch {
  runId: string;
  input: AgentRunInput;
  handle: SessionHandle;
  limits: OpenCodeTurnLimits;
  startedAt: number;
  steps: number;
  compactions: number;
  observing: boolean;
  /** An execution-ending event of the session arrived: the answer is settling. */
  ending: boolean;
  settled: boolean;
  stop?: OpenCodeTurnStop;
  /** The stop aborted the session (rather than landing while the answer settled). */
  aborted: boolean;
  /**
   * Parked on a person: the id of the ask the last milestone this process observed put to them,
   * until this process hands the answer back.
   */
  parkedOn?: string | undefined;
  /** The session's execution ended while parked: how this process ends the turn if it lets go. */
  parkedEnd?: 'interrupted' | 'released' | undefined;
  /** A check of the store for the parked ask is running (one at a time), and what it is asked. */
  checking: boolean;
  /** Another check was asked for while one ran: it reads once more. */
  again?: boolean;
  /** The execution ended while parked: the store is asked again over a while. */
  series?: boolean;
  /** When the store was last read for the parked ask (epoch ms, 0 before). */
  lastRead: number;
  pending?: OpenCodeTurnStop['reason'] | undefined;
  /** Follows the turn's steps for one that got stuck, when `limits.stalledStepMs` is set. */
  stall?: StepStall;
  /** How many times a stuck step was interrupted and told to go on. */
  nudges: number;
  /** A nudge interrupted the session: its `interrupted` event is not the turn's end. */
  nudging: boolean;
}

/** One action OpenCode was allowed to run in a run: an approval the MCP endpoint may spend. */
interface Grant {
  id: string;
  action: string;
}

const DEFAULT_TURN_TIMEOUT_MS = 30 * 60_000;
/** How an execution ends. `session.execution.started` opens one. */
const EXECUTION_ENDS: ReadonlySet<string> = new Set([
  'session.execution.succeeded',
  'session.execution.failed',
  'session.execution.interrupted',
]);
/** What a session whose step got stuck is prompted with. */
const GO_ON =
  'Your last answer was cut off. Go on from where it stopped. The tool calls that returned a result are done: do not repeat them.';
/** The first pause before `session.wait` is asked again after it failed; it doubles up to the max. */
const WAIT_RETRY_FIRST_MS = 250;
const WAIT_RETRY_MAX_MS = 15_000;
const DEFAULT_TOOLS_TTL_MS = 7 * 24 * 60 * 60_000;
const DEFAULT_HOOK_TIMEOUT_MS = 5_000;
/** The waits between a parked turn's rereads of its ask after its execution ended. */
const PARKED_RECHECKS_MS = [250, 1_000, 3_000, 10_000, 30_000] as const;
/** The least time between two reads of one parked turn's ask. */
const PARKED_READ_GAP_MS = 250;
/** How long what a released turn spent is kept for a settle that may follow in this process. */
const RELEASED_USAGE_MS = 10 * 60_000;

/**
 * The steps of an OpenCode turn — `begin` (thread, session, instructions), `prompt`, `observe`
 * (until a person is asked something or the execution ends), `reply`, `settle` — so an in-memory
 * runner can run them in a row and a durable one can checkpoint each. A step may run in a process
 * that did not run the one before (a durable run resumed elsewhere): the live turn is rebuilt from
 * the session, catching up on what OpenCode asked while nobody listened.
 */
@Injectable()
export class OpenCodeTurns implements OnApplicationShutdown {
  private readonly logger = new Logger('OpenCodeTurns');
  /** Genui telemetry of the UI calls OpenCode makes (its code mode calls tools over MCP, not in the loop). */
  private readonly genui = new GenuiRunRecorder();
  private readonly events = new OpenCodeEventHub();
  private readonly live = new Map<string, LiveTurn>();
  /** Actions approved per run, and the approvals the MCP endpoint already spent. */
  private readonly grants = new Map<string, Grant[]>();
  private readonly spent = new Set<string>();
  /** When the tools endpoint was last registered for a location (`server|boot|directory|actor`). */
  private readonly toolsIssued = new Map<string, number>();
  /**
   * What a turn let go of here had spent, for a settle that follows here (a cancel in this process
   * that settles after the turn was released). Dropped when the run settles here, or after
   * {@link RELEASED_USAGE_MS} when it settles elsewhere, so no run is kept for good.
   */
  private readonly releasedUsage = new Map<string, OpenCodeUsage>();

  private keepReleasedUsage(runId: string, usage: OpenCodeUsage): void {
    this.releasedUsage.set(runId, usage);
    setTimeout(() => {
      if (this.releasedUsage.get(runId) === usage) this.releasedUsage.delete(runId);
    }, RELEASED_USAGE_MS).unref?.();
  }

  /** The turns this process executes, and which turn owns each session (`server|session`). */
  private readonly watches = new Map<string, TurnWatch>();
  private readonly owners = new Map<string, string>();

  constructor(
    @Inject(OPENCODE_HOST) private readonly host: OpenCodeHost,
    @Inject(OPENCODE_SESSIONS) private readonly sessions: OpenCodeSessionStore,
    @Inject(OPENCODE_OPTIONS) private readonly settings: OpenCodeEngineSettings,
    /** Read by the MCP endpoint too (genui telemetry of the calls OpenCode makes). */
    @Inject(AGENT_STORE) readonly store: AgentStore,
    @Inject(AGENT_SINK) private readonly sink: TokenStreamSink,
    @Inject(AGENT_DEPS_FACTORY) private readonly deps: AgentDepsFactory,
    @Inject(AGENT_TOOL_REGISTRY) readonly registry: ToolRegistry,
    @Optional() @Inject(AGENT_SKILLS) private readonly skills?: SkillsConfig,
    @Optional() @Inject(AGENT_MEMORY) private readonly memory?: MemoryConfig,
    @Optional() @Inject(AGENT_CHAT_QUEUE) private readonly queue?: ChatQueueService,
    @Optional()
    @Inject(OPENCODE_TOOLS_TOKENS)
    private readonly toolsTokens?: OpenCodeToolsTokens | null,
    @Optional() @Inject(AGENT_PRICING_STORE) pricingStore?: AgentPricingStore,
    @Optional()
    @Inject(AGENT_OPTIONS)
    agentOptions?: { priceCatalog?: PriceCatalogOptions | false },
  ) {
    const hookTimeoutMs = settings.hookTimeoutMs;
    if (hookTimeoutMs !== undefined && !(Number.isFinite(hookTimeoutMs) && hookTimeoutMs > 0)) {
      throw new Error(
        `hookTimeoutMs must be a positive number of milliseconds, not ${hookTimeoutMs}`,
      );
    }
    this.prices = new ModelPriceResolver({
      pricingStore,
      catalog: agentOptions?.priceCatalog,
      log: {
        info: (message) => this.logger.log(message),
        warn: (message) => this.logger.warn(message),
      },
    });
  }

  private readonly prices: ModelPriceResolver;

  /**
   * What a model call OpenCode made cost, by the same rule the library's loop records its own steps
   * at: a reported figure wins, else an estimate off the model's price — see
   * {@link OpenCodeEngineSettings.cost}.
   */
  async priceStep(step: {
    model: StepModel | undefined;
    usage: MessageUsage;
    reportedCostUsd: number | undefined;
  }): Promise<StepCost> {
    const { model, usage, reportedCostUsd } = step;
    const tokens = usage.inputTokens + usage.outputTokens;
    const reported = reportedCostUsd !== undefined && (reportedCostUsd > 0 || tokens === 0);
    if (reported && this.settings.cost !== 'estimate') {
      return resolveUsageCost(usage, reportedCostUsd, undefined);
    }
    const price =
      model !== undefined && tokens > 0 ? await this.prices.priceFor(priceRef(model)) : undefined;
    return resolveUsageCost(usage, price === undefined ? reportedCostUsd : undefined, price);
  }

  /** The tools server's name in OpenCode. */
  get toolsServer(): string {
    return this.settings.tools?.server ?? 'aviary';
  }

  /** The app tool an OpenCode permission `action` names, and its presentation — `undefined` for a built-in. */
  presentationOf(action: string): { name: string; presentation?: ToolPresentation } | undefined {
    if (this.settings.tools === undefined) return undefined;
    const server = this.toolsServer;
    for (const prefix of [`${server}.`, `${server}_`]) {
      if (!action.startsWith(prefix)) continue;
      const spec = this.registry.spec(action.slice(prefix.length));
      if (spec !== undefined)
        return {
          name: spec.name,
          ...(spec.presentation !== undefined ? { presentation: spec.presentation } : {}),
        };
    }
    return undefined;
  }

  /** The roles policy a turn's tools are gated by (the agent's own). */
  rolesPolicyFor(input: Pick<AgentRunInput, 'agentName'>): RolesPolicy {
    return this.deps.forAgent(input.agentName).rolesPolicy;
  }

  /** The tools a turn may reach: the agent's allow-list, narrowed by its persona's. */
  allowedTools(input: Pick<AgentRunInput, 'agentName' | 'persona'>): string[] | undefined {
    const deps = this.deps.forAgent(input.agentName);
    const agent = deps.toolAllowList;
    const persona =
      input.persona !== undefined
        ? deps.personas?.find((p) => p.id === input.persona)?.allowedTools
        : undefined;
    if (agent === undefined) return persona === undefined ? undefined : [...persona];
    if (persona === undefined) return [...agent];
    return agent.filter((name) => persona.includes(name));
  }

  /**
   * Whether the tools endpoint serves `remember`: the module's tools are served and the memory
   * provider writes. Served by the engine's own endpoint only — never put in the module's shared
   * registry, where every MCP client and the `/tools` catalog would see it.
   */
  memoryWritable(): boolean {
    return this.settings.tools !== undefined && this.memory?.provider.write !== undefined;
  }

  /** `remember` for a turn: one fact, at the actor's own scope only — as the loop serves it. */
  async remember(input: RememberToolInput, turn: OpenCodeCallContext): Promise<string> {
    const memory = this.memory;
    const write = memory?.provider.write?.bind(memory.provider);
    if (memory === undefined || write === undefined) return 'Memory is read-only here.';
    const max = memory.maxFactChars ?? DEFAULT_MAX_FACT_CHARS;
    if (input.fact.length > max) return `Not recorded: a fact is at most ${max} characters.`;
    const actor = turn.input.actor;
    const scopeCtx = {
      actor,
      threadId: turn.ctx.threadId,
      ...(turn.input.agentName !== undefined ? { agentName: turn.input.agentName } : {}),
    };
    const scopes = await (memory.scopes ?? defaultScopeResolver).resolve(scopeCtx);
    const scope = actorScope(actor);
    const verdict = memoryWriteVerdict({ scope, scopes, actor, author: { kind: 'agent' } });
    if (!verdict.allowed) return `Not recorded: ${verdict.reason}`;
    await write({
      key: input.key,
      text: input.fact,
      scope,
      origin: {
        author: 'agent',
        actorRef: actor.id,
        threadId: turn.ctx.threadId,
        runId: turn.runId,
      },
      ctx: scopeCtx,
    });
    return `Recorded "${input.key}".`;
  }

  /**
   * The turn a tool call over the engine's MCP endpoint belongs to, or `undefined` when it belongs
   * to none — which the endpoint refuses: it exists only to serve turns. OpenCode names its session in
   * every call's `_meta` (`ai.opencode/sessionID`); the call is that session's running turn's, and
   * only when the endpoint's caller is the person that turn runs for, on the server the token was
   * issued for. A session this process is not following is found through OpenCode (`session.get` →
   * the thread it was created for → the thread's running turn); its components still reach the
   * stream, as a message of their own.
   */
  async callContext(call: OpenCodeToolCall): Promise<OpenCodeCallContext | undefined> {
    const sessionId = sessionOfMeta(call.meta);
    if (sessionId === undefined) return undefined;
    const scope = (runId: string) => `${runId}:${call.requestId || randomUUID()}`;
    for (const [runId, live] of this.live) {
      if (live.handle.sessionId !== sessionId) continue;
      if (live.input.actor.id !== call.actor.id || live.handle.serverKey !== call.serverKey) {
        return undefined;
      }
      return {
        input: await this.heldToComponents(runId, live.input),
        runId,
        ctx: {
          threadId: live.input.threadId,
          runId,
          emitUi: this.uiEmitterFor(live.input, runId, scope(runId)),
        },
      };
    }
    const threadId = await this.threadOfSession(call.actor, sessionId);
    if (threadId === undefined) return undefined;
    if ((await this.store.ownerOfThread(threadId)) !== call.actor.id) return undefined;
    const known = await this.sessions.get(threadId);
    if (known === null || known.sessionId !== sessionId || known.serverKey !== call.serverKey) {
      return undefined;
    }
    const runId = await this.activeRun(threadId);
    if (runId === null) return undefined;
    // Followed elsewhere: what this call knows of the run.
    const input: AgentRunInput = {
      threadId,
      actor: call.actor,
      userText: '',
      ...(known.agentName !== undefined ? { agentName: known.agentName } : {}),
      ...(known.persona !== undefined ? { persona: known.persona } : {}),
    };
    return {
      input: await this.heldToComponents(runId, input, known),
      runId,
      ctx: {
        threadId,
        runId,
        emitUi: this.uiEmitterFor(input, runId, scope(runId)),
      },
    };
  }

  /**
   * Which components `runId` may draw: what its thread's session holds for it, else the agent's
   * choice, asked now. `undefined` when the agent makes none.
   */
  private async componentsOf(
    runId: string,
    input: AgentRunInput,
    known: OpenCodeSessionRef | null,
  ): Promise<OpenCodeTurnComponents | undefined> {
    const choose = this.deps.forAgent(input.agentName).turnComponents;
    if (choose === undefined) return undefined;
    if (known?.turn?.runId === runId) return known.turn;
    const uiComponents = await choose(input);
    return { runId, ...(uiComponents !== undefined ? { uiComponents } : {}) };
  }

  /** The input a tool call of `runId` runs with: the turn's, held to the components it may draw. */
  private async heldToComponents(
    runId: string,
    input: AgentRunInput,
    known?: OpenCodeSessionRef,
  ): Promise<AgentRunInput> {
    if (this.deps.forAgent(input.agentName).turnComponents === undefined) return input;
    const session = known ?? (await this.sessions.get(input.threadId));
    const turn = await this.componentsOf(runId, input, session);
    return turn?.uiComponents === undefined ? input : { ...input, uiComponents: turn.uiComponents };
  }

  /** The thread's session, as whom its latest turn ran, and what that turn may draw. */
  private async saveSession(
    input: AgentRunInput,
    { startedAt: _clock, ...session }: SessionHandle,
    turn: OpenCodeTurnComponents | undefined,
  ): Promise<void> {
    await this.sessions.set(input.threadId, {
      ...session,
      ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
      ...(input.persona !== undefined ? { persona: input.persona } : {}),
      ...(turn !== undefined ? { turn } : {}),
    });
  }

  /**
   * A tool's `ctx.emitUi` for a call of `runId`: into the live turn when this process runs it, else
   * straight to the run's stream and a message of its own (a turn followed by another process, or a
   * tool dispatched to a worker that is not the one observing the turn).
   */
  private uiEmitterFor(input: AgentRunInput, runId: string, scope: string): AiToolCtx['emitUi'] {
    return uiEmitter(scope, async (component) => {
      const live = this.live.get(runId);
      if (live !== undefined) {
        await live.turn.pushUi(component);
        await this.uiPushed(live.input, runId, component);
        return;
      }
      const writer = await this.sink.open(runId);
      await writer.write(encodeStreamEvent({ kind: 'ui', ...component }));
      await this.store.appendMessage({
        threadId: input.threadId,
        role: 'assistant',
        content: '',
        runId,
        ui: [component],
      });
      await this.uiPushed(input, runId, component);
    });
  }

  /**
   * Runs a tool call the MCP endpoint admitted: the registry's own checks (roles, the turn's
   * allow-list, the tool's preflight) and the tool, with the turn's context, recorded as genui
   * telemetry when it is a UI tool. `emitUi` is the turn's when the caller has it; otherwise one is
   * made for the run ({@link uiEmitterFor}).
   */
  async invokeTool(call: OpenCodeToolDispatch, emitUi?: AiToolCtx['emitUi']): Promise<unknown> {
    const { input, runId, name } = call;
    const turnInput: AgentRunInput = { ...input, userText: '' };
    const allowed = this.allowedTools(input);
    const id = `mcp:${runId}:${call.requestId}`;
    const args = call.args ?? {};
    const invoke = () =>
      this.registry.invoke(
        name,
        args,
        {
          actor: input.actor,
          threadId: input.threadId,
          runId,
          requestId: id,
          emitUi: emitUi ?? this.uiEmitterFor(turnInput, runId, `${runId}:${call.requestId}`),
          ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
          ...(input.persona !== undefined ? { persona: input.persona } : {}),
          ...(input.pageContext !== undefined ? { pageContext: input.pageContext } : {}),
          ...(input.uiComponents !== undefined ? { uiComponents: input.uiComponents } : {}),
        },
        this.rolesPolicyFor(input),
        allowed !== undefined ? { allowedTools: allowed } : {},
      );
    return this.genui.track(
      {
        store: this.store,
        marker: this.registry.spec(name)?.genui,
        runId,
        threadId: input.threadId,
        actorRef: input.actor.id,
        ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
        channel: turnChannel(input.pageContext),
        modelId: input.model ?? 'opencode',
        call: { id, name, input: args },
      },
      invoke,
    );
  }

  /**
   * Where an admitted tool call runs, when not in the process that received it: set by the durable
   * runner, which runs it as a step on a worker. Unset, the endpoint runs it here
   * ({@link invokeTool}).
   */
  dispatchTool: ((call: OpenCodeToolDispatch) => Promise<unknown>) | undefined;

  /**
   * Spend one approval of `tool` in `runId` — what the MCP endpoint asks before it runs an `action`.
   * OpenCode asks the person (or the policy answers) before it calls an action tool; the endpoint
   * runs it only against an approval this engine saw granted, so a caller that skipped OpenCode's
   * permission rules (a model in code mode that read the endpoint's headers, anything else that got
   * hold of the token) cannot run an action unapproved. One approval, one call. The approval is the
   * run's own: live in this process, else read off the run's persisted calls (spent marks are kept
   * per process).
   */
  async spendApproval(
    runId: string,
    tool: string,
    input: Pick<AgentRunInput, 'threadId'>,
  ): Promise<boolean> {
    return (await this.spendApprovalId(runId, tool, input)) !== null;
  }

  /** As {@link spendApproval}, answering which approval it spent (to {@link refundApproval}). */
  async spendApprovalId(
    runId: string,
    tool: string,
    input: Pick<AgentRunInput, 'threadId'>,
  ): Promise<string | null> {
    const names = new Set([tool, `${this.toolsServer}.${tool}`, `${this.toolsServer}_${tool}`]);
    const local = (this.grants.get(runId) ?? []).find(
      (grant) => names.has(grant.action) && !this.spent.has(grant.id),
    );
    if (local !== undefined) {
      this.spent.add(local.id);
      return local.id;
    }
    const thread = await this.store.getThread(input.threadId);
    for (const message of thread?.messages ?? []) {
      if (message.runId !== runId) continue;
      for (const call of message.toolCalls ?? []) {
        if (!names.has(call.name) || this.spent.has(call.id)) continue;
        const result = message.toolResults?.find((r) => r.id === call.id);
        const approved = (result?.output as { approved?: unknown } | undefined)?.approved === true;
        if (approved) {
          this.spent.add(call.id);
          return call.id;
        }
      }
    }
    return null;
  }

  /**
   * Give back an approval {@link spendApprovalId} spent: the call it was spent for never ran (its
   * durable run could not be started), so the model may try again.
   */
  refundApproval(id: string): void {
    this.spent.delete(id);
  }

  private async activeRun(threadId: string): Promise<string | null> {
    if (this.store.activeRunForThread !== undefined) return this.store.activeRunForThread(threadId);
    return (await this.store.getThread(threadId))?.activeRunId ?? null;
  }

  private async uiPushed(input: AgentRunInput, runId: string, component: AgentUiComponent) {
    await this.host.onUi?.({ input, runId, component }).catch((error: unknown) => {
      this.logger.warn(`onUi failed: ${errorText(error, 'error')}`);
    });
  }

  /**
   * Push a component into the run an OpenCode session is serving, for the host's own trusted
   * callers (no caller check — {@link callContext} is the one for MCP requests). `false` when no run
   * is live on that session.
   */
  async pushToSession(sessionId: string, component: AgentUiComponent): Promise<boolean> {
    for (const [runId, live] of this.live) {
      if (live.handle.sessionId !== sessionId) continue;
      await live.turn.pushUi(component);
      await this.uiPushed(live.input, runId, component);
      return true;
    }
    return false;
  }

  /** The runs this process is following now (an updater drains on it). */
  liveRuns(): string[] {
    return [...this.live.keys()];
  }

  private async threadOfSession(
    actor: AiToolCtx['actor'],
    sessionId: string,
  ): Promise<string | undefined> {
    try {
      const server = await this.host.server(actor);
      const info = await server.client.session.get?.({ sessionID: sessionId });
      const threadId = info?.metadata?.threadId;
      return typeof threadId === 'string' ? threadId : undefined;
    } catch {
      return undefined;
    }
  }

  onApplicationShutdown(): void {
    // The turns this process executed end here for it; whichever process takes them over says so.
    for (const runId of [...this.watches.keys()]) this.release(runId, 'released');
    for (const live of this.live.values()) live.stop();
    this.live.clear();
    this.owners.clear();
    this.events.close();
  }

  // ---- begin ---------------------------------------------------------------------------------

  /**
   * Persist the user message (or rewind the thread for a regenerate), find or create the thread's
   * session, and refresh what the session is told this turn. Safe to run again for the same run (a
   * durable `begin` re-run after a crash): the run's user message is written once.
   */
  async begin(runId: string, input: AgentRunInput): Promise<SessionHandle> {
    // A `begin` run again in this process keeps the turn's clock.
    const startedAt = this.watches.get(runId)?.startedAt ?? Date.now();
    const { earlier, rerun } = await this.prepareThread(runId, input);
    const server = await this.host.server(input.actor);
    const known = await this.sessions.get(input.threadId);
    const reusable =
      known !== null &&
      known.serverKey === server.key &&
      known.bootId === server.bootId &&
      ((await this.host.reuse?.({ input, runId, session: known })) ?? true);
    let handle: SessionHandle;
    let created = false;
    if (known !== null && reusable) {
      handle = {
        sessionId: known.sessionId,
        serverKey: known.serverKey,
        ...(known.bootId !== undefined ? { bootId: known.bootId } : {}),
        ...(known.directory !== undefined ? { directory: known.directory } : {}),
      };
      if (input.regenerate === true) await this.revertLastExchange(server.client, handle.sessionId);
      await this.addTools(input, server, handle.directory, false);
    } else {
      handle = await this.createSession(runId, input, server, earlier);
      created = true;
    }
    const turn = await this.componentsOf(runId, input, known);
    if (
      created ||
      known?.agentName !== input.agentName ||
      known?.persona !== input.persona ||
      known?.turn?.runId !== turn?.runId
    ) {
      // The last choice stays on record until the session is told it no longer holds (below).
      await this.saveSession(input, handle, turn ?? known?.turn);
    }
    await this.host.beforePrompt?.({
      input,
      runId,
      sessionId: handle.sessionId,
      client: server.client,
      created,
    });
    await this.refreshInstructions(
      runId,
      input,
      server.client,
      handle.sessionId,
      componentsNote(turn, known),
    );
    if (turn === undefined && known?.turn !== undefined) {
      await this.saveSession(input, handle, undefined);
    }
    // The clock travels with the handle (journaled by a durable run) only when a limit reads it.
    const begun: SessionHandle =
      this.limitsFor(input).wallClockMs !== undefined ? { ...handle, startedAt } : handle;
    // A `begin` that finds its user message already written is a re-run elsewhere (a crash).
    await this.adopt(runId, input, begun, rerun, undefined, startedAt);
    return begun;
  }

  private async createSession(
    runId: string,
    input: AgentRunInput,
    server: OpenCodeServer,
    earlier: StoredMessage[],
    note?: string,
  ): Promise<SessionHandle> {
    const { client } = server;
    const context = { input, runId };
    const spec = await this.host.session(context);
    const directory = spec.location?.directory;
    const skills = await this.writeSkills(input, client, directory);
    const sessionId = (
      await client.session.create({
        ...spec,
        permissions: [
          ...(spec.permissions ?? []),
          ...this.toolRules(input),
          ...skills.map(
            (name): OpenCodePermissionRule => ({
              action: 'skill',
              resource: name,
              effect: 'allow',
            }),
          ),
        ],
        metadata: { ...(spec.metadata ?? {}), threadId: input.threadId },
      })
    ).id;
    const handle: SessionHandle = {
      sessionId,
      serverKey: server.key,
      ...(server.bootId !== undefined ? { bootId: server.bootId } : {}),
      ...(directory !== undefined ? { directory } : {}),
    };
    await this.sessions.set(input.threadId, handle satisfies OpenCodeSessionRef);
    await this.addTools(input, server, directory, true);
    await this.host.prepare?.({ ...context, sessionId, client });
    const transcript = transcriptOf(earlier, this.settings.historyMessages ?? 20);
    if (transcript || note) {
      await client.session.instructions.entry.put({
        sessionID: sessionId,
        key: 'aviary.history',
        value: [
          transcript
            ? `The conversation so far (continue it; do not repeat it):\n${transcript}`
            : '',
          note ?? '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      });
    }
    return handle;
  }

  /** The user message, as the loop persists it (or, on a regenerate, the thread rewound to it). */
  private async prepareThread(
    runId: string,
    input: AgentRunInput,
  ): Promise<{ earlier: StoredMessage[]; rerun: boolean }> {
    const thread = await this.store.getThread(input.threadId);
    const messages = thread?.messages ?? [];
    if (input.regenerate === true) {
      let lastUser = -1;
      for (let i = messages.length - 1; i >= 0; i -= 1)
        if (messages[i]?.role === 'user') {
          lastUser = i;
          break;
        }
      const firstDropped = messages[lastUser + 1];
      if (firstDropped !== undefined)
        await this.store.truncateFrom(input.threadId, firstDropped.id);
      return { earlier: messages.slice(0, Math.max(lastUser, 0)), rerun: false };
    }
    // Already written by an earlier attempt at this step (a durable `begin` re-run after a crash):
    // the run's user message is keyed by its run id, and what came before it is the history.
    const mine = messages.findIndex((m) => m.role === 'user' && m.runId === runId);
    if (mine >= 0) return { earlier: messages.slice(0, mine), rerun: true };
    await this.store.appendMessage({
      threadId: input.threadId,
      role: 'user',
      content: input.userText,
      runId,
      ...(input.persona !== undefined ? { persona: input.persona } : {}),
      ...(input.attachments !== undefined ? { attachments: input.attachments } : {}),
    });
    if (thread !== null && (thread.title === '' || thread.title === 'New chat')) {
      await this.store.setTitle(input.threadId, titleOf(input.userText));
    }
    return { earlier: messages, rerun: false };
  }

  /** Rewind the session to before its last user message, so the regenerated answer replaces it. */
  private async revertLastExchange(client: OpenCodeClient, sessionId: string): Promise<void> {
    if (client.message === undefined || client.session.revert === undefined) return;
    const page = await client.message.list({ sessionID: sessionId, order: 'desc', limit: 50 });
    const last = page.data.find((m) => m.type === 'user');
    if (last === undefined) return;
    await client.session.revert.stage({ sessionID: sessionId, messageID: last.id, files: false });
    await client.session.revert.commit({ sessionID: sessionId });
  }

  /** The agent's prompt, the memory block and the host's entries — refreshed every turn. */
  private async refreshInstructions(
    runId: string,
    input: AgentRunInput,
    client: OpenCodeClient,
    sessionId: string,
    components?: string,
  ): Promise<void> {
    const memory = await this.memoryBlock(input);
    const entries: Record<string, string> = {
      [this.settings.systemKey ?? 'aviary.system']: await this.systemPrompt(input),
      ...(memory !== undefined ? { 'aviary.memory': memory } : {}),
      ...(components !== undefined ? { 'aviary.components': components } : {}),
      ...((await this.host.instructions?.({ input, runId, sessionId })) ?? {}),
    };
    for (const [key, value] of Object.entries(entries)) {
      await client.session.instructions.entry.put({ sessionID: sessionId, key, value });
    }
  }

  /**
   * The agent's base prompt (`@Agent({ systemPrompt })` / `@SystemPrompt()`) and the contributors,
   * as the loop builds them: handed the turn's persona (`ctx.persona`) and channel, and with a
   * persona that carries a prompt of its own in place of the base, which a builder may wrap
   * (`ctx.basePrompt`).
   */
  private async systemPrompt(input: AgentRunInput): Promise<string> {
    const deps = this.deps.forAgent(input.agentName);
    const persona = findPersona(deps, input.persona);
    const ctx: PromptContext = {
      actor: input.actor,
      agentName: input.agentName ?? 'default',
      ...(input.pageContext !== undefined ? { pageContext: input.pageContext } : {}),
      ...(input.uiCapabilities !== undefined ? { uiCapabilities: input.uiCapabilities } : {}),
      channel: turnChannel(input.pageContext),
      ...(persona !== undefined ? { persona: { id: persona.id, label: persona.label } } : {}),
    };
    const resolve = async (prompt: string | PromptBuilder | undefined, at: PromptContext) =>
      typeof prompt === 'function' ? prompt(at) : prompt;
    let base = await resolve(deps.systemPrompt, ctx);
    if (persona?.systemPrompt !== undefined) {
      const wrapped = typeof persona.systemPrompt === 'function' ? base : undefined;
      base = await resolve(persona.systemPrompt, {
        ...ctx,
        ...(wrapped !== undefined ? { basePrompt: wrapped } : {}),
      });
    }
    const sections = [base];
    for (const contribute of deps.promptContributors) {
      const section = await contribute(ctx);
      if (section) sections.push(section);
    }
    return sections.filter(Boolean).join('\n\n');
  }

  private scopeContext(input: AgentRunInput): ScopeContext {
    return {
      actor: input.actor,
      threadId: input.threadId,
      ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
      ...(input.pageContext !== undefined ? { pageContext: input.pageContext } : {}),
    };
  }

  /** What is on file about the actor (`forRoot({ memory })`); writable when `remember` is served. */
  private async memoryBlock(input: AgentRunInput): Promise<string | undefined> {
    const memory = this.memory;
    if (memory === undefined) return undefined;
    const ctx = this.scopeContext(input);
    const scopes = await (memory.scopes ?? defaultScopeResolver).resolve(ctx);
    const records = await memory.provider.list({ scopes, ctx });
    const digest = resolveMemoryDigest({
      records,
      scopes,
      ...(memory.maxMemories !== undefined ? { maxMemories: memory.maxMemories } : {}),
    });
    if (digest.entries.length === 0) return undefined;
    return buildMemoryBlock({
      entries: digest.entries,
      writable: this.memoryWritable(),
      partial: digest.omitted > 0,
    });
  }

  /**
   * The module's skills (`forRoot({ skills })` / `@Skill`) as `SKILL.md` files under the session's
   * directory, where OpenCode's own `skill` tool finds them. Returns the names written.
   */
  private async writeSkills(
    input: AgentRunInput,
    client: OpenCodeClient,
    directory: string | undefined,
  ): Promise<string[]> {
    const skills = this.skills;
    if (skills === undefined || client.file === undefined || directory === undefined) return [];
    const ctx = this.scopeContext(input);
    const scopes = await (skills.scopes ?? defaultScopeResolver).resolve(ctx);
    const summaries = await skills.provider.list({ scopes, ctx });
    const { entries } = resolveSkillCatalog(summaries, scopes, skills.maxSkills);
    const dir = this.settings.skillsDir ?? '.opencode/skills';
    const written: string[] = [];
    for (const entry of entries) {
      const body = await skills.provider.load({ name: entry.name, scope: entry.scope, ctx });
      if (body === null) continue;
      const file = `---\nname: ${entry.name}\ndescription: ${JSON.stringify(entry.description)}\n---\n\n${body}\n`;
      await client.file.write({
        location: { directory },
        path: `${dir}/${entry.name}/SKILL.md`,
        payload: new TextEncoder().encode(file),
      });
      written.push(entry.name);
    }
    return written;
  }

  /**
   * Permission rules for the module's tools: the MCP server allowed as a whole (OpenCode offers a
   * server's tools only when the server itself is allowed), then each `action` tool asked — the last
   * matching rule wins, so an action still lands on an approval card. Tools outside the agent's
   * (and persona's) allow-list, and the kinds only the loop serves, are denied. The endpoint enforces
   * all of it again on every call: these rules are what OpenCode offers, not what keeps a call out.
   */
  private toolRules(input: AgentRunInput): OpenCodePermissionRule[] {
    if (this.settings.tools === undefined) return [];
    const server = this.toolsServer;
    const allow = this.allowedTools(input);
    const both = (name: string) => [`${server}.${name}`, `${server}_${name}`];
    const rules: OpenCodePermissionRule[] = [
      { action: `${server}*`, resource: '*', effect: 'allow' },
    ];
    for (const spec of this.registry.allSpecs()) {
      const offered =
        (allow === undefined || allow.includes(spec.name)) && !LOOP_SERVED_KINDS.has(spec.kind);
      if (offered && spec.kind === 'read') continue;
      const effect = offered && spec.kind === 'action' ? 'ask' : 'deny';
      for (const action of both(spec.name)) rules.push({ action, resource: '*', effect });
    }
    return rules;
  }

  /**
   * Register the tools endpoint at the session's location, with a bearer token for the turn's actor
   * on this server. On a new session always; on a kept one when this process has not registered it
   * yet or its token is half-way through its life.
   */
  private async addTools(
    input: AgentRunInput,
    server: OpenCodeServer,
    directory: string | undefined,
    fresh: boolean,
  ): Promise<void> {
    const tools = this.settings.tools;
    const tokens = this.toolsTokens;
    if (tools === undefined || tokens == null) return;
    const { client } = server;
    if (client.mcp === undefined) {
      this.logger.warn('`tools` is set but the OpenCode client cannot add MCP servers (`mcp.add`)');
      return;
    }
    const key = `${server.key}|${server.bootId ?? ''}|${directory ?? ''}|${input.actor.id}`;
    const issued = this.toolsIssued.get(key);
    const ttl = tools.ttlMs ?? DEFAULT_TOOLS_TTL_MS;
    if (!fresh && issued !== undefined && Date.now() - issued < ttl / 2) return;
    await client.mcp.add({
      server: this.toolsServer,
      ...(directory !== undefined ? { location: { directory } } : {}),
      config: {
        type: 'remote',
        url: tools.url,
        headers: { Authorization: `Bearer ${tokens.mint(input.actor, server.key)}` },
        oauth: false,
      },
    });
    this.toolsIssued.set(key, Date.now());
  }

  // ---- prompt / observe / reply --------------------------------------------------------------

  /** Start listening to the session (so nothing it says is missed), then send the user message. */
  async prompt(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    spent?: OpenCodeUsage,
  ): Promise<void> {
    await this.adopt(runId, input, handle, true);
    const live = await this.ensureLive(runId, input, handle, false, spent);
    try {
      const prompt = (await this.host.promptFor?.({
        input,
        runId,
        sessionId: handle.sessionId,
      })) ?? {
        text: input.userText,
        ...(input.attachments?.length && this.host.files
          ? { files: await this.host.files({ input, runId }) }
          : {}),
      };
      live.turn.setBaseline(await this.sessionUsage(live.client, handle.sessionId));
      await live.client.session.prompt({
        sessionID: handle.sessionId,
        text: prompt.text,
        ...(prompt.files?.length ? { files: prompt.files } : {}),
        // Marks the prompt as this run's: a turn resumed after a restart reads what came after it.
        metadata: { runId },
      });
    } catch (error) {
      live.turn.fail(`OpenCode refused the message: ${(error as Error).message}`);
    }
  }

  /**
   * Wait for the turn's next milestone. In a process that was not following the turn (a resumed
   * durable run), the turn is rebuilt and first catches up on requests OpenCode raised meanwhile;
   * `session.wait` is the safety net for a terminal event that was missed.
   *
   * `spent` is what the run spent before (the sum of the `usage` of its earlier milestones): a turn
   * rebuilt here starts from it, so the answer it persists carries the whole run's usage.
   * `progress` is what the turn took before (its last `ask` milestone's): a turn rebuilt here reads
   * back from the session's messages, when the execution ends, what nobody heard after that.
   */
  async observe(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    spent?: OpenCodeUsage,
    progress?: TurnProgress,
  ): Promise<Milestone> {
    const watch = await this.adopt(runId, input, handle, true, progress?.counts);
    const live = await this.ensureLive(runId, input, handle, true, spent, progress);
    watch.parkedOn = undefined;
    watch.parkedEnd = undefined;
    watch.series = false;
    watch.observing = true;
    const wall = this.watchClock(watch);
    try {
      // A stop that came while the turn was parked lands now.
      if (watch.pending !== undefined) await this.requestStop(runId, watch.pending);
      const milestone = this.marked(watch, await this.observeLive(runId, input, handle, live));
      if (milestone.kind === 'ask') watch.parkedOn = milestone.ask.id;
      return milestone;
    } finally {
      watch.observing = false;
      watch.stall?.cancel();
      wall?.();
    }
  }

  private async observeLive(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    live: LiveTurn,
  ): Promise<Milestone> {
    const { turn, client } = live;
    if (turn.hasMilestone()) return this.reached(runId, input, handle, await turn.next());
    // Set once this observation has its milestone: the safety nets below only act while it waits.
    let done = false;
    const next = turn.next().then((milestone) => {
      done = true;
      return milestone;
    });
    // Only while this process still follows the turn. One let go (released on shutdown, taken over,
    // cancelled) never ends here: its step stays pending, and whoever takes the run over resumes the
    // session and reads its answer back.
    const waiting = () => !done && !turn.finished && this.live.get(runId) === live;
    const timeoutMs = this.settings.turnTimeoutMs ?? DEFAULT_TURN_TIMEOUT_MS;
    const timer = setTimeout(() => {
      if (waiting()) turn.fail('Timed out waiting for OpenCode.');
    }, timeoutMs);
    timer.unref?.();
    if (client.session.wait !== undefined) {
      void this.untilOver(runId, client, handle.sessionId, waiting)
        .then(async () => {
          if (!waiting()) return;
          await turn.catchUp().catch(() => undefined);
          // Let a milestone the catch-up reached settle this observation first.
          await new Promise((resolve) => setImmediate(resolve));
          // Idle with nothing open: the execution ended while its last events were lost. What the
          // session said is read back from its messages.
          if (waiting()) turn.endMissed();
        })
        .catch(() => undefined);
    }
    try {
      return await this.reached(runId, input, handle, await next);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Resolves once the session has been idle for a moment, and not because a nudge interrupted it. */
  private async untilOver(
    runId: string,
    client: OpenCodeClient,
    sessionId: string,
    waiting: () => boolean,
  ): Promise<void> {
    const nudges = () => this.watches.get(runId)?.nudges;
    let before: number | undefined;
    do {
      before = nudges();
      await this.untilIdle(client, sessionId, waiting);
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    } while (waiting() && nudges() !== before);
  }

  /**
   * Resolves once the session is idle, asking again while `waiting` holds when a wait fails: the
   * request stays open for the whole execution, so a client timeout, a proxy that drops a long
   * request or a server restart ends it early, and the safety net it arms must not go with it.
   */
  private async untilIdle(
    client: OpenCodeClient,
    sessionId: string,
    waiting: () => boolean,
  ): Promise<void> {
    const wait = client.session.wait;
    if (wait === undefined) return;
    let delayMs = WAIT_RETRY_FIRST_MS;
    while (waiting()) {
      try {
        await wait.call(client.session, { sessionID: sessionId });
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        delayMs = Math.min(delayMs * 2, WAIT_RETRY_MAX_MS);
      }
    }
  }

  /**
   * Hand a person's answer back to OpenCode. When the server restarted while the turn waited, the
   * request is gone with it: a new session is opened, told what the person decided, and prompted
   * to go on.
   */
  async reply(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    ask: PendingAsk,
    reply: HumanReply,
    spent?: OpenCodeUsage,
    progress?: TurnProgress,
  ): Promise<SessionHandle> {
    const watch = await this.adopt(runId, input, handle, true, progress?.counts);
    watch.parkedOn = undefined;
    watch.parkedEnd = undefined;
    watch.series = false;
    // A turn being stopped runs nothing more: what it waited for is refused, whatever was answered.
    const stopping = watch.pending !== undefined || watch.stop !== undefined;
    const answer = stopping ? refusalOf(ask) : reply;
    const server = await this.host.server(input.actor);
    if (server.key !== handle.serverKey || server.bootId !== handle.bootId) {
      if (stopping) return this.stopAfterRestart(watch, runId, input, handle, ask, answer, spent);
      return this.continueAfterRestart(runId, input, server, ask, answer, spent, handle.startedAt);
    }
    const live = await this.ensureLive(runId, input, handle, false, spent, progress);
    await live.turn.decide(ask, answer);
    return handle;
  }

  /**
   * A stopping turn whose OpenCode server restarted while it waited: there is no session left to
   * abort, and none is opened or prompted. The ask is settled as refused and the turn ends stopped.
   */
  private async stopAfterRestart(
    watch: TurnWatch,
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    ask: PendingAsk,
    answer: HumanReply,
    spent: OpenCodeUsage | undefined,
  ): Promise<SessionHandle> {
    const live = await this.ensureLive(runId, input, handle, false, spent);
    await live.turn.decide(ask, answer, { tellOpenCode: false });
    const reason = watch.pending ?? watch.stop?.reason ?? 'stopped';
    if (watch.stop === undefined) {
      const stop: OpenCodeTurnStop = { reason, counts: this.counts(watch) };
      watch.stop = stop;
      this.hook('onStop', { turnId: runId, reason, counts: stop.counts });
    }
    watch.aborted = true;
    watch.pending = undefined;
    // What the old session would have said, had it been there to abort.
    live.turn.handle({
      type: 'session.execution.interrupted',
      data: { sessionID: handle.sessionId },
    });
    return handle;
  }

  private async continueAfterRestart(
    runId: string,
    input: AgentRunInput,
    server: OpenCodeServer,
    ask: PendingAsk,
    reply: HumanReply,
    spent: OpenCodeUsage | undefined,
    startedAt: number | undefined,
  ): Promise<SessionHandle> {
    const approved = 'approved' in reply && reply.approved === true;
    const note =
      ask.kind === 'approval'
        ? approved
          ? `The user approved the action ${ask.action} you asked permission for. Continue the task.`
          : `The user did not approve the action ${ask.action}. Continue without it and explain.`
        : `The user answered your question: ${JSON.stringify('answers' in reply ? reply.answers : {})}. Continue.`;
    const thread = await this.store.getThread(input.threadId);
    const turn = await this.componentsOf(runId, input, await this.sessions.get(input.threadId));
    const created = await this.createSession(runId, input, server, thread?.messages ?? [], note);
    const handle: SessionHandle = { ...created, ...(startedAt !== undefined ? { startedAt } : {}) };
    await this.saveSession(input, handle, turn);
    await this.refreshInstructions(
      runId,
      input,
      server.client,
      handle.sessionId,
      componentsNote(turn, null),
    );
    this.drop(runId);
    const live = await this.ensureLive(runId, input, handle, false, spent);
    // The old request's card settles as decided; OpenCode is told in the note.
    await live.turn.decide(ask, reply, { tellOpenCode: false });
    live.turn.setBaseline(await this.sessionUsage(live.client, handle.sessionId));
    await live.client.session.prompt({
      sessionID: handle.sessionId,
      text: note,
      metadata: { runId },
    });
    return handle;
  }

  /** What a session spent so far (`session.get`), or nothing when OpenCode does not say. */
  private async sessionUsage(client: OpenCodeClient, sessionId: string) {
    try {
      return await client.session.get?.({ sessionID: sessionId });
    } catch {
      return undefined;
    }
  }

  /** Interrupt the thread's session (cancel). */
  async interrupt(input: AgentRunInput): Promise<void> {
    const known = await this.sessions.get(input.threadId);
    if (known === null) return;
    const server = await this.host.server(input.actor);
    if (server.key !== known.serverKey || server.bootId !== known.bootId) return;
    await server.client.session.interrupt({ sessionID: known.sessionId });
  }

  private async ensureLive(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    catchUp: boolean,
    spent?: OpenCodeUsage,
    progress?: TurnProgress,
  ): Promise<LiveTurn> {
    const current = this.live.get(runId);
    if (current !== undefined && current.handle.sessionId === handle.sessionId) return current;
    // Nobody here followed the session while it ran: what it said meanwhile is read back at the end.
    const resumed = catchUp && current === undefined;
    current?.stop();
    const server = await this.host.server(input.actor);
    const deps = this.deps.forAgent(input.agentName);
    const policy = deps.approvalPolicy ?? new DefaultApprovalPolicy();
    const writer = await this.sink.open(input.sinkRunId ?? runId);
    const turn = new OpenCodeTurn({
      runId,
      input,
      client: server.client,
      sessionId: handle.sessionId,
      writer,
      store: this.store,
      approvalFor: async (action): Promise<ApprovalRequirement> =>
        policy.requirementFor({ name: action, kind: 'action' }, input.actor, {
          threadId: input.threadId,
          runId,
          ...(input.agentName !== undefined ? { agentName: input.agentName } : {}),
        }),
      // An app tool reaches OpenCode as `<server>.<name>` / `<server>_<name>`: its own presentation
      // words the approval card. OpenCode's built-ins (`bash`, `edit`) have none.
      approvalPresentation: (action) => this.presentationOf(action),
      modelLabel: input.model ?? 'opencode',
      priceStep: (step) => this.priceStep(step),
      ...(spent !== undefined ? { carried: spent } : {}),
      ...(progress !== undefined ? { progress } : {}),
      resumed,
      logger: this.logger,
      onGranted: (action, id) => {
        const grants = this.grants.get(runId) ?? [];
        grants.push({ action, id });
        this.grants.set(runId, grants);
      },
    });
    const sessionId = handle.sessionId;
    const stop = await this.events.listen(server.key, server.client, sessionId, (event) => {
      if (this.endedByNudge(runId, sessionId, event)) return;
      turn.handle(event);
      this.sawEvent(runId, sessionId, event);
    });
    const live: LiveTurn = { turn, input, handle, client: server.client, stop };
    this.live.set(runId, live);
    // The session is this turn's now: a late stop of the turn before it can no longer abort it.
    this.owners.set(ownerKey(handle), runId);
    const watch = this.watches.get(runId);
    if (watch !== undefined && watch.handle.sessionId !== sessionId) {
      watch.handle = { ...handle, startedAt: watch.startedAt };
      watch.ending = false;
    }
    if (resumed) await turn.catchUp().catch(() => undefined);
    return live;
  }

  /** Stop following a run in this process. */
  drop(runId: string): void {
    this.live.get(runId)?.stop();
    this.live.delete(runId);
  }

  /**
   * Stop following a run and drop the approvals it was granted: it is over. Returns the turn this
   * process executed, now settled (no stop reaches it any more), for its `onTurnEnd`.
   */
  private forget(runId: string): TurnWatch | undefined {
    this.drop(runId);
    this.releasedUsage.delete(runId);
    for (const grant of this.grants.get(runId) ?? []) this.spent.delete(grant.id);
    this.grants.delete(runId);
    const watch = this.watches.get(runId);
    if (watch === undefined) return undefined;
    watch.settled = true;
    this.watches.delete(runId);
    for (const [key, owner] of this.owners) if (owner === runId) this.owners.delete(key);
    return watch;
  }

  /**
   * A run that ended without settling here (cancelled while this process executed it; whoever
   * cancelled settled it): stop following it, and end the turn this process executed.
   */
  async abandon(runId: string): Promise<void> {
    const watch = this.forget(runId);
    if (watch !== undefined) this.ended(watch, 'interrupted', undefined);
  }

  /**
   * Let go of a turn this process executed without settling it here: it was cancelled while parked
   * (its session ended under it, `interrupted`), another worker took it over, or this process shuts
   * down (`released`). The per-turn state goes, `onTurnEnd` fires once, and a later stop of the turn
   * here is ignored. Nothing settles the run here afterwards: whoever answered or cancelled it does.
   */
  private release(runId: string, status: 'interrupted' | 'released'): void {
    const watch = this.watches.get(runId);
    if (watch === undefined) return;
    // A cancel in this process settles the run after letting it go here: keep what it spent.
    const seen = this.live.get(runId)?.turn.totalUsage();
    if (seen !== undefined) this.keepReleasedUsage(runId, seen);
    this.drop(runId);
    watch.settled = true;
    this.watches.delete(runId);
    for (const [key, owner] of this.owners) if (owner === runId) this.owners.delete(key);
    this.ended(watch, status, undefined);
  }

  // ---- settle --------------------------------------------------------------------------------

  /** A person was asked something: tell the host (cards in other channels, wake-ups). */
  private async reached(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    milestone: Milestone,
  ): Promise<Milestone> {
    if (milestone.kind === 'ask' && this.host.onAsk !== undefined) {
      await this.host
        .onAsk({ input, runId, sessionId: handle.sessionId, ask: milestone.ask })
        .catch((error: unknown) => this.logger.warn(`onAsk failed: ${errorText(error, 'error')}`));
    }
    return milestone;
  }

  /**
   * What the run produced, as the host's settle hooks see it. `usage` is what the run spent — the
   * runner's sum of its milestones' usage, which a resumed run reads back from its journal — else
   * what the turn this process follows saw.
   */
  private async runResult(
    runId: string,
    input: AgentRunInput,
    outcome: TurnOutcome,
    durationMs: number,
    usage: OpenCodeUsage,
  ): Promise<OpenCodeRunResult> {
    const thread = await this.store.getThread(input.threadId);
    const messages = (thread?.messages ?? []).filter(
      (m) => m.role === 'assistant' && m.runId === runId,
    );
    return {
      runId,
      input,
      outcome,
      text: messages
        .map((m) => m.content)
        .filter(Boolean)
        .join('\n\n'),
      messages,
      usage,
      durationMs,
    };
  }

  /**
   * The host's last word on the answer before the stream ends: components to append (a guardrail
   * notice), or, for a failed run, the error the person reads instead of OpenCode's.
   */
  private async amend(
    writer: { write(chunk: Uint8Array): void | Promise<void> },
    result: OpenCodeRunResult,
  ) {
    if (this.host.beforeSettle === undefined) return {};
    let amendment: OpenCodeAmendment = {};
    try {
      amendment = (await this.host.beforeSettle(result)) ?? {};
    } catch (error) {
      this.logger.warn(`beforeSettle failed: ${errorText(error, 'error')}`);
    }
    const ui = amendment.ui ?? [];
    const last = result.messages.at(-1);
    if (ui.length > 0) {
      for (const component of ui)
        await writer.write(encodeStreamEvent({ kind: 'ui', ...component }));
      if (last !== undefined) await this.store.setMessageUi?.(last.id, [...(last.ui ?? []), ...ui]);
    }
    return amendment;
  }

  /** Delivery, telemetry, spend: after the run settled. Errors are the host's, never the run's. */
  private async settled(result: OpenCodeRunResult): Promise<void> {
    try {
      await this.host.onSettled?.(result);
    } catch (error) {
      this.logger.warn(`onSettled failed: ${errorText(error, 'error')}`);
    }
  }

  /**
   * What the run spent: the runner's sum of its milestones, or what the turn this process follows
   * saw (which starts from that sum) when it saw more — a run that failed or was cancelled between
   * two milestones.
   */
  private spentBy(runId: string, spent: OpenCodeUsage | undefined): OpenCodeUsage {
    const seen = this.live.get(runId)?.turn.totalUsage() ?? this.releasedUsage.get(runId);
    if (spent === undefined) return seen ?? emptyUsage();
    if (seen === undefined) return spent;
    const tokens = (u: OpenCodeUsage) => u.inputTokens + u.outputTokens;
    return tokens(seen) > tokens(spent) ? seen : spent;
  }

  /**
   * End the run's stream and bookkeeping for how its execution ended. `spent` is what the run spent
   * (the sum of its milestones' `usage`); omit → what the turn this process follows saw.
   */
  async settle(
    runId: string,
    input: AgentRunInput,
    ended: TurnOutcome,
    durationMs: number,
    spent?: OpenCodeUsage,
  ): Promise<TurnOutcome> {
    const outcome = this.withStop(ended, this.watches.get(runId));
    if (outcome.status === 'failed') {
      return this.settleFailed(runId, input, outcome.error, durationMs, spent, outcome.stop);
    }
    const usage = this.spentBy(runId, spent);
    const watch = this.forget(runId);
    const writer = await this.sink.open(runId);
    const result = await this.runResult(runId, input, outcome, durationMs, usage);
    await this.amend(writer, result);
    if (outcome.status === 'interrupted') {
      this.logger.log(`agent run ${runId} cancelled`);
      await Promise.resolve(
        this.store.failUnsettledToolCalls?.(runId, RUN_ENDED_BEFORE_TOOL_CALL),
      ).catch(() => 0);
      await this.handoff(writer, input, runId, 'cancelled');
      await releaseThreadRun(this.store, input.threadId, runId);
      await writer.write(encodeStreamEvent({ kind: 'cancelled' }));
      await writer.end();
      publishAgentRunCancelled({
        runId,
        threadId: input.threadId,
        durationMs,
        context: agentRunContext(input),
      });
      await this.store.recordRunEnd?.({ runId, status: 'cancelled', durationMs });
    } else {
      await this.handoff(writer, input, runId, 'completed');
      await releaseThreadRun(this.store, input.threadId, runId);
      await writer.end();
      await this.store.recordRunEnd?.({ runId, status: 'completed', durationMs });
    }
    await this.settled(result);
    if (watch !== undefined)
      this.ended(watch, outcome.status, outcome.status === 'succeeded' ? outcome.stop : undefined);
    return outcome;
  }

  async settleFailed(
    runId: string,
    input: AgentRunInput,
    error: string,
    durationMs = 0,
    spent?: OpenCodeUsage,
    stop?: OpenCodeTurnStop,
  ): Promise<TurnOutcome> {
    const usage = this.spentBy(runId, spent);
    const watch = this.forget(runId);
    // A stop that landed on the turn: on its outcome, its run row's code and `onTurnEnd` alike.
    const stopped = stop ?? watch?.stop;
    const writer = await this.sink.open(runId);
    const result = await this.runResult(
      runId,
      input,
      { status: 'failed', error, ...(stopped !== undefined ? { stop: stopped } : {}) },
      durationMs,
      usage,
    );
    const worded = (await this.amend(writer, result)).error;
    // The host's wording is for the person and shown as is. OpenCode's own error follows the
    // library's rule for a provider's: logged and on the run row everywhere, on the stream only
    // outside production (or with `exposeStreamErrorDetails(true)`). A stop's text is the engine's own.
    const message =
      worded ?? (stopped !== undefined ? error : streamFailure(new Error(error)).message);
    const code = stopped !== undefined ? STOPPED_ERROR_CODE : 'opencode_failed';
    if (stopped !== undefined) this.logger.log(`agent run ${runId} stopped: ${stopped.reason}`);
    else this.logger.error(`agent run ${runId} failed: ${error}`);
    publishAgentRunFailed({
      runId,
      threadId: input.threadId,
      code,
      message: error,
      durationMs,
      context: agentRunContext(input),
    });
    await this.store.recordRunEnd?.({
      runId,
      status: 'failed',
      durationMs,
      errorCode: code,
      errorMessage: error,
    });
    await Promise.resolve(
      this.store.failUnsettledToolCalls?.(runId, RUN_ENDED_BEFORE_TOOL_CALL),
    ).catch(() => 0);
    await this.handoff(writer, input, runId, 'failed', error);
    await releaseThreadRun(this.store, input.threadId, runId);
    await writer.fail({ code, message });
    await this.settled({
      ...result,
      outcome: {
        status: 'failed',
        error: worded ?? error,
        ...(stopped !== undefined ? { stop: stopped } : {}),
      },
    });
    if (watch !== undefined) this.ended(watch, 'failed', stopped);
    return { status: 'failed', error, ...(stopped !== undefined ? { stop: stopped } : {}) };
  }

  // ---- limits, stops and the turn's lifecycle -------------------------------------------------

  /**
   * Stop a turn's own work: abort its session so OpenCode starts no new round, only while the turn
   * still owns the session (a thread's session is reused by its next turn) — checked immediately
   * before the abort. Acts in the process executing the turn; see {@link OpenCodeStopResult}. The
   * turn ends failed with `outcome.stop` (code `opencode_stopped`), and `onStop` is called.
   */
  stopTurn(turnId: string, reason: OpenCodeTurnStop['reason']): Promise<OpenCodeStopResult> {
    return this.requestStop(turnId, reason);
  }

  /** The turn this process executes, made known here on its first step in this process. */
  private async adopt(
    runId: string,
    input: AgentRunInput,
    handle: SessionHandle,
    resumed: boolean,
    counts?: TurnProgress['counts'],
    startedAt?: number,
  ): Promise<TurnWatch> {
    const known = this.watches.get(runId);
    if (known !== undefined) return known;
    const watch: TurnWatch = {
      runId,
      input,
      handle,
      limits: this.limitsFor(input),
      startedAt: handle.startedAt ?? startedAt ?? Date.now(),
      steps: counts?.steps ?? 0,
      compactions: counts?.compactions ?? 0,
      observing: false,
      ending: false,
      settled: false,
      aborted: false,
      checking: false,
      lastRead: 0,
      nudges: 0,
      nudging: false,
    };
    const { stalledStepMs } = watch.limits;
    if (stalledStepMs !== undefined)
      watch.stall = new StepStall(stalledStepMs, () => void this.stalled(watch));
    this.watches.set(runId, watch);
    // The one hook a step waits for (state the app keeps for the turn is there before it runs), and
    // for no longer than `hookTimeoutMs`.
    await this.hook('onTurnStart', {
      turnId: runId,
      threadId: input.threadId,
      sessionId: handle.sessionId,
      resumed,
    });
    return watch;
  }

  private limitsFor(input: AgentRunInput): OpenCodeTurnLimits {
    const limits = this.settings.limits;
    return cleanLimits(typeof limits === 'function' ? limits(input) : limits);
  }

  /**
   * One event of the turn's session: counted for the limits, and told to `onTurnEvent`. While the
   * turn is parked on a person here, it may also say the turn went on without this process
   * ({@link wentOnElsewhere}).
   */
  private sawEvent(runId: string, sessionId: string, event: OpenCodeEvent): void {
    if (sessionOf(event) !== sessionId) return;
    const watch = this.watches.get(runId);
    if (watch === undefined || watch.settled || watch.handle.sessionId !== sessionId) return;
    if (watch.parkedOn !== undefined && this.wentOnElsewhere(watch, event)) return;
    watch.stall?.saw(event);
    let reached: OpenCodeStopReason | undefined;
    if (EXECUTION_ENDS.has(event.type)) watch.ending = true;
    else if (event.type === 'session.execution.started') watch.ending = false;
    else if (event.type === 'session.step.started') {
      watch.steps += 1;
      if (passed(watch.steps, watch.limits.steps)) reached = 'steps';
    } else if (event.type === 'session.compaction.started') {
      watch.compactions += 1;
      if (passed(watch.compactions, watch.limits.compactions)) reached = 'compactions';
    }
    // Counted first, so a stop the hook asks for sees where the turn stands.
    this.hook('onTurnEvent', { turnId: runId, type: event.type, sessionId });
    if (reached !== undefined) void this.limitStop(runId, reached);
  }

  /**
   * Whether a turn parked here went on without this process, which then lets it go. While a tool of
   * the step waits on a person, OpenCode keeps running the step's other tools, so their events say
   * nothing. What does: a new round (`session.step.started`, which cannot begin while the step
   * waits), or the store showing the parked ask decided by someone else (another worker answered
   * it, or a cancel elsewhere settled it) — this process clears the park before it answers. When
   * the session's execution ends while parked, the store is asked again for a while, as a cancel
   * elsewhere settles the ask just after it interrupted the session; with the ask still open, the
   * turn stays here for its answer.
   */
  private wentOnElsewhere(watch: TurnWatch, event: OpenCodeEvent): boolean {
    if (event.type === 'session.step.started') {
      this.release(watch.runId, 'released');
      return true;
    }
    const ended = EXECUTION_ENDS.has(event.type);
    if (ended)
      watch.parkedEnd = event.type === 'session.execution.interrupted' ? 'interrupted' : 'released';
    this.checkParked(watch, ended);
    return false;
  }

  /**
   * Ask the store whether the parked ask was decided elsewhere, and let the turn go when it was —
   * one read at a time, at most one every {@link PARKED_READ_GAP_MS}. `series`: the session's
   * execution ended, so the store is asked again over {@link parkedRechecksMs}. An execution that
   * was interrupted under a parked turn means a cancel elsewhere: when the store cannot say (it has
   * no `toolCallApproval`, the read fails, the ask is not on file) past the first recheck, or the
   * rechecks run out with the ask still open, the turn is let go as `interrupted` anyway.
   */
  private checkParked(watch: TurnWatch, series: boolean): void {
    if (series) watch.series = true;
    if (watch.checking) {
      watch.again = true;
      return;
    }
    watch.checking = true;
    void this.runParkedChecks(watch);
  }

  /**
   * The checks of {@link checkParked}. `checking` is cleared in the same step the loop returns in,
   * so a check asked for afterwards starts a new loop; one asked for while it ran (`again`) but not
   * read because the loop returned starts one too.
   */
  private async runParkedChecks(watch: TurnWatch): Promise<void> {
    try {
      await this.parkedChecks(watch);
    } finally {
      watch.checking = false;
      if (watch.again && !watch.settled && watch.parkedOn !== undefined) {
        watch.checking = true;
        void this.runParkedChecks(watch);
      }
    }
  }

  private async parkedChecks(watch: TurnWatch): Promise<void> {
    const ask = watch.parkedOn;
    const gone = () => watch.settled || ask === undefined || watch.parkedOn !== ask;
    let step = 0;
    for (;;) {
      watch.again = false;
      const wait = watch.lastRead + PARKED_READ_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      if (gone()) return;
      const answer = await this.parkedAsk(ask as string);
      watch.lastRead = Date.now();
      if (gone()) return;
      if (answer === 'decided') {
        this.release(watch.runId, watch.parkedEnd ?? 'released');
        return;
      }
      if (watch.series) {
        const cancelled = watch.parkedEnd === 'interrupted';
        if (cancelled && answer === 'unknown' && step > 0) {
          this.release(watch.runId, 'interrupted');
          return;
        }
        const gap = this.parkedRechecksMs[step];
        step += 1;
        if (gap === undefined) {
          if (cancelled) this.release(watch.runId, 'interrupted');
          return;
        }
        await sleep(gap);
        continue;
      }
      if (!watch.again) return;
    }
  }

  /** What the store says of an ask: decided, still open, or nothing it can tell. */
  private async parkedAsk(id: string): Promise<'decided' | 'open' | 'unknown'> {
    if (this.store.toolCallApproval === undefined) return 'unknown';
    try {
      const state = await this.store.toolCallApproval(id);
      if (state == null) return 'unknown';
      return state.status === 'pending_approval' ? 'open' : 'decided';
    } catch {
      return 'unknown';
    }
  }

  /**
   * The waits between the store's rereads of a parked ask after its execution ended (cumulative
   * 0.25, 1.25, 4.25, 14.25 and 44.25 seconds after the first). Overridden by tests only.
   *
   * @internal
   */
  parkedRechecksMs: readonly number[] = PARKED_RECHECKS_MS;

  /** The first step of a turn that gets stuck is told to go on; the second stops the turn. */
  private async stalled(watch: TurnWatch): Promise<void> {
    const { runId } = watch;
    const live = this.live.get(runId);
    if (!watch.observing || live === undefined) return;
    if (watch.nudges > 0) {
      await this.limitStop(runId, 'stalled');
      return;
    }
    // Another run may hold the thread by now, and its session with it.
    const active = await this.activeRun(watch.input.threadId).catch(() => undefined);
    const over = () =>
      watch.settled || watch.stop !== undefined || watch.ending || live.turn.finished;
    if (active === undefined || (active !== null && active !== runId) || over()) return;
    if (this.live.get(runId) !== live || this.owners.get(ownerKey(watch.handle)) !== runId) return;
    watch.nudges += 1;
    watch.nudging = true;
    this.logger.warn(`run ${runId}: its step got stuck; interrupting it and going on`);
    const sessionID = watch.handle.sessionId;
    try {
      await live.client.session.interrupt({ sessionID });
      if (over()) return;
      await live.client.session.prompt({
        sessionID,
        text: GO_ON,
        metadata: { runId, [NUDGE]: true },
      });
    } catch (error) {
      live.turn.fail(`OpenCode got stuck and did not go on: ${errorText(error, 'error')}`);
    }
  }

  /** Whether `event` is the end of the execution a nudge interrupted, which the turn outlives. */
  private endedByNudge(runId: string, sessionId: string, event: OpenCodeEvent): boolean {
    const watch = this.watches.get(runId);
    if (watch === undefined || !watch.nudging || sessionOf(event) !== sessionId) return false;
    if (!EXECUTION_ENDS.has(event.type)) return false;
    watch.nudging = false;
    if (event.type !== 'session.execution.interrupted') return false;
    watch.stall?.saw(event);
    return true;
  }

  /** A limit's stop: what it did is the engine's to log, there is no caller to tell. */
  private async limitStop(runId: string, reason: OpenCodeStopReason): Promise<void> {
    const result = await this.requestStop(runId, reason);
    if (result === 'unconfirmed')
      this.logger.warn(`run ${runId}: passed its ${reason} limit, but its owner could not be read`);
  }

  /**
   * The wall-clock bound of an observation: a timer for what is left of it, if anything, and how to
   * cancel it. A timer may fire a millisecond or so before `Date.now()` says the time is up (timers
   * run on a monotonic clock, rounded): one that fires early waits out the rest, so a turn is never
   * stopped before its limit and its `elapsedMs` never reads under it.
   */
  private watchClock(watch: TurnWatch): (() => void) | undefined {
    const max = watch.limits.wallClockMs;
    if (max === undefined) return undefined;
    const left = () => watch.startedAt + max - Date.now();
    if (left() <= 0) {
      watch.pending ??= 'wall-clock';
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout>;
    const arm = (ms: number): void => {
      timer = setTimeout(() => {
        const rest = left();
        if (rest > 0) arm(rest);
        else void this.limitStop(watch.runId, 'wall-clock');
      }, ms);
      timer.unref?.();
    };
    arm(left());
    return () => clearTimeout(timer);
  }

  private counts(watch: TurnWatch): OpenCodeTurnCounts {
    return {
      steps: watch.steps,
      compactions: watch.compactions,
      elapsedMs: Date.now() - watch.startedAt,
    };
  }

  private async requestStop(
    runId: string,
    reason: OpenCodeTurnStop['reason'],
  ): Promise<OpenCodeStopResult> {
    const watch = this.watches.get(runId);
    if (watch === undefined || watch.settled || watch.stop !== undefined) return 'ignored';
    const live = this.live.get(runId);
    // Parked on a person, the ask is refused when it is answered, even if the execution ended.
    if (watch.parkedOn !== undefined) {
      watch.pending ??= reason;
      return 'pending';
    }
    if (watch.ending || live?.turn.finished === true) return this.landed(watch, reason);
    if (!watch.observing || live === undefined) {
      watch.pending ??= reason;
      return 'pending';
    }
    watch.pending = undefined;
    // Which run the store says the thread is running. A store that cannot be read says nothing
    // we may abort on: the abort could land on the thread's next turn.
    let active: string | null;
    try {
      active = await this.activeRun(watch.input.threadId);
    } catch (error) {
      this.logger.warn(
        `run ${runId}: could not read the thread's run: ${errorText(error, 'error')}`,
      );
      return 'unconfirmed';
    }
    // Immediately before the abort: still running, still the session's owner, still this live turn.
    if (watch.settled || watch.stop !== undefined || this.live.get(runId) !== live)
      return 'ignored';
    if (active !== null && active !== runId) return 'ignored';
    if (this.owners.get(ownerKey(watch.handle)) !== runId) return 'ignored';
    if (watch.ending || live.turn.finished) return this.landed(watch, reason);
    const stop: OpenCodeTurnStop = { reason, counts: this.counts(watch) };
    watch.stop = stop;
    watch.aborted = true;
    try {
      await live.client.session.interrupt({ sessionID: watch.handle.sessionId });
    } catch (error) {
      this.logger.warn(`run ${runId}: could not abort the session: ${errorText(error, 'error')}`);
    }
    this.hook('onStop', { turnId: runId, reason, counts: stop.counts });
    return 'aborted';
  }

  /** A stop that arrived while the answer settles: recorded and reported, the answer kept. */
  private landed(watch: TurnWatch, reason: OpenCodeTurnStop['reason']): OpenCodeStopResult {
    const stop: OpenCodeTurnStop = { reason, counts: this.counts(watch) };
    watch.stop = stop;
    watch.pending = undefined;
    this.hook('onStop', { turnId: watch.runId, reason, counts: stop.counts });
    return 'settling';
  }

  /** The milestone as the runner journals it: the limits' counts on an ask, the stop on an end. */
  private marked(watch: TurnWatch, milestone: Milestone): Milestone {
    if (milestone.kind === 'finished')
      return { ...milestone, outcome: this.withStop(milestone.outcome, watch) };
    if (milestone.progress === undefined) return milestone;
    const counts = { steps: watch.steps, compactions: watch.compactions };
    return { ...milestone, progress: { ...milestone.progress, counts } };
  }

  /**
   * How a turn a stop landed on ends. An answer that settled anyway is kept, with the stop on it; an
   * execution that failed on its own keeps its error, with the stop on it; an execution the stop
   * aborted ends failed with the stop's own text. One interrupted by a person's cancel stays so.
   */
  private withStop(outcome: TurnOutcome, watch: TurnWatch | undefined): TurnOutcome {
    const stop = watch?.stop;
    if (stop === undefined) return outcome;
    if (outcome.status !== 'interrupted')
      return outcome.stop !== undefined ? outcome : { ...outcome, stop };
    if (!watch?.aborted) return outcome;
    return { status: 'failed', error: stopErrorText(stop), stop };
  }

  /** `onTurnEnd`, once per turn this process executed; not waited for. */
  private ended(
    watch: TurnWatch,
    status: OpenCodeTurnEndStatus,
    stop: OpenCodeTurnStop | undefined,
  ): void {
    this.hook('onTurnEnd', {
      turnId: watch.runId,
      status,
      ...(stop !== undefined ? { stop } : {}),
    });
  }

  /**
   * A lifecycle hook, from the settings and the host, called at once. The promise settles when both
   * have, or after `hookTimeoutMs` (default 5 s) — only `onTurnStart` is waited for. Errors are
   * logged, never the turn's.
   */
  private hook<K extends keyof OpenCodeTurnHooks>(
    name: K,
    event: Parameters<NonNullable<OpenCodeTurnHooks[K]>>[0],
  ): Promise<void> {
    const calls: Promise<unknown>[] = [];
    for (const target of [this.settings, this.host] as OpenCodeTurnHooks[]) {
      const fn = target[name] as ((event: unknown) => unknown) | undefined;
      if (typeof fn !== 'function') continue;
      calls.push(
        Promise.resolve()
          .then(() => fn.call(target, event))
          .catch((error: unknown) =>
            this.logger.warn(`${name} failed: ${errorText(error, 'error')}`),
          ),
      );
    }
    if (calls.length === 0) return Promise.resolve();
    const ms = this.settings.hookTimeoutMs ?? DEFAULT_HOOK_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        this.logger.warn(`${name} took longer than ${ms}ms; the turn went on`);
        resolve();
      }, ms);
      timer.unref?.();
    });
    return Promise.race([Promise.all(calls).then(() => undefined), late]).finally(() =>
      clearTimeout(timer),
    );
  }

  /** Starts the next queued message of the thread; set by the runner (it owns `start`). */
  startNext: ((next: AgentRunInput, runId: string) => Promise<unknown>) | undefined;

  /** As `InlineAgentRunner`: hand the thread to its next queued message, and say so on the stream. */
  private async handoff(
    writer: { write(chunk: Uint8Array): void | Promise<void> },
    input: AgentRunInput,
    runId: string,
    outcome: 'completed' | 'failed' | 'cancelled',
    error?: string,
  ): Promise<void> {
    const queue = this.queue;
    const startNext = this.startNext;
    if (queue === undefined || !queue.supported || startNext === undefined) return;
    if (input.sinkRunId !== undefined || input.deliverTo !== undefined) return;
    try {
      const frame = await queue.handoff(
        { threadId: input.threadId, runId, outcome, ...(error !== undefined ? { error } : {}) },
        (next, nextRunId) => startNext(next, nextRunId),
      );
      if (frame !== undefined) await writer.write(encodeStreamEvent(frame));
    } catch (failure) {
      this.logger.error(
        `could not advance the queue of thread ${input.threadId} after run ${runId}: ${
          failure instanceof Error ? failure.message : String(failure)
        }`,
      );
    }
  }
}

/** A count past its limit: a limit of N allows N, and the one after stops the turn. */
function passed(count: number, limit: number | undefined): boolean {
  return limit !== undefined && count > limit;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms).unref?.());
}

/** What a stopping turn answers the ask it waited on with: nothing it asked for runs. */
function refusalOf(ask: PendingAsk): HumanReply {
  return ask.kind === 'approval'
    ? { approved: false, reason: 'The turn was stopped.' }
    : { answers: {}, skipped: true };
}

/** Which turn owns a session is kept per server and session. */
function ownerKey(handle: Pick<SessionHandle, 'serverKey' | 'sessionId'>): string {
  return `${handle.serverKey}|${handle.sessionId}`;
}

function titleOf(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  return trimmed.length > 60 ? `${trimmed.slice(0, 57)}...` : trimmed || 'New chat';
}

function transcriptOf(messages: StoredMessage[], limit: number): string {
  return messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim())
    .slice(-limit)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 2000)}`)
    .join('\n');
}

/** The `_meta` key OpenCode names its session with on every MCP call. */
const SESSION_META_KEY = 'ai.opencode/sessionID';

function sessionOfMeta(meta: Readonly<Record<string, unknown>> | undefined): string | undefined {
  const value = meta?.[SESSION_META_KEY];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/** `ctx.emitUi` over `push`, with the library's id and snapshot rules. */
function uiEmitter(
  scope: string,
  push: (component: AgentUiComponent) => Promise<void>,
): AiToolCtx['emitUi'] {
  let next = 0;
  return async (component, props, options = {}) => {
    if (typeof component !== 'string' || component.length === 0) {
      throw new Error('emitUi: component must be a non-empty string');
    }
    if (typeof props !== 'object' || props === null || Array.isArray(props)) {
      throw new Error('emitUi: props must be a JSON object');
    }
    const id = options.id ?? `${scope}:ui:${next++}`;
    await push({
      id,
      component,
      props: JSON.parse(JSON.stringify(props)) as Record<string, unknown>,
      ...(options.version !== undefined ? { version: options.version } : {}),
    });
    return { id };
  };
}

/**
 * The ids a step's model is priced under: `provider/model` (what usage is recorded under), the bare
 * model id, and — for a gateway that names a Bedrock model under its own path
 * (`flip-gateway/<server>/us-gov.anthropic.…`) — the Bedrock id at its end.
 */
function priceRef(model: StepModel): { modelId: string; provider: string; aliases: string[] } {
  const aliases = [model.id];
  const tail = model.id.slice(model.id.lastIndexOf('/') + 1);
  if (tail !== model.id && parseBedrockModelId(tail) !== undefined) aliases.push(tail);
  return { modelId: `${model.providerID}/${model.id}`, provider: model.providerID, aliases };
}
