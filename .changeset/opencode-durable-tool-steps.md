---
"@dudousxd/nestjs-agent-opencode": minor
---

`openCodeDurable()` runs each tool call OpenCode makes over the engine's MCP endpoint as a durable step on a worker (an `agent.opencode.tool` run with one step), as the library's own loop runs its tools, instead of in the process that received the request. The endpoint still admits the call first (the turn, its allow-list, an action's approval), waits for the run to end (read off the store, so a worker of another process is seen), cancels it past `turnTimeoutMs`, gives an action's approval back when the run cannot be started, and answers with the tool's output or error. `openCode()` keeps running tools in process. New exports: `OpenCodeToolWorkflow`, `OPENCODE_TOOL_WORKFLOW`, `OpenCodeToolOutcome` (from `/durable`), `OpenCodeToolDispatch` and `OpenCodeToolNotStartedError`.

The agent's prompt on an OpenCode session is now built as the loop builds it: `@SystemPrompt()` and the contributors get the turn's persona (`ctx.persona`) and channel, and a persona with a prompt of its own stands in for the base prompt, which it may wrap (`ctx.basePrompt`). Before, an OpenCode turn's prompt ignored its persona.

A tool that returns nothing now answers OpenCode's call with `null`; its result used to carry no text, which the MCP SDK refused as an invalid tool result.
