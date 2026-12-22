import type { RunStepTiming } from '@dudousxd/nestjs-agent-core';
import { EntityRepository, EntityRepositoryType, EntitySchema } from '@mikro-orm/core';
import { AgentThread } from './agent-thread.entity';
import { DATETIME, identityCollation, LongTextType } from './column-types';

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
 * ephemerally. Written by {@link MikroOrmAgentStore.recordRunStart}/`recordRunEnd`/`bumpRunRetries`,
 * read by {@link import('../mikro-orm-governance-queries').MikroOrmGovernanceQueries} for the
 * reliability surfaces (success rate, error breakdown, duration percentiles, trend, recent runs).
 */
export class AgentRun {
  id!: string;
  thread!: AgentThread;
  actorRef!: string;
  agentName?: string | null;
  status!: AgentRunStatus;
  durationMs?: number | null;
  /** Turn start to the first `text` frame; null for a run that streamed none or did not complete. */
  ttftMs?: number | null;
  /** The run's known spend (the sum of its model calls with a known cost); null when none had one. */
  costUsd?: number | null;
  /** The model the run's last model call resolved to. */
  modelId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  retries!: number;
  startedAt!: Date;
  settledAt?: Date | null;
  /** sha256 hex of the run's resolved (pre-RAG) system prompt; null for a run recorded before this shipped. */
  promptHash?: string | null;
  /**
   * The run that delegated this one; null for a turn nobody delegated. The durable runtime's journal
   * holds the same edge, but only there — this column is what lets a reader of run ROWS build the
   * delegation tree and roll a child's cost up to the turn that asked for it, including for a
   * detached child, which outlives its parent's turn and so is paired by nothing in the transcript.
   */
  parentRunId?: string | null;
  /** Enqueue → body start (ms); null when not read. */
  queueMs?: number | null;
  /** Where the completed run's time went: model and tool totals, counts, and the per-step list. */
  modelMs?: number | null;
  toolsMs?: number | null;
  modelCalls?: number | null;
  toolCalls?: number | null;
  timings?: RunStepTiming[] | null;
  declare [EntityRepositoryType]?: AgentRunRepository;
}

/** Custom repository for {@link AgentRun}, so a host can inject it by type instead of passing the entity to every `em` call. */
export class AgentRunRepository extends EntityRepository<AgentRun> {}

/** Builds the `agent_run` schema. `thread` cascades on delete (§5). */
export function agentRunSchema(collation?: string): EntitySchema<AgentRun> {
  const str = collation !== undefined ? { collation } : {};
  const identity = identityCollation(collation);
  return new EntitySchema<AgentRun>({
    class: AgentRun,
    tableName: 'agent_run',
    repository: () => AgentRunRepository,
    indexes: [
      { name: 'agent_run_started_idx', properties: ['startedAt'] },
      // A thread's runs, newest first: the console's thread page, and the thread's own cascade.
      { name: 'agent_run_thread_started_idx', properties: ['thread', 'startedAt'] },
    ],
    properties: {
      id: { type: 'string', primary: true, ...str },
      thread: {
        kind: 'm:1',
        entity: () => AgentThread,
        deleteRule: 'cascade',
        fieldName: 'thread_id',
        ...str,
      },
      actorRef: { type: 'string', fieldName: 'actor_ref', ...identity },
      agentName: { type: 'string', nullable: true, fieldName: 'agent_name', ...str },
      status: { type: 'string', ...str },
      durationMs: { type: 'integer', nullable: true, fieldName: 'duration_ms' },
      ttftMs: { type: 'integer', nullable: true, fieldName: 'ttft_ms' },
      costUsd: { type: 'double', nullable: true, fieldName: 'cost_usd' },
      modelId: { type: 'string', nullable: true, fieldName: 'model_id', ...str },
      errorCode: { type: 'string', nullable: true, fieldName: 'error_code', ...str },
      errorMessage: { type: LongTextType, nullable: true, fieldName: 'error_message', ...str },
      retries: { type: 'integer', default: 0 },
      startedAt: { ...DATETIME, fieldName: 'started_at' },
      settledAt: { ...DATETIME, nullable: true, fieldName: 'settled_at' },
      promptHash: { type: 'string', nullable: true, fieldName: 'prompt_hash', ...str },
      parentRunId: { type: 'string', nullable: true, fieldName: 'parent_run_id', ...str },
      queueMs: { type: 'integer', nullable: true, fieldName: 'queue_ms' },
      modelMs: { type: 'integer', nullable: true, fieldName: 'model_ms' },
      toolsMs: { type: 'integer', nullable: true, fieldName: 'tools_ms' },
      modelCalls: { type: 'integer', nullable: true, fieldName: 'model_calls' },
      toolCalls: { type: 'integer', nullable: true, fieldName: 'tool_calls' },
      timings: { type: 'json', nullable: true },
    },
  });
}
