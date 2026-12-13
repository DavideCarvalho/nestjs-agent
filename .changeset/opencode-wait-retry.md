---
"@dudousxd/nestjs-agent-opencode": patch
---

A turn whose `session.wait` failed (a client timeout, a proxy that drops a long request, a server restart) asks again while it still waits, so the safety net for a missed end of execution stays armed and the turn no longer waits out `turnTimeoutMs` with its answer already in the session.
