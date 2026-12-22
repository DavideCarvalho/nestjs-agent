import type {
  ActorSpendRow,
  AgentGovernanceQueries,
  AgentPricingStore,
  ApprovalWhere,
  FeatureSpendRow,
  GenuiCallRow,
  GenuiStats,
  GovernancePage,
  GovernancePageQuery,
  GovernanceRange,
  GovernanceRunDetail,
  GovernanceThreadDetail,
  GovernanceThreadDetailQuery,
  GovernanceUsageInput,
  ModelPrice,
  ModelSpendRow,
  PendingApprovalRow,
  RecentRunRow,
  RunAgentBreakdownRow,
  RunErrorBreakdownRow,
  RunMetrics,
  RunTimings,
  RunToolCallRow,
  RunTrendPoint,
  RunWhere,
  TenantRowFilter,
  ThreadActivityRow,
  ThreadMessageRow,
  ThreadMeta,
  ThreadSpendRow,
  ThreadWhere,
  TimestampRange,
  ToolCallActivityRow,
  ToolCallStatus,
  ToolCallWhere,
  ToolKind,
  ToolStatRow,
  UsageBreakdownFilter,
  UsageBreakdownRow,
  UsageTrendPoint,
} from '@dudousxd/nestjs-agent-core';
import {
  bucketByActor,
  bucketByFeature,
  bucketByModel,
  bucketByThread,
  bucketUsageBreakdown,
  bucketUsageTrend,
  dayBoundsUtc,
  rollupThreadUsage,
  summarizeGenuiCalls,
  truncateDetailContent,
  usageRangeBounds,
} from '@dudousxd/nestjs-agent-core';
import type { EntityManager } from '@mikro-orm/core';
import { sql } from '@mikro-orm/core';
import { AgentGenuiCall } from './entities/agent-genui-call.entity';
import { AgentMessage } from './entities/agent-message.entity';
import type { AgentRunStatus } from './entities/agent-run.entity';
import { AgentRun } from './entities/agent-run.entity';
import { AgentThread } from './entities/agent-thread.entity';
import { AgentTokenUsage } from './entities/agent-token-usage.entity';
import { AgentToolCall } from './entities/agent-tool-call.entity';
import { floatAsRead } from './float-as-read';
import { MESSAGE_ORDER_NEWEST_FIRST } from './message-order';
import {
  type AgentSchemaOptions,
  assertAgentSchema,
  forkIn,
  platformOf,
  tableIn,
} from './schema-name';

/** No error code recorded on a failed run (the caller didn't classify it). Groups those together. */
const UNCLASSIFIED_ERROR_CODE = 'unknown';
/** Bucket key for a run with no `agentName` (mirrors {@link RunAgentBreakdownRow}'s contract). */
const DEFAULT_AGENT_BUCKET = '(default)';

const DAY_MS = 86_400_000;

/** What {@link MikroOrmGovernanceQueries}' usage sums can be split by, beyond the model. */
type UsageDimension = 'actor' | 'thread' | 'feature' | 'day';

/** `days` since the epoch, as `YYYY-MM-DD`. */
function dayString(days: unknown): string {
  return new Date(Number(days) * DAY_MS).toISOString().slice(0, 10);
}

/**
 * MySQL-compatible percentile (no `PERCENTILE_CONT`): index into an ascending-sorted array by
 * offset. `null` when there are no settled durations in range. Shared by every per-tool latency
 * read so the SQL and in-memory adapters compute identically.
 */
function percentileMs(sortedDurationsMs: number[], p: number): number | null {
  if (sortedDurationsMs.length === 0) {
    return null;
  }
  const offset = Math.min(sortedDurationsMs.length - 1, Math.floor(p * sortedDurationsMs.length));
  return sortedDurationsMs[offset] ?? null;
}

// The paged where-builders below narrow a wire-typed `string` filter value down to the entity's
// literal-union column type before it's assigned into a MikroORM filter object (an unnarrowed
// `string` isn't assignable to e.g. `AgentToolCall['status']`). An unrecognized value can never
// match a row anyway (the column only ever holds these literals), so the paged method short-circuits
// to an empty page instead of querying with a value that would trivially return nothing.
const TOOL_CALL_STATUSES: readonly string[] = [
  'proposed',
  'auto_executed',
  'pending_approval',
  'executed',
  'rejected',
  'failed',
  'expired',
];
function isToolCallStatus(value: string): value is ToolCallStatus {
  return TOOL_CALL_STATUSES.includes(value);
}

const TOOL_KINDS: readonly string[] = ['read', 'action', 'agent'];
function isToolKind(value: string): value is ToolKind {
  return TOOL_KINDS.includes(value);
}

const RUN_STATUSES: readonly string[] = ['running', 'completed', 'failed'];
function isRunStatus(value: string): value is AgentRunStatus {
  return RUN_STATUSES.includes(value);
}

/** Inclusive UTC day start, reusing {@link dayBoundsUtc}'s date math so both bounds parse identically. */
function dayStartUtc(day: string): Date {
  return dayBoundsUtc({ fromDay: day, toDay: day }).start;
}

/** Inclusive UTC day end, reusing {@link dayBoundsUtc}'s date math so both bounds parse identically. */
function dayEndUtc(day: string): Date {
  return dayBoundsUtc({ fromDay: day, toDay: day }).end;
}

/** An empty page for the given query's page/pageSize — the shape every paged read falls back to. */
function emptyPage<TRow>(query: GovernancePageQuery<unknown>): GovernancePage<TRow> {
  return { rows: [], total: 0, page: query.page, pageSize: query.pageSize };
}

/** Map a run entity onto the SPI row. Shared by `recentRuns`/`runsPage`/`runDetail`/`threadDetail`. */
function toRecentRunRow(run: AgentRun): RecentRunRow {
  return {
    runId: run.id,
    threadId: run.thread.id,
    actorRef: run.actorRef,
    agentName: run.agentName ?? null,
    status: run.status,
    durationMs: run.durationMs ?? null,
    ttftMs: run.ttftMs ?? null,
    // A driver that hands a DOUBLE back as a string is normalized so the SPI row is always a number.
    costUsd: run.costUsd == null ? null : Number(run.costUsd),
    modelId: run.modelId ?? null,
    errorCode: run.errorCode ?? null,
    errorMessage: run.errorMessage ?? null,
    retries: run.retries,
    startedAt: run.startedAt.toISOString(),
    promptHash: run.promptHash ?? null,
    parentRunId: run.parentRunId ?? null,
    queueMs: run.queueMs ?? null,
    modelMs: run.modelMs ?? null,
    toolsMs: run.toolsMs ?? null,
    modelCalls: run.modelCalls ?? null,
    toolCalls: run.toolCalls ?? null,
  };
}

/** A run entity's persisted {@link RunTimings}, or `null` when it has none. */
function toRunTimings(run: AgentRun): RunTimings | null {
  if (!Array.isArray(run.timings)) return null;
  return {
    modelMs: run.modelMs ?? 0,
    toolsMs: run.toolsMs ?? 0,
    modelCalls: run.modelCalls ?? 0,
    toolCalls: run.toolCalls ?? 0,
    steps: run.timings,
  };
}

/** What an activity feed shows of a tool call and its message: not the call's input and output. */
const TOOL_CALL_ACTIVITY_FIELDS = [
  'toolName',
  'toolType',
  'status',
  'createdAt',
  'runId',
  'message.thread',
] as const;

const RUN_TOOL_CALL_FIELDS = [
  'id',
  'toolName',
  'toolType',
  'status',
  'executionMs',
  'executedByRef',
  'error',
  'createdAt',
] as const;

/** Map a tool-call entity onto the run drill-down's row (execution outcome, not activity-feed shape). */
function toRunToolCallRow(
  toolCall: Pick<AgentToolCall, (typeof RUN_TOOL_CALL_FIELDS)[number]>,
): RunToolCallRow {
  return {
    toolCallId: toolCall.id,
    toolName: toolCall.toolName,
    toolType: toolCall.toolType,
    status: toolCall.status,
    executionMs: toolCall.executionMs ?? null,
    executedByRef: toolCall.executedByRef ?? null,
    error: toolCall.error ?? null,
    createdAt: toolCall.createdAt.toISOString(),
  };
}

/** Map a MikroORM usage entity onto the shared bucketer input (thread via relation, day via `createdAt`). */
/** Map an `agent_genui_call` row onto the core row: a NULL column is an absent field. */
function toGenuiCallRow(row: AgentGenuiCall): GenuiCallRow {
  const present = <T>(value: T | null | undefined): value is T =>
    value !== null && value !== undefined;
  return {
    toolCallId: row.id,
    runId: row.runId,
    threadId: row.thread.id,
    actorRef: row.actorRef,
    ...(present(row.agentName) ? { agentName: row.agentName } : {}),
    step: Number(row.step),
    toolName: row.toolName,
    channel: row.channel,
    mode: row.mode,
    modelId: row.modelId,
    attempt: Number(row.attempt),
    outcome: row.outcome,
    validity: row.validity,
    ...(present(row.errorCategory) ? { errorCategory: row.errorCategory } : {}),
    ...(present(row.errorMessage) ? { errorMessage: row.errorMessage } : {}),
    inputTokens: Number(row.inputTokens),
    outputTokens: Number(row.outputTokens),
    ...(present(row.costUsd) ? { costUsd: Number(row.costUsd) } : {}),
    ...(present(row.costSource) ? { costSource: row.costSource } : {}),
    ...(present(row.firstFrameMs) ? { firstFrameMs: Number(row.firstFrameMs) } : {}),
    ...(present(row.completeFrameMs) ? { completeFrameMs: Number(row.completeFrameMs) } : {}),
    payloadBytes: Number(row.payloadBytes),
    ...(present(row.payload) ? { payload: row.payload } : {}),
    createdAt: new Date(Number(row.createdAt)),
  };
}

/** The usage columns the bucketers read — the rest of a ledger row is never loaded for them. */
const USAGE_INPUT_FIELDS = [
  'thread',
  'modelId',
  'actorRef',
  'createdAt',
  'inputTokens',
  'outputTokens',
  'cacheWriteTokens',
  'cacheReadTokens',
  'costUsd',
  'requests',
  'feature',
  'purpose',
  'costSource',
  'audioSeconds',
  'characters',
] as const;

function toUsageInput(
  row: {
    [K in (typeof USAGE_INPUT_FIELDS)[number]]?: AgentTokenUsage[K] | undefined;
  },
): GovernanceUsageInput {
  return {
    modelId: row.modelId as string,
    actorRef: row.actorRef as string,
    threadId: row.thread?.id ?? null,
    feature: row.feature ?? null,
    purpose: row.purpose ?? null,
    costSource: row.costSource ?? null,
    audioSeconds: row.audioSeconds == null ? null : Number(row.audioSeconds),
    characters: row.characters == null ? null : Number(row.characters),
    requests: row.requests == null ? null : Number(row.requests),
    day: (row.createdAt as Date).toISOString().slice(0, 10),
    inputTokens: row.inputTokens as number,
    outputTokens: row.outputTokens as number,
    cacheWriteTokens: row.cacheWriteTokens ?? null,
    cacheReadTokens: row.cacheReadTokens ?? null,
    costUsd: row.costUsd ?? null,
  };
}

/**
 * {@link AgentGovernanceQueries} backed by MikroORM — the read/analytics half of the store SPI
 * (the write/thread half is {@link import('./mikro-orm-agent-store').MikroOrmAgentStore}). Cost is
 * the token ledger priced against the current prices from the injected {@link AgentPricingStore}
 * (`AGENT_PRICING_STORE`) — so a host that binds its own pricing store (e.g. its own curated pricing
 * table) controls the cost every governance surface reports, without this class knowing the source.
 * An unpriced model contributes 0 cost. Each operation runs on a fresh `em.fork()`, mirroring the
 * store, and aggregates in-process (like `quotaToday`) so the day-bucketing stays engine-portable.
 */
export class MikroOrmGovernanceQueries implements AgentGovernanceQueries {
  /**
   * `tenant`: the rows these queries may see (see {@link forTenant}); absent → every row. Threads by
   * their `tenant_ref`; runs, messages, tool calls and generative-UI calls by their thread's; usage
   * by its own `tenant_ref`.
   */
  constructor(
    private readonly em: EntityManager,
    private readonly pricingStore: AgentPricingStore,
    private readonly tenant?: TenantRowFilter,
    private readonly options: AgentSchemaOptions = {},
  ) {
    assertAgentSchema(em, options.schema);
  }

  private get schema(): string | undefined {
    return this.options.schema;
  }

  /** These queries narrowed to the rows `filter` may see — the console's tenant scope. */
  forTenant(filter: TenantRowFilter): MikroOrmGovernanceQueries {
    return new MikroOrmGovernanceQueries(this.em, this.pricingStore, filter, this.options);
  }

  /**
   * `where` narrowed by the matching rule on a `tenantRef` reached through `via`: the entity's own
   * (`'self'`), its thread's, or its message's thread's. Unchanged without a scope.
   */
  private scoped<W extends object>(where: W, via: 'self' | 'thread' | 'message.thread'): W {
    const filter = this.tenant;
    if (filter === undefined) return where;
    const condition =
      filter.tenant === undefined
        ? { tenantRef: null }
        : filter.nulls
          ? { $or: [{ tenantRef: filter.tenant }, { tenantRef: null }] }
          : { tenantRef: filter.tenant };
    const scope =
      via === 'self'
        ? condition
        : via === 'thread'
          ? { thread: condition }
          : { message: { thread: condition } };
    return { $and: [where, scope] } as unknown as W;
  }

  private async loadPricing(): Promise<Map<string, ModelPrice>> {
    const prices = await this.pricingStore.listCurrentPrices();
    const pricing = new Map<string, ModelPrice>();
    for (const price of prices) {
      pricing.set(price.modelId, {
        inputPricePer1m: price.inputPricePer1m,
        outputPricePer1m: price.outputPricePer1m,
        cacheWritePricePer1m: price.cacheWritePricePer1m ?? null,
        cacheReadPricePer1m: price.cacheReadPricePer1m ?? null,
      });
    }
    return pricing;
  }

  private table(name: string): string {
    return tableIn(this.em, name, this.schema);
  }

  /** A `Date` as the platform binds it. */
  private instant(date: Date): unknown {
    return this.em.getPlatform().processDateProperty(date);
  }

  private async select(statement: string, params: unknown[]): Promise<Record<string, unknown>[]> {
    return (await forkIn(this.em, this.schema)
      .getConnection()
      .execute(statement, params, 'all')) as Record<string, unknown>[];
  }

  /** {@link scoped} as raw SQL: the condition (`and …`, empty without a scope) and its bindings. */
  private scopedSql(via: 'self' | 'thread'): { sql: string; params: unknown[] } {
    const filter = this.tenant;
    if (filter === undefined) return { sql: '', params: [] };
    const condition =
      filter.tenant === undefined
        ? 'tenant_ref is null'
        : filter.nulls
          ? '(tenant_ref = ? or tenant_ref is null)'
          : 'tenant_ref = ?';
    return {
      sql:
        via === 'self'
          ? ` and ${condition}`
          : ` and thread_id in (select id from ${this.table('agent_thread')} where ${condition})`,
      params: filter.tenant === undefined ? [] : [filter.tenant],
    };
  }

  /**
   * `columns` as GROUP BY keys. MySQL groups text by its collation, which ignores case under the
   * default one, so there the bytes are a key as well.
   */
  private groupKeys(columns: readonly string[]): string[] {
    return platformOf(this.em) === 'mysql'
      ? columns.flatMap((column) => [column, `cast(${column} as binary)`])
      : [...columns];
  }

  /**
   * The UTC day of a timestamp column, in days since the epoch — or `null` where SQL cannot tell it: a
   * MySQL `datetime` written in a timezone other than UTC, and a platform this store does not know.
   */
  private utcDayOf(column: string): string | null {
    const platform = platformOf(this.em);
    if (platform === 'postgres') return `floor(extract(epoch from ${column}) / 86400)`;
    if (platform === 'sqlite') return `cast(${column} / 86400000 as integer)`;
    if (platform !== 'mysql') return null;
    return this.em.getPlatform().getTimezone() === 'Z' ? `(to_days(${column}) - 719528)` : null;
  }

  /**
   * The usage in range summed by the database: one row per model, per {@link UsageDimension} asked
   * for, and per whether the row recorded a cost — the grain at which the bucketers' cost formula is
   * linear, so feeding them these sums gives what feeding them every ledger row did.
   */
  private async usageSums(
    range: GovernanceRange,
    by: readonly UsageDimension[],
  ): Promise<GovernanceUsageInput[]> {
    const day = by.includes('day') ? this.utcDayOf('created_at') : null;
    if (by.includes('day') && day === null) {
      return this.usageInRange(forkIn(this.em, this.schema), range);
    }
    const { start, end } = usageRangeBounds(range);
    const columns = [
      'model_id',
      ...(by.includes('actor') ? ['actor_ref'] : []),
      ...(by.includes('thread') ? ['thread_id'] : []),
      ...(by.includes('feature') ? ['feature', 'purpose'] : []),
    ];
    const unpriced = 'case when cost_usd is null then 1 else 0 end';
    const scope = this.scopedSql('self');
    const rows = await this.select(
      `select ${columns.join(', ')}, ${day ?? 'null'} as usage_day, ${unpriced} as unpriced,
        sum(coalesce(requests, 1)) as requests, sum(input_tokens) as input_tokens,
        sum(output_tokens) as output_tokens, sum(cache_write_tokens) as cache_write_tokens,
        sum(cache_read_tokens) as cache_read_tokens, sum(${floatAsRead(this.em, 'audio_seconds')}) as audio_seconds,
        sum(characters) as characters, sum(${floatAsRead(this.em, 'cost_usd')}) as cost_usd
      from ${this.table('agent_token_usage')} where created_at >= ? and created_at < ?${scope.sql}
      group by ${[...this.groupKeys(columns), ...(day !== null ? [day] : []), unpriced].join(', ')}`,
      [this.instant(start), this.instant(end), ...scope.params],
    );
    return rows.map((row) => ({
      modelId: String(row.model_id),
      actorRef: String(row.actor_ref ?? ''),
      threadId: row.thread_id == null ? null : String(row.thread_id),
      feature: (row.feature ?? null) as string | null,
      purpose: (row.purpose ?? null) as string | null,
      day: day === null ? '' : dayString(row.usage_day),
      requests: Number(row.requests),
      inputTokens: Number(row.input_tokens),
      outputTokens: Number(row.output_tokens),
      cacheWriteTokens: Number(row.cache_write_tokens ?? 0),
      cacheReadTokens: Number(row.cache_read_tokens ?? 0),
      audioSeconds: Number(row.audio_seconds ?? 0),
      characters: Number(row.characters ?? 0),
      costUsd: Number(row.unpriced) === 1 ? null : Number(row.cost_usd),
    }));
  }

  /** The usage rows in range one by one, for what sums cannot answer. */
  private async usageInRange(
    em: EntityManager,
    range: GovernanceRange | TimestampRange,
  ): Promise<GovernanceUsageInput[]> {
    const { start, end } = usageRangeBounds(range);
    const rows = await em.find(
      AgentTokenUsage,
      this.scoped({ createdAt: { $gte: start, $lt: end } }, 'self'),
      { fields: USAGE_INPUT_FIELDS },
    );
    return rows.map(toUsageInput);
  }

  /** Generative-UI stats over the `agent_genui_call` rows created in the (UTC, inclusive) day range. */
  async genuiStats(range: GovernanceRange): Promise<GenuiStats> {
    const em = forkIn(this.em, this.schema);
    const { start, end } = dayBoundsUtc(range);
    const rows = await em.find(
      AgentGenuiCall,
      this.scoped({ createdAt: { $gte: start.getTime(), $lte: end.getTime() } }, 'thread'),
    );
    return summarizeGenuiCalls(rows.map(toGenuiCallRow));
  }

  async spendByModel(range: GovernanceRange): Promise<ModelSpendRow[]> {
    const pricing = await this.loadPricing();
    return bucketByModel(await this.usageSums(range, []), pricing);
  }

  async spendByFeature(range: GovernanceRange): Promise<FeatureSpendRow[]> {
    const pricing = await this.loadPricing();
    return bucketByFeature(await this.usageSums(range, ['feature']), pricing);
  }

  async usageBreakdown(
    range: GovernanceRange | TimestampRange,
    filter?: UsageBreakdownFilter,
  ): Promise<UsageBreakdownRow[]> {
    const em = forkIn(this.em, this.schema);
    const pricing = await this.loadPricing();
    return bucketUsageBreakdown(await this.usageInRange(em, range), pricing, filter);
  }

  async spendByActor(range: GovernanceRange): Promise<ActorSpendRow[]> {
    const pricing = await this.loadPricing();
    return bucketByActor(await this.usageSums(range, ['actor', 'thread']), pricing);
  }

  /**
   * Top threads by spend within the range, highest cost first, capped at `limit`. Usage rows for a
   * soft-deleted thread (`deletedAt` set) are excluded — the thread no longer surfaces as a
   * governance target even though its ledger rows survive.
   */
  async spendByThread(range: GovernanceRange, limit: number): Promise<ThreadSpendRow[]> {
    const em = forkIn(this.em, this.schema);
    const pricing = await this.loadPricing();
    const rows = await this.usageSums(range, ['thread']);
    const threadIds = [...new Set(rows.map((row) => row.threadId))];
    if (threadIds.length === 0) {
      return [];
    }
    const threads = await em.find(
      AgentThread,
      { id: { $in: threadIds }, deletedAt: null },
      { fields: ['title', 'actorRef'] },
    );
    const threadsById = new Map<string, ThreadMeta>(
      threads.map((thread) => [thread.id, { title: thread.title, actorRef: thread.actorRef }]),
    );
    return bucketByThread(rows, pricing, threadsById, { limit, includeUnknownThreads: false });
  }

  async usageTrend(range: GovernanceRange): Promise<UsageTrendPoint[]> {
    const pricing = await this.loadPricing();
    return bucketUsageTrend(await this.usageSums(range, ['day']), pricing);
  }

  async recentToolCalls(limit: number): Promise<ToolCallActivityRow[]> {
    const em = forkIn(this.em, this.schema);
    const rows = await em.find(AgentToolCall, this.scoped({}, 'message.thread'), {
      orderBy: { createdAt: 'desc', id: 'desc' },
      limit,
      populate: ['message'],
      fields: TOOL_CALL_ACTIVITY_FIELDS,
    });
    return rows.map((toolCall) => ({
      toolCallId: toolCall.id,
      toolName: toolCall.toolName,
      toolType: toolCall.toolType,
      status: toolCall.status,
      threadId: toolCall.message.thread.id,
      createdAt: toolCall.createdAt.toISOString(),
      runId: toolCall.runId ?? null,
    }));
  }

  /** Message counts and token totals for a whole set of threads in TWO grouped queries. */
  private async threadRollups(
    threadIds: string[],
  ): Promise<Map<string, { messageCount: number; totalTokens: number }>> {
    const rollups = new Map<string, { messageCount: number; totalTokens: number }>(
      threadIds.map((threadId) => [threadId, { messageCount: 0, totalTokens: 0 }]),
    );
    if (threadIds.length === 0) {
      return rollups;
    }
    const within = `where thread_id in (${threadIds.map(() => '?').join(', ')}) group by thread_id`;
    const messages = await this.select(
      `select thread_id, count(*) as messages from ${this.table('agent_message')} ${within}`,
      threadIds,
    );
    for (const row of messages) {
      const bucket = rollups.get(String(row.thread_id));
      if (bucket !== undefined) {
        bucket.messageCount = Number(row.messages);
      }
    }
    const usage = await this.select(
      `select thread_id, sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens from ${this.table('agent_token_usage')} ${within}`,
      threadIds,
    );
    for (const row of usage) {
      const bucket = rollups.get(String(row.thread_id));
      if (bucket !== undefined) {
        bucket.totalTokens = Number(row.input_tokens ?? 0) + Number(row.output_tokens ?? 0);
      }
    }
    return rollups;
  }

  /** Decorate an ordered thread list with its batched rollups, preserving the incoming order. */
  private async toThreadActivityRows(threads: AgentThread[]): Promise<ThreadActivityRow[]> {
    const rollups = await this.threadRollups(threads.map((thread) => thread.id));
    return threads.map((thread) => {
      const rollup = rollups.get(thread.id);
      return {
        threadId: thread.id,
        title: thread.title,
        actorRef: thread.actorRef,
        messageCount: rollup?.messageCount ?? 0,
        totalTokens: rollup?.totalTokens ?? 0,
        lastActivityAt: thread.updatedAt.toISOString(),
      };
    });
  }

  async recentThreads(limit: number): Promise<ThreadActivityRow[]> {
    const em = forkIn(this.em, this.schema);
    const threads = await em.find(AgentThread, this.scoped({ deletedAt: null }, 'self'), {
      orderBy: { updatedAt: 'desc', id: 'desc' },
      limit,
    });
    return this.toThreadActivityRows(threads);
  }

  /** The range's runs, loaded with only the columns the caller rolls up. */
  private async runsInRange<const F extends readonly (keyof AgentRun & string)[]>(
    em: EntityManager,
    range: GovernanceRange,
    fields: F,
  ): Promise<Pick<AgentRun, F[number]>[]> {
    const { start, end } = dayBoundsUtc(range);
    return em.find(AgentRun, this.scoped({ startedAt: { $gte: start, $lte: end } }, 'thread'), {
      fields: fields as unknown as never[],
    });
  }

  /** The range's runs the scope may see, as a WHERE clause and its bindings. */
  private runsWithin(range: GovernanceRange): { sql: string; params: unknown[] } {
    const { start, end } = dayBoundsUtc(range);
    const scope = this.scopedSql('thread');
    return {
      sql: `started_at >= ? and started_at <= ?${scope.sql}`,
      params: [this.instant(start), this.instant(end), ...scope.params],
    };
  }

  /**
   * {@link percentileMs} of `column` over the `total` runs of `where` that have one, read off the
   * ordered column by offset rather than by loading every duration.
   */
  private async percentileOf(
    column: 'duration_ms' | 'ttft_ms',
    where: { sql: string; params: unknown[] },
    total: number,
    p: number,
  ): Promise<number | null> {
    if (total === 0) return null;
    const [row] = await this.select(
      `select ${column} as value from ${this.table('agent_run')} where ${where.sql} and ${column} is not null order by ${column} asc limit 1 offset ${Math.min(total - 1, Math.floor(p * total))}`,
      where.params,
    );
    return row?.value == null ? null : Number(row.value);
  }

  async runMetrics(range: GovernanceRange): Promise<RunMetrics> {
    const within = this.runsWithin(range);
    const settled = "status in ('completed', 'failed')";
    // A person waited for the first token of a completed TOP-LEVEL turn only: a delegated child
    // streams into its parent's turn.
    const waitedFor = "status = 'completed' and parent_run_id is null";
    const countIf = (condition: string) => `sum(case when ${condition} then 1 else 0 end)`;
    const [row] = await this.select(
      `select count(*) as runs, ${countIf("status = 'completed'")} as completed, ${countIf("status = 'failed'")} as failed,
        sum(retries) as retries, ${countIf(`${settled} and duration_ms is not null`)} as durations,
        ${countIf(`${waitedFor} and ttft_ms is not null`)} as ttfts
      from ${this.table('agent_run')} where ${within.sql}`,
      within.params,
    );
    const runs = Number(row?.runs ?? 0);
    const completed = Number(row?.completed ?? 0);
    const durations = Number(row?.durations ?? 0);
    const ttfts = Number(row?.ttfts ?? 0);
    const ofSettled = { sql: `${within.sql} and ${settled}`, params: within.params };
    const ofWaited = { sql: `${within.sql} and ${waitedFor}`, params: within.params };
    const [durationP50Ms, durationP95Ms, ttftP50Ms, ttftP95Ms] = await Promise.all([
      this.percentileOf('duration_ms', ofSettled, durations, 0.5),
      this.percentileOf('duration_ms', ofSettled, durations, 0.95),
      this.percentileOf('ttft_ms', ofWaited, ttfts, 0.5),
      this.percentileOf('ttft_ms', ofWaited, ttfts, 0.95),
    ]);
    return {
      runs,
      completed,
      failed: Number(row?.failed ?? 0),
      successRate: runs === 0 ? 0 : completed / runs,
      retries: Number(row?.retries ?? 0),
      durationP50Ms: durationP50Ms ?? null,
      durationP95Ms: durationP95Ms ?? null,
      ttftP50Ms: ttftP50Ms ?? null,
      ttftP95Ms: ttftP95Ms ?? null,
    };
  }

  async runsByAgent(range: GovernanceRange): Promise<RunAgentBreakdownRow[]> {
    const within = this.runsWithin(range);
    const rows = await this.select(
      `select agent_name, count(*) as runs, sum(case when status = 'failed' then 1 else 0 end) as failed, sum(retries) as retries
      from ${this.table('agent_run')} where ${within.sql} group by ${this.groupKeys(['agent_name']).join(', ')}`,
      within.params,
    );
    const byAgent = new Map<string, { runs: number; failed: number; retries: number }>();
    for (const row of rows) {
      // An unnamed run and one named like the default bucket are one bucket.
      const agentName = row.agent_name == null ? DEFAULT_AGENT_BUCKET : String(row.agent_name);
      const bucket = byAgent.get(agentName) ?? { runs: 0, failed: 0, retries: 0 };
      bucket.runs += Number(row.runs);
      bucket.failed += Number(row.failed);
      bucket.retries += Number(row.retries ?? 0);
      byAgent.set(agentName, bucket);
    }
    const result: RunAgentBreakdownRow[] = [];
    for (const [agentName, bucket] of byAgent) {
      result.push({ agentName, ...bucket });
    }
    result.sort(
      (left, right) => right.runs - left.runs || left.agentName.localeCompare(right.agentName),
    );
    return result;
  }

  async runErrors(range: GovernanceRange): Promise<RunErrorBreakdownRow[]> {
    const within = this.runsWithin(range);
    const rows = await this.select(
      `select error_code, count(*) as runs from ${this.table('agent_run')}
      where ${within.sql} and status = 'failed' group by ${this.groupKeys(['error_code']).join(', ')}`,
      within.params,
    );
    const byError = new Map<string, number>();
    for (const row of rows) {
      const errorCode = row.error_code == null ? UNCLASSIFIED_ERROR_CODE : String(row.error_code);
      byError.set(errorCode, (byError.get(errorCode) ?? 0) + Number(row.runs));
    }
    const result: RunErrorBreakdownRow[] = [];
    for (const [errorCode, count] of byError) {
      result.push({ errorCode, count });
    }
    result.sort(
      (left, right) => right.count - left.count || left.errorCode.localeCompare(right.errorCode),
    );
    return result;
  }

  async runTrend(range: GovernanceRange): Promise<RunTrendPoint[]> {
    const byDay = new Map<string, { runs: number; failed: number }>();
    const add = (day: string, runs: number, failed: number) => {
      const bucket = byDay.get(day) ?? { runs: 0, failed: 0 };
      bucket.runs += runs;
      bucket.failed += failed;
      byDay.set(day, bucket);
    };
    const day = this.utcDayOf('started_at');
    if (day === null) {
      const em = forkIn(this.em, this.schema);
      for (const run of await this.runsInRange(em, range, ['status', 'startedAt'])) {
        add(run.startedAt.toISOString().slice(0, 10), 1, run.status === 'failed' ? 1 : 0);
      }
    } else {
      const within = this.runsWithin(range);
      const rows = await this.select(
        `select ${day} as run_day, count(*) as runs, sum(case when status = 'failed' then 1 else 0 end) as failed
        from ${this.table('agent_run')} where ${within.sql} group by ${day}`,
        within.params,
      );
      for (const row of rows) add(dayString(row.run_day), Number(row.runs), Number(row.failed));
    }
    const result: RunTrendPoint[] = [];
    for (const [each, bucket] of byDay) {
      result.push({ day: each, ...bucket });
    }
    result.sort((left, right) => left.day.localeCompare(right.day));
    return result;
  }

  async recentRuns(limit: number): Promise<RecentRunRow[]> {
    const em = forkIn(this.em, this.schema);
    const runs = await em.find(AgentRun, this.scoped({}, 'thread'), {
      orderBy: { startedAt: 'desc', id: 'desc' },
      limit,
    });
    return runs.map(toRecentRunRow);
  }

  /**
   * Tool calls sitting `pending_approval`, oldest first (an inbox drains from the back), joined
   * through their message to the owning thread for title/actorRef and to the message itself for
   * `agentName` (null when the message carries none).
   */
  async pendingApprovals(limit: number): Promise<PendingApprovalRow[]> {
    const em = forkIn(this.em, this.schema);
    const rows = await em.find(
      AgentToolCall,
      this.scoped({ status: 'pending_approval' as const }, 'message.thread'),
      {
        orderBy: { createdAt: 'asc', id: 'asc' },
        limit,
        populate: ['message', 'message.thread'],
      },
    );
    return rows.map((toolCall) => ({
      toolCallId: toolCall.id,
      toolName: toolCall.toolName,
      input: toolCall.input,
      threadId: toolCall.message.thread.id,
      threadTitle: toolCall.message.thread.title,
      actorRef: toolCall.message.thread.actorRef,
      agentName: toolCall.message.agentName ?? null,
      requestedAt: toolCall.createdAt.toISOString(),
      runId: toolCall.runId ?? null,
    }));
  }

  /**
   * Per-tool call/failure/rejection/latency rollup over the range, highest call count first.
   * `p50ExecutionMs`/`p95ExecutionMs` are computed over calls that recorded a non-null `executionMs`
   * (regardless of their final status); both `null` when none did. Percentiles are taken in-process
   * off the sorted sample rather than in SQL: MySQL has no `PERCENTILE_CONT`, and this class supports
   * every dialect MikroORM does, so one portable implementation beats three dialect-specific ones.
   */
  async toolStats(range: GovernanceRange): Promise<ToolStatRow[]> {
    const em = forkIn(this.em, this.schema);
    const { start, end } = dayBoundsUtc(range);
    const calls = await em.find(
      AgentToolCall,
      this.scoped({ createdAt: { $gte: start, $lte: end } }, 'message.thread'),
      { fields: ['toolName', 'toolType', 'status', 'executionMs'] },
    );
    const byTool = new Map<
      string,
      {
        toolName: string;
        toolType: string;
        calls: number;
        failed: number;
        rejected: number;
        executionMs: number[];
      }
    >();
    for (const call of calls) {
      const key = `${call.toolName} ${call.toolType}`;
      const bucket = byTool.get(key) ?? {
        toolName: call.toolName,
        toolType: call.toolType,
        calls: 0,
        failed: 0,
        rejected: 0,
        executionMs: [],
      };
      bucket.calls += 1;
      bucket.failed += call.status === 'failed' ? 1 : 0;
      bucket.rejected += call.status === 'rejected' ? 1 : 0;
      if (call.executionMs != null) {
        bucket.executionMs.push(call.executionMs);
      }
      byTool.set(key, bucket);
    }
    const result: ToolStatRow[] = [];
    for (const bucket of byTool.values()) {
      bucket.executionMs.sort((left, right) => left - right);
      result.push({
        toolName: bucket.toolName,
        toolType: bucket.toolType,
        calls: bucket.calls,
        failed: bucket.failed,
        rejected: bucket.rejected,
        p50ExecutionMs: percentileMs(bucket.executionMs, 0.5),
        p95ExecutionMs: percentileMs(bucket.executionMs, 0.95),
      });
    }
    result.sort(
      (left, right) => right.calls - left.calls || left.toolName.localeCompare(right.toolName),
    );
    return result;
  }

  /**
   * Paged, filterable tool-call activity, newest-first (same ordering as {@link recentToolCalls}).
   * `toolType`/`status` values outside the known literals can never match a row — short-circuits to
   * an empty page rather than issuing a query. `threadId` filters through the `message` relation
   * (a tool call has no direct `threadId` column).
   */
  async toolCallsPage(
    query: GovernancePageQuery<ToolCallWhere>,
  ): Promise<GovernancePage<ToolCallActivityRow>> {
    const filters = query.where;
    if (filters?.status !== undefined && !isToolCallStatus(filters.status)) {
      return emptyPage(query);
    }
    if (filters?.toolType !== undefined && !isToolKind(filters.toolType)) {
      return emptyPage(query);
    }
    const em = forkIn(this.em, this.schema);
    const where = {
      ...(filters?.toolName !== undefined ? { toolName: filters.toolName } : {}),
      ...(filters?.toolType !== undefined && isToolKind(filters.toolType)
        ? { toolType: filters.toolType }
        : {}),
      ...(filters?.status !== undefined && isToolCallStatus(filters.status)
        ? { status: filters.status }
        : {}),
      ...(filters?.threadId !== undefined ? { message: { thread: filters.threadId } } : {}),
      ...(filters?.fromDay !== undefined || filters?.toDay !== undefined
        ? {
            createdAt: {
              ...(filters.fromDay !== undefined ? { $gte: dayStartUtc(filters.fromDay) } : {}),
              ...(filters.toDay !== undefined ? { $lte: dayEndUtc(filters.toDay) } : {}),
            },
          }
        : {}),
    };
    const [rows, total] = await em.findAndCount(
      AgentToolCall,
      this.scoped(where, 'message.thread'),
      {
        orderBy: { createdAt: 'desc', id: 'desc' },
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
        populate: ['message'],
        fields: TOOL_CALL_ACTIVITY_FIELDS,
      },
    );
    return {
      rows: rows.map((toolCall) => ({
        toolCallId: toolCall.id,
        toolName: toolCall.toolName,
        toolType: toolCall.toolType,
        status: toolCall.status,
        threadId: toolCall.message.thread.id,
        createdAt: toolCall.createdAt.toISOString(),
        runId: toolCall.runId ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Paged, filterable thread activity, newest-first (same ordering as {@link recentThreads}).
   * `title` is a case-insensitive substring match via `sql.lower` (portable across MySQL/Postgres/
   * SQLite, regardless of the entity's own collation). Soft-deleted threads are excluded, mirroring
   * `recentThreads`.
   */
  async threadsPage(
    query: GovernancePageQuery<ThreadWhere>,
  ): Promise<GovernancePage<ThreadActivityRow>> {
    const filters = query.where;
    const em = forkIn(this.em, this.schema);
    const where = {
      deletedAt: null,
      ...(filters?.actorRef !== undefined ? { actorRef: filters.actorRef } : {}),
      ...(filters?.title !== undefined
        ? { [sql.lower('title')]: { $like: `%${filters.title.toLowerCase()}%` } }
        : {}),
      ...(filters?.fromDay !== undefined || filters?.toDay !== undefined
        ? {
            updatedAt: {
              ...(filters?.fromDay !== undefined ? { $gte: dayStartUtc(filters.fromDay) } : {}),
              ...(filters?.toDay !== undefined ? { $lte: dayEndUtc(filters.toDay) } : {}),
            },
          }
        : {}),
    };
    const [threads, total] = await em.findAndCount(AgentThread, this.scoped(where, 'self'), {
      orderBy: { updatedAt: 'desc', id: 'desc' },
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });
    const rows = await this.toThreadActivityRows(threads);
    return { rows, total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Paged, filterable run activity, newest-first (same ordering as {@link recentRuns}). `status`
   * values outside the known literals can never match a row — short-circuits to an empty page.
   */
  async runsPage(query: GovernancePageQuery<RunWhere>): Promise<GovernancePage<RecentRunRow>> {
    const filters = query.where;
    if (filters?.status !== undefined && !isRunStatus(filters.status)) {
      return emptyPage(query);
    }
    const em = forkIn(this.em, this.schema);
    const where = {
      ...(filters?.agentName !== undefined ? { agentName: filters.agentName } : {}),
      ...(filters?.status !== undefined && isRunStatus(filters.status)
        ? { status: filters.status }
        : {}),
      ...(filters?.errorCode !== undefined ? { errorCode: filters.errorCode } : {}),
      ...(filters?.threadId !== undefined ? { thread: filters.threadId } : {}),
      ...(filters?.fromDay !== undefined || filters?.toDay !== undefined
        ? {
            startedAt: {
              ...(filters.fromDay !== undefined ? { $gte: dayStartUtc(filters.fromDay) } : {}),
              ...(filters.toDay !== undefined ? { $lte: dayEndUtc(filters.toDay) } : {}),
            },
          }
        : {}),
    };
    const [runs, total] = await em.findAndCount(AgentRun, this.scoped(where, 'thread'), {
      orderBy: { startedAt: 'desc', id: 'desc' },
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
    });
    return { rows: runs.map(toRecentRunRow), total, page: query.page, pageSize: query.pageSize };
  }

  /**
   * Paged, filterable approvals inbox, oldest first — the same ordering as {@link pendingApprovals},
   * now with the `total` that method structurally cannot report. `threadId`/`actorRef` filter through
   * the `message → thread` relation, `agentName` through the message; day bounds apply to when the
   * approval was requested (`createdAt`).
   *
   * The order is TOTAL (`createdAt asc, id asc`, and `id` is the primary key), so no row can land on
   * two pages or on none for a given snapshot. Ascending order also means a newly requested approval
   * appends past the last page instead of shifting the page an operator is currently reading.
   */
  async approvalsPage(
    query: GovernancePageQuery<ApprovalWhere>,
  ): Promise<GovernancePage<PendingApprovalRow>> {
    const filters = query.where ?? {};
    const threadWhere = {
      ...(filters.threadId !== undefined ? { id: filters.threadId } : {}),
      ...(filters.actorRef !== undefined ? { actorRef: filters.actorRef } : {}),
    };
    const messageWhere = {
      ...(filters.agentName !== undefined ? { agentName: filters.agentName } : {}),
      ...(Object.keys(threadWhere).length > 0 ? { thread: threadWhere } : {}),
    };
    const em = forkIn(this.em, this.schema);
    const where = {
      status: 'pending_approval' as const,
      ...(filters.toolName !== undefined ? { toolName: filters.toolName } : {}),
      ...(Object.keys(messageWhere).length > 0 ? { message: messageWhere } : {}),
      ...(filters.fromDay !== undefined || filters.toDay !== undefined
        ? {
            createdAt: {
              ...(filters.fromDay !== undefined ? { $gte: dayStartUtc(filters.fromDay) } : {}),
              ...(filters.toDay !== undefined ? { $lte: dayEndUtc(filters.toDay) } : {}),
            },
          }
        : {}),
    };
    const [rows, total] = await em.findAndCount(
      AgentToolCall,
      this.scoped(where, 'message.thread'),
      {
        orderBy: { createdAt: 'asc', id: 'asc' },
        limit: query.pageSize,
        offset: (query.page - 1) * query.pageSize,
        populate: ['message', 'message.thread'],
      },
    );
    return {
      rows: rows.map((toolCall) => ({
        toolCallId: toolCall.id,
        toolName: toolCall.toolName,
        input: toolCall.input,
        threadId: toolCall.message.thread.id,
        threadTitle: toolCall.message.thread.title,
        actorRef: toolCall.message.thread.actorRef,
        agentName: toolCall.message.agentName ?? null,
        requestedAt: toolCall.createdAt.toISOString(),
        runId: toolCall.runId ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * One run, its owning thread's headline and its tool calls — TWO queries regardless of how many
   * tools the run called. `toolCalls` comes off `agent_tool_call.run_id`, so a run recorded before
   * that column was written reports none.
   */
  async runDetail(runId: string): Promise<GovernanceRunDetail | null> {
    const em = forkIn(this.em, this.schema);
    const run = await em.findOne(AgentRun, this.scoped({ id: runId }, 'thread'), {
      populate: ['thread'],
    });
    if (run === null) {
      return null;
    }
    const toolCalls = await em.find(
      AgentToolCall,
      { runId },
      // Not the calls' input and output, which the detail does not show.
      { fields: RUN_TOOL_CALL_FIELDS, orderBy: { createdAt: 'asc', id: 'asc' } },
    );
    return {
      run: toRecentRunRow(run),
      thread: {
        threadId: run.thread.id,
        title: run.thread.title,
        actorRef: run.thread.actorRef,
        deleted: run.thread.deletedAt != null,
      },
      toolCalls: toolCalls.map(toRunToolCallRow),
      timings: toRunTimings(run),
    };
  }

  /**
   * One thread with its lifetime usage rollup, its newest runs and its newest messages. A fixed six
   * queries (thread, usage, message count, message page, that page's tool calls, runs+count) — the
   * per-message tool-call counts are ONE batched read over the returned message ids, not one per
   * message. Soft-deleted threads are returned with `deleted: true`; an audit still needs them.
   */
  async threadDetail(query: GovernanceThreadDetailQuery): Promise<GovernanceThreadDetail | null> {
    const em = forkIn(this.em, this.schema);
    const thread = await em.findOne(AgentThread, this.scoped({ id: query.threadId }, 'self'));
    if (thread === null) {
      return null;
    }
    const pricing = await this.loadPricing();
    const usageRows = await em.find(AgentTokenUsage, { thread });
    const usage = rollupThreadUsage(usageRows.map(toUsageInput), pricing);
    const messageCount = await em.count(AgentMessage, { thread });
    const messages = await em.find(
      AgentMessage,
      { thread },
      {
        fields: ['role', 'content', 'agentName', 'createdAt'],
        orderBy: MESSAGE_ORDER_NEWEST_FIRST,
        limit: query.messageLimit,
      },
    );
    const toolCallCounts = await this.toolCallCountsByMessage(
      em,
      messages.map((message) => message.id),
    );
    const [runs, runTotal] = await em.findAndCount(
      AgentRun,
      { thread },
      { orderBy: { startedAt: 'desc', id: 'desc' }, limit: query.runLimit },
    );
    return {
      thread: {
        threadId: thread.id,
        title: thread.title,
        actorRef: thread.actorRef,
        messageCount,
        totalTokens: usage.totalTokens,
        lastActivityAt: thread.updatedAt.toISOString(),
      },
      deleted: thread.deletedAt != null,
      usage,
      runs: runs.map(toRecentRunRow),
      runTotal,
      messages: messages.map((message): ThreadMessageRow => {
        const { content, truncated } = truncateDetailContent(message.content);
        return {
          messageId: message.id,
          role: message.role,
          content,
          truncated,
          agentName: message.agentName ?? null,
          toolCallCount: toolCallCounts.get(message.id) ?? 0,
          createdAt: message.createdAt.toISOString(),
        };
      }),
    };
  }

  /** Tool-call counts for a set of messages in ONE query — the detail view's no-N+1 guarantee. */
  private async toolCallCountsByMessage(
    em: EntityManager,
    messageIds: string[],
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (messageIds.length === 0) {
      return counts;
    }
    const toolCalls = await em.find(
      AgentToolCall,
      { message: { $in: messageIds } },
      { fields: ['message'] },
    );
    for (const toolCall of toolCalls) {
      counts.set(toolCall.message.id, (counts.get(toolCall.message.id) ?? 0) + 1);
    }
    return counts;
  }
}
