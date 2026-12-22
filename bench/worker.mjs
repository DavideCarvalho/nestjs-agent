// The proposal worker started and left idle for 10.5 s: SQL statements it sends.
//   node bench/worker.mjs <database seeded by sql.mjs for drizzle>     (BENCH_ROOT, BENCH_PG_URL)
import { countPg, load, PG_URL, sqlCount } from './lib.mjs';

const pg = await load('store-drizzle', 'pg');
countPg(pg);
const url = new URL(PG_URL);
url.pathname = `/${process.argv[2]}`;
const { drizzle } = await load('store-drizzle', 'drizzle-orm/node-postgres');
const { DrizzleAgentStore } = await load('store-drizzle');
const { ActionProposalWorker } = await load('core');
const pool = new (pg.default ?? pg).Pool({ connectionString: url.toString(), max: 1 });
const worker = new ActionProposalWorker({
  store: new DrizzleAgentStore(drizzle(pool)),
  workerId: 'bench',
  executor: {},
});
worker.start();
await new Promise((resolve) => setTimeout(resolve, 10_500));
await worker.stop();
const { statements, rows, bytes } = sqlCount;
console.log(
  JSON.stringify({ 'proposals: a worker idle for 10.5 s': { statements, rows, bytes, ms: 0 } }),
);
process.exit(0);
