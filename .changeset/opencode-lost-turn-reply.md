---
'@dudousxd/nestjs-agent-opencode': patch
---

A turn no longer ends with an empty reply when it misses its events. A turn released on shutdown (`OpenCodeTurns.onApplicationShutdown`) never ends in that process: its `session.wait` safety net and its `turnTimeoutMs` timer act only while the process still follows the turn, so the `observe` step stays pending and the worker that takes the run over resumes the same session and reads the answer back. A turn whose event stream dropped, ended by the `session.wait` safety net, now reads what it did not hear back from the session's messages (text, reasoning, tool calls and results, usage), as a resumed turn does; when the session left no answer, it ends `failed` with `LOST_ANSWER_ERROR` instead of saving an assistant message with empty content.
