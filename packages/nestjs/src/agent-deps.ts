import type {
  Actor,
  AgentIntake,
  AgentPricingStore,
  AgentRunInput,
  AgentStore,
  ApprovalPolicy,
  HistoryPolicy,
  InputProcessor,
  MemoryConfig,
  ModelProvider,
  OutputProcessor,
  Persona,
  PromptBuilder,
  PromptContributor,
  QuotaStore,
  ResolveToolUiCatalog,
  Retriever,
  RolesPolicy,
  SinkWriter,
  SkillsConfig,
  TokenStreamSink,
  ToolRegistry,
  ToolTransientRetrySetting,
  ToolUiChannelGuide,
} from '@dudousxd/nestjs-agent-core';
import type { StandardSchemaV1 } from '@standard-schema/spec';

/** Everything `runAgentLoop` needs, minus the per-run `day` the runner stamps. */
export interface AgentDeps {
  resolveUiCatalog?: ResolveToolUiCatalog;
  /** The components a turn may draw (`@TurnComponents()`), by name. See `AgentLoopDeps`. */
  turnComponents?: (input: AgentRunInput) => Promise<readonly string[] | undefined>;
  /** genui `channels`: the channel's prompt block, and what tool pushes were delivered as. */
  uiChannelGuide?: ToolUiChannelGuide;
  actionApprovalMode?: 'blocking' | 'independent';
  model: ModelProvider;
  store: AgentStore;
  registry: ToolRegistry;
  rolesPolicy: RolesPolicy;
  /** Who approves an action call, and for how long (from `forRoot({ approvalPolicy })`). Undefined → the requester, no expiry. */
  approvalPolicy?: ApprovalPolicy;
  quota?: QuotaStore;
  sink: TokenStreamSink;
  /** Fallback accounting label; the provider's turn result overrides it when set. */
  modelId?: string;
  /** The model a delegation to `target` runs on (its own resolution). See `AgentLoopDeps`. */
  resolveDelegateModel?: (actor: Actor, target: string) => Promise<string | undefined>;
  systemPrompt: string | PromptBuilder;
  /** App-wide `@SystemPromptContributor()` sections appended after the agent's base prompt. */
  promptContributors: PromptContributor[];
  maxSteps: number;
  /** Nesting ceiling for delegation below this agent. Undefined → the loop's default. */
  maxDelegationDepth?: number;
  /** How many times one agent may appear on a chain. Undefined → the loop's default. */
  maxAgentAppearances?: number;
  /** Agent-level tool allow-list. Undefined → all tools (after role filtering). */
  toolAllowList?: string[];
  /** The agent's personas (`@Agent({ personas })`) — read by the loop only for a run that names one. */
  personas?: Persona[];
  /** Per-tool execution timeout in ms (from module options). Undefined → no timeout. */
  toolTimeoutMs?: number;
  /**
   * Transient-tool-error retry policy (from module options). Undefined → default ON
   * (`{ attempts: 2, backoffMs: 150 }` with the default classifier); `false` → disabled.
   */
  toolTransientRetry?: ToolTransientRetrySetting;
  /** How many follow-up suggestions to generate after the final turn. Undefined/0 → off. */
  followUpsCount?: number;
  /** Inject-mode retriever (from `forRoot({ retrieval })`). Undefined → no prompt augmentation. */
  retriever?: Retriever;
  /** Passages inject-mode retrieval requests. Undefined → loop default (5). */
  retrievalTopK?: number;
  /** Bound `AGENT_PRICING_STORE`, when a module (e.g. a store's) provides one. Undefined → no pricing. */
  pricingStore?: AgentPricingStore;
  /** The agent's history ceiling, resolved from `@Agent({ history })` / module options. Undefined → unbounded. */
  historyPolicy?: HistoryPolicy;
  /** Module-wide prompt rewriters, applied before every model call. Empty → none. */
  inputProcessors: InputProcessor[];
  /** Module-wide answer gates. NON-EMPTY MEANS THE TURN'S MODEL OUTPUT IS BUFFERED, not streamed. */
  outputProcessors: OutputProcessor[];
  /** The agent's `@Agent({ outputSchema })`, resolved from DI — never over the wire. Undefined → free text. */
  outputSchema?: StandardSchemaV1;
  /** Extra model calls allowed to repair an answer that failed `outputSchema`. Undefined → 1. */
  outputRepairAttempts?: number;
  /** The agent's `@Agent({ intake })` question set, asked before the turn starts. Undefined → none. */
  intake?: AgentIntake;
  /** Whether the model may call the built-in `ask` tool this turn. Undefined/false → it never sees it. */
  ask?: boolean;
  /**
   * The resolved skills seam (`forRoot({ skills })` + discovered `@Skill` providers). Undefined →
   * no catalog, no `skill` tool, and the turn spends no checkpoint on either.
   */
  skills?: SkillsConfig;
  /**
   * The resolved memory seam (`forRoot({ memory })`). Undefined → no block, no `remember` tool, and
   * the turn spends no checkpoint on either.
   */
  memory?: MemoryConfig;
}

export function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Wraps a parent run's sink writer for a sub-agent: `write` forwards (so the sub-agent's tokens and
 * pending action-tool frames reach the human's live stream), but `end` / `fail` are swallowed — the
 * top-level run owns the stream's lifecycle, so a finished/failed child must not close or error the
 * shared stream out from under the parent that is still running. They do `flush` it: a sink that
 * gathers frames (the SQL sink) writes out what the child left, so the parent's next frame —
 * possibly written on another replica — lands after it.
 */
export function childSinkWriter(writer: SinkWriter): SinkWriter {
  return {
    write: (chunk) => writer.write(chunk),
    // The top-level run owns end/fail — but what the child wrote must not be held back past it.
    end: async () => {
      await writer.flush?.();
    },
    fail: async () => {
      await writer.flush?.();
    },
    flush: async () => {
      await writer.flush?.();
    },
  };
}
