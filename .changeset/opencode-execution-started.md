---
"@dudousxd/nestjs-agent-opencode": patch
---

A turn's limits and `stopTurn` abort its session on a real OpenCode. The engine took `session.execution.started` for the end of the execution, so a stop was only recorded (`settling`) and the session ran on until `turnTimeoutMs`.
