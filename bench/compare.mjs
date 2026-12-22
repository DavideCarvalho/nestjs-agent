// Two checkouts, interleaved: each round runs one bench script against both, in alternating order.
//   node bench/compare.mjs <baseline root> <rounds> <script> [args…]
// `{label}` in an argument becomes `base` or `new`. Prints a Markdown table: counts are the last
// round's (they do not vary with load), times the median [min–max] over the rounds.
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { median } from './lib.mjs';

const [baseline, rounds, script, ...args] = process.argv.slice(2);
const roots = {
  base: resolve(baseline),
  new: resolve(process.env.BENCH_ROOT ?? join(import.meta.dirname, '..')),
};
const seen = {};
for (let round = 0; round < Number(rounds); round += 1) {
  for (const label of round % 2 === 0 ? ['base', 'new'] : ['new', 'base']) {
    const run = spawnSync(
      process.execPath,
      [join(import.meta.dirname, script), ...args.map((arg) => arg.replaceAll('{label}', label))],
      { env: { ...process.env, BENCH_ROOT: roots[label] }, encoding: 'utf8', maxBuffer: 1 << 26 },
    );
    if (run.status !== 0) throw new Error(`${script} on ${label}: ${run.stderr.slice(-2000)}`);
    for (const [name, result] of Object.entries(JSON.parse(run.stdout.trim().split('\n').at(-1)))) {
      seen[name] ??= {};
      seen[name][label] ??= { ms: [] };
      const entry = seen[name][label];
      Object.assign(entry, {
        statements: result.statements,
        rows: result.rows,
        bytes: result.bytes,
      });
      entry.ms.push(result.ms);
    }
  }
}
const n = (value) => value.toLocaleString('en-US');
const time = ({ ms }) =>
  ms.every((value) => value === 0)
    ? '–'
    : `${median(ms).toFixed(2)} [${Math.min(...ms).toFixed(2)}–${Math.max(...ms).toFixed(2)}]`;
console.log(
  '| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |\n|---|---|---|---|---|',
);
for (const [name, { base, new: now }] of Object.entries(seen)) {
  const pair = (key) =>
    base && now
      ? base[key] === 0 && now[key] === 0
        ? '–'
        : `${n(base[key])} → ${n(now[key])}`
      : n((base ?? now)[key]);
  console.log(
    `| ${name} | ${pair('statements')} | ${pair('rows')} | ${pair('bytes')} | ${base ? time(base) : 'n/a'} → ${now ? time(now) : 'n/a'} |`,
  );
}
process.exit(0);
