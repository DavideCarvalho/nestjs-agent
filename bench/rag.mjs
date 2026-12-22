// pgvector and RediSearch-free Redis vector-store paths: per-document work over a 100,000-chunk
// corpus, and a filtered search. No embedding model: the vectors are made up.
//   node bench/rag.mjs <label>     (BENCH_ROOT, BENCH_PG_URL, BENCH_REDIS_URL)
import { countPg, load, measure, PG_URL, REDIS_URL } from './lib.mjs';

const label = process.argv[2] ?? 'here';
const CHUNKS = 100_000;
const pg = await load('rag', 'pg');
countPg(pg);
const { Pool } = pg.default ?? pg;
const { PgVectorStore, RedisVectorStore } = await load('rag');
const table = `bench_rag_${label}`;
// No parallel index build: a container's default 64 MB of shared memory does not fit one.
const pool = new Pool({
  connectionString: PG_URL,
  max: 2,
  options: '-c max_parallel_maintenance_workers=0',
});
const results = {};

// Filled before the index statements run, as an existing install's table is when it upgrades.
const store = new PgVectorStore(pool, {
  table,
  dimensions: 8,
  iterativeScan: 'relaxed_order',
  efSearch: 60,
});
const [extension, create, ...indexes] = store.schemaStatements();
await pool.query(extension);
await pool.query(`drop table if exists ${table}`);
await pool.query(create);
await pool.query(`insert into ${table} (id, text, metadata, embedding)
  select 'doc-' || (g / 20) || '#' || (g % 20), 'chunk text ' || g, jsonb_build_object('tenant', 't' || (g % 7)),
    (select array_agg(((g::bigint * k * 7919) % 1000) / 1000.0)::vector from generate_series(1, 8) k)
  from generate_series(0, ${CHUNKS - 1}) g`);
for (const statement of indexes) {
  const started = performance.now();
  await pool.query(statement);
  const name = /_(\w+_idx)/.exec(statement)?.[1] ?? statement;
  results[`upgrade: build ${name.replace(`${label}_`, '')} on 100,000 chunks`] = {
    statements: 1,
    rows: 0,
    bytes: 0,
    ms: performance.now() - started,
  };
}
await pool.query(`vacuum analyze ${table}`);

const vector = Array.from({ length: 8 }, (_, i) => i / 10);
const records = Array.from({ length: 20 }, (_, i) => ({
  id: `doc-77#${i}`,
  text: `new ${i}`,
  metadata: { tenant: 't1' },
  embedding: vector,
}));
Object.assign(results, {
  'rag pg: replace one document (20 chunks)': await measure(() =>
    store.replaceDocument('doc-77', records),
  ),
  'rag pg: list one document’s chunks': await measure(() => store.listChunks('doc-9')),
  'rag pg: change one document’s metadata': await measure(() =>
    store.updateMetadata('doc-11', { tag: 'x' }),
  ),
  'rag pg: remove 20 absent documents': await measure(() =>
    store.removeMany(Array.from({ length: 20 }, (_, i) => `none-${i}`)),
  ),
  'rag pg: filtered search, both HNSW settings': await measure(() =>
    store.search(vector, { topK: 5, filter: { tenant: 't1' } }),
  ),
});
await pool.query(`drop table ${table}`);
await pool.end();

const { default: Redis } = await load('transport-redis', 'ioredis');
const redis = new Redis(REDIS_URL, { db: label === 'base' ? 8 : 9 });
await redis.flushdb();
let sent = 0;
const vectors = new RedisVectorStore(
  {
    sendCommand: ([name, ...args]) => {
      sent += 1;
      return redis.call(name, ...args);
    },
  },
  { index: 'bench', dimensions: 8 },
);
const prefix = vectors.prefix;
for (let start = 0; start < CHUNKS; start += 5_000) {
  const pipeline = redis.pipeline();
  for (let g = start; g < start + 5_000; g += 1)
    pipeline.hset(
      `${prefix}doc-${Math.floor(g / 50)}#${g % 50}`,
      'text',
      `chunk ${g}`,
      'metadata_json',
      '{}',
    );
  await pipeline.exec();
}
sent = 0;
await vectors.listChunks('doc-9');
const commands = sent;
results['rag redis: list one document’s chunks (50)'] = {
  ...(await measure(() => vectors.listChunks('doc-9'), 5)),
  statements: commands,
};
await redis.flushdb();
await redis.quit();
console.log(JSON.stringify(results));
process.exit(0);
