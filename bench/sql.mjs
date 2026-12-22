// The SQL stores over a seeded Postgres: statements, rows, bytes and time per operation.
//   node bench/sql.mjs seed|run drizzle|mikro <database>
//   (BENCH_ROOT, BENCH_PG_URL; BENCH_ONLY, a pattern of operations; BENCH_TIMES, timed runs of each)
// `run` prints one JSON object. `compare.mjs` runs it for two checkouts, interleaved.
import { countPg, load, measure, PG_URL } from './lib.mjs';

const [mode, store, database] = process.argv.slice(2);
const pkg = store === 'mikro' ? 'store-mikro-orm' : 'store-drizzle';
const pg = await load(pkg, 'pg');
countPg(pg);
const { Pool } = pg.default ?? pg;
const url = new URL(PG_URL);
if (mode === 'seed') {
  const admin = new Pool({ connectionString: PG_URL, max: 1 });
  await admin.query(`drop database if exists ${database}`);
  await admin.query(`create database ${database}`);
  await admin.end();
}
url.pathname = `/${database}`;

const adapter = await load(pkg);
const core = await load('core');
let handle;
let close;
if (store === 'mikro') {
  const { MikroORM } = await load(pkg, '@mikro-orm/postgresql');
  const entities = adapter.agentEntities();
  const orm = await MikroORM.init({
    clientUrl: url.toString(),
    entities,
    allowGlobalContext: true,
    pool: { min: 0, max: 5 },
  });
  handle = { schema: () => adapter.ensureAgentSchema(orm), db: orm.em, prefix: 'MikroOrm' };
  close = () => orm.close(true);
} else {
  const { drizzle } = await load(pkg, 'drizzle-orm/node-postgres');
  const pool = new Pool({ connectionString: url.toString(), max: 5 });
  const db = drizzle(pool);
  handle = { schema: () => adapter.ensureAgentSchema(db), db, prefix: 'Drizzle' };
  close = () => pool.end();
}

const TODAY = new Date().toISOString().slice(0, 10);
const FROM = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);

if (mode === 'seed') {
  await handle.schema();
  const pool = new Pool({ connectionString: url.toString(), max: 1 });
  const q = (sql) => pool.query(sql);
  await q(`insert into agent_thread (id, actor_ref, title, transient, created_at, updated_at)
    select 't' || g, 'a' || (g % 10), 'Thread ' || g, false, now() - g * interval '1 minute', now() - g * interval '1 minute' from generate_series(0, 1999) g`);
  await q(`insert into agent_message (id, thread_id, role, content, seq, created_at, tool_results)
    select 'big' || g, 't0', case when g % 2 = 0 then 'assistant' else 'user' end, repeat('word ' || g || ' ', 150), g,
      now() - (5001 - g) * interval '1 second', case when g % 4 = 0 then json_build_array(json_build_object('id', 'c' || g, 'name', 'lookup', 'output', repeat('x', 1500)))::${store === 'mikro' ? 'jsonb' : 'jsonb'} end
    from generate_series(1, 5000) g`);
  await q(`insert into agent_message (id, thread_id, role, content, seq, created_at)
    select 'm' || t || '-' || g, 't' || t, case when g % 2 = 0 then 'assistant' else 'user' end, repeat('answer ' || g || ' ', 250), g, now() - (21 - g) * interval '1 second'
    from generate_series(1, 1999) t, generate_series(1, 20) g`);
  await q(`insert into agent_run (id, thread_id, actor_ref, agent_name, status, duration_ms, ttft_ms, retries, started_at, model_id)
    select 'r' || g, 't' || (g % 2000), 'a' || (g % 10), 'agent' || (g % 4), case when g % 20 = 0 then 'failed' else 'completed' end, g % 9000, g % 900, g % 3, now() - (g % 86000) * interval '30 seconds', 'model' || (g % 5)
    from generate_series(1, 100000) g`);
  await q(`insert into agent_token_usage (id, thread_id, actor_ref, model_id, purpose, input_tokens, output_tokens, cache_read_tokens, cost_usd, cost_source, counts_towards_quota, created_at)
    select 'u' || g, 't' || (g % 2000), 'a' || (g % 200), 'model' || (g % 5), 'chat', g % 4000, g % 700, g % 1000, case when g % 3 = 0 then (g % 100) / 1000.0 end, case when g % 3 = 0 then 'provider' end, true, now() - (g % 40000) * interval '1 minute'
    from generate_series(1, 50000) g`);
  await q(`insert into agent_tool_call (id, message_id, tool_name, tool_type, input, output, status, execution_ms, created_at, run_id)
    select 'c' || g, 'm' || (1 + g % 1999) || '-' || (2 * (1 + g % 10)), 'tool' || (g % 8), 'read', '{"q":1}', json_build_object('text', repeat('y', 6000))::jsonb, 'executed', g % 500, now() - g * interval '20 seconds', 'r' || (1 + g % 1000)
    from generate_series(1, 20000) g`);
  await q(`insert into agent_stream_frame (run_id, seq, frame, created_at)
    select 'r' || r, g, '{"kind":"text","text":"' || repeat('z', 60) || '"}', (extract(epoch from now()) * 1000)::bigint - 1000
    from generate_series(1, 500) r, generate_series(1, 400) g`);
  await pool.end();
  const poppy = new adapter[`${handle.prefix}PoppyStore`](handle.db);
  const now = Date.now();
  await poppy.createConversation({
    id: 'cnv_1',
    clientId: 'c',
    userId: 'u',
    accountRef: null,
    agentName: '',
    threadId: null,
    parentId: null,
    openDirectId: null,
    status: 'idle',
    responder: 'agent',
    context: {},
    activeRunId: null,
    turnSeq: 0,
    grant: null,
    prunedSeq: 0,
    createdAt: now,
    updatedAt: now,
  });
  for (let i = 0; i < 50; i += 1)
    await poppy.appendEvent('cnv_1', {
      type: 'message',
      message: { id: `m${i}`, role: 'user', text: 'hello' },
    });
  const agentStore = new adapter[`${handle.prefix}AgentStore`](handle.db);
  for (let i = 0; i < 300; i += 1)
    await agentStore.createActionProposal({
      id: `p${i}`,
      threadId: 't1',
      actorRef: 'a1',
      tenantRef: null,
      originRunId: 'r1',
      originMessageId: 'm1-2',
      originToolCallId: `tc${i}`,
      toolName: 'refund',
      input: { i },
      approver: 'requester',
      expiresAt: null,
      idempotencyKey: `k${i}`,
      confirmation: { title: 'Refund', verb: 'Refund' },
    });
  const analyze = new Pool({ connectionString: url.toString(), max: 1 });
  await analyze.query('vacuum analyze');
  await analyze.end();
  await close();
  process.exit(0);
}

const prices = {
  listCurrentPrices: async () =>
    [0, 1, 2, 3, 4].map((i) => ({
      modelId: `model${i}`,
      inputPricePer1m: 1 + i,
      outputPricePer1m: 5 + i,
    })),
};
const db = handle.db;
const agentStore = new adapter[`${handle.prefix}AgentStore`](db);
const poppy = new adapter[`${handle.prefix}PoppyStore`](db);
const governance = new adapter[`${handle.prefix}GovernanceQueries`](db, prices);
const range = { fromDay: FROM, toDay: TODAY };
const worker = new core.ActionProposalWorker({
  store: agentStore,
  workerId: 'bench',
  executor: { execute: async () => ({ status: 'succeeded' }) },
  onError: (error) => {
    throw error;
  },
});
const Sink = adapter[`${handle.prefix}StreamFrameTable`];

const channel = new adapter[`${handle.prefix}ChannelStore`](db);
let claims = Date.now();

const operations = {
  'history: turn window, 50 of 5,000 messages': () =>
    agentStore.loadThreadForTurn({ threadId: 't0', messageLimit: 50 }),
  'history: turn window, 20-message thread': () =>
    agentStore.loadThreadForTurn({ threadId: 't5', messageLimit: 50 }),
  'history: list 50 threads with previews': () => agentStore.listThreads('a5', 50),
  'history: open a 20-message thread': () => agentStore.getThread('t5'),
  'turns: append one message': () =>
    agentStore.appendMessage({ threadId: 't7', role: 'user', content: 'hi' }),
  'turns: find where to truncate, 5,000 messages': () => agentStore.truncateFrom('t0', 'none'),
  'channels: claim one inbound message': () => channel.claim(`m:${++claims}`, 60_000),
  'proposals: one idle worker tick': () => worker.runOnce(),
  'poppy: append one event': () =>
    poppy.appendEvent('cnv_1', {
      type: 'message',
      message: { id: 'x', role: 'user', text: 'hello' },
    }),
  'poppy: one idle look of an open stream': async () => {
    const after = 1_000_000;
    if (poppy.pollEvents) return poppy.pollEvents('cnv_1', after, 100);
    await poppy.listEvents('cnv_1', after, 100);
    return poppy.getConversation('cnv_1');
  },
  'dashboard: spend page (30 days)': () =>
    Promise.all([
      governance.spendByModel(range),
      governance.spendByActor(range),
      governance.usageTrend(range),
      governance.spendByFeature(range),
    ]),
  'dashboard: top threads (30 days)': () => governance.spendByThread(range, 10),
  'dashboard: reliability page (30 days)': () =>
    Promise.all([
      governance.runMetrics(range),
      governance.runsByAgent(range),
      governance.runErrors(range),
      governance.runTrend(range),
    ]),
  'dashboard: one thread': () =>
    governance.threadDetail({ threadId: 't0', messageLimit: 50, runLimit: 20 }),
  'dashboard: runs of one thread': () =>
    governance.runsPage({ page: 1, pageSize: 20, where: { threadId: 't9' } }),
  'dashboard: one run': () => governance.runDetail('r9'),
  'dashboard: threads page': () => governance.threadsPage({ page: 1, pageSize: 50 }),
  'dashboard: recent tool calls': () => governance.recentToolCalls(50),
  'sql sink: find lapsed runs, 200,000 frames': () =>
    new Sink(db).lapsedRuns(Date.now() - 3_600_000),
  'boot: schema already in place': () => handle.schema(),
};
const only = process.env.BENCH_ONLY && new RegExp(process.env.BENCH_ONLY);
const results = {};
for (const [name, op] of Object.entries(operations)) {
  if (only && !only.test(name)) continue;
  if (process.env.BENCH_SHOW_SQL) console.error(`\n${name}`);
  results[name] = await measure(op, Number(process.env.BENCH_TIMES ?? 7));
}
console.log(JSON.stringify(results));
await close();
process.exit(0);
