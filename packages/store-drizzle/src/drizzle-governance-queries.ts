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
import {
  and,
  asc,
  type Column,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  lte,
  or,
  type SQL,
  sql,
  sum,
} from 'drizzle-orm';
import {
  type AgentDialect,
  type AgentDrizzleDb,
  type AgentSchemaOptions,
  type AgentSqliteDb,
  type AgentTables,
  agentDialectOf,
  agentTablesFor,
  asBuilder,
} from './dialect.js';
import {
  type AgentRunStatus,
  agentGenuiCall,
  agentRun,
  agentThread,
  agentTokenUsage,
  agentToolCall,
} from './schema.js';

/** No error code recorded on a failed run (the caller didn't classify it). Groups those together. */
const UNCLASSIFIED_ERROR_CODE = 'unknown';
/** Bucket key for a run with no `agentName` (mirrors {@link RunAgentBreakdownRow}'s contract). */
const DEFAULT_AGENT_BUCKET = '(default)';

// The paged where-builders below narrow a wire-typed `string` filter value down to the schema
// column's literal-union `$type<...>()` before it's used in an `eq()` comparison (an unnarrowed
// `string` isn't assignable to e.g. `agentToolCall.status`'s type). An unrecognized value can never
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

const RUN_STATUSES: readonly string[] = ['running', 'completed', 'failed', 'cancelled'];
function isRunStatus(value: string): value is AgentRunStatus {
  return RUN_STATUSES.includes(value);
}

const DAY_MS = 86_400_000;

/** A column nobody asked to group by. */
const NOTHING = sql<null>`null`;

/** What {@link DrizzleGovernanceQueries}' usage sums can be split by, beyond the model. */
type UsageDimension = 'actor' | 'thread' | 'feature' | 'day';

/** The UTC day a timestamp column falls on, as days since the epoch. */
function utcDayOf(dialect: AgentDialect, column: Column): SQL<unknown> {
  if (dialect === 'postgres') return sql`floor(extract(epoch from ${column}) / 86400)`;
  // `datetime(3)` columns hold UTC; TO_DAYS counts from year 0.
  if (dialect === 'mysql') return sql`(to_days(${column}) - 719528)`;
  return sql`(${column} / 86400000)`;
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

/** Map an `agent_genui_call` row onto the core row: a NULL column is an absent field. */
function toGenuiCallRow(row: typeof agentGenuiCall.$inferSelect): GenuiCallRow {
  return {
    toolCallId: row.id,
    runId: row.runId,
    threadId: row.threadId,
    actorRef: row.actorRef,
    ...(row.agentName !== null ? { agentName: row.agentName } : {}),
    step: Number(row.step),
    toolName: row.toolName,
    channel: row.channel,
    mode: row.mode,
    modelId: row.modelId,
    attempt: Number(row.attempt),
    outcome: row.outcome,
    validity: row.validity,
    ...(row.errorCategory !== null ? { errorCategory: row.errorCategory } : {}),
    ...(row.errorMessage !== null ? { errorMessage: row.errorMessage } : {}),
    inputTokens: Number(row.inputTokens),
    outputTokens: Number(row.outputTokens),
    ...(row.costUsd !== null ? { costUsd: Number(row.costUsd) } : {}),
    ...(row.costSource !== null ? { costSource: row.costSource } : {}),
    ...(row.firstFrameMs !== null ? { firstFrameMs: Number(row.firstFrameMs) } : {}),
    ...(row.completeFrameMs !== null ? { completeFrameMs: Number(row.completeFrameMs) } : {}),
    payloadBytes: Number(row.payloadBytes),
    ...(row.payload !== null ? { payload: row.payload } : {}),
    createdAt: new Date(Number(row.createdAt)),
  };
}

/** Map a run row onto the SPI row. Shared by `recentRuns`/`runsPage`/`runDetail`/`threadDetail`. */
function toRecentRunRow(run: typeof agentRun.$inferSelect): RecentRunRow {
  return {
    runId: run.id,
    threadId: run.threadId,
    actorRef: run.actorRef,
    agentName: run.agentName ?? null,
    status: run.status,
    durationMs: run.durationMs ?? null,
    ttftMs: run.ttftMs ?? null,
    // MySQL's DOUBLE and Postgres' double precision come back as numbers; a driver that hands a
    // decimal back as a string is normalized here so the SPI row is always a number.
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

/** A run row's persisted {@link RunTimings}, or `null` when it has none. */
function toRunTimings(run: typeof agentRun.$inferSelect): RunTimings | null {
  if (!Array.isArray(run.timings)) return null;
  return {
    modelMs: run.modelMs ?? 0,
    toolsMs: run.toolsMs ?? 0,
    modelCalls: run.modelCalls ?? 0,
    toolCalls: run.toolCalls ?? 0,
    steps: run.timings,
  };
}

/** Map a tool-call row onto the run drill-down's row (execution outcome, not activity-feed shape). */
function toRunToolCallRow(
  toolCall: Pick<
    typeof agentToolCall.$inferSelect,
    | 'id'
    | 'toolName'
    | 'toolType'
    | 'status'
    | 'executionMs'
    | 'executedByRef'
    | 'error'
    | 'createdAt'
  >,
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

/** Map a Drizzle usage row onto the shared bucketer input (day derived from `createdAt`). */
function toUsageInput(
  row: Pick<
    typeof agentTokenUsage.$inferSelect,
    | 'modelId'
    | 'actorRef'
    | 'threadId'
    | 'createdAt'
    | 'inputTokens'
    | 'outputTokens'
    | 'cacheWriteTokens'
    | 'cacheReadTokens'
    | 'costUsd'
  > &
    Partial<
      Pick<
        typeof agentTokenUsage.$inferSelect,
        'feature' | 'purpose' | 'costSource' | 'audioSeconds' | 'characters' | 'requests'
      >
    >,
): GovernanceUsageInput {
  return {
    feature: row.feature ?? null,
    purpose: row.purpose ?? null,
    costSource: row.costSource ?? null,
    audioSeconds: row.audioSeconds == null ? null : Number(row.audioSeconds),
    characters: row.characters == null ? null : Number(row.characters),
    requests: row.requests ?? null,
    modelId: row.modelId,
    actorRef: row.actorRef,
    threadId: row.threadId,
    day: row.createdAt.toISOString().slice(0, 10),
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    cacheWriteTokens: row.cacheWriteTokens,
    cacheReadTokens: row.cacheReadTokens,
    costUsd: row.costUsd,
  };
}

/**
 * MySQL-compatible percentile (no `PERCENTILE_CONT`): index into an ascending-sorted array by
 * offset. `null` when there are no settled durations in range. Shared by every reliability query
 * that reports p50/p95 so the SQL and in-memory adapters compute identically.
 */
function percentileMs(sortedDurationsMs: number[], p: number): number | null {
  if (sortedDurationsMs.length === 0) {
    return null;
  }
  const offset = Math.min(sortedDurationsMs.length - 1, Math.floor(p * sortedDurationsMs.length));
  return sortedDurationsMs[offset] ?? null;
}

/**
 * {@link AgentGovernanceQueries} backed by Drizzle ORM — the read/analytics half of the store SPI,
 * mirroring {@link import('@dudousxd/nestjs-agent-store-mikro-orm')} exactly. Cost is the token
 * ledger priced against the current prices from the injected {@link AgentPricingStore}
 * (`AGENT_PRICING_STORE`), so a host that binds its own pricing store controls the cost every
 * governance surface reports. An unpriced model contributes 0 cost. Aggregation is in-process (like
 * `quotaToday`) so day-bucketing stays dialect-portable.
 */
export class DrizzleGovernanceQueries implements AgentGovernanceQueries {
  private readonly db: AgentSqliteDb;
  private readonly dialect: AgentDialect;
  private readonly t: AgentTables;

  /**
   * `tenant`: the rows these queries may see (see {@link forTenant}); absent → every row. Threads by
   * their `tenant_ref`; runs, messages, tool calls and generative-UI calls by their thread's; usage
   * by its own `tenant_ref`.
   */
  constructor(
    private readonly source: AgentDrizzleDb,
    private readonly pricingStore: AgentPricingStore,
    private readonly tenant?: TenantRowFilter,
    private readonly options: AgentSchemaOptions = {},
  ) {
    this.dialect = agentDialectOf(source);
    this.t = agentTablesFor(this.dialect, options.schema);
    this.db = asBuilder(source);
  }

  /** These queries narrowed to the rows `filter` may see — the console's tenant scope. */
  forTenant(filter: TenantRowFilter): DrizzleGovernanceQueries {
    return new DrizzleGovernanceQueries(this.source, this.pricingStore, filter, this.options);
  }

  /** The matching rule on a `tenant_ref` column; `undefined` (no condition) without a scope. */
  private tenantOn(column: Column): SQL | undefined {
    const filter = this.tenant;
    if (filter === undefined) return undefined;
    if (filter.tenant === undefined) return isNull(column);
    return filter.nulls ? or(eq(column, filter.tenant), isNull(column)) : eq(column, filter.tenant);
  }

  /** Rows keyed by a thread id whose thread the scope may see; `undefined` without a scope. */
  private threadIn(threadId: Column): SQL | undefined {
    const visible = this.tenantOn(this.t.agentThread.tenantRef);
    if (visible === undefined) return undefined;
    return inArray(
      threadId,
      this.db.select({ id: this.t.agentThread.id }).from(this.t.agentThread).where(visible),
    );
  }

  /** Tool calls (by `message_id`) on a thread the scope may see; `undefined` without a scope. */
  private toolCallIn(messageId: Column): SQL | undefined {
    const visible = this.threadIn(this.t.agentMessage.threadId);
    if (visible === undefined) return undefined;
    return inArray(
      messageId,
      this.db.select({ id: this.t.agentMessage.id }).from(this.t.agentMessage).where(visible),
    );
  }

  /** On MySQL, `column`'s bytes as a further GROUP BY key: its collation may ignore case. */
  private exactly(column: Column): SQL[] {
    return this.dialect === 'mysql' ? [sql`cast(${column} as binary)`] : [];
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

  /**
   * The usage rows in range, with only what {@link bucketUsageBreakdown} reads. It counts rows
   * without a recorded cost and splits estimated spend, so it reads the ledger row by row.
   */
  private async usageInRange(
    range: GovernanceRange | TimestampRange,
  ): Promise<GovernanceUsageInput[]> {
    const { start, end } = usageRangeBounds(range);
    const usage = this.t.agentTokenUsage;
    const rows = await this.db
      .select({
        modelId: usage.modelId,
        actorRef: usage.actorRef,
        threadId: usage.threadId,
        createdAt: usage.createdAt,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        cacheWriteTokens: usage.cacheWriteTokens,
        cacheReadTokens: usage.cacheReadTokens,
        costUsd: usage.costUsd,
        requests: usage.requests,
        feature: usage.feature,
        purpose: usage.purpose,
        costSource: usage.costSource,
        audioSeconds: usage.audioSeconds,
        characters: usage.characters,
      })
      .from(usage)
      .where(
        and(gte(usage.createdAt, start), lt(usage.createdAt, end), this.tenantOn(usage.tenantRef)),
      );
    return rows.map(toUsageInput);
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
    const { start, end } = usageRangeBounds(range);
    const usage = this.t.agentTokenUsage;
    const actorRef = by.includes('actor') ? usage.actorRef : NOTHING;
    const threadId = by.includes('thread') ? usage.threadId : NOTHING;
    const feature = by.includes('feature') ? usage.feature : NOTHING;
    const purpose = by.includes('feature') ? usage.purpose : NOTHING;
    const day = by.includes('day') ? utcDayOf(this.dialect, usage.createdAt) : NOTHING;
    const unpriced = sql`case when ${usage.costUsd} is null then 1 else 0 end`;
    const keys = [
      usage.modelId,
      ...(by.includes('actor') ? [usage.actorRef] : []),
      ...(by.includes('thread') ? [usage.threadId] : []),
      ...(by.includes('feature') ? [usage.feature, usage.purpose] : []),
    ];
    const rows = (await this.db
      .select({
        modelId: usage.modelId,
        actorRef,
        threadId,
        feature,
        purpose,
        day,
        unpriced,
        requests: sql`sum(coalesce(${usage.requests}, 1))`,
        inputTokens: sum(usage.inputTokens),
        outputTokens: sum(usage.outputTokens),
        cacheWriteTokens: sum(usage.cacheWriteTokens),
        cacheReadTokens: sum(usage.cacheReadTokens),
        audioSeconds: sum(usage.audioSeconds),
        characters: sum(usage.characters),
        costUsd: sum(usage.costUsd),
      })
      .from(usage)
      .where(
        and(gte(usage.createdAt, start), lt(usage.createdAt, end), this.tenantOn(usage.tenantRef)),
      )
      .groupBy(
        ...keys,
        ...keys.flatMap((key) => this.exactly(key)),
        ...(by.includes('day') ? [day] : []),
        unpriced,
      )) as Record<string, unknown>[];
    return rows.map((row) => ({
      modelId: String(row.modelId),
      actorRef: row.actorRef === null ? '' : String(row.actorRef),
      threadId: row.threadId === null ? null : String(row.threadId),
      feature: row.feature as string | null,
      purpose: row.purpose as string | null,
      day: row.day === null ? '' : new Date(Number(row.day) * DAY_MS).toISOString().slice(0, 10),
      requests: Number(row.requests),
      inputTokens: Number(row.inputTokens),
      outputTokens: Number(row.outputTokens),
      cacheWriteTokens: Number(row.cacheWriteTokens ?? 0),
      cacheReadTokens: Number(row.cacheReadTokens ?? 0),
      audioSeconds: Number(row.audioSeconds ?? 0),
      characters: Number(row.characters ?? 0),
      costUsd: Number(row.unpriced) === 1 ? null : Number(row.costUsd),
    }));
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
    const pricing = await this.loadPricing();
    return bucketUsageBreakdown(await this.usageInRange(range), pricing, filter);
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
    const pricing = await this.loadPricing();
    const rows = await this.usageSums(range, ['thread']);
    const threadIds = [
      ...new Set(rows.flatMap((row) => (row.threadId === null ? [] : [row.threadId]))),
    ];
    if (threadIds.length === 0) {
      return [];
    }
    const threads = await this.db
      .select({
        id: this.t.agentThread.id,
        title: this.t.agentThread.title,
        actorRef: this.t.agentThread.actorRef,
      })
      .from(this.t.agentThread)
      .where(and(inArray(this.t.agentThread.id, threadIds), isNull(this.t.agentThread.deletedAt)));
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
    const rows = await this.db
      .select({
        toolCallId: this.t.agentToolCall.id,
        toolName: this.t.agentToolCall.toolName,
        toolType: this.t.agentToolCall.toolType,
        status: this.t.agentToolCall.status,
        threadId: this.t.agentMessage.threadId,
        createdAt: this.t.agentToolCall.createdAt,
        runId: this.t.agentToolCall.runId,
      })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .where(this.threadIn(this.t.agentMessage.threadId))
      .orderBy(desc(this.t.agentToolCall.createdAt), desc(this.t.agentToolCall.id))
      .limit(limit);
    return rows.map((row) => ({
      toolCallId: row.toolCallId,
      toolName: row.toolName,
      toolType: row.toolType,
      status: row.status,
      threadId: row.threadId,
      createdAt: row.createdAt.toISOString(),
      runId: row.runId,
    }));
  }

  /**
   * Message counts and token totals for a whole set of threads in TWO grouped queries, not two per
   * thread — a 200-row page used to cost four hundred round trips. Mirrors the MikroORM adapter's
   * `threadRollups`, which reaches the same numbers without a QueryBuilder.
   */
  private async threadRollups(
    threadIds: string[],
  ): Promise<Map<string, { messageCount: number; totalTokens: number }>> {
    const rollups = new Map<string, { messageCount: number; totalTokens: number }>(
      threadIds.map((threadId) => [threadId, { messageCount: 0, totalTokens: 0 }]),
    );
    if (threadIds.length === 0) {
      return rollups;
    }
    const messageCounts = await this.db
      .select({ threadId: this.t.agentMessage.threadId, value: count() })
      .from(this.t.agentMessage)
      .where(inArray(this.t.agentMessage.threadId, threadIds))
      .groupBy(this.t.agentMessage.threadId);
    for (const row of messageCounts) {
      const bucket = rollups.get(row.threadId);
      if (bucket !== undefined) {
        bucket.messageCount = row.value;
      }
    }
    const usageTotals = await this.db
      .select({
        threadId: this.t.agentTokenUsage.threadId,
        inputTokens: sum(this.t.agentTokenUsage.inputTokens),
        outputTokens: sum(this.t.agentTokenUsage.outputTokens),
      })
      .from(this.t.agentTokenUsage)
      .where(inArray(this.t.agentTokenUsage.threadId, threadIds))
      .groupBy(this.t.agentTokenUsage.threadId);
    for (const row of usageTotals) {
      if (row.threadId === null) continue;
      const bucket = rollups.get(row.threadId);
      if (bucket !== undefined) {
        // Drizzle types SUM() as string|null (a dialect can widen it past a JS number).
        bucket.totalTokens = Number(row.inputTokens ?? 0) + Number(row.outputTokens ?? 0);
      }
    }
    return rollups;
  }

  /** Decorate an ordered thread list with its batched rollups, preserving the incoming order. */
  private async toThreadActivityRows(
    threads: (typeof agentThread.$inferSelect)[],
  ): Promise<ThreadActivityRow[]> {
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
    const threads = await this.db
      .select()
      .from(this.t.agentThread)
      .where(and(isNull(this.t.agentThread.deletedAt), this.tenantOn(this.t.agentThread.tenantRef)))
      .orderBy(desc(this.t.agentThread.updatedAt), desc(this.t.agentThread.id))
      .limit(limit);
    return this.toThreadActivityRows(threads);
  }

  /** The range's runs the scope may see. */
  private runsWithin(range: GovernanceRange): SQL | undefined {
    const { start, end } = dayBoundsUtc(range);
    const run = this.t.agentRun;
    return and(gte(run.startedAt, start), lte(run.startedAt, end), this.threadIn(run.threadId));
  }

  /**
   * {@link percentileMs} of `column` over the `total` runs of `where` that have one, read off the
   * ordered column by offset rather than by loading every duration.
   */
  private async percentileOf(
    column: AgentTables['agentRun']['durationMs'] | AgentTables['agentRun']['ttftMs'],
    where: SQL | undefined,
    total: number,
    p: number,
  ): Promise<number | null> {
    if (total === 0) return null;
    const [row] = await this.db
      .select({ value: column })
      .from(this.t.agentRun)
      .where(and(where, isNotNull(column)))
      .orderBy(asc(column))
      .limit(1)
      .offset(Math.min(total - 1, Math.floor(p * total)));
    return row?.value ?? null;
  }

  async runMetrics(range: GovernanceRange): Promise<RunMetrics> {
    const run = this.t.agentRun;
    const within = this.runsWithin(range);
    const settled = or(eq(run.status, 'completed'), eq(run.status, 'failed'));
    // A person waited for the first token of a completed TOP-LEVEL turn only: a delegated child
    // streams into its parent's turn.
    const waitedFor = and(eq(run.status, 'completed'), isNull(run.parentRunId));
    const countIf = (condition: SQL | undefined) =>
      sql<unknown>`sum(case when ${condition} then 1 else 0 end)`;
    const [row] = await this.db
      .select({
        runs: count(),
        completed: countIf(eq(run.status, 'completed')),
        failed: countIf(eq(run.status, 'failed')),
        retries: sum(run.retries),
        durations: countIf(and(settled, isNotNull(run.durationMs))),
        ttfts: countIf(and(waitedFor, isNotNull(run.ttftMs))),
      })
      .from(run)
      .where(within);
    const runs = Number(row?.runs ?? 0);
    const completed = Number(row?.completed ?? 0);
    const durations = Number(row?.durations ?? 0);
    const ttfts = Number(row?.ttfts ?? 0);
    const [durationP50Ms, durationP95Ms, ttftP50Ms, ttftP95Ms] = await Promise.all([
      this.percentileOf(run.durationMs, and(within, settled), durations, 0.5),
      this.percentileOf(run.durationMs, and(within, settled), durations, 0.95),
      this.percentileOf(run.ttftMs, and(within, waitedFor), ttfts, 0.5),
      this.percentileOf(run.ttftMs, and(within, waitedFor), ttfts, 0.95),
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
    const run = this.t.agentRun;
    const rows = await this.db
      .select({
        agentName: run.agentName,
        runs: count(),
        failed: sql<unknown>`sum(case when ${eq(run.status, 'failed')} then 1 else 0 end)`,
        retries: sum(run.retries),
      })
      .from(run)
      .where(this.runsWithin(range))
      .groupBy(run.agentName, ...this.exactly(run.agentName));
    const byAgent = new Map<string, { runs: number; failed: number; retries: number }>();
    for (const row of rows) {
      // An unnamed run and one named like the default bucket are one bucket.
      const agentName = row.agentName ?? DEFAULT_AGENT_BUCKET;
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
    const run = this.t.agentRun;
    const rows = await this.db
      .select({ errorCode: run.errorCode, runs: count() })
      .from(run)
      .where(and(this.runsWithin(range), eq(run.status, 'failed')))
      .groupBy(run.errorCode, ...this.exactly(run.errorCode));
    const byError = new Map<string, number>();
    for (const row of rows) {
      const errorCode = row.errorCode ?? UNCLASSIFIED_ERROR_CODE;
      byError.set(errorCode, (byError.get(errorCode) ?? 0) + Number(row.runs));
    }
    const result: RunErrorBreakdownRow[] = [];
    for (const [errorCode, errorCount] of byError) {
      result.push({ errorCode, count: errorCount });
    }
    result.sort(
      (left, right) => right.count - left.count || left.errorCode.localeCompare(right.errorCode),
    );
    return result;
  }

  async runTrend(range: GovernanceRange): Promise<RunTrendPoint[]> {
    const run = this.t.agentRun;
    const day = utcDayOf(this.dialect, run.startedAt);
    const rows = await this.db
      .select({
        day,
        runs: count(),
        failed: sql<unknown>`sum(case when ${eq(run.status, 'failed')} then 1 else 0 end)`,
      })
      .from(run)
      .where(this.runsWithin(range))
      .groupBy(day);
    return rows
      .map((row) => ({
        day: new Date(Number(row.day) * DAY_MS).toISOString().slice(0, 10),
        runs: Number(row.runs),
        failed: Number(row.failed),
      }))
      .sort((left, right) => left.day.localeCompare(right.day));
  }

  async recentRuns(limit: number): Promise<RecentRunRow[]> {
    const runs = await this.db
      .select()
      .from(this.t.agentRun)
      .where(this.threadIn(this.t.agentRun.threadId))
      .orderBy(desc(this.t.agentRun.startedAt), desc(this.t.agentRun.id))
      .limit(limit);
    return runs.map(toRecentRunRow);
  }

  /**
   * Tool calls sitting `pending_approval`, oldest first (an inbox drains from the back), joined
   * through their message to the owning thread for title/actorRef and to the message itself for
   * `agentName` (null when the message carries none).
   */
  async pendingApprovals(limit: number): Promise<PendingApprovalRow[]> {
    const rows = await this.db
      .select({
        toolCallId: this.t.agentToolCall.id,
        toolName: this.t.agentToolCall.toolName,
        input: this.t.agentToolCall.input,
        threadId: this.t.agentThread.id,
        threadTitle: this.t.agentThread.title,
        actorRef: this.t.agentThread.actorRef,
        agentName: this.t.agentMessage.agentName,
        requestedAt: this.t.agentToolCall.createdAt,
        runId: this.t.agentToolCall.runId,
      })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .innerJoin(this.t.agentThread, eq(this.t.agentMessage.threadId, this.t.agentThread.id))
      .where(
        and(
          eq(this.t.agentToolCall.status, 'pending_approval'),
          this.tenantOn(this.t.agentThread.tenantRef),
        ),
      )
      .orderBy(this.t.agentToolCall.createdAt, this.t.agentToolCall.id)
      .limit(limit);
    return rows.map((row) => ({
      toolCallId: row.toolCallId,
      toolName: row.toolName,
      input: row.input,
      threadId: row.threadId,
      threadTitle: row.threadTitle,
      actorRef: row.actorRef,
      agentName: row.agentName ?? null,
      requestedAt: row.requestedAt.toISOString(),
      runId: row.runId,
    }));
  }

  /**
   * Per-tool call/failure/rejection/latency rollup over the range, highest call count first.
   * `p50ExecutionMs`/`p95ExecutionMs` are computed over calls that recorded a non-null `executionMs`
   * (regardless of their final status); both `null` when none did. Percentiles are taken in-process
   * off the sorted sample rather than in SQL, matching the MikroORM adapter — MySQL has no
   * `PERCENTILE_CONT` and one portable implementation beats three dialect-specific ones.
   */
  async toolStats(range: GovernanceRange): Promise<ToolStatRow[]> {
    const { start, end } = dayBoundsUtc(range);
    const calls = await this.db
      .select({
        toolName: this.t.agentToolCall.toolName,
        toolType: this.t.agentToolCall.toolType,
        status: this.t.agentToolCall.status,
        executionMs: this.t.agentToolCall.executionMs,
      })
      .from(this.t.agentToolCall)
      .where(
        and(
          gte(this.t.agentToolCall.createdAt, start),
          lte(this.t.agentToolCall.createdAt, end),
          this.toolCallIn(this.t.agentToolCall.messageId),
        ),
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
      const key = `${call.toolName} ${call.toolType}`;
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
   * an empty page rather than issuing a query. Joins `agent_message` unconditionally (like
   * `recentToolCalls`) to resolve `threadId` and to support the `threadId` filter.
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
    const whereClause = and(
      filters?.toolName !== undefined
        ? eq(this.t.agentToolCall.toolName, filters.toolName)
        : undefined,
      filters?.toolType !== undefined && isToolKind(filters.toolType)
        ? eq(this.t.agentToolCall.toolType, filters.toolType)
        : undefined,
      filters?.status !== undefined && isToolCallStatus(filters.status)
        ? eq(this.t.agentToolCall.status, filters.status)
        : undefined,
      filters?.threadId !== undefined
        ? eq(this.t.agentMessage.threadId, filters.threadId)
        : undefined,
      filters?.fromDay !== undefined
        ? gte(this.t.agentToolCall.createdAt, dayStartUtc(filters.fromDay))
        : undefined,
      filters?.toDay !== undefined
        ? lte(this.t.agentToolCall.createdAt, dayEndUtc(filters.toDay))
        : undefined,
      this.threadIn(this.t.agentMessage.threadId),
    );
    const [totalRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .where(whereClause);
    const rows = await this.db
      .select({
        toolCallId: this.t.agentToolCall.id,
        toolName: this.t.agentToolCall.toolName,
        toolType: this.t.agentToolCall.toolType,
        status: this.t.agentToolCall.status,
        threadId: this.t.agentMessage.threadId,
        createdAt: this.t.agentToolCall.createdAt,
        runId: this.t.agentToolCall.runId,
      })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .where(whereClause)
      .orderBy(desc(this.t.agentToolCall.createdAt), desc(this.t.agentToolCall.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);
    return {
      rows: rows.map((row) => ({
        toolCallId: row.toolCallId,
        toolName: row.toolName,
        toolType: row.toolType,
        status: row.status,
        threadId: row.threadId,
        createdAt: row.createdAt.toISOString(),
        runId: row.runId,
      })),
      total: totalRow?.value ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Paged, filterable thread activity, newest-first (same ordering as {@link recentThreads}).
   * `title` is a case-insensitive substring match via `lower(...)` on both sides (portable across
   * dialects, regardless of the underlying column collation). Soft-deleted threads are excluded,
   * mirroring `recentThreads`.
   */
  async threadsPage(
    query: GovernancePageQuery<ThreadWhere>,
  ): Promise<GovernancePage<ThreadActivityRow>> {
    const filters = query.where;
    const whereClause = and(
      isNull(this.t.agentThread.deletedAt),
      filters?.actorRef !== undefined
        ? eq(this.t.agentThread.actorRef, filters.actorRef)
        : undefined,
      filters?.title !== undefined
        ? like(sql`lower(${this.t.agentThread.title})`, `%${filters.title.toLowerCase()}%`)
        : undefined,
      filters?.fromDay !== undefined
        ? gte(this.t.agentThread.updatedAt, dayStartUtc(filters.fromDay))
        : undefined,
      filters?.toDay !== undefined
        ? lte(this.t.agentThread.updatedAt, dayEndUtc(filters.toDay))
        : undefined,
      this.tenantOn(this.t.agentThread.tenantRef),
    );
    const [totalRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentThread)
      .where(whereClause);
    const threads = await this.db
      .select()
      .from(this.t.agentThread)
      .where(whereClause)
      .orderBy(desc(this.t.agentThread.updatedAt), desc(this.t.agentThread.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);
    const rows = await this.toThreadActivityRows(threads);
    return { rows, total: totalRow?.value ?? 0, page: query.page, pageSize: query.pageSize };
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
    const whereClause = and(
      filters?.agentName !== undefined
        ? eq(this.t.agentRun.agentName, filters.agentName)
        : undefined,
      filters?.status !== undefined && isRunStatus(filters.status)
        ? eq(this.t.agentRun.status, filters.status)
        : undefined,
      filters?.errorCode !== undefined
        ? eq(this.t.agentRun.errorCode, filters.errorCode)
        : undefined,
      filters?.threadId !== undefined ? eq(this.t.agentRun.threadId, filters.threadId) : undefined,
      filters?.fromDay !== undefined
        ? gte(this.t.agentRun.startedAt, dayStartUtc(filters.fromDay))
        : undefined,
      filters?.toDay !== undefined
        ? lte(this.t.agentRun.startedAt, dayEndUtc(filters.toDay))
        : undefined,
      this.threadIn(this.t.agentRun.threadId),
    );
    const [totalRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentRun)
      .where(whereClause);
    const runs = await this.db
      .select()
      .from(this.t.agentRun)
      .where(whereClause)
      .orderBy(desc(this.t.agentRun.startedAt), desc(this.t.agentRun.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);
    return {
      rows: runs.map(toRecentRunRow),
      total: totalRow?.value ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /**
   * Paged, filterable approvals inbox, oldest first — the same ordering as {@link pendingApprovals},
   * now with the `total` that method structurally cannot report. The join to `agent_message` /
   * `agent_thread` is unconditional (it already resolves title/actor/agentName), so the `threadId`/
   * `actorRef`/`agentName` filters cost nothing extra.
   *
   * The order is TOTAL (`created_at asc, id asc`, and `id` is the primary key), so no row can land on
   * two pages or on none for a given snapshot. Ascending order also means a newly requested approval
   * appends past the last page instead of shifting the page an operator is currently reading.
   */
  async approvalsPage(
    query: GovernancePageQuery<ApprovalWhere>,
  ): Promise<GovernancePage<PendingApprovalRow>> {
    const filters = query.where;
    const whereClause = and(
      eq(this.t.agentToolCall.status, 'pending_approval'),
      filters?.toolName !== undefined
        ? eq(this.t.agentToolCall.toolName, filters.toolName)
        : undefined,
      filters?.threadId !== undefined ? eq(this.t.agentThread.id, filters.threadId) : undefined,
      filters?.actorRef !== undefined
        ? eq(this.t.agentThread.actorRef, filters.actorRef)
        : undefined,
      filters?.agentName !== undefined
        ? eq(this.t.agentMessage.agentName, filters.agentName)
        : undefined,
      filters?.fromDay !== undefined
        ? gte(this.t.agentToolCall.createdAt, dayStartUtc(filters.fromDay))
        : undefined,
      filters?.toDay !== undefined
        ? lte(this.t.agentToolCall.createdAt, dayEndUtc(filters.toDay))
        : undefined,
      this.tenantOn(this.t.agentThread.tenantRef),
    );
    const [totalRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .innerJoin(this.t.agentThread, eq(this.t.agentMessage.threadId, this.t.agentThread.id))
      .where(whereClause);
    const rows = await this.db
      .select({
        toolCallId: this.t.agentToolCall.id,
        toolName: this.t.agentToolCall.toolName,
        input: this.t.agentToolCall.input,
        threadId: this.t.agentThread.id,
        threadTitle: this.t.agentThread.title,
        actorRef: this.t.agentThread.actorRef,
        agentName: this.t.agentMessage.agentName,
        requestedAt: this.t.agentToolCall.createdAt,
        runId: this.t.agentToolCall.runId,
      })
      .from(this.t.agentToolCall)
      .innerJoin(this.t.agentMessage, eq(this.t.agentToolCall.messageId, this.t.agentMessage.id))
      .innerJoin(this.t.agentThread, eq(this.t.agentMessage.threadId, this.t.agentThread.id))
      .where(whereClause)
      .orderBy(asc(this.t.agentToolCall.createdAt), asc(this.t.agentToolCall.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);
    return {
      rows: rows.map((row) => ({
        toolCallId: row.toolCallId,
        toolName: row.toolName,
        input: row.input,
        threadId: row.threadId,
        threadTitle: row.threadTitle,
        actorRef: row.actorRef,
        agentName: row.agentName ?? null,
        requestedAt: row.requestedAt.toISOString(),
        runId: row.runId,
      })),
      total: totalRow?.value ?? 0,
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
    const [row] = await this.db
      .select({ run: this.t.agentRun, thread: this.t.agentThread })
      .from(this.t.agentRun)
      .innerJoin(this.t.agentThread, eq(this.t.agentRun.threadId, this.t.agentThread.id))
      .where(and(eq(this.t.agentRun.id, runId), this.tenantOn(this.t.agentThread.tenantRef)))
      .limit(1);
    if (row === undefined) {
      return null;
    }
    // Not the calls' input and output, which the detail does not show.
    const call = this.t.agentToolCall;
    const toolCalls = await this.db
      .select({
        id: call.id,
        toolName: call.toolName,
        toolType: call.toolType,
        status: call.status,
        executionMs: call.executionMs,
        executedByRef: call.executedByRef,
        error: call.error,
        createdAt: call.createdAt,
      })
      .from(this.t.agentToolCall)
      .where(eq(this.t.agentToolCall.runId, runId))
      .orderBy(asc(this.t.agentToolCall.createdAt), asc(this.t.agentToolCall.id));
    return {
      run: toRecentRunRow(row.run),
      thread: {
        threadId: row.thread.id,
        title: row.thread.title,
        actorRef: row.thread.actorRef,
        deleted: row.thread.deletedAt != null,
      },
      toolCalls: toolCalls.map(toRunToolCallRow),
      timings: toRunTimings(row.run),
    };
  }

  /**
   * One thread with its lifetime usage rollup, its newest runs and its newest messages. A fixed six
   * queries (thread, usage, message count, message page, that page's tool-call counts, runs+count) —
   * the per-message tool-call counts are ONE grouped read over the returned message ids, not one per
   * message. Soft-deleted threads are returned with `deleted: true`; an audit still needs them.
   */
  async threadDetail(query: GovernanceThreadDetailQuery): Promise<GovernanceThreadDetail | null> {
    const [thread] = await this.db
      .select()
      .from(this.t.agentThread)
      .where(
        and(eq(this.t.agentThread.id, query.threadId), this.tenantOn(this.t.agentThread.tenantRef)),
      )
      .limit(1);
    if (thread === undefined) {
      return null;
    }
    const pricing = await this.loadPricing();
    const usageRows = await this.db
      .select()
      .from(this.t.agentTokenUsage)
      .where(eq(this.t.agentTokenUsage.threadId, thread.id));
    const usage = rollupThreadUsage(usageRows.map(toUsageInput), pricing);
    const [messageCountRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentMessage)
      .where(eq(this.t.agentMessage.threadId, thread.id));
    const messages = await this.db
      .select({
        id: this.t.agentMessage.id,
        role: this.t.agentMessage.role,
        content: this.t.agentMessage.content,
        agentName: this.t.agentMessage.agentName,
        createdAt: this.t.agentMessage.createdAt,
      })
      .from(this.t.agentMessage)
      .where(eq(this.t.agentMessage.threadId, thread.id))
      .orderBy(
        // Append order (see DrizzleAgentStore's message order), newest first.
        desc(sql`coalesce(${this.t.agentMessage.seq}, 0)`),
        desc(this.t.agentMessage.createdAt),
        desc(this.t.agentMessage.id),
      )
      .limit(query.messageLimit);
    const toolCallCounts = await this.toolCallCountsByMessage(
      messages.map((message) => message.id),
    );
    const [runTotalRow] = await this.db
      .select({ value: count() })
      .from(this.t.agentRun)
      .where(eq(this.t.agentRun.threadId, thread.id));
    const runs = await this.db
      .select()
      .from(this.t.agentRun)
      .where(eq(this.t.agentRun.threadId, thread.id))
      .orderBy(desc(this.t.agentRun.startedAt), desc(this.t.agentRun.id))
      .limit(query.runLimit);
    return {
      thread: {
        threadId: thread.id,
        title: thread.title,
        actorRef: thread.actorRef,
        messageCount: messageCountRow?.value ?? 0,
        totalTokens: usage.totalTokens,
        lastActivityAt: thread.updatedAt.toISOString(),
      },
      deleted: thread.deletedAt != null,
      usage,
      runs: runs.map(toRecentRunRow),
      runTotal: runTotalRow?.value ?? 0,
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

  /** Generative-UI stats over the `agent_genui_call` rows created in the (UTC, inclusive) day range. */
  async genuiStats(range: GovernanceRange): Promise<GenuiStats> {
    const { start, end } = dayBoundsUtc(range);
    const table = this.t.agentGenuiCall;
    // The sampled payloads stay in the database: the stats never look at them.
    const { payload: _payload, ...columns } = getTableColumns(table);
    const rows = await this.db
      .select(columns)
      .from(table)
      .where(
        and(
          gte(table.createdAt, start.getTime()),
          lte(table.createdAt, end.getTime()),
          this.threadIn(table.threadId),
        ),
      );
    return summarizeGenuiCalls(rows.map((row) => toGenuiCallRow({ ...row, payload: null })));
  }

  /** Tool-call counts for a set of messages in ONE grouped query — the detail view's no-N+1 guarantee. */
  private async toolCallCountsByMessage(messageIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (messageIds.length === 0) {
      return counts;
    }
    const rows = await this.db
      .select({ messageId: this.t.agentToolCall.messageId, value: count() })
      .from(this.t.agentToolCall)
      .where(inArray(this.t.agentToolCall.messageId, messageIds))
      .groupBy(this.t.agentToolCall.messageId);
    for (const row of rows) {
      counts.set(row.messageId, row.value);
    }
    return counts;
  }
}
