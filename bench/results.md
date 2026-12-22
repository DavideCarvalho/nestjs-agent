# Performance sweep, December 2026

Baseline `cef1e4ae` (master) against this branch. Every cell reads *before → after*.

Statements and Redis commands are counts and do not vary with load; they are the main evidence. Times are
medians of 5 rounds, the two builds interleaved in alternating order, on a shared 8-core machine: read
small differences in them as noise. No model or provider is called anywhere: the turns use
`FakeModelProvider`, the AI SDK runs use its mock model, and the vectors are made up.

- SQL is counted at the `pg` driver, below either ORM, `begin` and `commit` included. Postgres 17 in Docker,
  `fsync=off`, database and client on one host, so a round trip here is far cheaper than over a network.
- The database holds 2,000 threads, 45,000 messages (5,000 in one thread), 100,000 runs, 50,000 usage rows,
  20,000 tool calls and 200,000 stream frames.
- Redis commands come from `INFO commandstats` of a real Redis 7.

## Drizzle on Postgres

| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |
|---|---|---|---|---|
| history: turn window, 50 of 5,000 messages | 3 → 2 | 52 → 51 | 99,507 → 99,444 | 9.89 [8.02–12.89] → 3.52 [2.46–7.84] |
| history: turn window, 20-message thread | 3 → 2 | 22 → 21 | 49,716 → 49,699 | 1.74 [1.24–2.70] → 2.27 [1.41–2.60] |
| history: list 50 threads with previews | 3 → 3 | 150 → 150 | 133,938 → 14,937 | 6.47 [4.73–7.90] → 6.21 [5.04–9.85] |
| history: open a 20-message thread | 3 → 3 | 21 → 21 | 51,620 → 51,620 | 1.84 [1.59–2.54] → 2.98 [1.62–3.61] |
| turns: append one message | 4 → 3 | 2 → 1 | 670 → 172 | 1.97 [1.59–2.32] → 1.90 [1.62–2.96] |
| channels: claim one inbound message | 2 → 1 | 1 → 1 | 122 → 87 | 0.61 [0.52–0.97] → 0.50 [0.36–0.92] |
| proposals: one idle worker tick | 3 → 1 | 0 → 1 | 1,692 → 72 | 1.85 [1.29–2.10] → 0.61 [0.54–1.31] |
| poppy: append one event | 2 → 2 | 2 → 2 | 165 → 165 | 0.74 [0.69–0.87] → 0.85 [0.78–1.54] |
| poppy: one idle look of an open stream | 2 → 1 | 1 → 1 | 789 → 736 | 0.75 [0.68–0.90] → 0.61 [0.46–1.09] |
| dashboard: one thread | 7 → 7 | 98 → 98 | 111,121 → 87,441 | 25.22 [23.63–29.51] → 11.10 [9.22–21.41] |
| dashboard: runs of one thread | 2 → 2 | 21 → 21 | 3,903 → 3,903 | 12.97 [12.71–14.47] → 1.06 [0.88–1.48] |
| dashboard: one run | 2 → 2 | 21 → 21 | 125,074 → 3,308 | 2.93 [1.66–4.44] → 1.72 [1.18–2.27] |
| dashboard: threads page | 4 → 4 | 151 → 151 | 9,481 → 9,481 | 4.67 [3.68–8.39] → 4.13 [3.39–7.53] |
| dashboard: recent tool calls | 1 → 1 | 50 → 50 | 4,547 → 4,547 | 0.84 [0.74–1.02] → 0.85 [0.68–1.00] |
| turns: find where to truncate, 5,000 messages | 1 → 1 | 5,000 → 5,000 | 9,910,772 → 88,954 | 73.62 [49.76–161.15] → 18.36 [14.98–30.54] |
| dashboard: spend page (30 days) | 4 → 4 | 200,000 → 4,300 | 20,927,127 → 440,805 | 1148.28 [884.33–1439.72] → 76.10 [60.29–97.56] |
| dashboard: top threads (30 days) | 2 → 2 | 52,000 → 6,000 | 4,970,307 → 465,993 | 221.66 [188.05–450.23] → 59.88 [50.65–61.93] |
| dashboard: reliability page (30 days) | 4 → 8 | 304,824 → 40 | 25,119,258 → 1,993 | 1073.51 [938.39–1272.36] → 65.46 [40.22–88.52] |
| sql sink: find lapsed runs, 200,000 frames | 1 → 1 | – | 62 → 62 | 30.68 [24.30–37.90] → 32.43 [24.40–39.75] |
| boot: schema already in place | 89 → 5 | 532 → 301 | 22,625 → 15,070 | 102.30 [96.88–130.93] → 6.18 [3.42–13.30] |
| turn: one tool call, 20-message thread | 30 → 26 | 63 → 59 | 12,677 → 11,050 | 44.99 [39.04–51.93] → 40.75 [36.87–45.43] |
| turn: one tool call, 5,000-message thread | 30 → 26 | 63 → 59 | 12,700 → 11,083 | 49.15 [39.38–57.83] → 46.29 [35.52–50.54] |

## MikroORM on Postgres

| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |
|---|---|---|---|---|
| history: turn window, 50 of 5,000 messages | 3 → 2 | 52 → 51 | 99,849 → 99,874 | 13.07 [10.18–14.95] → 3.17 [2.57–8.43] |
| history: turn window, 20-message thread | 3 → 2 | 22 → 21 | 49,896 → 49,869 | 2.89 [2.03–4.23] → 1.78 [1.64–2.60] |
| history: list 50 threads with previews | 3 → 3 | 150 → 150 | 136,447 → 15,208 | 6.11 [5.86–9.38] → 4.29 [3.23–5.15] |
| history: open a 20-message thread | 3 → 3 | 21 → 21 | 51,906 → 51,906 | 3.48 [2.16–4.28] → 3.14 [2.58–4.32] |
| turns: append one message | 6 → 5 | 2 → 1 | 719 → 172 | 3.93 [2.65–7.29] → 2.94 [2.12–4.06] |
| channels: claim one inbound message | 2 → 1 | – | 42 → 22 | 0.44 [0.23–0.49] → 0.27 [0.21–0.40] |
| proposals: one idle worker tick | 3 → 1 | 0 → 1 | 1,641 → 62 | 2.18 [1.72–3.46] → 0.45 [0.38–0.56] |
| poppy: append one event | 2 → 2 | 1 → 1 | 85 → 85 | 0.68 [0.43–0.79] → 0.83 [0.43–0.98] |
| poppy: one idle look of an open stream | 2 → 1 | 1 → 1 | 769 → 725 | 0.36 [0.25–0.48] → 0.35 [0.21–0.47] |
| dashboard: one thread | 7 → 7 | 98 → 98 | 111,289 → 87,709 | 18.97 [16.32–24.79] → 13.70 [9.78–20.22] |
| dashboard: runs of one thread | 2 → 2 | 21 → 21 | 3,943 → 3,943 | 6.94 [6.51–7.63] → 1.12 [1.05–1.85] |
| dashboard: one run | 2 → 2 | 21 → 21 | 125,155 → 3,409 | 3.01 [2.67–4.33] → 2.37 [1.99–5.79] |
| dashboard: threads page | 4 → 4 | 7,416 → 151 | 202,502 → 9,770 | 41.80 [32.76–52.04] → 3.81 [3.62–5.08] |
| dashboard: recent tool calls | 1 → 1 | 50 → 50 | 435,392 → 5,689 | 4.85 [3.69–6.57] → 2.92 [2.10–3.31] |
| turns: find where to truncate, 5,000 messages | 2 → 1 | 5,001 → 5,000 | 9,921,283 → 88,944 | 94.30 [90.29–153.77] → 48.17 [27.00–60.99] |
| dashboard: spend page (30 days) | 4 → 4 | 200,000 → 4,300 | 23,482,747 → 404,043 | 2498.59 [1756.59–2583.78] → 58.86 [51.95–108.71] |
| dashboard: top threads (30 days) | 2 → 2 | 52,000 → 6,000 | 5,609,202 → 417,972 | 590.85 [499.84–713.50] → 45.52 [34.33–57.65] |
| dashboard: reliability page (30 days) | 4 → 8 | 304,824 → 40 | 16,191,588 → 1,926 | 1904.23 [1731.83–2157.87] → 45.94 [34.65–70.77] |
| sql sink: find lapsed runs, 200,000 frames | 1 → 1 | – | 52 → 52 | 20.00 [18.38–22.92] → 18.30 [15.73–24.54] |
| boot: schema already in place | 2 → 2 | 1 → 1 | 283 → 283 | 1.58 [1.27–4.25] → 1.28 [1.01–4.59] |
| turn: one tool call, 20-message thread | 47 → 33 | 62 → 58 | 13,905 → 11,956 | 53.96 [47.05–65.18] → 49.02 [45.86–54.36] |
| turn: one tool call, 5,000-message thread | 47 → 33 | 62 → 58 | 13,932 → 11,985 | 57.07 [49.05–73.61] → 45.30 [39.89–50.32] |

## RAG over 100,000 chunks

| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |
|---|---|---|---|---|
| upgrade: build rag_embedding_idx on 100,000 chunks | 1 → 1 | – | – | 4623.69 [4442.62–5553.90] → 5064.65 [4654.20–5988.13] |
| rag pg: replace one document (20 chunks) | 5 → 5 | 1 → 1 | 197 → 197 | 42.19 [41.74–45.24] → 3.88 [3.52–5.41] |
| rag pg: list one document’s chunks | 1 → 1 | 20 → 20 | 1,379 → 1,379 | 40.51 [38.68–42.87] → 0.36 [0.32–0.47] |
| rag pg: change one document’s metadata | 1 → 1 | 20 → 20 | 449 → 449 | 38.23 [37.80–40.12] → 0.33 [0.24–0.42] |
| rag pg: remove 20 absent documents | 1 → 1 | – | 35 → 35 | 39.28 [38.73–40.88] → 0.16 [0.11–0.20] |
| rag pg: filtered search, both HNSW settings | 5 → 4 | 7 → 6 | 646 → 612 | 0.86 [0.79–1.12] → 0.60 [0.51–0.91] |
| rag redis: list one document’s chunks (50) | 442 → 151 | – | – | 40.28 [27.29–55.01] → 26.77 [20.83–32.83] |
| upgrade: build rag_document_idx on 100,000 chunks | 1 | 0 | 0 | n/a → 107.73 [106.23–112.97] |

For the Redis row, "statements" are Redis commands. The last row is what the upgrade costs an existing table.

## Redis

| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |
|---|---|---|---|---|
| poppy redis: an open stream, idle for 10.5 s | 39 → 16 | – | – | – → – |
| poppy redis: read a page of 100 events | 3 → 2 | – | – | – → – |
| poppy redis: append one event | 3 → 3 | – | – | – → – |
| poppy redis: prune 300 events | 304 → 7 | – | – | – → – |
| stream redis pub/sub sink: 200 frames | 413 → 413 | – | – | – → – |
| stream redis streams sink: 200 frames | 405 → 405 | – | – | – → – |

## CPU, no database

| Operation | Statements / commands | Rows | Bytes received | ms, median [min–max] |
|---|---|---|---|---|
| mcp: register 50 tools for one request (CPU ms) | – | – | – | 29.26 [26.86–29.71] → 0.16 [0.16–0.19] |
| tools: one turn’s list of 50 tools (CPU ms) | – | – | – | 0.03 [0.03–0.03] → 0.03 [0.03–0.04] |
| ai-sdk: one model call offering 50 tools (CPU ms) | – | – | – | 5.65 [5.10–6.22] → 1.19 [1.16–1.56] |
| sse: replay 20,000 frames (CPU ms) | – | – | – | 8.17 [7.08–9.57] → 7.95 [7.32–8.69] |

## What changed

- **Dashboard rollups in SQL.** The spend, top-threads and reliability reads loaded every row in range into the
  process. The database now sums them at the grain where the cost formula is linear (model, whether the row
  recorded a cost, and what the report splits by), and the same bucketing code finishes the job. Percentiles
  are read by offset, by the same definition as before. The reliability page went from 4 statements to 8 to do it.
  `usageBreakdown` and `toolStats` still read rows: the first counts unpriced rows, the second needs
  percentiles per tool.
- **`agent_run (thread_id, started_at)`.** A thread's runs scanned the whole table.
- **History window.** `coalesce(seq, 0)` and `seq desc nulls last` are orders no index is in, so 50 messages
  cost a sort of the thread. The first statement now also returns where the window starts.
- **MikroORM single-row writes** no longer sit inside a transaction of their own.
- **Idle polling.** The proposal worker and an open Poppy stream ask one question while nothing happens. The
  poll intervals did not change, so nothing is noticed later than before.
- **pgvector document index**, and **tool schemas** converted once per schema object.

## What did not improve

- The Redis token sinks: already about 2 commands per frame since #443. Not touched.
- SSE replay, building a turn's tool list, and finding lapsed SQL stream runs: measured, nothing worth changing.
- Opening a thread, appending a Poppy event, and a short thread's history: same cost within noise.
- A turn's wall time on this machine: 4–14 fewer round trips are a few milliseconds when the database is local.

## Reproduce

```sh
git worktree add ../baseline cef1e4ae   # then pnpm install && pnpm build in both
export BENCH_PG_URL=… BENCH_REDIS_URL=…  # throwaway servers: the scripts create and drop databases
for label in base new; do BENCH_ROOT=<that checkout> node bench/sql.mjs seed drizzle bench_drizzle_$label; done
BENCH_TIMES=25 node bench/compare.mjs ../baseline 5 sql.mjs run drizzle bench_drizzle_{label}
BENCH_TIMES=9 node bench/compare.mjs ../baseline 5 turn.mjs drizzle bench_drizzle_{label}   # last: it writes
node bench/compare.mjs ../baseline 5 rag.mjs {label}
node bench/compare.mjs ../baseline 2 redis.mjs
node bench/compare.mjs ../baseline 5 cpu.mjs
```

`mikro` in place of `drizzle` runs the MikroORM store.
