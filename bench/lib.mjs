// Shared by the bench scripts. BENCH_ROOT picks the checkout whose BUILT packages are measured, so
// the same script measures a baseline and a branch.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROOT = resolve(process.env.BENCH_ROOT ?? join(import.meta.dirname, '..'));

/** Import a workspace package's built entry, or a dependency as that package resolves it. */
export function load(pkg, dependency) {
  const dir = join(ROOT, 'packages', pkg);
  if (dependency === undefined) return import(pathToFileURL(join(dir, 'dist/index.js')).href);
  return import(pathToFileURL(createRequire(join(dir, 'package.json')).resolve(dependency)).href);
}

export const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

export const PG_URL =
  process.env.BENCH_PG_URL ?? 'postgres://postgres:test@127.0.0.1:5432/postgres';
export const REDIS_URL = process.env.BENCH_REDIS_URL ?? 'redis://127.0.0.1:6379';

/** What every `pg` client of this process did: statements sent, rows and bytes received. */
export const sqlCount = { statements: 0, rows: 0, bytes: 0, texts: [] };

/** Count at the driver, below either ORM: every statement counts, `begin`/`commit` included. */
export function countPg(pg) {
  const Client = (pg.default ?? pg).Client;
  if (Client.prototype.__counted) return;
  Client.prototype.__counted = true;
  const query = Client.prototype.query;
  Client.prototype.query = function counted(...args) {
    sqlCount.statements += 1;
    const text = typeof args[0] === 'string' ? args[0] : args[0]?.text;
    sqlCount.texts.push(text);
    const stream = this.connection.stream;
    const before = stream.bytesRead;
    const done = (result) => {
      const one = Array.isArray(result) ? result[result.length - 1] : result;
      sqlCount.rows += one?.rows?.length ?? 0;
      sqlCount.bytes += stream.bytesRead - before;
      return result;
    };
    const callback = args[args.length - 1];
    if (typeof callback === 'function') {
      args[args.length - 1] = (error, result) => {
        if (!error) done(result);
        callback(error, result);
      };
      return query.apply(this, args);
    }
    const returned = query.apply(this, args);
    return typeof returned?.then === 'function' ? returned.then(done) : returned;
  };
}

/** Run `op` once counted, then `times` more timed: its counts and its median milliseconds. */
export async function measure(op, times = 9) {
  await op();
  sqlCount.statements = sqlCount.rows = sqlCount.bytes = 0;
  sqlCount.texts = [];
  await op();
  const { statements, rows, bytes, texts } = sqlCount;
  const walls = [];
  for (let i = 0; i < times; i += 1) {
    const started = performance.now();
    await op();
    walls.push(performance.now() - started);
  }
  if (process.env.BENCH_SHOW_SQL)
    for (const text of texts) console.error(`    ${text?.slice(0, 400)}`);
  return { statements, rows, bytes, ms: median(walls) };
}
