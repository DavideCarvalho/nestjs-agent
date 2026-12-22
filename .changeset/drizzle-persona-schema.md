---
"@dudousxd/nestjs-agent-store-drizzle": patch
---

`personaForThread` works with the `schema` option on Postgres and MySQL. It looked for `agent_thread` in the connection's own schema, so the query failed for whoever asks for the persona alone, such as the chat queue sending a queued message to an agent that has personas.
