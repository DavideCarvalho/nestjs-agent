# Next major: what it adds to `results.md`

`perf/next-major` is `perf/2026-12` plus one change that alters a default.

## An idle proposal worker backs off (breaking: a default)

While `hasActionProposalWork()` finds nothing, `ActionProposalWorker` doubles its wait from `pollIntervalMs`
(1 s) up to the new `maxIdlePollIntervalMs` (5 s, always under a third of the lease). Finding work puts it back
to `pollIntervalMs`. A decision made in the same process wakes the worker at once.

| SQL statements sent by one worker, idle for 10.5 s | master | `perf/2026-12` | `perf/next-major` |
|---|---|---|---|
| Drizzle on Postgres | 33 | 11 | 3 |

**What breaks.** A proposal approved in another process (an API pod that does not run the worker), or one that
expires, is noticed within 5 s instead of 1 s. To keep the old pace, set `maxIdlePollIntervalMs` to
`pollIntervalMs`. A store without `hasActionProposalWork` never backs off.

Reproduce: `node bench/worker.mjs <database seeded by bench/sql.mjs for drizzle>`.

## Considered, not done

- `appendMessage` as one Postgres statement (3 now): inserting before the thread is known to exist would turn
  "thread not found" into a foreign-key error, or into an orphan row where the host has no foreign key.
- Recording an auto-executed read tool once, after it ran, instead of an insert and an update: a call in
  progress would no longer be visible in the dashboard.
- Pushing Poppy events over Redis pub/sub instead of polling: needs a subscriber connection the store does not
  have today. An idle stream is already down to about one command a second.
