// Integration: the dashboard's rollups, summed by the database, against the core's own arithmetic over
// the same rows — on SQLite, Postgres and MySQL. Runs only under `pnpm test:db`.
import {
  type AgentPricingStore,
  bucketByActor,
  bucketByFeature,
  bucketByModel,
  bucketByThread,
  bucketUsageTrend,
  type GovernanceUsageInput,
} from '@dudousxd/nestjs-agent-core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DrizzleAgentStore } from './drizzle-agent-store.js';
import { DrizzleGovernanceQueries } from './drizzle-governance-queries.js';
import { ensureAgentSchema } from './ensure-schema.js';
import {
  type AgentDbHandle,
  describeEachDialect,
  indexesOf,
  openAgentDb,
} from './testing/real-db.js';

const DAY = 86_400_000;
const FIRST = Date.parse('2026-03-01T00:00:00.000Z');
const range = { fromDay: '2026-03-01', toDay: '2026-03-05' };
const PRICES = [
  { modelId: 'Model-A', inputPricePer1m: 3, outputPricePer1m: 15, cacheReadPricePer1m: 0.3 },
  { modelId: 'model-a', inputPricePer1m: 1, outputPricePer1m: 2, cacheWritePricePer1m: 1.25 },
];

/** Ledger rows of every shape: priced and not, cached, external, threadless, on both edges of a day. */
const usage = Array.from({ length: 90 }, (_, index) => ({
  id: `u${index}`,
  threadId: index % 7 === 0 ? null : `t${index % 3}`,
  actorRef: index % 2 === 0 ? 'ana' : 'Ana',
  // Two models whose names differ by case only, and one nobody priced.
  modelId: ['Model-A', 'model-a', 'free'][index % 3] as string,
  purpose: index % 5 === 0 ? ('external' as const) : ('chat' as const),
  feature: index % 5 === 0 ? 'speech' : null,
  inputTokens: 1000 + index,
  outputTokens: 10 * index,
  cacheReadTokens: index % 4 === 0 ? 100 : null,
  cacheWriteTokens: index % 6 === 0 ? 50 : null,
  costUsd: index % 3 === 1 ? 0.1 * index : null,
  requests: index % 8 === 0 ? 3 : null,
  audioSeconds: index % 5 === 0 ? 1.1 : null,
  countsTowardsQuota: true,
  createdAt: new Date(FIRST + (index % 5) * DAY + (index % 2 === 0 ? 0 : DAY - 1)),
}));

const STATUSES = ['completed', 'failed', 'completed', 'cancelled', 'running'] as const;

/** Runs with ties, missing durations, every status, and names that differ by case only. */
const runs = Array.from({ length: 41 }, (_, index) => ({
  id: `r${index}`,
  threadId: `t${index % 3}`,
  actorRef: 'ana',
  agentName: ['helper', 'Helper', null, '(default)'][index % 4] as string | null,
  status: STATUSES[index % 5] as (typeof STATUSES)[number],
  durationMs: index % 6 === 0 ? null : (index % 9) * 100,
  ttftMs: index % 4 === 0 ? null : index * 3,
  errorCode: index % 5 !== 1 ? null : (['timeout', 'Timeout', null][index % 3] as string | null),
  parentRunId: index % 10 === 0 ? 'parent' : null,
  retries: index % 3,
  startedAt: new Date(FIRST + (index % 5) * DAY + (index % 2 === 0 ? 0 : DAY - 1)),
}));

const inputs: GovernanceUsageInput[] = usage.map((row) => ({
  ...row,
  day: row.createdAt.toISOString().slice(0, 10),
}));
const prices = new Map(PRICES.map(({ modelId, ...price }) => [modelId, price]));
const pricing = { listCurrentPrices: async () => PRICES } as unknown as AgentPricingStore;

/** Money to nine digits: a database adds the same numbers in another order. */
function rounded<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, inner: unknown) =>
      typeof inner === 'number' ? Number(inner.toPrecision(9)) : inner,
    ),
  ) as T;
}

/** The percentile the dashboards define: the value at `floor(p * n)` of the ordered sample. */
function percentile(values: number[], p: number): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? null;
}

describeEachDialect('Drizzle rollups in SQL', (dialect) => {
  let handle: AgentDbHandle;
  let queries: DrizzleGovernanceQueries;
  const statements: string[] = [];

  beforeAll(async () => {
    handle = await openAgentDb(dialect, {
      logger: { logQuery: (query) => statements.push(query) },
    });
    queries = new DrizzleGovernanceQueries(handle.db, pricing);
    const store = new DrizzleAgentStore(handle.db);
    for (const id of ['t0', 't1', 't2'])
      await store.createThread({ id, actor: { id: 'ana' }, title: id });
    await handle.q.insert(handle.t.agentTokenUsage).values(usage);
    await handle.q.insert(handle.t.agentRun).values(runs);
  });

  afterAll(async () => {
    await handle?.close();
  });

  it('reports the spend adding every ledger row up would', async () => {
    expect(rounded(await queries.spendByModel(range))).toEqual(
      rounded(bucketByModel(inputs, prices)),
    );
    expect(rounded(await queries.spendByActor(range))).toEqual(
      rounded(bucketByActor(inputs, prices)),
    );
    expect(rounded(await queries.spendByFeature(range))).toEqual(
      rounded(bucketByFeature(inputs, prices)),
    );
    expect(rounded(await queries.usageTrend(range))).toEqual(
      rounded(bucketUsageTrend(inputs, prices)),
    );
    const threads = new Map(['t0', 't1', 't2'].map((id) => [id, { title: id, actorRef: 'ana' }]));
    expect(rounded(await queries.spendByThread(range, 2))).toEqual(
      rounded(bucketByThread(inputs, prices, threads, { limit: 2, includeUnknownThreads: false })),
    );
  });

  it('keeps to the days asked for', async () => {
    const day = { fromDay: '2026-03-02', toDay: '2026-03-02' };
    const own = inputs.filter((row) => row.day === '2026-03-02');
    expect(rounded(await queries.usageTrend(day))).toEqual(rounded(bucketUsageTrend(own, prices)));
    expect((await queries.runTrend(day)).map((point) => point.day)).toEqual(['2026-03-02']);
    const none = { fromDay: '2020-01-01', toDay: '2020-01-02' };
    expect(await queries.spendByModel(none)).toEqual([]);
    expect(await queries.runTrend(none)).toEqual([]);
    expect(await queries.runMetrics(none)).toMatchObject({
      runs: 0,
      retries: 0,
      durationP50Ms: null,
    });
  });

  it('reports the run metrics reading every run would', async () => {
    const settled = runs.filter((run) => run.status === 'completed' || run.status === 'failed');
    const durations = settled.flatMap((run) => (run.durationMs === null ? [] : [run.durationMs]));
    const ttfts = runs.flatMap((run) =>
      run.status === 'completed' && run.parentRunId === null && run.ttftMs !== null
        ? [run.ttftMs]
        : [],
    );
    const completed = runs.filter((run) => run.status === 'completed').length;
    expect(await queries.runMetrics(range)).toEqual({
      runs: runs.length,
      completed,
      failed: settled.length - completed,
      successRate: completed / runs.length,
      retries: runs.reduce((sum, run) => sum + run.retries, 0),
      durationP50Ms: percentile(durations, 0.5),
      durationP95Ms: percentile(durations, 0.95),
      ttftP50Ms: percentile(ttfts, 0.5),
      ttftP95Ms: percentile(ttfts, 0.95),
    });
    const count = (key: (run: (typeof runs)[number]) => string, of = runs) => {
      const counts: Record<string, number> = {};
      for (const run of of) counts[key(run)] = (counts[key(run)] ?? 0) + 1;
      return counts;
    };
    const byAgent = await queries.runsByAgent(range);
    expect(Object.fromEntries(byAgent.map((row) => [row.agentName, row.runs]))).toEqual(
      count((run) => run.agentName ?? '(default)'),
    );
    const errors = await queries.runErrors(range);
    expect(Object.fromEntries(errors.map((row) => [row.errorCode, row.count]))).toEqual(
      count(
        (run) => run.errorCode ?? 'unknown',
        runs.filter((run) => run.status === 'failed'),
      ),
    );
    const trend = await queries.runTrend(range);
    expect(Object.fromEntries(trend.map((row) => [row.day, row.runs]))).toEqual(
      count((run) => run.startedAt.toISOString().slice(0, 10)),
    );
  });

  it('adds the thread index to an existing install, in a few catalog reads', async () => {
    const drop = 'DROP INDEX agent_run_thread_started_idx';
    if (dialect === 'mysql') {
      // The foreign key needs an index on `thread_id`; an install from before had its own.
      await handle.run('CREATE INDEX before_idx ON agent_run (thread_id)');
      await handle.run(`${drop} ON agent_run`);
    } else await handle.run(drop);
    await ensureAgentSchema(handle.db);
    const indexes = await indexesOf(handle, 'agent_run');
    expect(indexes.map((index) => index.name)).toContain('agent_run_thread_started_idx');

    statements.length = 0;
    await ensureAgentSchema(handle.db);
    expect(
      statements.filter((sql) => /^\s*(create (table|index|unique)|alter)/i.test(sql)),
    ).toEqual(dialect === 'sqlite' ? expect.any(Array) : []);
    if (dialect !== 'sqlite') expect(statements.length).toBeLessThan(8);
  });
});
