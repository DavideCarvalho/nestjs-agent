import type {
  ActionProposal,
  Actor,
  AgentHostContext,
  AgentUiComponent,
  CostSource,
  GenuiErrorCategory,
  GenuiToolMarker,
  GenuiValidity,
  MemoryOrigin,
  MessageAttachment,
  MessageFeedback,
  MessageRole,
  MessageUsage,
  PageContext,
  QueuePause,
  RecordGenuiCallInput,
  RunStepTiming,
  ToolCallRequest,
  ToolCallStatus,
  ToolConfirmation,
  ToolKind,
  ToolResult,
  UsagePurpose,
} from '@dudousxd/nestjs-agent-core';
import type { UiCapabilities } from '@dudousxd/nestjs-agent-core/genui';
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * Drizzle schema mirroring the MikroORM agent entities (same logical columns/relations):
 * threads, messages, tool calls, token usage, model pricing, run outcomes and the RAG ingestion
 * ledger. Targets the SQLite core so the
 * db-test runs on an in-memory better-sqlite3; timestamps are stored as integer epoch-ms columns
 * (`{ mode: 'timestamp_ms' }`) which Drizzle round-trips to/from JS `Date`, and the model-facing
 * message extras (tool calls/results, follow-ups, usage) live in JSON `text` columns.
 */

/**
 * A conversation thread. `deletedAt` drives soft delete: a deleted thread is hidden from
 * {@link import('./drizzle-agent-store.js').DrizzleAgentStore.getThread}/`listThreads` but its
 * row survives.
 */
export const agentThread = sqliteTable(
  'agent_thread',
  {
    id: text('id').primaryKey(),
    actorRef: text('actor_ref').notNull(),
    tenantRef: text('tenant_ref'),
    title: text('title').notNull(),
    transient: integer('transient', { mode: 'boolean' }).notNull().default(false),
    activeStreamId: text('active_stream_id'),
    /** The agent a new turn on this thread defaults to when the caller names none. */
    defaultAgent: text('default_agent'),
    /** The model every turn on this thread runs on unless the send names one; `null` → default. */
    model: text('model'),
    /** The persona a send on this thread runs under when it names none; `null` → the agent's default. */
    persona: text('persona'),
    /** Why the thread's message queue stopped draining; `null` → it drains. */
    queuePause: text('queue_pause', { mode: 'json' }).$type<QueuePause>(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('agent_thread_actor_updated_idx').on(table.actorRef, table.updatedAt),
    // `ownerOfActiveStream` reads by run id on every stream attach and reconnect.
    index('agent_thread_active_stream_idx').on(table.activeStreamId),
  ],
);

/**
 * One stored message in a thread. The model-facing extras (`toolCalls`/`toolResults`/
 * `followUps`/`usage`) are folded into nullable JSON columns so a single row round-trips to a
 * {@link import('@dudousxd/nestjs-agent-core').StoredMessage}. `threadId` cascades on delete.
 */
export const agentMessage = sqliteTable(
  'agent_message',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => agentThread.id, { onDelete: 'cascade' }),
    role: text('role').$type<MessageRole>().notNull(),
    actionProposalOutcome: text('action_proposal_outcome'),
    content: text('content').notNull(),
    toolCalls: text('tool_calls', { mode: 'json' }).$type<ToolCallRequest[]>(),
    toolResults: text('tool_results', { mode: 'json' }).$type<ToolResult[]>(),
    attachments: text('attachments', { mode: 'json' }).$type<MessageAttachment[]>(),
    followUps: text('follow_ups', { mode: 'json' }).$type<string[]>(),
    usage: text('usage', { mode: 'json' }).$type<MessageUsage>(),
    agentName: text('agent_name'),
    /** The persona the turn that wrote this message ran under; `null` → none. */
    persona: text('persona'),
    runId: text('run_id'),
    /** The step's streamed thinking; `null` when the model produced none. */
    reasoning: text('reasoning'),
    reasoningMs: integer('reasoning_ms'),
    /** Components pushed during the step (`ui` stream frames), replayed on reload. */
    ui: text('ui', { mode: 'json' }).$type<AgentUiComponent[]>(),
    /** The thread owner's thumbs-up/down (+ comment); `null` when unrated. Not copied on fork. */
    feedback: text('feedback', { mode: 'json' }).$type<MessageFeedback>(),
    /**
     * The message's place in its thread, 1-based, assigned on append — what orders a transcript.
     * `created_at` cannot: two messages of one turn routinely share a timestamp, and the uuid that
     * broke the tie is random. `null` on a row from before the column; those sort first.
     */
    seq: integer('seq'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('agent_message_thread_created_idx').on(table.threadId, table.createdAt),
    // Transcript reads order a thread's messages by `seq`.
    index('agent_message_thread_seq_idx').on(table.threadId, table.seq),
  ],
);

/**
 * A tool call requested during an assistant turn. The pk is the model-supplied `toolCallId`.
 *
 * `messageId` carries its own index rather than relying on the foreign key: MySQL indexes a foreign
 * key column for you, Postgres does not — and every message-scoped read here filters on it (the
 * thread reader's `IN (…)` over a turn's calls, and `truncateFrom`'s delete).
 */
export const agentToolCall = sqliteTable(
  'agent_tool_call',
  {
    proposalId: text('proposal_id'),
    id: text('id').primaryKey(),
    messageId: text('message_id')
      .notNull()
      .references(() => agentMessage.id, { onDelete: 'cascade' }),
    toolName: text('tool_name').notNull(),
    toolType: text('tool_type').$type<ToolKind>().notNull(),
    input: text('input', { mode: 'json' }),
    output: text('output', { mode: 'json' }),
    status: text('status').$type<ToolCallStatus>().notNull(),
    executedByRef: text('executed_by_ref'),
    executionMs: integer('execution_ms'),
    error: text('error'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    executedAt: integer('executed_at', { mode: 'timestamp_ms' }),
    /** The run (turn) this call belongs to, for a trace deep-link; null for a pre-rollout row. */
    runId: text('run_id'),
    /** Resolved per-call wording; null falls back to presentation templates. */
    confirmation: text('confirmation', { mode: 'json' }).$type<ToolConfirmation>(),
    /** Who had to approve it (`requester` or a role); null for a call no policy put to anyone. */
    approver: text('approver'),
    /** When the approval request lapses; null → never. */
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
    /** The approval covers later calls of this tool in this thread. */
    remember: integer('remember', { mode: 'boolean' }),
    /** The surface the decision came through (`web`, `slack`, `remembered`, …). */
    decidedVia: text('decided_via'),
  },
  (table) => [
    index('agent_tool_call_message_idx').on(table.messageId),
    // The approvals inbox: `pending_approval`, oldest first.
    index('agent_tool_call_status_created_idx').on(table.status, table.createdAt),
    index('agent_tool_call_run_idx').on(table.runId),
    index('agent_tool_call_created_idx').on(table.createdAt),
  ],
);

/**
 * A message sent while a turn was running on its thread, waiting to run after it — see the core
 * `ChatQueueStore`. Not part of the transcript: the turn it starts appends it as its user message,
 * and the row is deleted as it starts. `position` orders a thread's queue (head first); it is
 * rewritten on a move, and only ever compared within one thread. `threadId` cascades on delete.
 */
export const agentQueuedMessage = sqliteTable(
  'agent_queued_message',
  {
    uiCapabilities: text('ui_capabilities', { mode: 'json' }).$type<UiCapabilities>(),
    hostContext: text('host_context', { mode: 'json' }).$type<AgentHostContext>(),
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => agentThread.id, { onDelete: 'cascade' }),
    /** Who queued it — the turn it starts runs as this actor. */
    actor: text('actor', { mode: 'json' }).$type<Actor>().notNull(),
    content: text('content').notNull(),
    attachments: text('attachments', { mode: 'json' }).$type<MessageAttachment[]>(),
    agentName: text('agent_name'),
    /** The persona the send resolved — what the message starts under. */
    persona: text('persona'),
    model: text('model'),
    pageContext: text('page_context', { mode: 'json' }).$type<PageContext>(),
    interrupt: integer('interrupt', { mode: 'boolean' }).notNull().default(false),
    position: integer('position').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('agent_queued_message_thread_position_idx').on(table.threadId, table.position)],
);

/** A token-usage ledger row, summed per actor per day by `quotaToday`. */
export const agentTokenUsage = sqliteTable(
  'agent_token_usage',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      // NULL for usage recorded outside any conversation (`AgentService.recordUsage`).
      .references(() => agentThread.id, { onDelete: 'cascade' }),
    actorRef: text('actor_ref').notNull(),
    messageId: text('message_id'),
    modelId: text('model_id').notNull(),
    purpose: text('purpose').$type<UsagePurpose>().notNull(),
    inputTokens: integer('input_tokens').notNull(),
    outputTokens: integer('output_tokens').notNull(),
    /** Subset of `inputTokens` written to the prompt cache this turn; null when not reported. */
    cacheWriteTokens: integer('cache_write_tokens'),
    /** Subset of `inputTokens` served from the prompt cache this turn; null when not reported. */
    cacheReadTokens: integer('cache_read_tokens'),
    /** The turn's USD cost: provider-reported, or estimated from the price row (see `costSource`); null when unpriced. */
    costUsd: real('cost_usd'),
    /** Where `cost_usd` came from: `'provider'` (reported) or `'estimate'` (tokens × the price row); null on rows from before it existed (reported). */
    costSource: text('cost_source').$type<CostSource>(),
    /** The run the row belongs to. */
    runId: text('run_id'),
    /** What the spend was for: `agent:<name>` for an agent turn, the app's own otherwise; null → `agent`. */
    feature: text('feature'),
    provider: text('provider'),
    tenantRef: text('tenant_ref'),
    /** Units a row bills by when they are not tokens. */
    audioSeconds: real('audio_seconds'),
    characters: integer('characters'),
    requests: integer('requests'),
    /** The caller's own JSON, never read by the library. */
    metadata: text('metadata', { mode: 'json' }).$type<Record<string, unknown>>(),
    /** `false` keeps the row out of the agent's quota windows (`recordUsage({ countsTowardsQuota: false })`). */
    countsTowardsQuota: integer('counts_towards_quota', { mode: 'boolean' })
      .notNull()
      .default(true),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('agent_token_usage_actor_created_idx').on(table.actorRef, table.createdAt),
    index('agent_token_usage_created_idx').on(table.createdAt),
    index('agent_token_usage_thread_idx').on(table.threadId),
    index('agent_token_usage_feature_created_idx').on(table.feature, table.createdAt),
    // `quota.per: 'tenant' | 'actor-in-tenant'` sums a tenant's window.
    index('agent_token_usage_tenant_created_idx').on(table.tenantRef, table.createdAt),
  ],
);

/**
 * Generative-UI telemetry (`AgentStore.recordGenuiCalls`): one row per UI tool call, keyed by the
 * tool call's id, so a replayed record replaces rather than duplicates. Metadata only — `payload`
 * (the call's arguments) is filled solely when the tool samples payloads. `created_at` is epoch-ms.
 */
export const agentGenuiCall = sqliteTable(
  'agent_genui_call',
  {
    id: text('id').primaryKey(),
    runId: text('run_id').notNull(),
    threadId: text('thread_id')
      .notNull()
      .references(() => agentThread.id, { onDelete: 'cascade' }),
    actorRef: text('actor_ref').notNull(),
    agentName: text('agent_name'),
    step: integer('step').notNull(),
    toolName: text('tool_name').notNull(),
    channel: text('channel').notNull(),
    mode: text('mode').$type<GenuiToolMarker['mode']>().notNull(),
    modelId: text('model_id').notNull(),
    attempt: integer('attempt').notNull(),
    outcome: text('outcome').$type<RecordGenuiCallInput['outcome']>().notNull(),
    validity: text('validity').$type<GenuiValidity>().notNull(),
    errorCategory: text('error_category').$type<GenuiErrorCategory>(),
    errorMessage: text('error_message'),
    inputTokens: integer('input_tokens').notNull(),
    outputTokens: integer('output_tokens').notNull(),
    costUsd: real('cost_usd'),
    costSource: text('cost_source').$type<CostSource>(),
    firstFrameMs: integer('first_frame_ms'),
    completeFrameMs: integer('complete_frame_ms'),
    payloadBytes: integer('payload_bytes').notNull(),
    payload: text('payload'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('agent_genui_call_created_idx').on(table.createdAt),
    index('agent_genui_call_run_idx').on(table.runId),
  ],
);

/** Per-model token pricing, versioned by `effectiveFrom`; `isCurrent` flags the live row. */
export const agentModelPricing = sqliteTable('agent_model_pricing', {
  id: text('id').primaryKey(),
  modelId: text('model_id').notNull(),
  inputPricePer1m: real('input_price_per_1m').notNull(),
  outputPricePer1m: real('output_price_per_1m').notNull(),
  /** Per-1M price for cache-write input tokens; null → price them at the input rate. */
  cacheWritePricePer1m: real('cache_write_price_per_1m'),
  /** Per-1M price for cache-read input tokens; null → price them at the input rate. */
  cacheReadPricePer1m: real('cache_read_price_per_1m'),
  effectiveFrom: integer('effective_from', { mode: 'timestamp_ms' }).notNull(),
  isCurrent: integer('is_current', { mode: 'boolean' }).notNull(),
});

/**
 * A run's lifecycle status. Not part of the core SPI (that surfaces `string`) — internal only.
 *
 * `cancelled` is a third TERMINAL, not a flavour of `failed`: someone asked the run to stop and it
 * did. A reliability read that folded it into `failed` would page whoever is on call for model
 * failures every time a user pressed Stop.
 */
export type AgentRunStatus = 'running' | 'completed' | 'failed' | 'cancelled';

/**
 * One recorded run (turn) outcome — the durable half of what `aviary:agent:*` diagnostics report
 * ephemerally. Written by {@link import('./drizzle-agent-store.js').DrizzleAgentStore.recordRunStart}/
 * `recordRunEnd`/`bumpRunRetries`, read by
 * {@link import('./drizzle-governance-queries.js').DrizzleGovernanceQueries} for the reliability
 * surfaces (success rate, error breakdown, duration percentiles, trend, recent runs). `threadId`
 * cascades on delete, like `agent_message`/`agent_token_usage`.
 */
export const agentRun = sqliteTable(
  'agent_run',
  {
    id: text('id').primaryKey(),
    threadId: text('thread_id')
      .notNull()
      .references(() => agentThread.id, { onDelete: 'cascade' }),
    actorRef: text('actor_ref').notNull(),
    agentName: text('agent_name'),
    status: text('status').$type<AgentRunStatus>().notNull(),
    durationMs: integer('duration_ms'),
    /** Turn start to the first `text` frame; null for a run that streamed none or did not complete. */
    ttftMs: integer('ttft_ms'),
    /** The run's known spend (the sum of its model calls with a known cost); null when none had one. */
    costUsd: real('cost_usd'),
    /** The model the run's last model call resolved to. */
    modelId: text('model_id'),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    retries: integer('retries').notNull().default(0),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    settledAt: integer('settled_at', { mode: 'timestamp_ms' }),
    /** sha256 hex of the run's resolved (pre-RAG) system prompt; null for a pre-existing run. */
    promptHash: text('prompt_hash'),
    /**
     * The run that delegated this one; null for a turn nobody delegated. The durable runtime's
     * journal holds the same edge, but only there — this column is what lets a reader of run ROWS
     * build the delegation tree and roll a child's cost up to the turn that asked for it, including
     * for a detached child, which outlives its parent's turn and so is paired by nothing in the
     * transcript.
     */
    parentRunId: text('parent_run_id'),
    /** Enqueue → body start (ms); null when not read. */
    queueMs: integer('queue_ms'),
    /** Where the completed run's time went: model and tool totals, counts, and the per-step list. */
    modelMs: integer('model_ms'),
    toolsMs: integer('tools_ms'),
    modelCalls: integer('model_calls'),
    toolCalls: integer('tool_calls'),
    timings: text('timings', { mode: 'json' }).$type<RunStepTiming[]>(),
  },
  (table) => [
    index('agent_run_started_idx').on(table.startedAt),
    // A thread's runs, newest first: the console's thread page, and the thread's own cascade.
    index('agent_run_thread_started_idx').on(table.threadId, table.startedAt),
  ],
);

/**
 * One thing the assistant believes, held at one scope — the row behind a core `MemoryRecord`.
 *
 * `scope` is an OPAQUE token the host mints (`actor:…`, `tenant:…`, whatever axis a deployment scopes
 * by), which is what lets this package own the table at all: there is nothing here for a host to
 * relate its own entities to, so owning the rows takes nothing away from it.
 *
 * The origin is flattened into columns rather than stored as JSON so a host's console can filter and
 * sweep on it. `originThreadId` is deliberately NOT a foreign key — unlike every other table here,
 * which cascades off `agent_thread`: a memory outlives the conversation it came from, and a cascade
 * would delete beliefs when a transcript aged out.
 *
 * One unique index, on (`scope`, `key`) — what `write` upserts against, and what makes a duplicate
 * answer to one question impossible rather than merely unlikely. It doubles as the index every read
 * uses: `list` filters `scope in (…)`, which is that index's leading column, so a second index on
 * `scope` alone would be maintained on every write and read by nothing.
 */
export const agentMemory = sqliteTable(
  'agent_memory',
  {
    id: text('id').primaryKey(),
    /** The opaque scope token. Unique with `key`: one fact per key per scope. */
    scope: text('scope').notNull(),
    /** What the fact is ABOUT. Two scopes sharing a key are one question answered twice. */
    key: text('key').notNull(),
    /** The fact itself, one line, as the model reads it. */
    text: text('text').notNull(),
    originAuthor: text('origin_author').$type<MemoryOrigin['author']>().notNull(),
    /** A pointer that is allowed to dangle — see the table note. */
    originThreadId: text('origin_thread_id'),
    originRunId: text('origin_run_id'),
    originActorRef: text('origin_actor_ref'),
    /** Always-on: carried in every prompt. Set by a host's console, never by a write. */
    pinned: integer('pinned', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [uniqueIndex('agent_memory_scope_key_uq').on(table.scope, table.key)],
);
/** The terminal states an ingestion attempt can land in. Mirrors `MediaIngestOutcome`. */
export type RagIngestionStatus = 'ingested' | 'skipped' | 'failed' | 'removed';

/**
 * The latest ingestion outcome for one RAG document — one row per document id, overwritten on
 * re-ingest by {@link import('./drizzle-rag-ingestion-log.js').DrizzleRagIngestionLog}.
 *
 * This exists because the vector store can only enumerate what it *has*: a document whose extraction
 * produced no text, whose mime type had no extractor, or whose embedding call blew up has zero chunks
 * and is therefore invisible to `VectorStore.listDocuments()`. Without this table, a scanned PDF that
 * silently failed to index is indistinguishable from one that was never uploaded.
 *
 * `collection` / `ownerType` / `ownerId` are opaque strings copied off the diagnostics payload — this
 * package never interprets them, and deliberately has no foreign key to a host's own collection
 * table, which it cannot know about. The index on (`collection`, `updated_at`) is what the
 * per-collection listing reads.
 */
export const ragIngestionLog = sqliteTable(
  'rag_ingestion_log',
  {
    /** The vector-store document id (chunk ids are `${documentId}#<n>`). */
    documentId: text('document_id').primaryKey(),
    status: text('status').$type<RagIngestionStatus>().notNull(),
    collection: text('collection'),
    ownerType: text('owner_type'),
    ownerId: text('owner_id'),
    /** Citation-facing origin — the media record's path. */
    source: text('source'),
    mimeType: text('mime_type'),
    size: integer('size'),
    /** Chunk count on `ingested`; null otherwise. */
    chunks: integer('chunks'),
    /** Skip reason on `skipped` (`unsupported-type` | `too-large` | `empty-text`); null otherwise. */
    reason: text('reason'),
    /** Error message on `failed`; null otherwise. */
    error: text('error'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('rag_ingestion_log_collection_idx').on(table.collection, table.updatedAt)],
);

/**
 * Text channels' short-lived state (`@dudousxd/nestjs-agent-channels`), one row per key: the provider
 * message ids already answered, a question waiting for the person's answer, an outcome already
 * relayed. The primary key is the lock a claim takes; `expires_at` is epoch-ms, and past it the row
 * is free again and dead weight for `DrizzleChannelStore.purgeExpired`. Keys longer than 255
 * characters are stored by their SHA-256.
 */
export const agentChannelState = sqliteTable(
  'agent_channel_state',
  {
    key: text('key').primaryKey(),
    value: text('value'),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('agent_channel_state_expires_idx').on(table.expiresAt)],
);

/**
 * Spent confirm tokens (`defineConfirmedTool`), one row per token, keyed by its SHA-256 — the
 * primary key is the lock that makes a confirmation single use across replicas. Only the hash, the
 * actor and the tool are kept, never an argument. `expires_at` is epoch-ms; past it the row is dead
 * weight for `DrizzleConfirmTokenStore.purgeExpired`.
 */
export const agentConfirmToken = sqliteTable(
  'agent_confirm_token',
  {
    hash: text('hash').primaryKey(),
    actorRef: text('actor_ref').notNull(),
    tool: text('tool').notNull(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('agent_confirm_token_expires_idx').on(table.expiresAt)],
);

/**
 * One row per frame of a run's live stream (`DrizzleTokenStreamSink`), numbered per run from 1 with
 * no gaps. `frame` is one NDJSON line; `null` marks the end, with `error` set when the run failed.
 * `created_at` (epoch-ms) is what the TTL counts from — a run's LAST row.
 */
export const agentStreamFrame = sqliteTable(
  'agent_stream_frame',
  {
    runId: text('run_id').notNull(),
    seq: integer('seq').notNull(),
    frame: text('frame'),
    error: text('error'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.runId, table.seq] })],
);

/** Independent action proposals; decision and execution work commit in one fenced row. */
export const agentActionProposal = sqliteTable(
  'agent_action_proposal',
  {
    id: text('id').primaryKey(),
    scopeKey: text('scope_key').notNull(),
    decision: text('decision').$type<ActionProposal['decision']>().notNull(),
    logicalSort: text('logical_sort').notNull(),
    createFingerprint: text('create_fingerprint').notNull(),
    proposal: text('proposal', { mode: 'json' }).$type<ActionProposal>().notNull(),
    version: integer('version').notNull().default(0),
    executionStatus:
      text('execution_status').$type<NonNullable<ActionProposal['execution']>['status']>(),
    leaseExpiresAt: integer('lease_expires_at'),
    deliveryStatus: text('delivery_status'),
    deliveryLeaseExpiresAt: integer('delivery_lease_expires_at'),
    replacementGroupKey: text('replacement_group_key'),
    outcomeIdKey: text('outcome_id_key'),
    proposalExpiresAt: integer('proposal_expires_at'),
    discoveryIndexVersion: integer('discovery_index_version').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('agent_action_proposal_execution_idx').on(
      table.discoveryIndexVersion,
      table.executionStatus,
      table.leaseExpiresAt,
      table.createdAt,
    ),
    index('agent_action_proposal_expiry_idx').on(
      table.discoveryIndexVersion,
      table.decision,
      table.proposalExpiresAt,
      table.createdAt,
    ),
    index('agent_action_proposal_replacement_idx').on(
      table.scopeKey,
      table.replacementGroupKey,
      table.decision,
    ),
    index('agent_action_proposal_delivery_idx').on(
      table.deliveryStatus,
      table.deliveryLeaseExpiresAt,
      table.createdAt,
    ),
    uniqueIndex('agent_action_proposal_outcome_idx').on(table.outcomeIdKey),
    index('agent_action_proposal_scope_idx').on(table.scopeKey, table.createdAt, table.id),
  ],
);

/**
 * Personal Agent Protocol (Poppy) conversations (`DrizzlePoppyStore`): who it is with, its status,
 * the User's context and the identity its turns run as (JSON text), and the reader lease
 * (`reader_holder` until `reader_until`, epoch-ms) that lets one replica at a time write a reply.
 * `pruned_seq`: events at or below it were pruned.
 *
 * @experimental Personal Agent Protocol Draft 0.1.
 */
export const agentPoppyConversation = sqliteTable('agent_poppy_conversation', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  accountRef: text('account_ref'),
  agentName: text('agent_name').notNull(),
  threadId: text('thread_id'),
  parentId: text('parent_id'),
  openDirectId: text('open_direct_id'),
  status: text('status').notNull(),
  responder: text('responder').notNull(),
  context: text('context'),
  activeRunId: text('active_run_id'),
  turnSeq: integer('turn_seq').notNull(),
  grantInfo: text('grant_info'),
  readerHolder: text('reader_holder'),
  readerUntil: integer('reader_until'),
  prunedSeq: integer('pruned_seq').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

/**
 * A Poppy conversation's events, append-only, numbered per conversation. The primary key is the
 * position, so two appends racing for one cannot both win; `event_key` (unique per conversation)
 * is what keeps a re-read turn from writing its reply twice. `event` is the event as JSON text.
 *
 * @experimental Personal Agent Protocol Draft 0.1.
 */
export const agentPoppyEvent = sqliteTable(
  'agent_poppy_event',
  {
    conversationId: text('conversation_id').notNull(),
    seq: integer('seq').notNull(),
    id: text('id').notNull(),
    type: text('type').notNull(),
    event: text('event').notNull(),
    eventKey: text('event_key'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.conversationId, table.seq] }),
    uniqueIndex('agent_poppy_event_key_idx').on(table.conversationId, table.eventKey),
    index('agent_poppy_event_id_idx').on(table.conversationId, table.id),
  ],
);

/**
 * Accepted Poppy messages, one row per (owner, message id) — the primary key is the idempotency lock
 * that makes two deliveries of one message one (§7.3); `response` is what the first got, as JSON.
 *
 * @experimental Personal Agent Protocol Draft 0.1.
 */
export const agentPoppyMessage = sqliteTable(
  'agent_poppy_message',
  {
    owner: text('owner').notNull(),
    messageId: text('message_id').notNull(),
    fingerprint: text('fingerprint').notNull(),
    conversationId: text('conversation_id').notNull(),
    response: text('response').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.owner, table.messageId] })],
);

/**
 * This app's Poppy connections (`DrizzlePoppyConnectionStore`): one per (owner, Company issuer),
 * holding the client state SEALED by the caller — never a token in the clear.
 *
 * @experimental Personal Agent Protocol Draft 0.1.
 */
export const agentPoppyConnection = sqliteTable(
  'agent_poppy_connection',
  {
    owner: text('owner').notNull(),
    issuer: text('issuer').notNull(),
    domain: text('domain').notNull(),
    organization: text('organization').notNull(),
    scope: text('scope').notNull(),
    status: text('status').notNull(),
    state: text('state').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.owner, table.issuer] })],
);

/**
 * Poppy sign-ins in flight, started by the `connect` tool and completed on the connect page. `actor`
 * is JSON text; `flow` the sealed per-method state.
 *
 * @experimental Personal Agent Protocol Draft 0.1.
 */
export const agentPoppyConnect = sqliteTable('agent_poppy_connect', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  domain: text('domain').notNull(),
  issuer: text('issuer').notNull(),
  organization: text('organization').notNull(),
  scope: text('scope').notNull(),
  actor: text('actor'),
  threadId: text('thread_id'),
  runId: text('run_id'),
  toolCallId: text('tool_call_id'),
  flow: text('flow'),
  status: text('status').notNull(),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
});

/** The tables this store owns, as one schema object, ready for `drizzle(client, { schema })`. */
export const agentSchema = {
  agentActionProposal,
  agentThread,
  agentMessage,
  agentQueuedMessage,
  agentToolCall,
  agentTokenUsage,
  agentGenuiCall,
  agentModelPricing,
  agentRun,
  agentMemory,
  ragIngestionLog,
  agentConfirmToken,
  agentChannelState,
  agentStreamFrame,
  agentPoppyConversation,
  agentPoppyEvent,
  agentPoppyMessage,
  agentPoppyConnection,
  agentPoppyConnect,
};

/**
 * The database handle the stores take — SQLite, Postgres or MySQL. Defined in `./dialect.js`;
 * re-exported here, where it has always been importable from.
 */
export type { AgentDrizzleDb } from './dialect.js';

/** A persisted thread row as Drizzle selects it. */
export type AgentThreadRow = typeof agentThread.$inferSelect;
/** A persisted message row as Drizzle selects it. */
export type AgentMessageRow = typeof agentMessage.$inferSelect;
/** A persisted queued message row as Drizzle selects it. */
export type AgentQueuedMessageRow = typeof agentQueuedMessage.$inferSelect;
/** A persisted run row as Drizzle selects it. */
export type AgentRunRow = typeof agentRun.$inferSelect;
/** A persisted memory row as Drizzle selects it. */
export type AgentMemoryRow = typeof agentMemory.$inferSelect;
/** A persisted RAG ingestion outcome as Drizzle selects it. */
export type RagIngestionLogRow = typeof ragIngestionLog.$inferSelect;
