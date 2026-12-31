# @dudousxd/nestjs-agent-opencode

## 2.3.1

### Patch Changes

- [#506](https://github.com/DavideCarvalho/nestjs-agent/pull/506) [`f4cfa7c`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4cfa7c14a01fbc6819d613fb787ca594e84d5dd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox kit docs generator works with TypeScript 7.1, which moved its API from `typescript/unstable/sync` to `typescript/sync`; 7.0 keeps working. Turns on `@nestjs/ai` models honour the `chunkTimeout` that `@nestjs/ai` 1.1 added to model settings and `defaults`. The React package accepts `@streamdown/mermaid` 2 as well as 1. The MCP SDK dependencies are on their latest releases.

## 2.3.0

### Minor Changes

- [#505](https://github.com/DavideCarvalho/nestjs-agent/pull/505) [`d7dd342`](https://github.com/DavideCarvalho/nestjs-agent/commit/d7dd34273c62e51a1a49727a0d76f86800eada9d) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `limits.stalledStepMs`: a turn whose step got stuck is recovered instead of waiting for the wall-clock limit. When a part of the step has ended, nothing in it is open and no event comes for that long, the session is interrupted and told to go on, once; a second time, the turn is stopped with the reason `stalled`. Off unless set.

### Patch Changes

- [#505](https://github.com/DavideCarvalho/nestjs-agent/pull/505) [`4a926ec`](https://github.com/DavideCarvalho/nestjs-agent/commit/4a926ec6df1dc3e2ca1e2c5888f93721ab70c3e9) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A turn's limits and `stopTurn` abort its session on a real OpenCode. The engine took `session.execution.started` for the end of the execution, so a stop was only recorded (`settling`) and the session ran on until `turnTimeoutMs`.

## 2.2.0

### Minor Changes

- [#501](https://github.com/DavideCarvalho/nestjs-agent/pull/501) [`29faf07`](https://github.com/DavideCarvalho/nestjs-agent/commit/29faf0723cc742f0457968f703ce6a431a8bcb41) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `@Agent({ genui })` gives one agent its own UI: components, sandbox and the tool it draws them with. A `@TurnComponents()` method on the class says which of them each turn may draw (`'all'`, `{ except }` or `{ only }`). It is asked once per turn, the answer is kept with the run, and a component left out is neither offered nor accepted, on the OpenCode engine too.
  
  Catalogs now keep their components' names in their type, so `TurnComponentsChoice<typeof catalog, 'Sandbox'>` as the method's return type makes a misspelt name a compile error. Two things may need a wider type: a catalog variable reassigned to its own `extend` (declare it as `Catalog`), and an array of a catalog's names searched for an arbitrary string (declare it as `string[]`).

## 2.1.3

### Patch Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 2.1.2

### Patch Changes

- [#462](https://github.com/DavideCarvalho/nestjs-agent/pull/462) [`ddaa571`](https://github.com/DavideCarvalho/nestjs-agent/commit/ddaa571bcb85f887500fd96f195cadc542c804d2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A turn whose `session.wait` failed (a client timeout, a proxy that drops a long request, a server restart) asks again while it still waits, so the safety net for a missed end of execution stays armed and the turn no longer waits out `turnTimeoutMs` with its answer already in the session.

## 2.1.1

### Patch Changes

- [#458](https://github.com/DavideCarvalho/nestjs-agent/pull/458) [`c29252b`](https://github.com/DavideCarvalho/nestjs-agent/commit/c29252bc9f69a2e39788134b86a86a3e53af0e48) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A turn no longer ends with an empty reply when it misses its events. A turn released on shutdown (`OpenCodeTurns.onApplicationShutdown`) never ends in that process: its `session.wait` safety net and its `turnTimeoutMs` timer act only while the process still follows the turn, so the `observe` step stays pending and the worker that takes the run over resumes the same session and reads the answer back. A turn whose event stream dropped, ended by the `session.wait` safety net, now reads what it did not hear back from the session's messages (text, reasoning, tool calls and results, usage), as a resumed turn does; when the session left no answer, it ends `failed` with `LOST_ANSWER_ERROR` instead of saving an assistant message with empty content.

## 2.1.0

### Minor Changes

- [#444](https://github.com/DavideCarvalho/nestjs-agent/pull/444) [`a68093b`](https://github.com/DavideCarvalho/nestjs-agent/commit/a68093b003985c9131296f90ee965c47cd830808) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `openCodeDurable()` runs each tool call OpenCode makes over the engine's MCP endpoint as a durable step on a worker (an `agent.opencode.tool` run with one step), as the library's own loop runs its tools, instead of in the process that received the request. The endpoint still admits the call first (the turn, its allow-list, an action's approval), waits for the run to end (read off the store, so a worker of another process is seen), cancels it past `turnTimeoutMs`, gives an action's approval back when the run cannot be started, and answers with the tool's output or error. `openCode()` keeps running tools in process. New exports: `OpenCodeToolWorkflow`, `OPENCODE_TOOL_WORKFLOW`, `OpenCodeToolOutcome` (from `/durable`), `OpenCodeToolDispatch` and `OpenCodeToolNotStartedError`.

  The agent's prompt on an OpenCode session is now built as the loop builds it: `@SystemPrompt()` and the contributors get the turn's persona (`ctx.persona`) and channel, and a persona with a prompt of its own stands in for the base prompt, which it may wrap (`ctx.basePrompt`). Before, an OpenCode turn's prompt ignored its persona.

  A tool that returns nothing now answers OpenCode's call with `null`; its result used to carry no text, which the MCP SDK refused as an invalid tool result.

## 2.0.1

### Patch Changes

- [#438](https://github.com/DavideCarvalho/nestjs-agent/pull/438) [`742a8f2`](https://github.com/DavideCarvalho/nestjs-agent/commit/742a8f2a8580e60985c8847454a607d89598381a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A turn's `wallClockMs` limit no longer stops a turn a millisecond or so early. Timers can fire slightly before `Date.now()` says the time is up, so the stop could land (and `onStop` report an `elapsedMs`) just under the limit; an early timer now waits out the rest.

## 2.0.0

### Major Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 1.1.0

### Minor Changes

- [#421](https://github.com/DavideCarvalho/nestjs-agent/pull/421) [`e85bf66`](https://github.com/DavideCarvalho/nestjs-agent/commit/e85bf662f99ed3604c69f3222c158f79ebfe403d) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Turn limits, stops and lifecycle hooks.

  - `limits: { steps, compactions, wallClockMs }` (fixed or per turn) counts OpenCode's own `session.step.started` and `session.compaction.started` events for the turn's session. A limit of N allows N.
  - When a bound passes, the session is aborted. The turn ends `failed` with `outcome.stop = { reason, counts }` and code `opencode_stopped`, or, if its answer was already settling, keeps the answer with the stop still reported.
  - `OpenCodeTurns.stopTurn(turnId, reason)` stops a turn for the app's own reason. It aborts only while that turn still owns its session and the thread's store holds it (`'unconfirmed'` when the store cannot be read). It refuses the ask of a turn parked on a person.
  - `onTurnStart`, `onTurnEvent`, `onStop` and `onTurnEnd`, on the options or the host, run in the process that executes the turn's steps. Each `onTurnStart` is paired with exactly one `onTurnEnd` in that process (`released` when another worker takes the turn over or on shutdown). Only `onTurnStart` is waited for, up to `hookTimeoutMs`.
  - The durable workflow's result carries `stop`.

  Without these options nothing changes.

## 1.0.0

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tool authorization is NestJS's `@nestjs/authorization`. A tool's `@Can()` — on an `@AiTool` class or its `execute()`, on an `@AgentFunction()` method, on a route exposed with `@Mcp()` — is read off the decorator: an ability that needs only the user decides whether the model (or an MCP client) is offered the tool, asked of `AuthorizationService` for the turn's actor, and the guard checks every call; an ability whose arguments read the call is the guard's alone. `staticCanArgs(...)` marks fixed arguments so they gate the offer too.

  Breaking:

  - `ability: string` is gone from `ToolSpec`, `@AiTool`, `@Mcp()`, `@Agent({ handoff })`, `genuiTools` / `AgentGenuiModule` and the MCP-client and Poppy options. Tools with nothing to decorate take `can: [{ policy, ability }]` instead; `@Mcp({ ability })` refuses the boot and points at `@Can()`.
  - `@dudousxd/nestjs-agent-authz` is removed (`AgentAuthzModule`, `AuthzRolesPolicy`): use `@nestjs/authorization`'s `AuthorizationModule` and `@Can()`.
  - A tool that requires an ability with no `AuthorizationModule` imported reaches nobody (fail closed); an `@AiTool` whose `@Can()` reads the call refuses the boot without `AiModule`, since only its guard could check it.

  `AuthorizationModule`'s global guard denies whatever declares no `@Can()`. The library's own controllers, and the tools it governs (`@AiTool`, this library's `@AgentFunction()`), carry `CanAnyone()` (`Can.Anyone()`'s mark, without the dependency): the actor resolver, `guards` and the roles policy decide who reaches them, and a `@Can()` they declare is still checked.

- Updated dependencies [[`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33)]:
  - @dudousxd/nestjs-agent@2.0.0

## 0.5.0

### Minor Changes

- [#386](https://github.com/DavideCarvalho/nestjs-agent/pull/386) [`70a6f26`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a6f26f5d7eaa7502ef34069f23b1b1fac8b503) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Run metrics: time to first token, cost and model on the run, and settle diagnostics with context.

  - `run.finished` carries `durationMs`, `ttftMs` (turn start to the first non-empty `text` frame), `costUsd` (sum of the model calls with a known cost), `modelId` (the last call's) and the run's context (`actorId`, `agentName`, `tenantRef`, `parentRunId`). The start is the journaled `run:started-at` and the first-text instant is journaled with the checkpoint that wrote it, so a resumed run keeps its figures.
  - `run.failed` gains `threadId`, `durationMs` and `context` (it keeps `message`); the new `run.cancelled` is published instead of it when a run is stopped — by the inline and durable runners and by OpenCode. `runDurationMs(error)` and `agentRunContext(input)` give a runner the same figures.
  - `tool-call` gains `toolCallId` and `replayed: true` (an outcome re-published by a durable replay); its `durationMs` is now measured inside the `tool:<callId>` checkpoint, or on the worker for a dispatched call.
  - `agent_run` gains nullable `ttft_ms`, `cost_usd` and `model_id` (in-memory, Drizzle — added by `ensureAgentSchema` — and MikroORM, schema revision 4); `RecordRunEndInput` and `RecentRunRow` carry them, and `RunMetrics` gains `ttftP50Ms`/`ttftP95Ms` over completed top-level runs.
  - Dashboard: a TTFT stat in Reliability, TTFT/cost/model in the run detail, and `run.failed`/`run.cancelled` in the live feed. Telescope: a TTFT distribution and TTFT p50/p95 stats, failures by code and a cancelled count.

## 0.4.1

### Patch Changes

- [#382](https://github.com/DavideCarvalho/nestjs-agent/pull/382) [`7a1b3bf`](https://github.com/DavideCarvalho/nestjs-agent/commit/7a1b3bf01632f6d0eaf98e20a62b39cd81b324e3) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A durable turn whose API restarted while OpenCode worked no longer settles as an empty success. The re-run `observe` step re-attached and caught up on open permissions and forms only, so the text, tool calls and usage OpenCode streamed meanwhile were lost and the turn ended `succeeded` with no text and zero usage. Now the rebuilt turn, when the execution ends, reads back the session's messages after the turn's prompt (the prompt carries the run id in its `metadata`) and takes what it missed as the events would have — less what was taken before the restart, journaled with each `ask` milestone (`TurnProgress`), so nothing is persisted or counted twice. A session that left no answer for the turn fails it with `LOST_ANSWER_ERROR` instead. `OpenCodeClient.message.list` now types the messages (`OpenCodeMessage`) and takes a `cursor`; `session.prompt` takes `metadata`.

## 0.4.0

### Minor Changes

- [#375](https://github.com/DavideCarvalho/nestjs-agent/pull/375) [`94d74ba`](https://github.com/DavideCarvalho/nestjs-agent/commit/94d74ba70bf5ed7250ee30a2ce1820b01fbb3284) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: the sandbox's code is checked before a call is accepted, and every UI call is recorded as telemetry for a new dashboard page.

  - **Validated before accepted.** `ui__sandbox` (and a `Sandbox` inside a `ui__render` tree) parses its JSX with the frame's own transpiler plus acorn/acorn-jsx, and its HTML scripts, `on*=` handlers, `jsFunctions` and `jsExpressions` with acorn. It checks that `App` exists, refuses any bridge other than `agent.send` (`flippy.send(…)`, `window.x.send`, `agent.post`) and any `<Component>` the kit's docs do not have, and warns about undeclared props. The model gets a short error with line, column and a one-line fix: `` invalid Sandbox code: jsx line 12:5: `flippy.send` — the bridge is `agent.send(payload)`  ``. A component of your own can do the same with `defineComponent({ check })`. The parsers load on first use, server side only. `validateSandboxCode` is exported.
  - **An example per mode.** `ui__sandbox`'s description ends with one minimal valid call: JSX with the kit, or HTML. The JSX is a quoted JSON string. It adds about 70–77 prompt tokens (o200k), only on turns that offer `ui__sandbox`.
  - **Telemetry.** Genui tools are marked `ToolSpec.genui` (`{ mode, telemetry? }`). For each UI call the loop records tool, channel, mode, model, attempt, validity (`first_try` / `retried` / `failed`), error category, the call's share of its step's tokens and cost, and the time from turn start to its first and complete frame. It goes through the new optional `AgentStore.recordGenuiCalls`, into the in-memory store, or into the library-owned table `agent_genui_call`, which the Drizzle (`ensureAgentSchema`) and MikroORM (boot heal) stores create themselves.
  - **OpenCode.** The UI calls OpenCode's code mode makes through the MCP endpoint are recorded too, with attempts counted per run (`GenuiRunRecorder`). There the tokens are not split per call and the frames are not timed.
  - **Privacy.** A row is metadata only, with quoted values scrubbed from error messages. Nothing app-side needs migrating. `telemetry: { samplePayloads: true }` also stores the call's input, for debugging only. `telemetry: false` records nothing.
  - **Dashboard.** A new "Generative UI" page, backed by `GET <api>/genui` and the optional `AgentGovernanceQueries.genuiStats`, shows first-try success per tool and model, common errors, UI cost per turn and per day, and p50/p95 time to first and complete frame.

## 0.3.0

### Minor Changes

- [#370](https://github.com/DavideCarvalho/nestjs-agent/pull/370) [`4d99636`](https://github.com/DavideCarvalho/nestjs-agent/commit/4d9963656f51da4a0f709f996d0346da66c4fc4a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Approval prompts read as the tool's own words on every adapter. A new shared helper in core, `resolveToolConfirmation(toolName, input, presentation?)` (with `humanizeToolName` and `DEFAULT_CONFIRM_VERB`), words a prompt: the tool's `presentation.confirm` filled from the call input, else `"<presentation.label>?"`, else the humanized name (`refund_order` → "Refund order?") — never the raw identifier.

  - AG-UI: an interrupt's `message` is the confirmation title (it now outranks a free-form `reason`); without one it is the humanized name instead of `Approve <tool>?`.
  - A2UI: the approve button is labelled with the confirmation's `verb` ("Refund"), and an approval without a confirmation reads as the tool's name in words instead of `Approve?`.
  - Independent proposals: the stored confirmation is filled by the shared filler (placeholders collapse like everywhere else) and falls back to the label / humanized name instead of `Allow <tool>?`.
  - Channels: the approve button uses the tool's `confirm.verb` (the localized `texts.approve` when none was declared), a label-only press of that verb still decides the card, and the no-confirmation fallback no longer prints the identifier. Requires core >= 0.55.0.
  - OpenCode: a module tool's approval carries its filled `confirmation` (stream event and persisted row), resolved from the tool's presentation behind OpenCode's prefixed name. Requires core >= 0.55.0.

## 0.2.1

### Patch Changes

- [#348](https://github.com/DavideCarvalho/nestjs-agent/pull/348) [`545e500`](https://github.com/DavideCarvalho/nestjs-agent/commit/545e5006c95408f601cf8879ae6969ef5d506826) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Record the title OpenCode generates (and a compaction) even though OpenCode 2.0 does not stream those calls: a turn reads the session's spend (`session.get`) before it prompts and, when the execution ends, records what the session spent that its steps did not report as a `title` (or `history_summary`) usage row, counted in the run's usage. `OpenCodeClient.session.get` may return the session's `cost` and `tokens`.

## 0.2.0

### Minor Changes

- [#346](https://github.com/DavideCarvalho/nestjs-agent/pull/346) [`52f914f`](https://github.com/DavideCarvalho/nestjs-agent/commit/52f914f2e8ed5e23429e9194f73c874533437d67) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - OpenCode turns are priced and recorded like the loop's own: every model call OpenCode makes (each step, the session title, a compaction) goes to the token-usage ledger with `cost_usd` and `cost_source`. OpenCode's own figure wins when it priced the call; a call it priced at 0 is estimated from the library's price (the pricing store, `priceCatalog.prices`, the built-in GovCloud Bedrock table, models.dev), so `priceCatalog` now applies to OpenCode too. `openCode({ cost: 'estimate' })` prefers the library's price whenever it has one.

  - Usage counts the whole input side: OpenCode's uncached `tokens.input` plus its cache reads and writes, with `cacheReadTokens` / `cacheWriteTokens` as subsets (was: the uncached input only, cache tokens dropped from the run total).
  - The model on the row and the `step-finish` frame is the one OpenCode names for the step (`<providerID>/<model id>`).
  - `OpenCodeRunResult.usage` (and the usage on the turn's last message) is summed from the turn's own calls, not read from the store: each milestone carries its share and a durable run journals it, so a run resumed in another process reports the whole run. It now carries `cacheReadTokens`, `cacheWriteTokens` and `reasoningTokens`.
  - core: `ModelPriceResolver` (run-time price lookup that seeds a missing row as boot pricing does), `resolveUsageCost`, a `'title'` usage purpose, and more us-gov-west-1 Bedrock prices in the built-in table (Amazon Nova Micro/Lite/Pro, Titan Text Embeddings V2, Meta Llama 3 8B/70B, OpenAI gpt-oss-20b/120b, NVIDIA Nemotron, xAI Grok 4.6), from the AWS Price List.

## 0.1.2

### Patch Changes

- [#344](https://github.com/DavideCarvalho/nestjs-agent/pull/344) [`e66d435`](https://github.com/DavideCarvalho/nestjs-agent/commit/e66d4353da2df32fa1bfc0937d14481769d77742) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The estimated cost now reaches the usage ledger, and the quota counts it.

  For a provider that reports no cost (Bedrock, or OpenAI and Anthropic called directly), the loop's estimate (tokens times the price row) reached only the stream frame and `agent_message.usage.costUsd`. `agent_token_usage.cost_usd` stayed NULL, so the quota's USD windows read $0.

  - **The ledger stores the estimate.** `agent_token_usage.cost_usd` now holds it, marked by the new `cost_source` column (`'provider' | 'estimate'`). The boot schema heal adds the column (Drizzle and MikroORM), so no app migration is needed. A provider-reported cost is unchanged, still wins, and is stamped `'provider'`. An unpriced turn keeps both columns NULL. Chat, structured-output and follow-up usage rows are covered.
  - **SPI.** `RecordUsageInput.costSource` and `CostSource` are new. `quotaToday` / `usageBetween` return `UsageTotals` (`{ usedTokens, costUsd, estimatedCostUsd? }`), where `costUsd` includes estimates. `sumUsage` is new.
  - **Quota.** The USD windows count estimates by default, because a USD ceiling on a provider that reports no cost would otherwise never block. `quota: { limits, countEstimatedCost: false }` counts provider-reported cost only.

## 0.1.1

### Patch Changes

- [#324](https://github.com/DavideCarvalho/nestjs-agent/pull/324) [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Docs: explain what `tools.url` must point at — it is passed verbatim to OpenCode and called back by the OpenCode server, so it is an address of the app as seen from there (same machine / Compose / Kubernetes / public URL), must reach a process that mounts controllers, and every process behind it needs the same `tools.secret`.

## 0.1.0

### Minor Changes

- [#323](https://github.com/DavideCarvalho/nestjs-agent/pull/323) [`52703f0`](https://github.com/DavideCarvalho/nestjs-agent/commit/52703f077f5ae22ade28fbb5838d6591abcadc6e) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `hostContext`: the host's own JSON facts about a send (where it came from, where its answer goes) travel on `AgentRunInput` through `AgentService.chat`, the queue (persisted by the in-memory, Drizzle and MikroORM stores; never on the wire view) and the durable journal. The OpenCode engine's host gets lifecycle hooks: `onAsk`, `onUi`, `beforeSettle` (append components, word a failure) and `onSettled` (deliver, record spend), each seeing the run's `hostContext`. `CreateThreadInput.agentName` lets a store start a thread on the send's agent; `AgentRunner.runIdFor` lets a runner name its runs (the OpenCode engine's `runId` setting); `openCodeDurable({ durable: { start, startError } })` sets each turn's workflow start options (tags, search attributes, concurrency quota) and maps a refused start. The host also gets `startOptions`/`startError` (durable starts from DI), `promptFor` (what the session is prompted with), `reuse` (keep the thread's session or open a new one) and `beforePrompt` (update the session every turn: model, permissions, tools). `ChatParams.authorized` lets a host send into a thread it already decided the actor may write (a shared channel thread); the OpenCode engine adds `pushToSession` (trusted pushes) and `liveRuns()`. Engine tokens are `Symbol.for` (shared by the main and `/durable` bundles) and `OPENCODE_TURNS` resolves the engine's turn steps from outside — inject it, not the class.

- [#317](https://github.com/DavideCarvalho/nestjs-agent/pull/317) [`8ba61cd`](https://github.com/DavideCarvalho/nestjs-agent/commit/8ba61cda56bb3c158284d5539325d971f332374f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Engines: `AgentModule.forRoot({ engine })` runs turns on something other than the library's loop, and `@dudousxd/nestjs-agent-opencode`'s `openCode({ host })` runs them on OpenCode 2 sessions — the library's routes, stream protocol, approvals, questions and queue over OpenCode's loop. `model` is optional when an engine is set. Durable turns via `openCodeDurable()` (`/durable`); approval policy, `@AiTool`s over MCP, skills, memory and regenerate reach the OpenCode session. `AgentMcpServerModule`'s `context` option ties a tool call to the conversation it serves (from `_meta`); under OpenCode, tools' `ctx.emitUi` reaches the turn, `remember` writes memory, and `keyValueOpenCodeSessionStore` shares sessions across processes.

- [#323](https://github.com/DavideCarvalho/nestjs-agent/pull/323) [`40c040f`](https://github.com/DavideCarvalho/nestjs-agent/commit/40c040f43b2f8255b97104bef1c0159731d00842) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The OpenCode engine serves the module's tools on its own MCP endpoint (`POST <agent path>/opencode/mcp`, mounted by the engine through the new `AgentEngine.controllers`), not on `AgentMcpServerModule`: `tools: { url, secret, ttlMs }` replaces `tools.headers`, and the engine registers each session with a token it signs (actor, OpenCode server, expiry). A call runs only while the token's actor has a turn running on the calling session, under the agent's and persona's allow-list and roles, and an `action` only against an approval granted in that turn — one call per approval — so a caller that skips OpenCode's permission rules is refused. `remember` is served there only and no longer added to the shared tool registry (`AgentMcpServerModule`, `/tools`). A form answer or skip sent to an approval is refused with a 409 (`OpenCodeReplyMismatchError`) instead of rejecting the action. OpenCode's own error text reaches the stream only outside production (the library's `streamFailure` rule); it is logged and on the run row everywhere. The event stream counts as open once the server's first event arrives, so nothing a prompt causes is lost to a slow connect. A durable `begin` run again after a crash writes the run's user message once.
