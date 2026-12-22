---
'@dudousxd/nestjs-agent-store-drizzle': patch
'@dudousxd/nestjs-agent-store-mikro-orm': patch
---

Fewer statements and far fewer rows, measured on Postgres:

- The dashboard's spend, top-threads and reliability reads are summed by the database instead of in the process. Over 50,000 usage rows and 100,000 runs, the spend page reads 4,300 rows instead of 200,000 and the reliability page 40 instead of 304,824. MikroORM's threads page counts messages in SQL too.
- `agent_run (thread_id, started_at)` is indexed. `ensureAgentSchema` adds the index to an existing install; if you manage the tables yourself, `create index agent_run_thread_started_idx on agent_run (thread_id, started_at)`. Everything works without it.
- A turn's history window is an index range instead of a sort of the whole thread, in 2 statements instead of 3. Appending a message takes one statement less, claiming a channel message one instead of two, and an idle look at the proposals or at a Poppy conversation one instead of three and two.
- `store-mikro-orm`: a write of one row goes out without a `begin` and `commit` around it. A turn with one tool call takes 33 statements instead of 47 (Drizzle: 26 instead of 30).
- `store-drizzle`: `ensureAgentSchema` on a schema already in place takes 5 statements instead of 89 on Postgres, and as few on MySQL.
