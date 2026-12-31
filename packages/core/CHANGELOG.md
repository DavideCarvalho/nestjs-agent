# @dudousxd/nestjs-agent-core

## 1.1.1

### Patch Changes

- [#506](https://github.com/DavideCarvalho/nestjs-agent/pull/506) [`f4cfa7c`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4cfa7c14a01fbc6819d613fb787ca594e84d5dd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox kit docs generator works with TypeScript 7.1, which moved its API from `typescript/unstable/sync` to `typescript/sync`; 7.0 keeps working. Turns on `@nestjs/ai` models honour the `chunkTimeout` that `@nestjs/ai` 1.1 added to model settings and `defaults`. The React package accepts `@streamdown/mermaid` 2 as well as 1. The MCP SDK dependencies are on their latest releases.

## 1.1.0

### Minor Changes

- [#501](https://github.com/DavideCarvalho/nestjs-agent/pull/501) [`29faf07`](https://github.com/DavideCarvalho/nestjs-agent/commit/29faf0723cc742f0457968f703ce6a431a8bcb41) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `@Agent({ genui })` gives one agent its own UI: components, sandbox and the tool it draws them with. A `@TurnComponents()` method on the class says which of them each turn may draw (`'all'`, `{ except }` or `{ only }`). It is asked once per turn, the answer is kept with the run, and a component left out is neither offered nor accepted, on the OpenCode engine too.
  
  Catalogs now keep their components' names in their type, so `TurnComponentsChoice<typeof catalog, 'Sandbox'>` as the method's return type makes a misspelt name a compile error. Two things may need a wider type: a catalog variable reassigned to its own `extend` (declare it as `Catalog`), and an array of a catalog's names searched for an arbitrary string (declare it as `string[]`).

## 1.0.1

### Patch Changes

- [#494](https://github.com/DavideCarvalho/nestjs-agent/pull/494) [`5b73b23`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b73b23fed8ebdbbdbc6b04a011507a7f4827075) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `ActionProposalWorker` asks a store that implements the new optional `hasActionProposalWork()` whether there is anything to do, and runs its three searches only then: one statement per idle poll instead of three. `PoppyStore` gains an optional `pollEvents()`, the events after a position and the conversation in one look. A store without either keeps working as before. The store contracts in `nestjs-agent-testing` cover both.

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 0.66.0

### Minor Changes

- [#429](https://github.com/DavideCarvalho/nestjs-agent/pull/429) [`14fd457`](https://github.com/DavideCarvalho/nestjs-agent/commit/14fd457b94578fbb443e5575456d078575f8e405) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tenancy follows the full `@dudousxd/nestjs-context` contract (2.1+), and still works with older contexts.

  - **Nested tenants.** `tenancy: { kinds }` picks the level of the request's tenant chain. With `kinds: ['clinic']`, a request in a unit gets its clinic as `tenantRef`, so every unit of a clinic shares its threads, runs, the console and `quota.per: 'tenant' | 'actor-in-tenant'`. `family` scopes by a secondary tenant.
  - **`required`.** From the agent's `tenancy.required`, else the context's. With no tenant, thread and run reads, a new thread and the console answer 403 (`E_TENANT_REQUIRED`) instead of running tenantless. An actor whose resolver sets `tenantRef` is never refused. Work outside a request never throws: `recordUsage` (workers, durable turns, schedules) and the actor resolver read with `required: false`, and the console search answers no hits.
  - **Organization labels.** `GET <api>/tenancy` returns the Organization the console is scoped to, each level labelled by the context's `tenancy.label` (else slug, else id). The console header shows it.
  - Core exports `tenantLabels`, `ContextTenantLevel` and `ReadTenancyOverrides`. `readTenancy` takes an optional third argument, `{ required }`.

## 0.65.0

### Minor Changes

- [#427](https://github.com/DavideCarvalho/nestjs-agent/pull/427) [`9a0bf06`](https://github.com/DavideCarvalho/nestjs-agent/commit/9a0bf06e0c54ca5246521809adb03c1a96dbc4a6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A model per agent and per persona. `AgentModule.forRoot({ model: { fast: provider, smart: provider }, defaultModel: 'fast' })` configures named models; `@Agent({ model: 'smart' })` and a persona's new `model` run their turns on one. A turn runs on the catalog lock, else the send's `model`, else the thread's pin, else the persona's model, else the agent's, else the default. Every pick is checked against the catalog for the caller: a configured model the caller may not use answers `400 model_not_allowed`, naming the agent or persona. A delegated agent runs on its own model (journaled, so a replay keeps it), and a refused one becomes the tool's error. `GET /agent/models?agent=&persona=` answers that model as `default`, and `useModels({ persona })` / `useAgentChat` follow the chat's persona. Usage is labelled with the resolved model. A single `model` provider keeps working, and an agent `model` that names no configured model stays the accounting label, with one boot warning. Core adds `namedModels(…)` and `staticCatalogView(…)`.

## 0.64.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 0.63.0

### Minor Changes

- [#425](https://github.com/DavideCarvalho/nestjs-agent/pull/425) [`6ee4edc`](https://github.com/DavideCarvalho/nestjs-agent/commit/6ee4edcf8c86bc5d2ee951dec9a9d23ad4d28d73) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tenancy: the agent can follow the request's tenant from `@dudousxd/nestjs-context` (read structurally, no new dependency). Off unless the app turns it on.

  - `AgentModule.forRoot({ tenancy })`: `'inherit'` (default, follows `ContextModule`'s `tenancy.enabled`), `false`, or `{ enabled, kinds, nullRows }`. `enabled: true` without a `ContextModule` to read the tenant from fails the boot.
  - With tenancy on, an actor your `actorResolver` returns without a `tenantRef` gets the context tenant's id. A resolver that sets `tenantRef` wins.
  - Thread and run reads apply the matching rule: thread list, detail, delete, fork, update and queue, run streams (subscribe, resume, cancel), tool-call decisions and action proposals. A thread or run of another tenant answers `404`, never `403`. Rows with no tenant are visible only to requests without one, unless `nullRows: 'shared'`.
  - The governance dashboard shows the viewer's context tenant, and its approvals inbox checks the tool call's tenant.
  - `AgentService.recordUsage` records the context tenant when the input names no `tenantRef`. `AgentService.listThreads` also takes an `Actor`.
  - `quota.per: 'actor' | 'tenant' | 'actor-in-tenant'` (default `'actor'`, today's behaviour) sums the built-in quota's windows by `Actor.tenantRef`.
  - Store SPI: optional `tenantOf`, `listThreadsForTenant` and `usageWindowsForTenant`, plus governance `forTenant`. The in-memory, Drizzle and MikroORM stores implement them. Drizzle and MikroORM add an `agent_token_usage (tenant_ref, created_at)` index on boot (MikroORM schema revision 7).
  - An action proposal belongs to its thread's tenant, the one listing and deciding it check, even when the turn's actor carries another.
  - The MikroORM schema heal only creates and adds: it no longer runs the index, foreign-key or column drops the safe diff emits, so a store one release behind (a rollback, an old replica) keeps the indexes a newer release added, and the indexes the host added to agent tables stay.
  - Core exports the local tenancy reader: `readTenancy`, `tenantRowFilter`, `tenantRowVisible` and `withContextTenant`.

  - Rolling back the MikroORM store below this release (e.g. to 0.42.x) drops `agent_token_usage_tenant_created_idx` on that boot: older stores heal by dropping indexes they do not declare. The next boot on this release adds it back. From this release on, the heal never drops anything.

## 0.62.2

### Patch Changes

- [#422](https://github.com/DavideCarvalho/nestjs-agent/pull/422) [`1c3996e`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c3996ec4c947bcd5ddaeac009b845dd8ec072db) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The governance console takes one `authorize` option, the same contract as every Aviary console.

  - `AgentDashboardModule.forRoot({ authorize })` decides who reaches the SPA and every API/SSE route. It accepts an inline function, an `@Injectable()` `ConsoleAuthorizer` class, a lazy import of one, `{ policy, ability }` from `@nestjs/authorization`, or a gate name from `@dudousxd/nestjs-authz`. It runs after your `decorators`, so `request.user` is set.
  - Denials: `403 { error: 'forbidden' }` (an access-denied page for a browser navigation), `401 { error: 'unauthenticated' }` (a sign-in-required page for a browser navigation), and `{ redirectTo }` → `302` for a page, `401` JSON with `redirectTo` for the API. A throwing `authorize` is a `403`. The SPA follows `redirectTo` and shows an access-denied screen on `403`.
  - New exports: `authorizeByToken({ token })` (Bearer header, timing-safe), `resolveConsoleAuthorize`, `ConsoleAuthorizeGuard`, `UseConsoleAuthorize()` for controllers you mount yourself with `routes: false`, and the `ConsoleAuthorize*` types. The `/client` subpath exports `onConsoleAccess(listener)`.
  - **Breaking:** the console no longer refuses to boot in production without `decorators`. Without `authorize` it is open outside production, answers `403` to every request in production, and logs one warning at boot (also with `routes: false`). `decorators` no longer count as protection: move the access decision to `authorize` (e.g. `decorators: [UseGuards(AuthenticationGuard)], authorize: { policy: ConsolePolicy, ability: 'view' }`).
  - `@nestjs/authorization` is now an optional peer (used only by the `{ policy, ability }` form).

  `-core`: the `ActorResolver` docs now say what happens without one (the anonymous resolver), not that it throws.

## 0.62.1

### Patch Changes

- [#411](https://github.com/DavideCarvalho/nestjs-agent/pull/411) [`b9825db`](https://github.com/DavideCarvalho/nestjs-agent/commit/b9825db7994c55b0d3bf4685d108c9f387593ee7) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Depend on `@dudousxd/nestjs-diagnostics` `>=0.7.0 <1.0.0` instead of the exact `0.7.2`, so an app on diagnostics 0.8.0 shares one copy (and one channel registry) instead of installing a second one.

- [#413](https://github.com/DavideCarvalho/nestjs-agent/pull/413) [`0bff991`](https://github.com/DavideCarvalho/nestjs-agent/commit/0bff991992ab609482d693cd84d1db6ca34b6d5f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Docs: the boot warning about both a `rolesPolicy` option and a bound `AGENT_ROLES_POLICY` no longer names the removed `AgentAuthzModule` (ability checks are `@Can()` from `@nestjs/authorization`). `CanAnyone()`'s doc names `decorators`, not the removed `guards`. The dashboard README no longer refers to the removed `./react` entry, the Poppy README says its 1.0 is not a stability promise, and `transport-redis` ships a README.

## 0.62.0

### Minor Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `decorators: ClassDecorator[]` on every module that mounts controllers — `AgentModule` (its routes, the protocol adapters' and the engine's), `AgentDashboardModule`, `AgentChannelsModule`, `AgentPoppyConnectionsModule`, `AgentMediaAttachmentsModule` and `AgentMcpServerModule` (added after the agent's own guard and filter) — the ecosystem's convention, like `@nestjs/mcp`'s: decide who reaches the routes with the official tools, e.g. `[UseGuards(AuthenticationGuard), Can(AgentPolicy, 'chat')]`. They are applied to a subclass of each controller made for that registration (`withControllerDecorators` in core), so nothing sticks to the shared classes or leaks into another registration. Without them the routes stay open to `@nestjs/authorization`'s deny-by-default guard (`CanAnyone()`), and a `@Can()` passed here is still checked.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `durable: true` runs turns on NestJS's [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows). Import `WorkflowsModule.forRoot()` and `AgentWorkflowsModule` from the new `@dudousxd/nestjs-agent/workflows` subpath (`@nestjs/workflows >=0.0.5 <0.1` is an optional peer, never imported by the main entry). Each turn is the `aviary.agent.run` workflow: each model call and each tool call is a `ctx.step` (a model configuration error is a `NonRetryableStepError`; a tool's failure is a result the model reads, and a tool step runs again only after a crash, with the same `ctx.idempotencyKey`), a person's approval or answers are `ctx.waitForSignal(AGENT_REPLY, { key: '<runId>:<toolCallId>' })` (listed meanwhile in the instance's custom status: `WorkflowsAgentRunner.pendingReplies(runId)`), an awaited sub-agent is `ctx.executeChild`, a detached one and the thread's next queued message are `ctx.startChild(..., { parentClose: 'abandon' })`, Stop is `WorkflowClient.cancel`. After `stepsPerInstance` model calls (default 10) a turn goes on in a child instance, so no journal grows without end. On an API pod, `WorkflowsModule.forRoot({ worker: false })` replaces `AgentDurableModule.forRoot({ surface: 'http' })`. An app with `durable: true` and no `WorkflowsModule` or no `AgentWorkflowsModule` fails at boot, naming the import.

  `durable: { engine: 'aviary' }` keeps today's `@dudousxd/nestjs-durable` path unchanged (`DurableModule` + `AgentDurableModule`, or `agentDurable()`, which now sets it): choose it for steps dispatched to a fleet over a transport (BullMQ, SQS), Python workers, the SQLite/MikroORM stores, or `ctx.patched`.

  Migration: `durable: true` now means `@nestjs/workflows`. An app on `AgentDurableModule` sets `durable: { engine: 'aviary' }` to stay where it is. Turns in flight can't move engines: an `agent.run` run started on `@dudousxd/nestjs-durable` only finishes there, so drain them (or keep `engine: 'aviary'`) before switching. Channels (`@dudousxd/nestjs-agent-channels`) still move onto a durable engine only on `aviary`.

  `@dudousxd/nestjs-agent-core` adds the `AGENT_WORKFLOWS_RUNNER` token.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tool authorization is NestJS's `@nestjs/authorization`. A tool's `@Can()` — on an `@AiTool` class or its `execute()`, on an `@AgentFunction()` method, on a route exposed with `@Mcp()` — is read off the decorator: an ability that needs only the user decides whether the model (or an MCP client) is offered the tool, asked of `AuthorizationService` for the turn's actor, and the guard checks every call; an ability whose arguments read the call is the guard's alone. `staticCanArgs(...)` marks fixed arguments so they gate the offer too.

  Breaking:

  - `ability: string` is gone from `ToolSpec`, `@AiTool`, `@Mcp()`, `@Agent({ handoff })`, `genuiTools` / `AgentGenuiModule` and the MCP-client and Poppy options. Tools with nothing to decorate take `can: [{ policy, ability }]` instead; `@Mcp({ ability })` refuses the boot and points at `@Can()`.
  - `@dudousxd/nestjs-agent-authz` is removed (`AgentAuthzModule`, `AuthzRolesPolicy`): use `@nestjs/authorization`'s `AuthorizationModule` and `@Can()`.
  - A tool that requires an ability with no `AuthorizationModule` imported reaches nobody (fail closed); an `@AiTool` whose `@Can()` reads the call refuses the boot without `AiModule`, since only its guard could check it.

  `AuthorizationModule`'s global guard denies whatever declares no `@Can()`. The library's own controllers, and the tools it governs (`@AiTool`, this library's `@AgentFunction()`), carry `CanAnyone()` (`Can.Anyone()`'s mark, without the dependency): the actor resolver, `guards` and the roles policy decide who reaches them, and a `@Can()` they declare is still checked.

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

## 0.61.0

### Minor Changes

- [#397](https://github.com/DavideCarvalho/nestjs-agent/pull/397) [`2b48120`](https://github.com/DavideCarvalho/nestjs-agent/commit/2b481204a2e7e967bb59afd0481e211264284da8) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `recordUsage` can keep spend the app budgets on its own out of the agent quota, and the usage breakdown gets sharper (paired with `@adonis-agora/agent`).

  - `countsTowardsQuota: false` on `AgentService.recordUsage` (and `RecordUsageInput`) keeps a row out of the agent's quota: `quotaToday` / `usageBetween` / `usageWindows` skip it and no `QuotaStore` counter is bumped. It stays in the ledger, every report and `usage.recorded` (which carries `countsTowardsQuota: false`). Stored in the new `agent_token_usage.counts_towards_quota` (boolean, `NOT NULL DEFAULT true`), added by the Drizzle heal and the MikroORM heal (schema revision 6).
  - `modelId` is optional on `recordUsage`: absent, `null` or blank → `'unknown'` (`UNKNOWN_MODEL`).
  - `usageBreakdown` takes a timestamp window (`{ from, to }`, `to` exclusive, `usageRangeBounds`) as well as UTC days, reports `unpricedRows`, and `reprice: false` reports recorded cost only.
  - Testing: two more `USAGE_LEDGER_STORE_CONTRACT` cases.

## 0.60.0

### Minor Changes

- [#396](https://github.com/DavideCarvalho/nestjs-agent/pull/396) [`c50a292`](https://github.com/DavideCarvalho/nestjs-agent/commit/c50a292932182c78318e6eccfcef70310660c931) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - One usage ledger for every AI cost, and where a run's time goes (paired with `@adonis-agora/agent`).

  - `AgentService.recordUsage(input, { throwOnError? })` records AI spend from outside agent turns (transcription, TTS, batch embeddings, direct SDK calls): `actorRef` (`null` → `PLATFORM_ACTOR_REF`, `'@platform'`), `feature`, `modelId`, `provider`, tokens, `audioSeconds` / `characters` / `requests`, `costUsd` / `costSource`, optional `threadId` / `runId` / `tenantRef` / `metadata`. Never throws unless `throwOnError`; answers `{ recorded }`. Framework-free as `recordAiUsage` / `aiUsageRow` in core.
  - `RecordUsageInput.threadId` is optional and gains `runId`, `feature`, `provider`, `tenantRef`, the units and `metadata`; `UsagePurpose` gains `'external'`. Drizzle and MikroORM relax `agent_token_usage.thread_id` at boot (the FK and cascade stay) and add the new columns. Agent-turn rows are labelled `agent:<agent name>`.
  - New `aviary:agent:usage.recorded` diagnostic for every ledger row (amounts and attribution, never content); `AGENT_DIAGNOSTIC_EVENTS` has 14 events.
  - Governance: `spendByFeature` / `usageBreakdown` (shared `bucketByFeature` / `bucketUsageBreakdown`), `RecentRunRow` timing totals, `GovernanceRunDetail.timings`.
  - Run timings on `agent_run` (`queue_ms`, `model_ms`, `tools_ms`, `model_calls`, `tool_calls`, `timings`), from the runtime's run `createdAt`, the `llm.turn` span and the `tool.execution` measurement, journaled with the steps that measured them. `run.finished` / `run.failed` / `run.cancelled` carry `queueMs`, `modelMs`, `toolsMs`, `modelCalls`, `toolCalls`, `stepTimings`; `runEndTimings(error)` hands a failure's to the runner.
  - Testing: `USAGE_LEDGER_STORE_CONTRACT`. Dashboard: spend by feature and a "where the time went" run panel.

## 0.59.0

### Minor Changes

- [#395](https://github.com/DavideCarvalho/nestjs-agent/pull/395) [`5b54d94`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b54d94ea9096f3224a48213a60d688e197fd84c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fork a thread into another actor's copy — "continue this conversation" from a shared link: the reader
  gets their own copy up to that message, and the original stays its owner's.

  `AgentStore.forkThread(threadId, fromMessageId, options?: ForkThreadOptions)` takes
  `{ actorRef?, tenantRef? }`. `actorRef` makes the copy that actor's; `tenantRef` is separate — absent
  keeps the source's tenant even with a new `actorRef`, `null` clears it, a value sets it. Without
  options nothing changes. `InMemoryAgentStore`, `DrizzleAgentStore` and `MikroOrmAgentStore` implement
  it, and `FORK_THREAD_CONTRACT` in the testing package checks a store does.

  `AgentService.forkThread(actor, threadId, fromMessageId, params?: ForkThreadParams)` takes
  `{ authorized?, tenantRef? }`. With `authorized: true` the host vouches that `actor` may read the
  thread: the ownership check is skipped and the copy is `actor`'s. It stays owner-only by default, and
  `POST /threads/:id/fork-from/:messageId` never passes it.

## 0.58.1

### Patch Changes

- [#393](https://github.com/DavideCarvalho/nestjs-agent/pull/393) [`96c0303`](https://github.com/DavideCarvalho/nestjs-agent/commit/96c0303da581c1df0c1fb43020e987ced750b54c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Cut the statements and rows behind the reads that run on every send, attach, list and dashboard load.

  - **Indexes** (both stores, every dialect; `ensureAgentSchema` adds them to a running database):
    `agent_thread(active_stream_id)` for the ownership read on every stream attach,
    `agent_tool_call(status, created_at)` for the approvals inbox, `agent_tool_call(run_id)`,
    `agent_tool_call(created_at)`, `agent_token_usage(created_at)`, `agent_token_usage(thread_id)`
    (Postgres had none on the foreign key) and `agent_message(thread_id, seq)`.
  - **Quota**: `quotaToday` / `usageBetween` sum in the database instead of loading every usage row of
    the day and the month. New optional `AgentStore.usageWindows(actorRef, ranges)` sums several
    ranges in one statement; `LedgerQuotaProvider` uses it to read the day and month windows together.
  - **`listThreads`**: the last-message previews are two batched reads instead of one full-row read
    per thread.
  - **Sends**: new optional `ThreadSettingsReader.threadSettings(threadId)` answers a thread's owner,
    default agent, persona and model in one read; `AgentService.send` uses it instead of up to five
    separate reads. Both stores and the in-memory store implement it.
  - **Writes**: the MikroORM store's `updateToolCall`, `setMessageToolResults`, `setMessageUi` and
    `setMessageFeedback` are one `UPDATE` instead of a load and a flush.
  - **Governance**: the range aggregates load only the columns they roll up (tool-call inputs and
    outputs, run error text and prompt hashes no longer cross the wire), and the Telescope panels of one
    dashboard load share each `spendByModel` / `spendByActor` / `runMetrics` read.

- [#393](https://github.com/DavideCarvalho/nestjs-agent/pull/393) [`2fbcd57`](https://github.com/DavideCarvalho/nestjs-agent/commit/2fbcd57719060a94a711b6107f9715cda3570897) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Cheaper streaming: the output gate, the token sinks and the SSE routes no longer do per-token work
  that grows with the answer, and a reader that disconnects stops costing anything.

  - `@dudousxd/nestjs-agent-core`: an incremental output gate rules on the growing answer once it has
    grown by half the lookback window (or 250 ms after its last pass) instead of on every token, and
    rules on whatever is left when it settles, so what it has released by the end is unchanged. A
    16k-token answer under `createGuardrails({ pii, secrets })` drops from ~8 s to ~0.3 s of CPU.
    Guardrails load the thread's vault once per gate rather than once per prefix, keyword detectors
    compile their word list once, and the turn's frame observers no longer `JSON.parse` every token.
    `TokenStreamSink.subscribe` takes an optional `{ signal }`; aborting it ends the subscription even
    while the run is silent. `SqlTokenStreamSink` honours it.
  - `@dudousxd/nestjs-agent`: the default `InProcessTokenStreamSink` drops a run's buffer 60 s after it
    ends, or an hour after its last write if it never does — it used to keep every run's chunks for
    the life of the process — and a subscriber of a run that has not been opened yet no longer
    creates an entry. `chat`, `chat/:runId/stream`, AG-UI and A2UI end their subscription when the
    client disconnects. The Redis Streams sink (`/sink-redis`) gathers consecutive text frames while a
    send is on the wire and pipelines `XADD` + `EXPIRE` (2000 tokens: 6008 Redis commands → 9), and a
    subscriber stops when its stream expired or was closed without an end marker, or when it aborts —
    closing its duplicated connection either way.
  - `@dudousxd/nestjs-agent-transport-redis`: `RedisTokenStreamSink` gathers consecutive text frames
    the same way (2000 tokens: 10004 Redis commands → 15), and a subscriber reads the terminal marker
    only on attach and once the run ends rather than on every wake.

## 0.58.0

### Minor Changes

- [#386](https://github.com/DavideCarvalho/nestjs-agent/pull/386) [`70a6f26`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a6f26f5d7eaa7502ef34069f23b1b1fac8b503) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Run metrics: time to first token, cost and model on the run, and settle diagnostics with context.

  - `run.finished` carries `durationMs`, `ttftMs` (turn start to the first non-empty `text` frame), `costUsd` (sum of the model calls with a known cost), `modelId` (the last call's) and the run's context (`actorId`, `agentName`, `tenantRef`, `parentRunId`). The start is the journaled `run:started-at` and the first-text instant is journaled with the checkpoint that wrote it, so a resumed run keeps its figures.
  - `run.failed` gains `threadId`, `durationMs` and `context` (it keeps `message`); the new `run.cancelled` is published instead of it when a run is stopped — by the inline and durable runners and by OpenCode. `runDurationMs(error)` and `agentRunContext(input)` give a runner the same figures.
  - `tool-call` gains `toolCallId` and `replayed: true` (an outcome re-published by a durable replay); its `durationMs` is now measured inside the `tool:<callId>` checkpoint, or on the worker for a dispatched call.
  - `agent_run` gains nullable `ttft_ms`, `cost_usd` and `model_id` (in-memory, Drizzle — added by `ensureAgentSchema` — and MikroORM, schema revision 4); `RecordRunEndInput` and `RecentRunRow` carry them, and `RunMetrics` gains `ttftP50Ms`/`ttftP95Ms` over completed top-level runs.
  - Dashboard: a TTFT stat in Reliability, TTFT/cost/model in the run detail, and `run.failed`/`run.cancelled` in the live feed. Telescope: a TTFT distribution and TTFT p50/p95 stats, failures by code and a cancelled count.

## 0.57.0

### Minor Changes

- [#377](https://github.com/DavideCarvalho/nestjs-agent/pull/377) [`25ccb40`](https://github.com/DavideCarvalho/nestjs-agent/commit/25ccb408fd03cd284036503b8443b7ea6b6694aa) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Personal agents (for Personal Agent Protocol "Poppy", experimental):

  - `personalAgentGate(policy)`: a caller carrying the `personal_agent` role reaches only tools that declare `personal_agent` or a `scope:<id>` role, and runs only the scopes its user granted; `RolesPolicy.canOffer` lets it be offered a tool it cannot run yet, so the refused call becomes a permission request. `AgentModule` always wraps its roles policy in it (a no-op for every other actor). `personalAgentScopes` resolves no memory or skill scope for a personal agent; `missingScopes`, `scopeRole`, `PERSONAL_AGENT_ROLE`.
  - `remember` is offered only to an actor with a memory scope, and `skill` only with a non-empty catalog (a dispatched llm step is told through the envelope's `builtins`).
  - `ToolSpec.approvalTtlMs`: an action's card lives as long as what it carries (a sign-in link), over the approval policy's `ttlMs`. `ToolConfirmation.link`: a card whose action is opening a link.
  - The pending-proposal receipt carries `note` (`PENDING_ACTION_PROPOSAL_NOTE`), so the model says the action awaits confirmation instead of claiming it was done.
  - `ActionProposalWorker` `onAdmitted` / `ActionProposalWorkerService.onAdmitted` and `actionProposalWorker.onAdmitted`: once a settled proposal's outcome is written to its thread — the moment to continue the conversation.
  - Poppy store SPIs (`PoppyStore`, `PoppyConnectionStore`, in-memory stores) and the tokens `AGENT_POPPY_STORE`, `AGENT_POPPY_CONNECTION_STORE`, `AGENT_CHANNEL_FOLLOWER`.
  - `closeEmptyRoles` keeps a policy's default roles through `personalAgentGate`.
  - The loop announces the tool calls a provider did not stream (`announcedToolCalls`, on the inline and the dispatched llm step), so a call's outcome is always attributable to its tool.
  - A personal agent's independent proposal records the roles it was proposed under (`ActionProposalExecutionContext.personalAgentRoles`); the worker runs it under those, never as the whole account `backgroundActorResolver` answers.
  - Delegation edges take `roles` / `ability` (`delegatesTo: [{ agent, roles }]`, `@Agent({ handoff: [{ agent, roles }] })`), carried onto the synthesized delegate tool.
  - The Poppy global-slot contracts (`PoppyAuthenticate`, `PoppyPrincipal`, `POPPY_AUTHENTICATE_SLOT`, `POPPY_ISSUER_SLOT`, `POPPY_ENDPOINTS_SLOT`, `globalPoppyAuthenticate`, `announcePoppyEndpoints`, …) live in core, shared by the Poppy package and the MCP server.

## 0.56.0

### Minor Changes

- [#375](https://github.com/DavideCarvalho/nestjs-agent/pull/375) [`94d74ba`](https://github.com/DavideCarvalho/nestjs-agent/commit/94d74ba70bf5ed7250ee30a2ce1820b01fbb3284) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: the sandbox's code is checked before a call is accepted, and every UI call is recorded as telemetry for a new dashboard page.

  - **Validated before accepted.** `ui__sandbox` (and a `Sandbox` inside a `ui__render` tree) parses its JSX with the frame's own transpiler plus acorn/acorn-jsx, and its HTML scripts, `on*=` handlers, `jsFunctions` and `jsExpressions` with acorn. It checks that `App` exists, refuses any bridge other than `agent.send` (`flippy.send(…)`, `window.x.send`, `agent.post`) and any `<Component>` the kit's docs do not have, and warns about undeclared props. The model gets a short error with line, column and a one-line fix: `` invalid Sandbox code: jsx line 12:5: `flippy.send` — the bridge is `agent.send(payload)`  ``. A component of your own can do the same with `defineComponent({ check })`. The parsers load on first use, server side only. `validateSandboxCode` is exported.
  - **An example per mode.** `ui__sandbox`'s description ends with one minimal valid call: JSX with the kit, or HTML. The JSX is a quoted JSON string. It adds about 70–77 prompt tokens (o200k), only on turns that offer `ui__sandbox`.
  - **Telemetry.** Genui tools are marked `ToolSpec.genui` (`{ mode, telemetry? }`). For each UI call the loop records tool, channel, mode, model, attempt, validity (`first_try` / `retried` / `failed`), error category, the call's share of its step's tokens and cost, and the time from turn start to its first and complete frame. It goes through the new optional `AgentStore.recordGenuiCalls`, into the in-memory store, or into the library-owned table `agent_genui_call`, which the Drizzle (`ensureAgentSchema`) and MikroORM (boot heal) stores create themselves.
  - **OpenCode.** The UI calls OpenCode's code mode makes through the MCP endpoint are recorded too, with attempts counted per run (`GenuiRunRecorder`). There the tokens are not split per call and the frames are not timed.
  - **Privacy.** A row is metadata only, with quoted values scrubbed from error messages. Nothing app-side needs migrating. `telemetry: { samplePayloads: true }` also stores the call's input, for debugging only. `telemetry: false` records nothing.
  - **Dashboard.** A new "Generative UI" page, backed by `GET <api>/genui` and the optional `AgentGovernanceQueries.genuiStats`, shows first-try success per tool and model, common errors, UI cost per turn and per day, and p50/p95 time to first and complete frame.

## 0.55.0

### Minor Changes

- [#370](https://github.com/DavideCarvalho/nestjs-agent/pull/370) [`4d99636`](https://github.com/DavideCarvalho/nestjs-agent/commit/4d9963656f51da4a0f709f996d0346da66c4fc4a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Approval prompts read as the tool's own words on every adapter. A new shared helper in core, `resolveToolConfirmation(toolName, input, presentation?)` (with `humanizeToolName` and `DEFAULT_CONFIRM_VERB`), words a prompt: the tool's `presentation.confirm` filled from the call input, else `"<presentation.label>?"`, else the humanized name (`refund_order` → "Refund order?") — never the raw identifier.

  - AG-UI: an interrupt's `message` is the confirmation title (it now outranks a free-form `reason`); without one it is the humanized name instead of `Approve <tool>?`.
  - A2UI: the approve button is labelled with the confirmation's `verb` ("Refund"), and an approval without a confirmation reads as the tool's name in words instead of `Approve?`.
  - Independent proposals: the stored confirmation is filled by the shared filler (placeholders collapse like everywhere else) and falls back to the label / humanized name instead of `Allow <tool>?`.
  - Channels: the approve button uses the tool's `confirm.verb` (the localized `texts.approve` when none was declared), a label-only press of that verb still decides the card, and the no-confirmation fallback no longer prints the identifier. Requires core >= 0.55.0.
  - OpenCode: a module tool's approval carries its filled `confirmation` (stream event and persisted row), resolved from the tool's presentation behind OpenCode's prefixed name. Requires core >= 0.55.0.

- [#372](https://github.com/DavideCarvalho/nestjs-agent/pull/372) [`62f2bec`](https://github.com/DavideCarvalho/nestjs-agent/commit/62f2becf8d76e9b1125ddfd77af1af7f75818aa4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - genui sandbox: lighter frames, purged kit styles, overlays that fit, and several kits per app.

  - **Shared assets (new default).** A page fetches the kit, its styles and the Tailwind runtime once; each sandbox `srcdoc` now carries only placeholders for them, asks its host (`agora:sandbox:load`) and gets their text (`agora:sandbox:assets`), put in inline elements under the same CSP as before (no `blob:`, no network, no `allow-same-origin`). Five Lastro-kit sandboxes went from 5.36 MB of HTML to 0.25 MB, with less browser memory. `createSandboxRenderer({ assets: 'inline' })` keeps the old behaviour; React Native keeps inlining. New: `SandboxDocumentOptions.sharedAssets`, `SANDBOX_MESSAGE.load` / `.assets`, `sandboxSharedAssetsWanted()`.
  - **Purged kit styles.** `genuiSandboxKit({ purge })`, on by default: with Tailwind v4, the utilities layer keeps only what the kit's code names (the frame's runtime generates the rest); Tailwind v3 drops rules naming classes the kit does not use; other CSS drops unused CSS-modules classes. `purge: false` ships everything, `{ safelist }` keeps more. New: `purgeCss()`, `classTokensOf()`, `purgeSandboxKitStyles()`.
  - **Complete class vocabulary.** Non-Tailwind stylesheets are described as patterns (`m{,b,e,s,t,x,y}-{0..5,auto}`) instead of a list capped at 600 names: all of Bootstrap's 2,025 classes, spacing included, in about 10 KB. `extractCssVocabulary` gains `maxChars` (default 12,000); `maxClasses` / `maxPerFamily` now default to no cap.
  - **Overlays grow the frame.** An open dialog, menu or popover (portals, `position: fixed`, `<dialog open>`, `:popover-open`, ARIA roles) counts in the frame's height while it is open, and the frame shrinks back once it closes, so a tall MUI `Dialog` or Radix `Popover` is no longer clipped.
  - **See-through frame page.** The frame's `html`/`body` stay transparent whatever a kit's baseline paints (MUI `CssBaseline`, Bootstrap reboot): no more box of the theme's background beside a narrower card.
  - **Named kits.** `genuiSandboxKit({ name })` builds several kits in one app, each under `/@genui-sandbox-kit/<name>/`, its own descriptor and manifest keys; the server picks one with `kitName` (`AgentGenuiModule.forRoot({ sandbox: { kit: true, kitName } })`, `defineSandbox({ kitName })`), and named discovery is available for per-request choices.
  - **Kit urls for an SPA.** `AgentGenuiModule.forRoot({ sandboxKit: { kitUrl, cssUrl, tailwindUrl } })`: `cssUrl` and `tailwindUrl` join `kitUrl`, for a descriptor (codegen) without asset urls; `sandboxKitDiscovery` takes all three. Same options as `@adonis-agora/agent`'s new `genui({ sandboxKit })`.

## 0.54.3

### Patch Changes

- [#368](https://github.com/DavideCarvalho/nestjs-agent/pull/368) [`889454d`](https://github.com/DavideCarvalho/nestjs-agent/commit/889454d26b3eb5f6afc76f316f4f231d0079271f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Sandbox kit fixes from the app rollouts:

  - The prompt names theme variables as they exist in the frame (`var(--color-surface-secondary)`, not `var(--surface-secondary)`). The Tailwind utility (`bg-surface-secondary`) is listed separately.
  - A stylesheet's imports are followed from its real path. A pnpm-injected workspace package's own imports (`shadcn/tailwind.css` and its variants) now reach the frame's Tailwind.
  - The prompt asks for views at the frame's full width.

## 0.54.2

### Patch Changes

- [#366](https://github.com/DavideCarvalho/nestjs-agent/pull/366) [`382c564`](https://github.com/DavideCarvalho/nestjs-agent/commit/382c5645268f49045fecd14a0c5d1cc8e0504c7d) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Sandbox views a real model writes under strict tool calling (it fills every field):

  - The schema offers `jsx` only when the kit has a bundle to draw it with. A stylesheet-only kit is written as `html`.
  - When a model writes both `html` and `jsx`, the longer one wins (`sandboxDrawsJsx`, in the web and React Native renderers). A stub `App` next to the real `html` no longer blanks the frame.
  - The JSX rules now say "jsx OR html, never both".

## 0.54.1

### Patch Changes

- [#363](https://github.com/DavideCarvalho/nestjs-agent/pull/363) [`02956ae`](https://github.com/DavideCarvalho/nestjs-agent/commit/02956aed1e2da917d65a364bc97bb4b983fcf844) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox kit plugin now runs its dev rebuilds one at a time. Each rebuild reads the options when it starts. Before, a slower, older build could finish after a newer one and win. With Tailwind, the theme variables now come from the app's own stylesheets, not from Tailwind's compiled theme layer.

## 0.54.0

### Minor Changes

- [#362](https://github.com/DavideCarvalho/nestjs-agent/pull/362) [`3a2d01c`](https://github.com/DavideCarvalho/nestjs-agent/commit/3a2d01cebdd54cc6f1009b937d2a1bafdd94cb4a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox component in React Native: `@dudousxd/nestjs-agent-react/react-native/genui`.

  - **`createNativeSandboxRenderer(options)`** draws `Sandbox` (`ui__sandbox`) in a `react-native-webview` built from the web renderer's own document (`buildSandboxDocument`, the same CSP — no network unless the policy lists an origin), streaming the same way (placeholder → preview → live, code posted in as it closes) and sized to its content within the policy's `maxHeight`. Register it like the web one: `<GenuiProvider registry={{ Sandbox: createNativeSandboxRenderer({ … }) }}>`.
  - **Hardened WebView** (`NATIVE_SANDBOX_WEBVIEW_PROPS`): every navigation refused but the inline document (with an `originWhitelist` of `['*']`, so a refused URL is never handed to `Linking.openURL`), no DOM storage, incognito, no cache or cookies, no file access, no new windows, no mixed content, no link previews, no scrolling. The only bridge is the document's: `ReactNativeWebView.postMessage` out, `injectJavaScript` dispatching JSON `message` events in.
  - **The same checks as the web host**: the raw message is length-capped before parsing and needs the view's token; `agent.send` then goes through the count, interval, JSON, size, `schema` and `confirm` checks, `onRefused` gets the web `SandboxRefusal` reasons, and an accepted send reaches `onAction` / the enclosing `GenuiActionProvider` as a `UiAction`.
  - **Theme and Tailwind**: `theme: { vars, dark }` (or a hook returning it) becomes the frame's `:root` custom properties and follows changes without reloading; Tailwind, the kit's compiled styles and the kit come from a config object (assets inline or by url) or the agent's `GET <baseUrl>/config`, relative urls resolved against `baseUrl`.
  - The entry also re-exports the React Native-safe genui pieces — `GenuiProvider` (its default fallback a `<Text>`), `GenerativeUI`, `GenuiActionProvider`, `useGenuiNode`, the types. `@dudousxd/nestjs-agent-react/genui` is not safe to import in React Native (its iframe renderer's assets module calls `window.addEventListener` as it loads).
  - `react-native` (>= 0.74) and `react-native-webview` (>= 13) are optional peers, imported by this entry only. `buildSandboxDocument` (core) takes `transport: 'react-native'` (default `'parent'`, unchanged).

## 0.53.0

### Minor Changes

- [#360](https://github.com/DavideCarvalho/nestjs-agent/pull/360) [`44c5310`](https://github.com/DavideCarvalho/nestjs-agent/commit/44c5310cc57abac9cb7d41d89bff8c1ab3410ff1) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox kit works with any styling or component stack, without presets (same API as `@adonis-agora/agent` 0.75).

  `genuiSandboxKit({ styles, components, wrapper })`:

  - `styles` are your style entries (plain CSS, Sass/Less, PostCSS, CSS modules, Bootstrap through `.scss`, Tailwind v3/v4). They are compiled with Vite's CSS pipeline, and fonts and images are inlined as `data:` URIs.
    - Tailwind is detected. The frame runs Tailwind's browser runtime with your theme, variants and utilities.
    - Any other CSS reaches the model as its class vocabulary. `stylesDocs` adds your own notes.
  - `components` are modules, globs, directories or packages exporting React components. In a JavaScript project the docs fall back to propTypes.
  - `wrapper` wraps the model's App (MUI's ThemeProvider + CssBaseline, emotion, styled-components). Portals render inside the frame.
  - With no options, the styles come from the Vite entrypoints and the components from `components/ui`.
  - `AgentGenuiModule.forRoot({ sandbox: { kit: true } })` / `defineSandbox({ theme, kit })` pick up whatever the plugin built. The prompt describes only what exists. `GET /agent/config` → `genui.sandbox` gains `css`.

  Other fixes:

  - The frame's JSX transpiler now ships prebuilt as a string. A minifying consumer build no longer breaks kit sandboxes (`m is not defined`).
  - Outside production, the newer of the dev descriptor and the build manifest wins.
  - Theme variables are read from workspace packages linked into `node_modules`.

  **Breaking:** `tailwind`, `tailwindCss`, `entry` and `include` (now `components`), `writeSandboxKitDocs({ css })` (now `styles`), and `defineSandbox({ tailwind })` are removed. Passing them throws a migration message. The descriptor is `version: 2`, with assets under `assets`.

  Also:

  - `genuiTools({ ability })` / `AgentGenuiModule.forRoot({ ability })`: the authorization ability the UI tools (`ui__render`, `ui__sandbox`, the per-component tools, `ui__show`) declare. It is a string, a map by tool name, or a function of the tool. An ability-only policy can now offer them, and the policy still decides.
  - Channel conversions get the frame they convert: `convert(props, { channel, component, version, id, frame })`. `version` is the frame's (or, inside a tree, its `componentVersions` entry), so a v1 frame is converted as v1. `describe` may be a function of `{ channel, component, version }`. The channels handler passes each frame's version and component versions.

## 0.52.1

### Patch Changes

- [#358](https://github.com/DavideCarvalho/nestjs-agent/pull/358) [`07066f5`](https://github.com/DavideCarvalho/nestjs-agent/commit/07066f5b7833c5a12d439f56aa3f912255acef2a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Sandbox frames follow their content, and the model stops describing web UI on WhatsApp, Telegram and email (port of adonis-agora-agent#350).

  - **The sandbox frame resizes to its content, both ways.** The bridge measured `scrollHeight`, which never drops below the frame's own height, so a frame mounted at the model's `initialHeight` kept that height and left an empty gap under a short view, and it could only grow. It now reports the content's height (the bottom of what the body holds, margins included), re-measures on every resize of the page or a top-level element, on DOM and style changes (Tailwind injecting its CSS, the kit drawing JSX), and once fonts and images load. The first measure also rides `ready`. `initialHeight` only sizes the placeholder and the frame until its first measure.
  - **On a channel the server draws for, the model is told what the user gets.** With `AgentGenuiModule.forRoot({ channels })`, a turn on WhatsApp, Telegram or email gets a `## Channel: …` prompt block: the user is not on a web page, what the channel can show, and how each component reaches the user there (its conversion's `describe`, a chart image, or plain text with no buttons). A tool that pushes UI there gets `delivered` on its result, which says what was actually sent (`Shown on WhatsApp as a message "*Your orders*" with a pick-list … of 4 entries …; no table, no web view, and no buttons other than the ones listed`). A conversion may be `{ convert, describe }`. New exports: `channelPrompt`, `describeChannelDelivery`, `describeChannelComponents`, `ChannelConversionSpec`.

## 0.52.0

### Minor Changes

- [#355](https://github.com/DavideCarvalho/nestjs-agent/pull/355) [`9ddad78`](https://github.com/DavideCarvalho/nestjs-agent/commit/9ddad7833f9403e8f22bcc8a502519d413ae934c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: the app's design system inside the sandbox, and per-channel generative UI.

  - **Theme, Tailwind and the kit in the sandbox.** `defineSandbox({ theme, tailwind, kit })` (and `AgentGenuiModule.forRoot({ sandbox: { … } })`): `theme` (on by default) puts the host page's CSS custom properties on the frame's `:root` and follows light/dark changes without reloading it; `tailwind: true` inlines Tailwind CSS v4 (`@tailwindcss/browser`, now a dependency of core) with an `@theme` mapped from the host's variables, so `bg-primary` or `rounded-lg` work offline; `kit` inlines the app's own components (a bundle of `Kit`, React and ReactDOM) and lets the model write the view as JSX (`jsx`, a `function App()`), compiled in the frame by a small self-contained transpiler that draws a partial program as soon as it parses. The model is told the kit's components and props (generated from their TypeScript types), the theme's variable names and the Tailwind rule. New isomorphic helpers in `@dudousxd/nestjs-agent-core/genui`: `transpileJsx`, `prepareSandboxJsx`, `sandboxJsxRuntime`, `kitDocsToModelText`, `themeVarsFromCss`, `tailwindThemeCss`, `hostThemeCss`, `collectHostThemeVars`, `watchHostTheme`, `SandboxClientConfig`…
  - **The kit tooling** (Node-only, `@dudousxd/nestjs-agent-core/genui/kit`): `generateSandboxKitDocs`, `writeSandboxKitDocs`, `buildSandboxKitBundle`, `sandboxKitDiscovery`, `resolveSandboxServer`, `SANDBOX_KIT_MANIFEST_KEYS`. The Vite plugin is `genuiSandboxKit()` from the new `@dudousxd/nestjs-agent/vite` entry: in dev it builds and serves the kit and the Tailwind runtime under `/@genui-sandbox-kit/` (with the app's own Tailwind directives from `tailwindCss` — custom variants, `@utility`, `@theme` — on the descriptor as `tailwind.css`), writes `.genui/sandbox-kit.json` and rebuilds (with HMR) when a component changes; in a build it emits them as hashed assets plus `genui-sandbox-kit.json`, listed in the Vite manifest. `AgentGenuiModule.forRoot({ sandbox: { kit: true, tailwind: true } })` — or a `defineSandbox({ kit, tailwind })` in the catalog itself, kept under its name (`SandboxDefinition.sandboxOptions`) — finds them there (`sandboxKit: { root, descriptor, manifest, kitUrl }` overrides where), and `GET <base>/config` now answers `genui: { sandbox }` so the React renderer (`SandboxView`, `createSandboxRenderer({ config, theme })`) knows where the assets are; it waits for that config before deciding a JSX view has no kit. The frame mirrors the host's `color-scheme` only when it sets one (`hostThemeCss(vars, { colorScheme })`), so it is never painted opaque. `vite`, `typescript` and `@resvg/resvg-js` are optional peers.
  - **Per-channel generative UI.** `AgentGenuiModule.forRoot({ channels: { web, mobile, whatsapp, telegram, email, default } })` sets, per channel, the mode (`tree`, `per-component` or `text`), streaming, sandbox and rendering (`native`, `text`, `html`); each turn is offered only the tools of its channel's mode, narrowed to what that channel can draw, and told so. A turn's channel is `turnChannel(pageContext)`: `pageContext.channel` (or `AgentService.send({ channel })`), a text channel's adapter `kind`, else `web` — no channel (AG-UI, the HTTP chat, A2UI) is `web`; channel adapters stamp their `kind`. `channel` is now on `ToolDescribeScope`, `AiToolCtx`, `PromptContext` and `GenuiCatalogScope`. Components say what they are on a channel with `defineComponent(def, { channels: { whatsapp: (props) => ({ text, buttons, list, image }) } })` (or `false` to opt out); `renderChannelMessages`, `channelCatalog`, `resolveGenuiChannel`, `channelButtonAction` do the work, and `chartImages()` / `chartSvg()` (`@dudousxd/nestjs-agent-core/genui/chart-image`) draw the builtin `Chart` as a PNG for channels that take images. The genui setup is injectable as `AGENT_GENUI` (`AgentGenui`).
  - **Text channels draw natively.** A channel configured in `AgentGenuiModule.forRoot({ channels })` (by its adapter's new `kind`: `whatsapp`, `telegram`) sends each component as its conversion — text, reply buttons, a list, an image — in the order it came in the text, its text summary otherwise; a pressed button (or list entry) is the user's next turn as a UI action, also when the provider forwards only the label (Whatsmiau). Adapters gain `kind`, `capabilities.lists` and a list `OutboundMessage` (WhatsApp Cloud interactive lists, Evolution API / Whatsmiau `sendList`, a Telegram inline keyboard of one row per entry). `ChannelOptions.genui` (`false` turns it off) overrides the app's setup. Codegen's `GET /config` type carries the optional `genui` field.

## 0.51.0

### Minor Changes

- [#354](https://github.com/DavideCarvalho/nestjs-agent/pull/354) [`943568c`](https://github.com/DavideCarvalho/nestjs-agent/commit/943568c0bbda75e607bb98d4f41a7181ad5cb3a8) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI and approvals, from a real-model pass (port of adonis-agora-agent's genui-real-model-2):

  - `ui__render` takes a malformed call as meant when that is unambiguous: an element that left out its `{ type, props }` envelope (`{ props: { html, … } }` or the bare props) when exactly one component's schema fits, props written beside `type`, an element wrapped in one more key (`{ props: <element> }`, `{ root: "{…}" }`) or named under `component` / `root`, stringified `props`, and stringified arguments that wrote `>` for a key's `:`. `normalizeTreeInput(catalog, args)` applies the same reading for a client that draws a call from its arguments. The tool's description shows the envelope with an example from the catalog.
  - `componentTools: ['Sandbox']` (tree mode) also registers a flat `ui__sandbox` tool whose input is the sandbox's props — no envelope to leave out.
  - The transcript leaves out a failed tool call the model retried at once with the same tool (`retriedCallIds`; `hideRetriedFailures: false` keeps every attempt).
  - Approvals carry the tool's `presentation.confirm` filled from the call's input on the server (`fillToolConfirmation`), so AG-UI, A2UI, OpenUI and A2A clients show "Refund order [#1002](https://github.com/DavideCarvalho/nestjs-agent/issues/1002)?" rather than "Approve refund_order?". The AG-UI interrupt carries the whole confirmation as `metadata['agora.confirmation']`; the A2UI approval surface shows its `detail` under the title.

## 0.50.0

### Minor Changes

- [#352](https://github.com/DavideCarvalho/nestjs-agent/pull/352) [`6a6495a`](https://github.com/DavideCarvalho/nestjs-agent/commit/6a6495a3c2f0457de360a271c163176535cd24e6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: A2UI catalog negotiation, thread replay and data model; UI-action chips; nested sandboxes stream.

  - **A2UI catalog id per client.** The basic catalog is sent under the id the client advertises (`a2uiClientCapabilities` on the A2UI route; `forwardedProps.a2uiClientCapabilities` or CopilotKit's "A2UI catalog capabilities" context entry over AG-UI). With none advertised, AG-UI uses the id AG-UI's A2UI binding and CopilotKit 1.77 register (`A2UI_LEGACY_BASIC_CATALOG_ID`), so CopilotKit's A2UI renderer draws with no `catalogId` workaround; the A2UI route keeps the current id. New in core `/a2ui`: `A2UI_BASIC_CATALOG_IDS`, `isA2uiBasicCatalogId`, `negotiateA2uiCatalog`, `readA2uiClientCapabilities`, `readAgUiA2uiCatalogIds`, and the `basicCatalogId` option.
  - **Reopening an A2UI thread.** `GET <path>/a2ui/threads/:threadId` answers a stored thread as `{ threadId, entries }` (user lines, and each assistant step's surfaces under the live surface ids); `a2uiThreadReplay()` is the framework-free conversion.
  - **A2UI data model.** `sendDataModel: true` creates surfaces with `sendDataModel`; the route reads `a2uiClientDataModel` (body or `metadata`, at most `maxDataModelBytes`) into `pageContext.a2uiDataModel` for the prompt builder.
  - **UI actions draw as chips.** `readUiActionText()` reads a message `uiActionText()` wrote back into its parts, `uiActionSummary()` makes its one-line summary. The React transcript sets `uiAction` on such a user message's text block and item, `MessageItem` draws it as the new `<UiActionChip>` (payload kept in the message for the model, out of sight).
  - **Nested sandboxes stream.** A `streaming: 'complete'` layout around a component that streams `partial` of its own accord (a `Sandbox`) is drawn — `incomplete`, with its children so far — once its own props are whole, instead of holding the sandbox back until the call ends.
  - **A tree sent as a JSON string is accepted.** `validateTree` parses a whole `ui__render` input a model stringified, as it already did for a stringified `children`.

## 0.49.0

### Minor Changes

- [#350](https://github.com/DavideCarvalho/nestjs-agent/pull/350) [`8fd6323`](https://github.com/DavideCarvalho/nestjs-agent/commit/8fd632324abf783d88b71384803745d71206e374) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: sandboxed generated UI and an A2UI adapter.

  - **Sandbox** (opt-in): `AgentGenuiModule.forRoot({ sandbox: true })` (or `Sandbox` / `defineSandbox({ policy })` from `@dudousxd/nestjs-agent-core/genui` in a catalog) lets the model write HTML, CSS and JS for a one-off interactive answer when no catalog component fits — described to the model as a last resort. It streams in field order (`initialHeight → placeholderMessages → css → html → jsFunctions → jsExpressions`): a placeholder of the declared height, a script-free preview of the markup, then the live view, with half-written CSS and code never shown or run (new `ComponentDefinition.partialProps`; per-component tools of such components preview their input as a one-node tree). The React renderer (`SandboxView`, `createSandboxRenderer` from `@dudousxd/nestjs-agent-react/genui`) draws it in a `srcdoc` iframe with `sandbox="allow-scripts"` (no `allow-same-origin`), a strict CSP (no network unless the policy lists origins) and auto-resize. Code inside calls `agent.send({ … })`; the host accepts it only from its own frame, opaque origin and token, within size / rate / count limits and an optional schema, and sends it as the next user turn (`GenuiActionProvider`, `GenuiProvider`'s `onAction`, `useAgentChat().sendUiAction`, `uiActionText`). Text channels get its `summary`.
  - **A2UI** (v0.9): `a2uiAdapter()` from `@dudousxd/nestjs-agent/a2ui` serves `POST <path>/a2ui` as JSON Lines of A2UI messages (`createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface`) — builtins mapped onto A2UI's basic catalog, app components through a mapping or as custom components, previews streamed into the same surface, approvals as Approve/Reject buttons decided with the AG-UI resume's checks. A2UI `action` / `userAction` messages become the next turn. The framework-free converter, projector and action reader are `@dudousxd/nestjs-agent-core/a2ui`. `agUiAdapter({ a2ui: true })` adds A2UI over AG-UI: an `a2ui-surface` `ACTIVITY_SNAPSHOT` per UI frame, and `forwardedProps.a2uiAction` (or `forwardedProps.uiAction`) as the turn (`400 invalid_ui_action` when refused).
  - `AGENT_SERVICE`: `AgentService` under a `Symbol.for` token, for controllers shipped in a secondary entry.

## 0.48.0

### Minor Changes

- [#346](https://github.com/DavideCarvalho/nestjs-agent/pull/346) [`52f914f`](https://github.com/DavideCarvalho/nestjs-agent/commit/52f914f2e8ed5e23429e9194f73c874533437d67) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - OpenCode turns are priced and recorded like the loop's own: every model call OpenCode makes (each step, the session title, a compaction) goes to the token-usage ledger with `cost_usd` and `cost_source`. OpenCode's own figure wins when it priced the call; a call it priced at 0 is estimated from the library's price (the pricing store, `priceCatalog.prices`, the built-in GovCloud Bedrock table, models.dev), so `priceCatalog` now applies to OpenCode too. `openCode({ cost: 'estimate' })` prefers the library's price whenever it has one.

  - Usage counts the whole input side: OpenCode's uncached `tokens.input` plus its cache reads and writes, with `cacheReadTokens` / `cacheWriteTokens` as subsets (was: the uncached input only, cache tokens dropped from the run total).
  - The model on the row and the `step-finish` frame is the one OpenCode names for the step (`<providerID>/<model id>`).
  - `OpenCodeRunResult.usage` (and the usage on the turn's last message) is summed from the turn's own calls, not read from the store: each milestone carries its share and a durable run journals it, so a run resumed in another process reports the whole run. It now carries `cacheReadTokens`, `cacheWriteTokens` and `reasoningTokens`.
  - core: `ModelPriceResolver` (run-time price lookup that seeds a missing row as boot pricing does), `resolveUsageCost`, a `'title'` usage purpose, and more us-gov-west-1 Bedrock prices in the built-in table (Amazon Nova Micro/Lite/Pro, Titan Text Embeddings V2, Meta Llama 3 8B/70B, OpenAI gpt-oss-20b/120b, NVIDIA Nemotron, xAI Grok 4.6), from the AWS Price List.

## 0.47.0

### Minor Changes

- [#344](https://github.com/DavideCarvalho/nestjs-agent/pull/344) [`e66d435`](https://github.com/DavideCarvalho/nestjs-agent/commit/e66d4353da2df32fa1bfc0937d14481769d77742) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Bedrock is priced correctly at boot, GovCloud is never seeded at commercial prices, and apps can supply their own price rows.

  - **Bedrock ids are normalized.** Inference-profile, foundation-model and application-inference-profile ARNs (`arn:aws[-us-gov|-cn]:bedrock:…`) and geo-prefixed profiles (`us.`, `eu.`, `apac.`, `us-gov.`, `global.`, …) are looked up as the full id, then the profile id, then the base id. The seeded row is keyed by the configured id, so a turn reporting the full ARN finds it. An ARN is no longer looked up as an `openrouter/arn:…` ref.
  - **No silent commercial prices outside the commercial partition.** A Bedrock model in GovCloud or China, detected from the ARN, a `us-gov.` prefix, `priceCatalog.region` or `AWS_REGION` / `AWS_DEFAULT_REGION`, is never seeded from models.dev. GovCloud gets a built-in table (`BEDROCK_BUILTIN_PRICES`, from the AWS Price List for us-gov-west-1; Claude Sonnet 4.5 is $3.60 / $18 / $0.36 / $4.50 per 1M tokens). Anything else is left unpriced and warned about.
  - **`priceCatalog.prices`.** This is a list of app-supplied `{ model, input, output, cacheRead?, cacheWrite?, currency?: 'USD', unit?: '1M tokens' | '1K tokens' }` rows, seeded before the built-in table and models.dev, and never over an existing row. Also new: `priceCatalog.region` and `priceCatalog.modelsDev: false`. The option type is now `PriceCatalogOptions` (a superset of `ModelsDevOptions`).
  - **The boot warning says why and how to fix it.** It now groups unpriced models by reason (no price for partition/region, unknown to models.dev, models.dev unreachable or off) and shows the `priceCatalog.prices` entry to add.
  - Core exports `parseBedrockModelId`, `bedrockPriceCandidates`, `isBedrockModel`, `awsPartitionOfRegion`, `builtinBedrockPrice`, `BEDROCK_BUILTIN_PRICES`, `normalizePriceEntries`, `lookupModelsDevPricesEach` and the `PriceCatalogOptions` / `PriceCatalogEntry` types.

- [#344](https://github.com/DavideCarvalho/nestjs-agent/pull/344) [`e66d435`](https://github.com/DavideCarvalho/nestjs-agent/commit/e66d4353da2df32fa1bfc0937d14481769d77742) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The estimated cost now reaches the usage ledger, and the quota counts it.

  For a provider that reports no cost (Bedrock, or OpenAI and Anthropic called directly), the loop's estimate (tokens times the price row) reached only the stream frame and `agent_message.usage.costUsd`. `agent_token_usage.cost_usd` stayed NULL, so the quota's USD windows read $0.

  - **The ledger stores the estimate.** `agent_token_usage.cost_usd` now holds it, marked by the new `cost_source` column (`'provider' | 'estimate'`). The boot schema heal adds the column (Drizzle and MikroORM), so no app migration is needed. A provider-reported cost is unchanged, still wins, and is stamped `'provider'`. An unpriced turn keeps both columns NULL. Chat, structured-output and follow-up usage rows are covered.
  - **SPI.** `RecordUsageInput.costSource` and `CostSource` are new. `quotaToday` / `usageBetween` return `UsageTotals` (`{ usedTokens, costUsd, estimatedCostUsd? }`), where `costUsd` includes estimates. `sumUsage` is new.
  - **Quota.** The USD windows count estimates by default, because a USD ceiling on a provider that reports no cost would otherwise never block. `quota: { limits, countEstimatedCost: false }` counts provider-reported cost only.

## 0.46.0

### Minor Changes

- [#342](https://github.com/DavideCarvalho/nestjs-agent/pull/342) [`4ee64b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/4ee64b0953c2dc94f0cfbd681987e2838172518b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Cost works out of the box for OpenRouter, and an unpriced model can no longer go silently null.

  - **OpenRouter cost is read.** `aiSdkModel` read `total_cost`, which `@openrouter/ai-sdk-provider` never emits, so every OpenRouter turn recorded a `null` cost. It now reads `providerMetadata.openrouter.usage.cost` (the real, per-call routed cost), keeping `total_cost` as a fallback.
  - **Usage accounting is requested.** `aiSdkModel` / `aiSdkModels` add `providerOptions.openrouter.usage = { include: true }` to OpenRouter calls (your own `openrouter.usage` wins) and warn once per model when an OpenRouter call still returns no cost. `AiSdkModelOptions` gains a typed `providerOptions`.
  - **Boot seeds missing prices from models.dev.** New optional `ModelProvider.describeModels()` (implemented by `aiSdkModel` / `aiSdkModels`). On application bootstrap `AgentModule` writes the models.dev list price for any configured model the bound `AGENT_PRICING_STORE` has no row for — never overwriting one — and warns once about a model that would record no cost. New `priceCatalog` option (`{ url, fetch }` or `false`); skipped under `NODE_ENV=test` unless set. Core exports `ensureModelPricing`, `lookupModelsDevPrices`, `modelsDevRefsFor`, `seedPricesFromModelsDev`.

## 0.45.2

### Patch Changes

- [#338](https://github.com/DavideCarvalho/nestjs-agent/pull/338) [`6630829`](https://github.com/DavideCarvalho/nestjs-agent/commit/6630829df0f8ccc34310d7db125270d4984f12cd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An empty assistant message no longer poisons a thread. When the model ended a step with no text (Claude does this right after a tool whose result is the answer, such as `renderResult`), the loop stored an assistant message with empty content and replayed it on the next turn. Anthropic and Bedrock refuse the whole request for it ("The content field in the Message object at messages.N is empty"), so every later message on that thread failed.

  - The loop no longer stores a step that has no text and nothing else on it (no tool call, pushed UI, reasoning or follow-ups). A tool-call-only assistant message is still stored and replayed as before. The `persist:assistant:<step>` checkpoint stays (it records `null`), so runs in flight replay unchanged.
  - History building drops every assistant message whose text is empty or whitespace-only and that has no tool calls or results, so a thread that already stored one heals on its next turn.
  - `aiSdkModel` never sends an empty assistant message or a whitespace-only text part next to tool calls.
  - The follow-up prompt and a detached run's delivery skip a blank answer too.
  - `@dudousxd/nestjs-agent-testing` exports `BLANK_ASSISTANT_HISTORY_CONTRACT`, run by both SQL stores' real-database suites.

## 0.45.1

### Patch Changes

- [#336](https://github.com/DavideCarvalho/nestjs-agent/pull/336) [`80630c6`](https://github.com/DavideCarvalho/nestjs-agent/commit/80630c660568a6d57c68effc50abdf85a1da8501) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An independent proposal's tool-call record follows the proposal. In `actionApprovalMode: 'independent'` the turn records the call as `proposed` and ends; approving, executing, rejecting, expiring or superseding the proposal only changed the proposal row, so the dashboard (and anything reading `agent_tool_call`) showed an executed action as PROPOSED forever. Every store (in-memory, MikroORM, Drizzle) now settles the call on each proposal transition, in the same write path: `executed` with the output, `failed` with the error, `rejected`, or `expired` (lapsed, or superseded by a newer proposal). New in core: `toolCallUpdateForProposal` / `toolCallUpdateForTransition`; in testing: `PROPOSED_TOOL_CALL_CONTRACT`. The Drizzle read-model accepts the `proposed` status filter, and the dashboard shows `proposed` as live.

## 0.45.0

### Minor Changes

- [#334](https://github.com/DavideCarvalho/nestjs-agent/pull/334) [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fixes ported from the AdonisJS sibling's frontends comparison:

  - **Hidden tools no longer run.** A tool whose `describe()` answers `available: false` for the turn (a genui `ui__render` or `ui__show_*` tool that `uiCapabilities` rule out) was left out of the tools offered to the model, but still ran when the model called it anyway. `ToolRegistry.invoke` (and `prepare`) now ask `describe()` again with the call's actor, thread, agent and `uiCapabilities`, and refuse the call as an unknown tool (`ToolNotFoundError`). The other offer filters (allow-list, `isEnabled`, roles, `canUse`) were already checked again on invoke.
  - **No 501 from the proposals list where there can be none.** `GET <base>/threads/:id/action-proposals` answered `501` on a store without the proposal capability (one that can only run blocking approvals), and `AgentService.listActionProposals` threw `404` in blocking mode. Both answer an empty list now. `useAgentChat` reads that list by default, so every chat on such a store logged a failed request unless it passed `proposals: false`. Approving or rejecting a proposal still refuses.
  - **AG-UI approval interrupt wording.** The `tool_approval` interrupt's `message` is now the tool's `confirmation.title` when the call has one, the same wording the `agora.approval-requested` event carries. Before, it was always `Approve <tool>?`.
  - **`FakeModelProvider` tool call ids are unique.** Ids were `call-<turnIndex>-<name>`, so the same tool on the same turn of two threads got the same id; a tool call id is the store's primary key across threads. The first call still gets `call-<turnIndex>-<name>`. A repeat from the same provider instance gets the first free `-2`, `-3`… suffix.
  - **A Stop aborts what the run is in.** Under the inline runner, cancelling a run aborts the in-flight model call (`ModelTurnArgs.abortSignal`, which `aiSdkModel` passes to the AI SDK) and hands tools the signal as the new `AiToolCtx.abortSignal`. Before, the model kept streaming to the end of the step. The run still ends `cancelled`, and the step the Stop cut short is not persisted. Custom runners can pass a signal through the new `AgentLoopHooks.abortSignal`. The durable runner is unchanged.

- [#334](https://github.com/DavideCarvalho/nestjs-agent/pull/334) [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: draw a `ui__render` tree while the model writes it.

  - **`streaming: 'partial'`** (tree mode, on `genuiTools` and `AgentGenuiModule`). The server parses the streaming `ui__render` arguments and pushes the tree so far as `ui` frames marked `partial: true`, under the id the final push replaces (`<toolCallId>:ui:0`). Previews are throttled (`streamingThrottleMs`, default 100 ms, and only when changed), never validated, never persisted, carry no `fallbackText` and are skipped by text channels; a turn whose client cannot draw the tree gets none. Only the final tree goes through the catalog; a preview the call does not replace (an invalid tree, a text fallback) is withdrawn with a partial frame whose `props` are `{}`. The previews a step showed ride its journaled result (inline, and the durable runner's dispatched llm step), so a replay withdraws the same ones. AG-UI sends the previews as repeated `agora.ui` events with the same id. The default stays `streaming: 'complete'`, since renderers written for validated props would otherwise receive half-written ones. Wire format identical to `@adonis-agora/agent`'s.
  - **Per component:** `defineComponent({ …, streaming: 'complete' })` holds a component back while its subtree is written — the node is a `{ held: true, props: {} }` placeholder until it closes — and `streaming: 'partial'` opts one in.
  - **Stable nodes:** every node of a partial tree carries its position as `id` (`root`, `root.0`, …), the same rule that names the final tree's nodes, and `incomplete: true` while it is being written.
  - **React:** `<GenerativeUI>` renders partial trees without remounting nodes, skips prop validation for incomplete nodes, exposes `useGenuiNode()` (`{ id, type, incomplete, held }`) for skeletons, and draws `placeholder` (new prop on `<GenerativeUI>` / `<GenuiProvider>` / `genui` on `<AgentProvider>`, default `loading`) for held nodes. The transport carries `partial` on the `data-ui` part; the transcript drops withdrawn previews and those whose call settled without replacing them; a json-render spec leaves held nodes out.
  - **Tool SPI:** `ToolHandler.previewInput(scope)` lets any tool preview its streaming input (`ToolRegistry.previewInput`, `previewToolInputs`, `registryInputPreviews`); `parsePartialJson` is exported. `AgentUiComponent.partial` joins the stream vocabulary.
  - **Channels:** a text channel never sends a preview, only the final component or its fallback text.

- [#334](https://github.com/DavideCarvalho/nestjs-agent/pull/334) [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: tree mode is the default, with an exact `ui__render` schema.

  **BREAKING:** `AgentGenuiModule.forRoot({ catalog })` (and `genuiTools`) now default to `mode: 'tree'`. An app that relied on the default gets ONE model tool, `ui__render`, instead of a `ui__show_<component>` tool per component:

  - the model-facing tool names change (prompts, allow-lists, evals or approval policies naming `ui__show_*` must follow);
  - the client needs a renderer for every layout component it lets the model use (`Stack`, `Card`, … from `LAYOUT_COMPONENTS`), since composed layouts now arrive as `genui:tree` frames;
  - threads persisted before the upgrade keep rendering: their stored per-component `ui` parts are drawn by the same registry as before.

  **Migration:** to keep the old behaviour, pass `mode: 'per-component'` — still fully supported, and the better fit for small models or when each tool should carry its own exact schema.

  - **Exact schema.** `ui__render`'s input schema is now a recursive union by `type` (through `$defs` / `$ref`): each node variant carries its component's own props schema, and only components that take children have `children`. The root stays a plain object (OpenAI and Anthropic refuse a top-level union in tool parameters) listing every type and props schema. It follows the negotiated and per-request catalogs. A props schema that is not self-contained is described as a plain object. `treeSchema: 'loose'` restores the previous generic node shape for a provider that refuses `$ref`. `validateTree` remains the check every call goes through.
  - **Single-node trees.** `{ type: 'DataTable', props }` is a valid tree and is pushed exactly as `ui__show_data_table` would push it (same component frame, version and `fallbackText`), so tree mode covers the one-component case.

## 0.44.1

### Patch Changes

- [#330](https://github.com/DavideCarvalho/nestjs-agent/pull/330) [`bb635d1`](https://github.com/DavideCarvalho/nestjs-agent/commit/bb635d19a7763024c13421f90aa21ca12c8fe58b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The outcome message admitted to the thread leads with the tool's presentation text and no longer includes the proposal id (`Action "x" completed. Result: …`). Warmer pt-BR replies in `ptBrActionProposalText` ("Confirmado! Já estou cuidando disso.", "Tudo bem, cancelado. Nada foi feito.", "Esse pedido expirou; nada foi feito.").

## 0.44.0

### Minor Changes

- [#328](https://github.com/DavideCarvalho/nestjs-agent/pull/328) [`754b0d0`](https://github.com/DavideCarvalho/nestjs-agent/commit/754b0d00c8631a88763539958e6fe11823d81a3c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels: Brazilian Portuguese texts, self-sufficient buttons, and LID chats replied to by phone.

  - `ptBrChannelTexts` (and `ptBrChannelQuestionTexts`) ship next to `DEFAULT_CHANNEL_TEXTS`. When the agent's `actionProposalText` is `ptBrActionProposalText` (its vocabulary now carries `language: 'pt-BR'` — new optional `TextActionProposalVocabulary.language` in core), each channel starts from the Portuguese texts, so the reply words ("sim"/"não") and what the channel says agree; `texts` overrides that base part by part. `channelTextsFor(vocabulary)` returns the set picked.
  - A buttons message now carries the text reply instruction (`OutboundMessage.instruction`); `evolutionApi` puts it in the buttons description, so a phone that shows no buttons can still answer by text.
  - New `whatsmiau()` adapter, exported next to `evolutionApi`: the same Evolution-format implementation for [Whatsmiau](https://github.com/verbeux-ai/whatsmiau) (built on whatsmeow), with reply buttons on by default (they render; Evolution's Baileys `nativeFlow` buttons were not shown at all on the phone in testing with 2.3.7) and the `/v1` route prefix added to a host-only `url` (a url already ending in `/v1`, `/v2`… is kept). `evolutionApi` keeps buttons off by default.
  - `evolutionApi` LID chats: with `key.remoteJidAlt` (or `senderPn`) present, `conversation` is now the phone jid instead of the `@lid` jid, so replies are sent to the phone number and a chat keeps one conversation id whether it arrives addressed by phone or by LID. Conversation → thread mappings stored under a `@lid` jid start a new thread.

## 0.43.0

### Minor Changes

- [#326](https://github.com/DavideCarvalho/nestjs-agent/pull/326) [`a4a098c`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4a098c61b3246bce716a124b3fa3372b1af6cf5) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels — WhatsApp (Evolution API, Cloud API) and Telegram (port of adonis-agora-agent#313).

  New package `@dudousxd/nestjs-agent-channels`: `AgentChannelsModule.forRoot({ channels: [{ adapter, actor, thread, onThreadCreated?, pageContext?, … }], store?, path? })` (or `forRootAsync`) mounts `/channels/<name>` (and `/channels/<name>/:token`) for every channel. Each webhook is verified (`401` otherwise; WhatsApp Cloud's `GET hub.challenge` answered), deduplicated by the provider's message id, acknowledged with `200` at once and answered in the background (`AgentChannelsService.drain()`; drained on module destroy). The turn is sent with text-only capabilities and `pageContext.channel = { name, conversation }`; text decisions get their reply; the reply (prose and component `fallbackText`) is converted to the channel's markdown (`toChannelMarkdown`: WhatsApp, Telegram MarkdownV2, none) and split at its length limit (`splitMessage`). Media is downloaded within the attachment limits, staged with `AgentService.stageAttachment` and attached as `{ mediaId }` — or refused with `texts.mediaRefused`. Questions (`ask`, intakes) go out as numbered text one at a time; the next messages answer them (`parseChannelAnswer`, `skip`), and `questionTimeoutMs` skips them. Pending proposals get Confirm/Cancel buttons (`agora:approve|reject:<last 32 of the id>`) decided through `AgentService.decideActionProposal` with `via` = the channel's name, or a text instruction in the configured `actionProposalText` vocabulary; an approved proposal's outcome is relayed after `outcomeTimeoutMs`, and later ones through the worker's settled hook, each once. Adapters: `evolutionApi`, `whatsappCloud` (`X-Hub-Signature-256` over the raw body — create the app with `rawBody: true`), `telegram`; any `ChannelAdapter` works. `path: false` + `AgentChannelsService.handle(name, req, res)` serve the webhook from a controller of your own.

  - core: the `ChannelStore` SPI (`claim` / `get` / `set` / `delete` with TTLs, optional `purgeExpired`), `InMemoryChannelStore`, and the `AGENT_CHANNEL_STORE` token.
  - nestjs: `AgentService.actionApprovalMode()`, `actionProposalVocabulary()`, `actionProposalReply(result, decision)`, `listActionProposals(actor, threadId)`, `attachmentLimits()` and `stageAttachment(actor, file)` (the upload route's checks: `501` / `415` / `413`); `ActionProposalWorkerService.onSettled(listener)` and `actionProposalWorker.onSettled` run after each proposal the worker settles; `ActionProposalService.textVocabulary()`.
  - store-drizzle, store-mikro-orm: `DrizzleChannelStore` / `MikroOrmChannelStore` on a new `agent_channel_state` table (created by `ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`), bound to `AGENT_CHANNEL_STORE` by the store modules — the channels' default store when present.
  - transport-redis: `RedisChannelStore` (`SET … PX … NX`), taking an `ioredis` client as is.
  - testing: `CHANNEL_STORE_CONTRACT`, the cases every channel store runs.

## 0.42.1

### Patch Changes

- [#324](https://github.com/DavideCarvalho/nestjs-agent/pull/324) [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - AG-UI from React follows the run past an approval or a question, like the native stream.

  - `POST <path>/ag-ui` writes the run's own sequence number as each event's SSE `id:` (`agUiEvents({ cursor })`, `agUiSse(event, id)`, `frameSeq`), so a consumer can continue on `chat/:runId/stream?after=<id>` exactly where the AG-UI run ended.
  - `agUiChatStream`: an interrupt the chat already shows (approval card, question form) ends the stream without `done`, so the transport re-attaches to the parked run on the native route and what the run does after the person decides streams into the same message. The re-attach cursor is the run's own sequence (before, the client numbered re-framed frames itself, so `?after=` pointed at the wrong frame).
  - The `AgUiInterrupt` ui part is written only for interrupts nothing in the stream showed.
  - `agora.action-proposal-decision` becomes the transient `data-proposal-decision` part a native text decision answers with.

- [#324](https://github.com/DavideCarvalho/nestjs-agent/pull/324) [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - AG-UI: a React app on `agUiChatStream` now gets what the native stream gives it.

  - Attachments: the send's staged `attachments` (`{ mediaId }`) go out as `file` content parts with `provider: 'nestjs-agent'` (`AG_UI_MEDIA_PROVIDER`); `POST <path>/ag-ui` resolves them for the caller exactly like the native `chat` route (a mediaId another actor owns is refused with 403). Before, the composer's attachments were silently dropped.
  - Regenerate: `regenerate: true` rides `forwardedProps` and the route re-runs the thread's last exchange instead of appending a new turn (400 on a thread that does not exist yet).
  - Question sets: `agora.elicitation` now carries the tool-call `id`, and the React client turns it into the native `elicitation` frame, so the question form renders.
  - Per-step usage: `agora.step-usage` is folded into the preceding `step-finish` (`usage`, `costUsd`, `reasoningMs`) instead of being ignored.
  - Tool kinds: `TOOL_CALL_START.metadata` carries `agora.toolKind` (and `agora.parentId`); the React client uses them instead of marking every call `read`, so approval affordances and nested calls work over AG-UI.

- [#324](https://github.com/DavideCarvalho/nestjs-agent/pull/324) [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - genui: layout components behave as layout outside a tree.

  - `componentToText` / `treeToText`: a layout component (`children: true`, e.g. `Stack`, or a `Card` without a title) whose `fallbackText` comes out empty now writes nothing, instead of printing its props (`{ "direction": "row" }`) as a JSON block. Content components with an empty text still fall back to JSON.
  - `genuiTools` no longer makes a `ui__show_<name>` tool for a layout component, and the generic show tool (`ui__show`) neither offers nor accepts one: a flat props input cannot carry children, so those tools could only push an empty box. Tree mode (`ui__render`) is unchanged. New helper: `flatComponents(catalog)`.
  - `Chart` text fallback: every series is drawn (one bar per series per point, on a shared scale), and `type: 'line'` renders as a table of the x values and each series instead of bars of the first series only.

## 0.42.0

### Minor Changes

- [#323](https://github.com/DavideCarvalho/nestjs-agent/pull/323) [`52703f0`](https://github.com/DavideCarvalho/nestjs-agent/commit/52703f077f5ae22ade28fbb5838d6591abcadc6e) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `hostContext`: the host's own JSON facts about a send (where it came from, where its answer goes) travel on `AgentRunInput` through `AgentService.chat`, the queue (persisted by the in-memory, Drizzle and MikroORM stores; never on the wire view) and the durable journal. The OpenCode engine's host gets lifecycle hooks: `onAsk`, `onUi`, `beforeSettle` (append components, word a failure) and `onSettled` (deliver, record spend), each seeing the run's `hostContext`. `CreateThreadInput.agentName` lets a store start a thread on the send's agent; `AgentRunner.runIdFor` lets a runner name its runs (the OpenCode engine's `runId` setting); `openCodeDurable({ durable: { start, startError } })` sets each turn's workflow start options (tags, search attributes, concurrency quota) and maps a refused start. The host also gets `startOptions`/`startError` (durable starts from DI), `promptFor` (what the session is prompted with), `reuse` (keep the thread's session or open a new one) and `beforePrompt` (update the session every turn: model, permissions, tools). `ChatParams.authorized` lets a host send into a thread it already decided the actor may write (a shared channel thread); the OpenCode engine adds `pushToSession` (trusted pushes) and `liveRuns()`. Engine tokens are `Symbol.for` (shared by the main and `/durable` bundles) and `OPENCODE_TURNS` resolves the engine's turn steps from outside — inject it, not the class.

## 0.41.0

### Minor Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - AG-UI:

  - The `agora.ui` event now carries `fallbackText` and `componentVersions`, so a client without a renderer for the component can still show something.
  - `agora.approval-requested` now carries the proposal `target` and its `confirmation`. An interrupt left open for a proposal says `agora.target`, and its id names the proposal and its thread.
  - Resuming a proposal interrupt now decides it through the proposal service, the same path as `POST .../action-proposals/:id/approve|reject`. A caller who may not decide it gets that service's `403`/`404`. Before, the resume tried to signal the finished run and got `409`.
  - `AgentService.decideActionProposal` is the new entry point the resume uses.

  **Breaking:** the AG-UI custom event for a proposal decided without a model run is renamed from `aviary.action-proposal-decision` to `agora.action-proposal-decision` (`AG_UI_CUSTOM.actionProposalDecision`), to match every other custom event. The old name is not kept.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Security:** `AgentAuthzModule.forRoot()` now actually reaches the agent. `AgentModule` bound its own `AGENT_ROLES_POLICY`, and Nest resolves a module's own provider before a global one, so the agent loop never saw the Gate-backed policy: the role-based default ran instead, ignored `ability`, and let every actor call an ability-gated tool that named no `roles`. `AgentModule` now forwards to an `AGENT_ROLES_POLICY` bound by another module (as it already did for `AGENT_STORE`), whatever the import order. An explicit `rolesPolicy` option still wins.

  **Behavior change (fail closed):** `DefaultRolesPolicy` (and `ClosedRolesPolicy`) now refuse a tool that declares an `ability` and no `roles`, because they can't evaluate an ability. Before, such a tool was open to everyone unless `defaultRoles` said otherwise. A tool that declares both is still decided by its `roles`.

- [#307](https://github.com/DavideCarvalho/nestjs-agent/pull/307) [`66305c4`](https://github.com/DavideCarvalho/nestjs-agent/commit/66305c47f0624ca3eafa0f9c298e40ad977ff064) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add app-scoped component registries, validated callable component factories, typed table/chart presentations, and portable manifests. Support explicit output schemas for transformed props. Add functional defineTool authoring and class/functional present hooks that emit through the existing journaled UI path while retaining successful domain output on presentation errors, including completed-preflight replay.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Security:** proposal routes no longer return raw store rows. `GET /threads/:threadId/action-proposals`, the approve/reject routes, text decisions, the AG-UI decision event and the approval port all returned the stored row. That row includes the worker's execution lease token (which lets its holder settle the work), the delivery lease, the tool's `idempotencyKey`, and the execution address (`preparationInput`, `executionContext`). They now return `ActionProposalView` / `ActionProposalMutationView` (new in core, built with `toActionProposalView` / `toActionProposalMutationView`), which leave all of those out. `AgentApprovalPort`'s proposal methods and the React client's proposal types now use the view types. The codegen mirror no longer declares `idempotencyKey`.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `aviary:agent:quota.exceeded` is now published when the send gate refuses a turn with `429`, and when the message queue pauses on quota. Before, only the loop's legacy `deps.quota` path published it, and `AgentModule` never sets that path, so the dashboard and Telescope never saw a quota refusal.

  `AgentQuotaExceeded` now has optional `period`, `reason`, `usedUsd` and `limitUsd`. `usedTokens` and `limitTokens` are now optional, because a USD-only spend cap has no token figures. The dashboard's live feed shows a USD ceiling when the window has no token ceiling. Also fixed the `QuotaProvider` JSDoc: the option is `AgentModule.forRoot({ quota })`, not `quotaProvider`.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Behavior change:** text decisions on action proposals are now in English by default.

  - Approve: `yes`, `confirm`, `approve`, `approved`, `ok`.
  - Reject: `no`, `cancel`, `reject`, `deny`.
  - Remember the approval: `always in this conversation`.
  - The agent's replies are in English too, for example "Proposal approved and queued to run."

  The Portuguese commands (`sim`, `aprovar`, `rejeitar`, `sempre nesta conversa`, ...) are no longer recognized unless you opt in.

  **To keep Portuguese**, pass the shipped preset. It accepts the Portuguese commands (English still works) and replies in Portuguese:

  ```ts
  import { ptBrActionProposalText } from "@dudousxd/nestjs-agent-core";

  AgentModule.forRoot({ /* … */ actionProposalText: ptBrActionProposalText });
  ```

  For any other language, set `actionProposalText: { vocabulary?, replies? }`. Each part you pass replaces the default it names, field by field. Core also exports `DEFAULT_TEXT_ACTION_PROPOSAL_VOCABULARY`, `DEFAULT_TEXT_ACTION_PROPOSAL_REPLIES` and `textActionProposalReply`, and `resolveTextActionProposalDecision`/`parseTextActionProposalCommand` take an optional vocabulary.

### Patch Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `AGENT_QUOTA_STORE` is deprecated. Nothing has bound or injected it since the quota rework: `AgentModule` enforces and reports the budget through `AGENT_QUOTA_PROVIDER`, configured with `AgentModule.forRoot({ quota })`. Inject `AGENT_QUOTA_PROVIDER` instead. The token will be removed in the next major.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `ctx.emitUi` no longer throws when the client sends `uiCapabilities` and the server has no genui catalog. That throw used to fail the tool body itself. With no catalog to negotiate against, a component the client declared (at that version) is drawn. Any other component becomes its `fallbackText`, or shows nothing if it has none.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `Guardrails.screenTool` is now bound to its instance, so `screen: guardrails.screenTool` works as the `McpToolScreen` docs describe. Passed detached before, it threw on `this`.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `AGENT_SPAN_EVENTS` now includes `'structured-output'`, matching the `AgentSpanEvent` type, so subscribers built from the list also see structured-output spans. A compile-time check now catches it if the list and the type drift apart again.

## 0.40.0

### Minor Changes

- [#283](https://github.com/DavideCarvalho/nestjs-agent/pull/283) [`7136543`](https://github.com/DavideCarvalho/nestjs-agent/commit/71365431cd5afd16e937ab39bdcf886a71d7c5ae) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add read-only action preflight checks before approval and before execution, with ready, denied,
  and completed outcomes. Journal preparation and execution refusals so replay cannot change the
  approval branch or rerun a denied mutation. Direct registry and MCP invocation also checks state.

  Persist and stream per-call confirmation wording and render it through the existing React
  transcript. Add a nullable confirmation JSON column to both SQL stores.

- [#284](https://github.com/DavideCarvalho/nestjs-agent/pull/284) [`cb8b15a`](https://github.com/DavideCarvalho/nestjs-agent/commit/cb8b15aa26bd5d7f68af40d41b4ddeba3d9b71dd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add the optional ActionProposalStore capability with scoped replay-safe snapshots, atomic decisions and queued execution work, and fenced recoverable leases in memory, Drizzle and MikroORM. This is the persistence foundation; independent conversation execution is not enabled yet.

- [#287](https://github.com/DavideCarvalho/nestjs-agent/pull/287) [`b233a41`](https://github.com/DavideCarvalho/nestjs-agent/commit/b233a418b411215e03e8bb02c32e13d685089f53) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add indexed worker-only proposal discovery to SQL stores: claim queued or expired-lease work across
  scopes and expire due pending cards in bounded batches. Every proposal mutation keeps discovery
  metadata in the same fenced write. Add a shared worker-store conformance contract and bounded,
  version-fenced backfill for existing proposals after additive schema migration.

  Stop old writers before applying the migration and repeating backfill batches, then start the new
  workers. This capability does not itself enable the independent conversation runtime.

- [#288](https://github.com/DavideCarvalho/nestjs-agent/pull/288) [`db48ea8`](https://github.com/DavideCarvalho/nestjs-agent/commit/db48ea8a7c281a111f4079a8e4ba9036244068c5) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add opt-in independent action approvals: pending cards release the chat turn, scoped channel/text
  decisions queue work under fresh requester authorization, pending replacement is atomic, and
  fenced workers admit terminal result facts/UI into history without a model continuation.
  Remembered approvals derive from terminal proposal state. Preserve blocking durable journals.

  Negotiate the authorized component catalog against client renderer capabilities across native
  HTTP, queued turns and AG-UI; persist complete text fallbacks for unsupported and historical UI.
  SQL adapters add runtime metadata/indexes and atomic delivery on their transaction authority.
  Apply additive schema upgrades before enabling workers; external effects remain at least once
  and require the stable tool-context idempotency key. See docs/independent-approvals.md.

- [#285](https://github.com/DavideCarvalho/nestjs-agent/pull/285) [`133975e`](https://github.com/DavideCarvalho/nestjs-agent/commit/133975e7b9aa9da44f708ce4a95940fb6f6440e4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add opt-in trusted preparation for independent action proposals. Preserve original JSON separately
  from the approved normalized input and immutable execution context, and reject schema or hook
  input drift before effects. Existing blocking preparation and invocation retain their behavior.
  Expose privileged worker discovery with a reference implementation in memory; SQL discovery and
  the independent conversation runtime are separate follow-up work.

## 0.39.0

### Minor Changes

- [#274](https://github.com/DavideCarvalho/nestjs-agent/pull/274) [`86afcb7`](https://github.com/DavideCarvalho/nestjs-agent/commit/86afcb75e11f4b676439c215885371c706389ab2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Personas: named variants of ONE agent — their own prompt and, optionally, a narrower tool
  allow-list — ported from `@adonis-agora/agent`, on the same wire.

  - `@Agent({ personas: [{ id, label, description?, systemPrompt?, allowedTools?, aliases? }], defaultPersona })`.
    A flat persona prompt stands in for the agent's base prompt; a builder gets it as `ctx.basePrompt`.
    `PromptContext.persona` lets the agent's own `@SystemPrompt()` branch on it (DI-friendly).
  - `POST <base>/chat { persona }` (AG-UI `forwardedProps.persona`, `AgentService.send({ personaId })`):
    send > thread pin > `defaultPersona` > none; a named persona is pinned on the thread
    (`ThreadSummary.persona`, `PATCH threads/:id { persona }`); `400 persona_not_found` otherwise.
  - `allowedTools` narrows the offered list AND `ToolRegistry.invoke` (new `InvokeOptions.allowedTools`)
    and handoffs, after the agent allow-list, `enabled`, roles and `canUse`. Tools get `ctx.persona`.
  - Durable-safe: the persona's id rides `AgentRunInput.persona` (and a queued message's `persona`); its
    definition is frozen once in a `persona:resolve` checkpoint that only a run naming one spends, so a
    parked run resumes on the persona it started with and runs from before the upgrade replay unchanged.
  - `Persona.aliases` lets a persona answer for the agent name it replaced (sends, thread
    `defaultAgent`, queued messages, in-flight durable runs) — no data migration.
  - `GET <base>/agents` lists each agent's `personas` and `defaultPersona`. Every message records
    `persona`.
  - React: `useAgentChat({ persona })` + `threadPersona`, `useAgents().personasOf()/defaultPersonaOf()`,
    `persona`/`agentName` on transcript message metadata, `ThreadPatch.persona`.
  - Stores: nullable `persona` on `agent_thread`, `agent_message` and `agent_queued_message`, added by
    `ensureAgentSchema` on both adapters (Drizzle's additive pass, MikroORM's safe update); hosts on
    their own migrations add the three columns. `personaForThread` projection on every adapter.

  - Codegen: `persona` on messages, thread summaries, queued messages and the thread PATCH body;
    `personas`/`defaultPersona` on the agents catalog entry.

  No `personas` → nothing changes.

## 0.38.1

### Patch Changes

- [#272](https://github.com/DavideCarvalho/nestjs-agent/pull/272) [`dbd5592`](https://github.com/DavideCarvalho/nestjs-agent/commit/dbd55926dbda26d300d4a913173e7ad1182f4afc) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A detached delegation now survives a Stop on the turn that started it (durable runner). It used
  to be a `ctx.startChild` child, and the runtime cascades a parent's cancel to every run it spawned —
  so stopping the visible turn after it had handed work off also cancelled the background run, which
  died parked where its body never runs again and left the delegating card "started" for ever. It is
  now started as a run of its own from a journaled `detach:<toolCallId>` step (behind
  `ctx.patched('agent:detached-unlinked')`, stamped with the parent's namespace, under a deterministic
  id); the child's input still carries `parentRunId`. A run that journaled its `spawn:` before this
  release replays it unchanged.

  Stopping a detached run by its own id while it is parked on a human now settles its card
  `cancelled` and posts the "stopped" message — the runner does it, since a parked body never runs
  its own settle. The same happens for a detached child a pre-upgrade parent's Stop still cascades to.
  `settleUnsettledDelegation` settles once: a thread already holding a message from the run is left
  alone.

- [#272](https://github.com/DavideCarvalho/nestjs-agent/pull/272) [`dbd5592`](https://github.com/DavideCarvalho/nestjs-agent/commit/dbd55926dbda26d300d4a913173e7ad1182f4afc) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `referencedMediaIds` (and so `AgentService.collectableAttachments` and the media-backed
  "referenced by one of your messages" access fallback) now counts a message WAITING IN A THREAD'S
  QUEUE as a reference to its attachments, on the in-memory, Drizzle and MikroORM stores. Before, a
  sweep could collect the files of a queued (or paused-queue) message before it ran, failing the turn
  it was waiting to start. Removing the queued message, or editing its attachments away, frees them
  again. No schema change: it reads `agent_queued_message.attachments`. Parity with
  `@adonis-agora/agent` 0.58.

## 0.38.0

### Minor Changes

- [#269](https://github.com/DavideCarvalho/nestjs-agent/pull/269) [`2e3ae25`](https://github.com/DavideCarvalho/nestjs-agent/commit/2e3ae254d33123ee589008a1711d10c7b7c3f0ee) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A `TokenStreamSink` over SQL — several replicas without Redis (port of adonis-agora-agent#234).

  ```ts
  AgentModule.forRoot({ model, sink: new DrizzleTokenStreamSink(db) });
  // or: useFactory: (em: EntityManager) => ({ model, sink: new MikroOrmTokenStreamSink(em) })
  ```

  One row per frame in `agent_stream_frame`, numbered per run with no gaps (`MAX(seq) + 1` in the insert; the `(run_id, seq)` key turns a race into a retry); any replica serves and resumes the SSE by polling. Consecutive `text` frames are coalesced at write time (`flushMs`, 50 ms), so every replica reads the same rows and `?after=` cursors stay exact. TTL counts from the run's last write (`ttlSeconds`, 1 h); `purgeExpired()` runs on its own after a run ends. A run that `fail()`s ends with a terminal row carrying the error. Polling only.

  - core: `SqlTokenStreamSink` (the logic) over a `StreamFrameTable` (the SQL), and `SinkWriter.flush?()` — write out what a writer holds back without ending the stream.
  - nestjs: `childSinkWriter` flushes on `end` / `fail`, so a delegated run's gathered text lands before its parent's next frame.
  - store-drizzle / store-mikro-orm: `DrizzleTokenStreamSink` / `MikroOrmTokenStreamSink` and the `agent_stream_frame` table (`ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`).
  - testing: `SQL_TOKEN_STREAM_SINK_CONTRACT` and `InMemoryStreamFrameTable`.

## 0.37.0

### Minor Changes

- [#267](https://github.com/DavideCarvalho/nestjs-agent/pull/267) [`43fa891`](https://github.com/DavideCarvalho/nestjs-agent/commit/43fa891a5a48bcf2130d01c4952b7b767d5dd502) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Confirmed writes — preview, signed single-use `confirmToken`, commit (port of adonis-agora-agent#233).

  `defineConfirmedTool(options, { prepare, preview, commit })` returns a functional tool whose human gate lives inside it, so the same write serves the chat loop and MCP (where an `action` tool has no approval channel): a call without `confirm` validates and previews without writing and returns a `confirmToken`; the same arguments plus `confirm: true` and the token commit. The token is an HMAC over the tool, actor, tenant, expiry and canonical arguments. A `ConfirmTokenStore` makes it single use — claimed right before `commit`, released if `commit` throws.

  - core: `defineConfirmedTool`, `withConfirmFields`, `ConfirmTokenError`, `signConfirmToken` / `verifyConfirmToken` / `hashConfirmToken` / `canonicalJson`, the `ConfirmTokenStore` SPI, `InMemoryConfirmTokenStore`, `AGENT_CONFIRM_TOKEN_STORE`, and `SchemaExtension` / `schemaExtensionOf` (a schema that is another schema plus a few JSON properties).
  - ai-sdk, mcp-server: a `SchemaExtension` schema is converted through its inner schema, so a Zod 3 tool wrapped by `withConfirmFields` shows the model its real shape plus `confirm` / `confirmToken`.
  - store-drizzle, store-mikro-orm: `DrizzleConfirmTokenStore` / `MikroOrmConfirmTokenStore` on a new `agent_confirm_token` table (created by `ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`), bound to `AGENT_CONFIRM_TOKEN_STORE` by the store modules.
  - testing: `CONFIRM_TOKEN_STORE_CONTRACT`, the cases every store runs.

## 0.36.0

### Minor Changes

- [#263](https://github.com/DavideCarvalho/nestjs-agent/pull/263) [`3ed6542`](https://github.com/DavideCarvalho/nestjs-agent/commit/3ed654296e98ba93474c9edbf397ca10f1eb7c92) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `emptyRoles: 'deny'` — a ready-made closed roles gate, for apps where an empty roles list means "no one".

  **Upgrade note for core 0.27, which did not say it outright:** since 0.27 `DefaultRolesPolicy` treats an empty roles list as **open** — before, `[]` denied everyone. So `roles: []` on a tool, `defaultRoles: []`, and any computed `roles` that can come out empty went from reaching nobody to reaching every resolved actor, with no error and no warning.

  The default does not change — an empty list is still open, which is what makes `AgentModule.forRoot({ model })` a working chat. What is new is the switch to keep it closed:

  ```ts
  AgentModule.forRoot({ model, emptyRoles: "deny" }); // binds ClosedRolesPolicy
  AgentMcpServerModule.forRoot({ name, version, auth, emptyRoles: "deny" }); // the MCP surface alone

  new ClosedRolesPolicy(defaultRoles); // = new DefaultRolesPolicy(defaultRoles, { emptyRoles: 'deny' })
  closeEmptyRoles(policy); // close a policy you did not build
  new AuthzRolesPolicy(gate, { emptyRoles: "deny" }); // its role fallback
  ```

  Closed, the actor needs a role the tool declares (else one of `defaultRoles`): a tool with no `roles` and no default roles, or with an explicitly empty list, is neither offered nor invocable. `emptyRoles` on `AgentModule` is ignored when you pass your own `rolesPolicy`.

## 0.35.0

### Minor Changes

- [#262](https://github.com/DavideCarvalho/nestjs-agent/pull/262) [`754998a`](https://github.com/DavideCarvalho/nestjs-agent/commit/754998aee31b6e2325bf34371cd75806ef6a408b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Serve the agent over AG-UI 1.0: `AgentModule.forRoot({ adapters: [agUiAdapter()] })` mounts
  `POST <path>/ag-ui` — a `RunAgentInput` in, AG-UI events out, behind the same actor resolver, guards
  and ownership checks as `chat`. A run that parks on an approval or a question set ends with the
  interrupt outcome and is continued by a later request carrying `resume`; inline media parts are
  staged through the attachment store; `RUN_FINISHED.usage` is reported per model.

  - core: the encoder is framework-free in `@dudousxd/nestjs-agent-core/ag-ui` (`AgUiEncoder`,
    `agUiEvents`, `agUiFramesFromNdjson`, the `RunAgentInput` readers, the interrupt-id codec), shared
    with `@adonis-agora/agent`.
  - core: `step-finish` names its `model` (optional field on the shared frame).
  - core: `CreateThreadInput.id` — create a thread under a caller-chosen id (optional to honour); the
    in-memory, Drizzle and MikroORM stores honour it and refuse an id already taken.
  - nestjs: `adapters` on `AgentModule` (`AgentProtocolAdapter`), `AgentService.threadOwner`,
    `assertResumable`, `checkDecision`, `checkAnswer`, and `ChatParams.newThreadId`.

## 0.34.0

### Minor Changes

- [#250](https://github.com/DavideCarvalho/nestjs-agent/pull/250) [`3c9cb61`](https://github.com/DavideCarvalho/nestjs-agent/commit/3c9cb617a4ca911b201f224f148c34a345a3f573) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A turn that dies mid-step no longer takes its thread with it.

  A turn writes its tool results onto the assistant message once the step's last tool has settled. A
  run that died before that — refused a checkpoint position, failed while settling a tool — left an
  assistant message asking for tools and answered by nothing, and (on a replay refusal) a run row
  still `running` and a thread still pointed at the run. The next message on the same thread was then
  sent to the provider with a tool call and no result after it, and failed with the AI SDK's "No
  output generated. Check the stream for errors." — every time, for the rest of the conversation.

  - **History is settled before it is sent.** Reading the thread for a turn now answers every tool
    call its message holds no result for: with what the call's own row says where the store can read
    it (`AgentStore.toolCallOutcomes`, optional, implemented by the in-memory, Drizzle and MikroORM
    stores) — a tool that DID run hands the model its real output, so it is not run a second time —
    and otherwise with a result saying the call was never completed. Done inside `load:thread`, so it
    takes no checkpoint position and a replay composes the same prompt. `settleDanglingToolCalls` /
    `danglingToolCallIds` are exported from core.
  - **A run that ends without settling leaves nothing waiting on it.** A failing run settles the calls
    it had put to a person as `failed` (`AgentStore.failUnsettledToolCalls`, optional, same three
    stores). A run refused a checkpoint position — which cannot write a checkpoint — settles its row,
    its calls and its thread straight to the store (`settleDeadRun`); before, it did none of the
    three. A send that finds its thread held by a run that is gone settles that run's calls too.
  - **A decision for a run that is over is refused**, not swallowed: `approve` / `reject` / `answer` /
    `skip` throw `RunNotActiveException` (`409 { code: 'run_not_active' }`) instead of signalling a
    run that will never read it — the card no longer says "approved" for something that will not run.
  - **The error frame is written for the person reading the chat.** It carries a stable `code`
    (`run_failed`, plus the new `replay_diverged` and `model_no_output`) and, in production,
    `RUN_FAILED_MESSAGE` instead of the error's own text; the error is logged with its run id and
    stays on the run row. Outside production the raw message still rides the frame;
    `exposeStreamErrorDetails(true | false)` decides it outright. Messages the library words itself
    (`quota_exceeded`, `output_rejected`, `structured_output_invalid`) are unchanged. A client that
    matched on the raw text of a `run_failed` message in production must switch to the `code`.
  - **`aiSdkModel` throws the provider's own error** when the stream carries one, instead of letting
    it surface as "No output generated".
  - **React (headless).** `chat.runError` is the failed run's `{ code, message, runId? }` until the
    next attempt starts, and the transport takes `onRunError`; `isRunNotActiveError(error)` recognises
    the 409 on a decision, and the transcript model carries it as `call.errorCode` /
    `elicitation.errorCode` next to `error`. `AGENT_RUN_ERROR_CODES` lists the codes. Nothing is rendered: the app words
    each code itself.
  - **A tool is handed an idempotency key.** `ctx.idempotencyKey` is `<runId>:<toolCallId>` — the same
    for every execution of one call — and `ctx.toolCallId` names the call. A worker that dies between
    a tool's side effect and the checkpoint that records it re-runs the tool on recovery; passing the
    key on to whatever the tool writes to is what makes the second attempt land on the first.

## 0.33.0

### Minor Changes

- [#244](https://github.com/DavideCarvalho/nestjs-agent/pull/244) [`6cfebc7`](https://github.com/DavideCarvalho/nestjs-agent/commit/6cfebc785e9d0350864dedcba3a15ec928dd28b1) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Message queue: a per-call mode, interrupting with a message that is already waiting, and queued
  files in the shape sent files have.

  - **`composer.submit({ mode })` / `sendMessage(message, { mode })`** (react) — `'queue'` or
    `'interrupt'` for that one send, overriding the chat's `whileRunning` (`'block'` included). What a
    "send now" button next to a plain send needs; the composer clears its own draft and files, so a
    host no longer calls `chat.queue.add` and resets the draft by hand. With nothing running, `mode`
    means nothing and the message is simply sent (it never reaches the request).
  - **`chat.queue.interrupt(id)`** (react) and **`POST <base>/queue/:messageId/interrupt`** (nestjs,
    `AgentService.interruptQueuedMessage`, `AgentBackend.interruptQueuedMessage?`,
    `AgentClient.interruptQueuedMessage`, codegen `queue.interrupt`) — run a waiting message now: it
    moves to the head marked as an interrupt, any pause is lifted, and the running turn is cancelled
    for it, in one request. It answers the queue plus `interrupting` (the cancelled run), or `runId`
    when nothing was running and the message started. The message keeps its id and never leaves the
    queue — a `remove` followed by an `add` loses it when the second call fails and runs it twice when
    another tab's drain gets there first. Documented in docs/stream-protocol.md (_Interrupting with a
    message that is already waiting_); optional for a backend of your own.
  - **`QueuedMessagePatch.interrupt`** (core) — `ChatQueueStore.updateQueuedMessage` may now mark or
    unmark a waiting message as an interrupt. `InMemoryAgentStore`, the Drizzle store and the MikroORM
    store store it (the column already existed), and `CHAT_QUEUE_STORE_CONTRACT` has a case for it. A
    store of your own that ignores the key keeps working for everything else; the new route answers
    `501` on it rather than cancel a turn for a message that would then not start.
  - **`TranscriptQueuedItem.files` / `QueuedChatMessage.files`** (react) — a waiting message's files
    are `MessageFile`s (`kind`, `extension`, `mediaId`, as `messageFiles()` gives for a sent message);
    the transcript's also keep `isImage`, so both the `MessageFile` and the `TranscriptFile` renderer
    take them. New export `attachmentFile(attachment)`. Type note: `QueuedChatMessage.files` and
    `ChatQueue.interrupt` are required members — code that builds those objects by hand (a test
    double, mostly) adds them; `useChatTranscript({ queue })` still takes items without `files`.

## 0.32.0

### Minor Changes

- [#241](https://github.com/DavideCarvalho/nestjs-agent/pull/241) [`68aee17`](https://github.com/DavideCarvalho/nestjs-agent/commit/68aee1787ea8a63279859ed99376849e1e8937b1) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Send while the agent is still answering: the message queue.

  - **Server.** `POST <base>/chat` on a thread with a turn running queues the message on the thread (persisted, per-thread FIFO) and answers `202 { queued: true, messageId, position, queue }` instead of starting a second, concurrent turn. When the turn settles the next queued message starts under its own id (inline and durable runners — the durable drain is journaled and spawned with `ctx.startChild`, so it never starts twice), announced as a final `queue` frame (`started: { messageId, runId }`) before the terminal. `mode: 'interrupt'` cancels the running turn and runs the message next; `mode: 'queue'` always queues. A failed turn or a Stop pauses the queue; an exhausted quota pauses it as the next message starts. New routes: `GET`/`DELETE threads/:id/queue`, `POST threads/:id/queue/resume`, `PATCH`/`DELETE queue/:messageId`; `GET threads/:id` carries `queue`. Admission is now a compare-and-set on the thread's active run (one turn per thread across pods; a stale holder left by a crashed process is replaced). `AgentService.send()` queues; `AgentService.chat()` stays start-or-refuse for in-process callers (`409 run_active` on a busy thread); `regenerate` on a busy thread is `409`.
  - **Core.** `ChatQueueStore` (probed by `isChatQueueStore`), `QueuedMessage`/`ChatQueueState`/`QueuePause`, the `queue` stream event, `ThreadDetail.queue`, `AgentRunner.start(input, { runId })` and the optional `isRunActive`. `InMemoryAgentStore` implements the queue.
  - **Stores.** Drizzle and MikroORM add `agent_queued_message` and `agent_thread.queue_pause` on boot (MikroORM: in `agentManagedTables()`); both implement `ChatQueueStore`.
  - **Testing.** `CHAT_QUEUE_STORE_CONTRACT` — framework-agnostic cases any `ChatQueueStore` can run.
  - **React.** `composer.submit()` / `sendMessage` mid-turn queue instead of being refused; `useAgentChat({ whileRunning: 'queue' | 'interrupt' | 'block' })`; `chat.queue` (`items`, `paused`, `add`, `remove`, `edit`, `move`, `clear`, `resume`, `error`); `chat.transcript.queued` renders waiting messages as pending user messages; the chat attaches to a queued turn when it starts, and starts a queue left waiting when the thread loads. `AgentBackend` gains the optional `enqueueMessage`, `getQueue`, `updateQueuedMessage`, `removeQueuedMessage`, `clearQueue`, `resumeQueue`; a `202` from `openChatStream` is reported as `queued`.
  - **Codegen.** The five queue routes, and `queue` on the thread detail.

## 0.31.0

### Minor Changes

- [#238](https://github.com/DavideCarvalho/nestjs-agent/pull/238) [`4c69aed`](https://github.com/DavideCarvalho/nestjs-agent/commit/4c69aedd3e4e81f32c08af5f3a52e7f9b561fced) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Gaps found moving flip-nestjs onto the React client:

  - `useAgentChat({ threadId })` reports `isLoadingHistory: true` from the very first render (and on the first render after a thread switch) until the history read settles, so a page shows its skeleton instead of flashing the empty state.
  - `GET <base>/tools?agent=*` answers every tool the actor reaches through any agent, each once; `useToolCatalog({ agent: ALL_AGENTS })` reads it (`ALL_AGENTS` from core and react).
  - `readOnly` on `useChatTranscript` / `useTranscriptItem` / `<MessageList>`: no approve / reject / answer / skip, edit, fork, regenerate or stop, whatever handlers or backend are in scope — parked approvals and question sets still render. Documents that decision handlers left undefined settle through the in-scope backend.

## 0.30.0

### Minor Changes

- [#236](https://github.com/DavideCarvalho/nestjs-agent/pull/236) [`9bf7efd`](https://github.com/DavideCarvalho/nestjs-agent/commit/9bf7efd574aabcceeebd9730ddbe5f2eaaae6822) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Chat protocol gaps found moving a sandboxed runner onto the React client:

  - **Error answers reach the hooks.** `AgentHttpError` (and `MediaUploadError`) carry the server's `code`, the parsed `body`, and its `message` as their own `message`, so a failed send, a refused upload or a refused approve/answer shows the server's words. `onHttpError` on `<AgentProvider>` / `AgentClient` sees every error answer before it is thrown (a resume's `404` excepted).
  - **A send's `model` is that turn's only.** `chat.models.select(id)` belongs to the conversation it was made in (switching threads drops it), `pinToThread(id)` replaces the pick, and `chat.models.pinned` is the thread's pin.
  - **Model lock.** `ModelCatalogView.locked: { model, reason? }` and `AgentCatalogEntry.lockedModel`; the server runs every turn of a locked agent on that model and refuses a send naming another. `useModels().locked` / `chat.models.locked`.
  - **Quota soft limit.** `QuotaWindow.warnAt`, `QuotaReport.warning: { period, ratio, reason? }`, `quotaWarning(windows)`, `quota: { limits, warnAt }` on the ledger provider, and `useQuota().warning` / `chat.quota.warning`. `QuotaWindow.usedTokens` is optional, for USD-only budgets.
  - **Who answered a question.** `answer`/`skip` take `via`; the settled outcome carries `answeredBy` / `answeredVia` (streamed, persisted, replayed), read into the elicitation block's `outcome`.
  - `docs/stream-protocol.md`: error bodies, the regenerate contract (`regenerate: true` never stores the user message again), and how a runner numbers a stream it rebuilds from checkpoints (ids only increase, gaps allowed).

## 0.29.0

### Minor Changes

- [#234](https://github.com/DavideCarvalho/nestjs-agent/pull/234) [`39b6d0b`](https://github.com/DavideCarvalho/nestjs-agent/commit/39b6d0b56b3b165e2c685ba35192b3af2dcf6cfb) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Host message metadata and nested-call replay, for runners that are not this library's loop:

  - `StoredMessage.metadata` (host-defined, e.g. the model that answered or the error a turn ended with) is replayed into the client message's `metadata`, under the library's own keys.
  - A new `message-metadata` stream frame carries the same facts live and maps to the AI SDK's `message-metadata` chunk.
  - `ToolCallRequest.parentId` is replayed as the tool part's `toolMetadata.parentId`, so a reloaded thread nests code-mode inner calls the way the live stream did.
  - `useAgentChat({ agent })` is read at every send, so a host that switches agents before the first message (an agent picker on a new chat) sends the one picked now.
  - `chat.composer.submit()` puts the staged attachments on the sent user message as file parts (with their `mediaId`), so the bubble shows them before the thread is reloaded.
  - `chat.models.defaultModel`: the catalog default, for a picker that marks it.

## 0.28.0

### Minor Changes

- [#230](https://github.com/DavideCarvalho/nestjs-agent/pull/230) [`37e2c2d`](https://github.com/DavideCarvalho/nestjs-agent/commit/37e2c2de47b5ec36dc209a0f11678f3627a93fa6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - One way to do each thing: quota, attachment limits, upload route, client config.

  - **Quota** is a single option: `quota: { limits: { day?, month? } }` (ceilings on the built-in ledger provider) or `quota: yourQuotaProvider`. Either way `GET <base>/quota` reports it and a blocked send is refused with `429`; omitted, usage is reported and never enforced.
  - **`GET <base>/config`** serves what clients used to repeat: `{ attachments: { enabled, upload: 'multipart' | 'resumable' | null, maxBytes, allowedContentTypes, maxPerMessage }, models: { enabled }, quota: { enforced }, identity: { anonymous } }` (`AgentClientConfig` in core). React: `AgentBackend.getConfig` / `AgentClient.getConfig`, `useAgentConfig()`, and `useAttachments` (so `chat.composer.files`) takes `accept` / `maxBytes` / `maxFiles` defaults from it.
  - **Attachment limits** have one source: the staging store's `describe()` when it declares them (`AgentMediaAttachmentsModule` does — its `maxBytes` / `allowedContentTypes` are then the only limits in force), else `AgentModule`'s `attachments: { maxBytes, allowedContentTypes }`, else the defaults. New optional SPI member `AttachmentStagingStore.describe()`.
  - **Upload route**: `POST <base>/attachments` is mounted always and live whenever a staging store is bound (`501` otherwise); with `AgentMediaAttachmentsModule` the resumable `<base>/attachments/uploads` routes are the documented path (`config.attachments.upload === 'resumable'`).
  - **History attachments**: `GET <base>/threads/:id` re-mints each attachment's url from the staging store by `mediaId` on every read, so an old turn's presigned link never shows expired.
  - **One run field**: a thread's running turn is `activeRunId` everywhere (summary and detail).

  **Breaking**

  - Removed `AgentModuleOptions.quotaLimitTokens`, `quotaLimits`, `quotaProvider` and the `QuotaStore`-typed `quota`; `LedgerQuotaStore` is removed and `LedgerQuotaProvider`'s constructor is `(store, limits?)`. The module no longer binds `AGENT_QUOTA_STORE`, so the loop's own `quota:check`/`quota:bump` steps no longer run under `AgentModule` (enforcement is the send gate) — drain in-flight durable runs of a deployment that used `quotaLimitTokens` or a `quota` store before upgrading. Migrate: `quotaLimitTokens: N` → `quota: { limits: { day: { tokens: N } } }`; `quotaLimits: L` → `quota: { limits: L }`; `quotaProvider: P` → `quota: P`.
  - Removed `GET <base>/quota/today` and `AgentService.quotaToday` (use `GET <base>/quota`).
  - Removed `attachments.upload` (`AgentModuleOptions`) and `attachmentsUpload` (`forRootAsync`): the upload route follows the bound staging store. `DEFAULT_MAX_ATTACHMENT_BYTES` / `DEFAULT_ALLOWED_ATTACHMENT_CONTENT_TYPES` now export from the package root's `attachment-limits` (same names).
  - `POST <base>/chat` accepts attachments only as `{ mediaId }` refs — an entry with any other key is refused with `400` (it used to be trimmed). React: `AttachmentsState.attachments` is removed; send `files.refs` (each item still carries its `attachment` for display).
  - `ThreadDetail.activeStreamId` is removed from core and every store's `getThread` — read `activeRunId`.

## 0.27.0

### Minor Changes

- [#227](https://github.com/DavideCarvalho/nestjs-agent/pull/227) [`cd2c790`](https://github.com/DavideCarvalho/nestjs-agent/commit/cd2c7909df1c88cc914ec6aa28940800e0dcd705) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Zero-config server: `AgentModule.forRoot({ model })` is the whole setup.

  - **Store**: omit `store` and `AgentModule` uses the `AGENT_STORE` another module binds (a store module — found by scanning the container, whatever the import order), else the built-in in-memory store with a boot warning that it is not for production. `InMemoryAgentStore` moves into `@dudousxd/nestjs-agent-core` (the `-testing` package re-exports it).
  - **Identity**: `actorResolver` is optional. Without one the endpoints are public and every browser is its own anonymous actor — `AnonymousActorResolver`: a random token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` over HTTPS), the actor id `anon:<sha256 digest>` of it — so visitors never share threads, quota or attachments. A boot notice says the endpoints are public. `requestUserActorResolver(map?)` requires login in one line, reading `req.user` (Passport / cookie-session apps), `401` without it.
  - **Tools**: `@AiTool` `kind` defaults to `'read'` and `name` to the class name camelCased minus `Tool` (`GetWeatherTool` → `getWeather`); only `description` and `input` are required.
  - **Prompt**: module-level `systemPrompt` (string, or `(ctx) => string`) for the default agent and any `@Agent` without its own.
  - **Models**: `aiSdkModels({ id: model | { model, label, badges, … } }, { default })` from `@dudousxd/nestjs-agent-ai-sdk` returns a provider carrying `.catalog`, which `AgentModule` lists when `models` is omitted.

  **Breaking**

  - Tools no longer default to `['ADMIN']`: `DefaultRolesPolicy`'s default `defaultRoles` is `[]`, which restricts nobody — any resolved actor (anonymous included) can call a tool that names no `roles`. Explicit `@AiTool({ roles })`, `defaultRoles` and `rolesPolicy` still restrict. `action` tools still park on approval (by default the requester approves — for an anonymous visitor a confirmation, not an authorization). To keep the old behaviour: `AgentModule.forRoot({ defaultRoles: ['ADMIN'] })` (and `new AuthzRolesPolicy(gate, { fallbackRoles: ['ADMIN'] })`, whose fallback follows the same default).
  - `AgentModuleAsyncOptions.externalStore` is removed — a store module's `AGENT_STORE` is found automatically. `AGENT_STORE` is now always bound (and exported) by `AgentModule`.
  - `aiSdkModel`'s `resolveModel` option is removed, and a turn that picks a model the provider does not serve now fails instead of silently running on the bound model (a gateway id is no longer swapped for the pick). Use `aiSdkModels({ … })` for several models.
  - `@dudousxd/nestjs-agent-testing` requires `@dudousxd/nestjs-agent-core` `>=0.27.0`.

## 0.26.0

### Minor Changes

- [#219](https://github.com/DavideCarvalho/nestjs-agent/pull/219) [`50f76db`](https://github.com/DavideCarvalho/nestjs-agent/commit/50f76db3a7c283bdd576697578c449a4c5b7fcd2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI, reworked around the three packages apps already use.

  - **core**: the catalog moves to `@dudousxd/nestjs-agent-core/genui` (+ `/genui/builtins`), an isomorphic entry a browser can import (it bundles nothing server-only). `genuiTools` gains `resolveCatalog` (a per-request catalog consulted on every call and every turn's description) and `showTool` (one generic `ui__show` taking `{ component, props }`, for components no boot-time tool can name). `AiToolCtx.emitUi` is now always present — `createNoopEmitUi()` where there is no conversation — so tools call `ctx.emitUi(…)` without `?.`; genui tools no longer fall back to returning props. New `ToolHandler.describe(scope)` lets a tool vary its model-facing description/schema per turn; `definitionsFor` takes an optional `{ threadId, agentName }` scope and `LlmStepEnvelope` carries `threadId`.
  - **nestjs**: `@dudousxd/nestjs-agent/genui` — `AgentGenuiModule.forRoot({ catalog, mode, terminal, treeToolName, treeInstructions, roles, presentation, showTool, resolver })` / `forRootAsync({ imports, inject, useFactory, resolver })` registers the genui tools as agent tools; `GENUI_CATALOG` + `@InjectGenuiCatalog()`; `GenuiCatalogResolver` for per-tenant, versioned catalogs; `provideAgentTools` registers a factory-produced list of tools.
  - **react**: `<GenuiProvider registry catalog resolveComponent fallback treeRenderer>` at the root; `<GenerativeUI part />` and `useGenerativeUI(part)` read it (own props win), and `MessageItem` draws pushed components with no `renderUi` inside one. json-render is an option — `GenuiProvider` from `/genui/json-render` takes `jsonRender` (a json-render registry, or `true` to derive one) — instead of a `genui:tree` registry entry.
  - **mcp-server**: tools get a no-op `ctx.emitUi`.

  The never-published `@dudousxd/nestjs-agent-genui` package is gone; import from `@dudousxd/nestjs-agent-core/genui`.

## 0.25.0

### Minor Changes

- [#215](https://github.com/DavideCarvalho/nestjs-agent/pull/215) [`104c3a6`](https://github.com/DavideCarvalho/nestjs-agent/commit/104c3a6a0cc0cbf2d6b101fb648daa2565e1b856) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Quota v2: budget windows, a pluggable QuotaProvider, and a send gate.

  - core: `QuotaProvider` SPI (`report({ actor, now? }) → { windows: [{ period: 'day' | 'month', usedTokens, limitTokens?, usedUsd, limitUsd?, resetsAt? }], blocked?: { period, reason? } }`), `AGENT_QUOTA_PROVIDER`, `exhaustedWindow`, `quotaPeriodRange`. Optional `AgentStore.usageBetween(actorRef, fromDay, toDay)`.
  - nestjs: `GET quota` answers the report. `LedgerQuotaProvider` (the default) reads the usage ledger — a day window (ceiling from the bound `QuotaStore`), plus a month window when the store has `usageBetween`. `AgentModule.forRoot({ quotaProvider })` binds your own (an AI-gateway budget); `quotaLimits: { day?, month? }` (tokens and/or USD) adds ceilings to the default. Either one turns on the send gate: a `blocked` report refuses `POST chat` with `429 { code: 'quota_exceeded', period, message }` before the turn starts. `GET quota/today` is unchanged.
  - stores / testing: `usageBetween` (and `quotaToday` delegates to it).
  - react: headless `useQuota({ backend, pollMs? })` (windows, `day`, `month`, `blocked`; re-read after every run a chat on the same backend settles); `AgentBackend.getQuota?` / `AgentClient.getQuota()`; `useAgentChat({ blocked })` refuses `sendMessage`/`regenerate` with `QuotaBlockedError` while a window is exhausted.
  - codegen: `GET /agent/quota` as `agent.quota.report`; `GET /agent/quota/today`'s response type now matches what it returns.

## 0.24.0

### Minor Changes

- [#213](https://github.com/DavideCarvalho/nestjs-agent/pull/213) [`a4dc582`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4dc5823eea59e971404a53b4d7ce0fc7cda88b6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Model catalog, per-thread and per-send model selection, model/agent picker hooks.

  - core: `ModelCatalog` SPI (`list({ actor, agent }) → { providers: [{ id, label, models: [{ id, label, description?, badges?, available, unavailableReason?, contextWindow? }] }], default }`), `staticModelCatalog`, `findCatalogModel`, `withSelectedModel`, `AGENT_MODEL_CATALOG`. `ModelTurnArgs.model`, `AgentRunInput.model`, `LlmStepEnvelope.model`, `ThreadSummary.model`, `UpdateThreadInput.model`. A turn with a selected model runs every call (answer, structured output, follow-ups, dispatched steps) on it and labels usage with it when the provider reports no model id.
  - nestjs: `AgentModule.forRoot({ models })`; `GET models?agent=` (`ModelsController`; empty catalog when none is bound); `POST chat { model }`; `PATCH threads/:id { model }` (`null` unpins). A model is refused with 400 unless the catalog lists it as available for the actor and agent — checked when pinned and again on every turn. Thread reads normalize `model` to `null`.
  - ai-sdk: `aiSdkModel(model, { resolveModel })` runs the picked id; without a resolver a gateway string id is swapped for the pick and a provider instance ignores it.
  - store-drizzle / store-mikro-orm / testing: `agent_thread.model` (nullable, added by `ensureAgentSchema`, copied on fork), `modelForThread`.
  - react: `useModels({ backend, agent })` (grouped + flattened options, `find`, `defaultModel`), `useAgents({ backend })`; `AgentBackend.listModels?` / `listAgents?` (and `AgentClient` methods); `useAgentChat({ model })` sends it with every turn; `chat.setThreadModel(id | null)`; `ThreadPatch.model`.
  - codegen: `GET /agent/models` as `agent.models.list`; thread summaries carry `defaultAgent`/`activeRunId`/`model`; the thread PATCH body takes `title?`/`defaultAgent?`/`model?`.

## 0.23.0

### Minor Changes

- [#211](https://github.com/DavideCarvalho/nestjs-agent/pull/211) [`75eb415`](https://github.com/DavideCarvalho/nestjs-agent/commit/75eb415c98cde1ba3fdd8d0366774c5d7514bfdf) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Pluggable chat backend, resumable streams, message feedback and a thread-list hook.

  - react: `AgentBackend` — the interface every hook talks to (stream start/resume, cancel, thread CRUD required; fork/promote/truncate, approvals, answers, upload, tools, skills, quota, feedback optional). `AgentClient` implements it (new `openChatStream`, `resumeChatStream`, `setMessageFeedback`); `useAgentChat({ backend })` and `AgentChatTransport({ backend })` accept your own (a generated client, cookie session + CSRF). `useAgentChat` is generic over the backend and returns it as `backend` (and `client`), plus `getThreadId()` and `connection`. A missing optional member throws `AgentBackendUnsupportedError`.
  - react: the transport reconnects a dropped, numbered stream from its last frame (`?after=<seq>`) with exponential backoff (`reconnect: { maxAttempts, baseDelayMs, maxDelayMs } | false`); `status` reads `'reconnecting'` meanwhile (`ChatStatus` gains it; the transcript treats it as streaming). A run that ended while away reloads the thread.
  - react: headless `useThreads({ backend })` (list, optimistic rename/remove, refreshed when a chat on the same backend creates a thread, settles a run or streams a title) and `useMessageFeedback({ backend, threadId })`. Live messages carry `metadata.runId`; replayed ones `metadata.feedback` (`AgentMessageMetadata`). `useToolCatalog`/`createSkillsSource` accept any backend with `listTools`/`listSkills`.
  - nestjs: every event frame carries an SSE `id:` (1-based, stable across attaches); `GET chat/:runId/stream` honours `?after=` and `Last-Event-ID`. New `POST messages/:id/feedback` (`MessagesController`, `AgentService.setMessageFeedback`).
  - core: `StoredMessage.feedback`, `MessageFeedback`; optional `AgentStore.threadOfMessage` / `setMessageFeedback`.
  - store-drizzle / store-mikro-orm: `agent_message.feedback` (json, nullable; added by `ensureAgentSchema`, not copied on fork). testing: `InMemoryAgentStore` implements both.
  - codegen: `POST /agent/messages/:id/feedback` as `agent.messages.feedback`; `feedback` on stored messages.

## 0.22.0

### Minor Changes

- [#207](https://github.com/DavideCarvalho/nestjs-agent/pull/207) [`13b50e2`](https://github.com/DavideCarvalho/nestjs-agent/commit/13b50e24461194aec197e96b82bbee1afc4570c8) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `ctx.emitUi(component, props, { id?, version? })`: a tool pushes a generative-UI component. It
  streams live as a `ui` frame (inline, durable, and from the worker serving a dispatched tool step)
  and is persisted on the assistant message through the new optional `AgentStore.setMessageUi`
  (implemented by the Drizzle, MikroORM and in-memory stores), once per step. The pushes ride the tool
  step's journaled result, so a durable replay neither re-streams nor re-persists them; a tool that
  pushes nothing journals exactly what it did before. `ui` frames and persisted components gain an
  optional `toolCallId`, and a reloaded message places such a component right after its call's tool
  part (React: `TranscriptUiBlock.toolCallId`). `ToolSpec.terminal` / `@AiTool({ terminal: true })`
  ends the turn after a successful call, settled in the call's `persist:toolcall` checkpoint.

  `@dudousxd/nestjs-agent-genui` requires core >= 0.22, where its tools push through `ctx.emitUi` and
  `terminal` takes effect.

## 0.21.0

### Minor Changes

- [#203](https://github.com/DavideCarvalho/nestjs-agent/pull/203) [`26254d2`](https://github.com/DavideCarvalho/nestjs-agent/commit/26254d2020408e1712555d074a1814a9ba97b66c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Elicitation typed inputs.

  - core: `ElicitationQuestion` gains `description?` and `input?: { type: 'text' | 'textarea' | 'number' | 'boolean' | 'date' | 'email' | 'url' | 'select'; placeholder?; required?; min?; max?; pattern? }`. `options` is optional when `input` asks for a typed value, and a typed question may omit `defaults`. The `ask` tool accepts and describes them. Answers stay `string[]` in one canonical form per type. `validateElicitationValue` / `validateElicitationAnswer` / `readElicitationQuestions` are shared by the loop (which drops values it cannot settle), the server and the client. New optional store method `toolCallInput`.
  - nestjs: `POST tool-call/answer` checks answers against the parked questions and answers `400 answers["<id>"] <reason>` for a value a question refuses, or for a required question left without an answer or default.
  - stores: implement `toolCallInput`.
  - react: transcript questions carry `description`, `input`, `value`, `setValue(raw)` and `error`, and the block carries `isValid`. Headless `coerceAnswer(question, raw)` and `validateAnswer` are exported.

## 0.20.0

### Minor Changes

- [#201](https://github.com/DavideCarvalho/nestjs-agent/pull/201) [`b410e83`](https://github.com/DavideCarvalho/nestjs-agent/commit/b410e836782605c13103ea3782e4146cb07aeefd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Approvals v2: who approves an action, for how long, and whether to ask again.

  - core: `ApprovalPolicy` SPI (`requirementFor(tool, actor, thread) → { required, approver, ttlMs? }`,
    optional `canDecide`), default = the requester with no expiry. Decided inside the call's
    `persist:toolcall` checkpoint together with the thread's remembered approvals, so replays read it
    back. `AgentLoopHooks.awaitApproval` gains `{ timeoutMs }`; a lapsed wait (`Decision.expired`)
    settles the call as the new `ToolCallStatus 'expired'`, told to the model as an expired approval.
    `Decision.remember` / `Decision.decidedVia`; new `approval-settled` stream frame;
    `StoredMessage.approvals`; optional store methods `rememberedApprovals` / `toolCallApproval`.
  - nestjs: `forRoot({ approvalPolicy })`; approve/reject enforce the recorded approver (403) and
    refuse a lapsed request (410), record the decider and `via`, accept `remember`. The durable runner
    passes the ttl to `ctx.waitForSignal(…, { timeoutMs })`, the inline runner arms a timer.
  - stores: `agent_tool_call` gains `approver`, `expires_at`, `remember`, `decided_via` (added by
    `ensureAgentSchema`), read back as `StoredMessage.approvals`.
  - react: `call.approval` gains `status`, `remember`, `decidedBy`, `decidedVia`, `decisionReason`;
    `call.approve.run({ remember: true })`; headless `useApprovalCountdown(expiresAt)`;
    `data-approval-settled` parts live and on reload.

## 0.19.0

### Minor Changes

- [#199](https://github.com/DavideCarvalho/nestjs-agent/pull/199) [`b6edbab`](https://github.com/DavideCarvalho/nestjs-agent/commit/b6edbab8897179a87dce50e6ac45f90b91f4b91f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tool presentation declared on the server, and a headless tool-activity model on the client.

  - core: `ToolPresentation` (`label`, `running`/`done` templates over the call's input, `icon`, `detail`, `tone`, `confirm: { title, verb, detail? }`, `result` view over the output), `ToolResultView` (`metrics` / `table` / `log` / `note` / `elsewhere`), `ToolCatalogEntry`; `ToolSpec.presentation` (never shown to the model); `ToolRegistry.visibleSpecs` — whole specs behind the same gates as `definitionsFor`.
  - nestjs: `@AiTool({ presentation })`; `GET /agent/tools?agent=` returns `ToolCatalogEntry[]` for the tools the caller can reach through that agent (default agent when omitted, `404` for an unknown one).
  - react: `AgentClient.listTools`, `useToolCatalog({ client, agent? })` (one shared request per client + agent), `phraseFor` / `fillTemplate` / `readPath` / `toolCatalogFrom`, `resolveResultView` / `inferResultView`, `toolCallState` / `correctedCallIds` / `isActionCall` / `describeToolCall`, and `groupToolActivity` (group by label or any key, counts, worst status, nested-call counts or expansion, corrected-failure hiding). `useChatTranscript({ toolCatalog })` gives every tool call a `description` and every tool block an `activity` grouping.
  - codegen: `GET /agent/tools` in the generated client; `StoredMessage` mirror gains `reasoning`, `reasoningMs`, `ui`.

## 0.18.0

### Minor Changes

- [#197](https://github.com/DavideCarvalho/nestjs-agent/pull/197) [`70a3766`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a3766ffa662392394c28f3336146cc157b7f96) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Reasoning and pushed UI survive a reload.

  - core: `StoredMessage` / `AppendMessageInput` gain `reasoning?`, `reasoningMs?` and `ui?: AgentUiComponent[]`; `ModelTurnResult` gains the same three (optional). New `observeTurnFrames` / `withTurnFrames` derive them from the frames a provider streams (thinking time = sum of each burst of consecutive `reasoning` frames), inside the model checkpoint so replays read the journaled values. The loop persists them on each step's assistant message and adds `reasoningMs` to `step-finish`.
  - nestjs: the dispatched `llm` step derives them the same way, so they ride its journaled result.
  - store-drizzle: `agent_message.reasoning` / `reasoning_ms` / `ui` columns, added to existing databases by `ensureAgentSchema`'s additive pass (ALTERs in the README for drizzle-kit users); copied on fork.
  - store-mikro-orm: the same three entity properties (the safe schema update adds them); copied on fork.
  - testing: `InMemoryAgentStore` persists them; `EVERY_MESSAGE_FIELD` includes them, so adapter round-trip specs must cover them.
  - react: `storedMessageToUiMessage` emits a `reasoning` part before the text and `data-ui` parts for persisted components. The transport stamps `step-finish.reasoningMs` (or the time it watched, as a fallback) on the reasoning part's `providerMetadata.agent.reasoningMs`, and `TranscriptReasoningBlock.durationMs` reads it — the same value live and reloaded. New headless `useElapsed(running)`, `formatElapsed(ms)` and `readReasoningMs(part)`. The registry `ChatReasoning` derives its duration label from them when the host passes none.

## 0.17.0

### Minor Changes

- [#195](https://github.com/DavideCarvalho/nestjs-agent/pull/195) [`7e06e5a`](https://github.com/DavideCarvalho/nestjs-agent/commit/7e06e5ac9c3ec81732e3ff3b1714b627876097cd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Stream vocabulary for generative UI, titles, approval metadata and nested tool calls — usable by runners that are not this library's loop (contract: `docs/stream-protocol.md`).

  - core: `AgentStreamEvent` gains `ui` (`{ id, component, props, version? }` — a server-pushed component addressed by registry key, not by tool name), `title` (`{ title }`), `approval-requested` (`{ id, approver, expiresAt?, reason? }` — who has to settle a parked action call, and until when) and an optional `parentId` on `tool-input-start`/`tool-input-available` for nested calls. New payload types `AgentUiComponent` and `AgentApprovalRequest`. Readers must tolerate unknown kinds.
  - react: `AgentChatTransport` maps `ui` → `data-ui` part (keyed by component id, updated in place; closes the open prose so later text renders after it), `approval-requested` → `data-approval-requested` part plus the AI SDK's native `tool-approval-request` (the tool part moves to `state: 'approval-requested'`; only for calls the stream announced), `title`/`cancelled` → transient `data-title`/`data-cancelled`, and forwards any unknown kind as `data-<kind>` instead of dropping it. `parentId` rides `toolMetadata` and survives the later input frame.
  - react: `useAgentChat` gains `onData` and `onTitle`.
  - react: the transcript model adds a `ui` block, and every `TranscriptToolCall` now carries `toolKind`, `parentId`, `children` and `approval` (`{ approver, expiresAt, reason }` or `null`); `TranscriptToolBlock.roots` is the calls as a tree. `MessageItem`/`MessageList` take a `renderUi` slot (unstyled, `data-slot="ui"`); pushed components are not drawn without one.

## 0.16.0

### Minor Changes

- [#188](https://github.com/DavideCarvalho/nestjs-agent/pull/188) [`8a4ec35`](https://github.com/DavideCarvalho/nestjs-agent/commit/8a4ec35a9da5b697d71955a0a8437c810221e208) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - New entry point `@dudousxd/nestjs-agent-core/guardrails`: PII (Luhn-validated cards, CPF/CNPJ, SSN, IBAN, phones, emails, IPv4), secret (provider key formats, JWT, PEM, entropy-gated assignments), prompt-injection (EN / PT-BR / ES, hidden Unicode, encoded payloads) and tool-poisoning detectors; a rule engine with `allow`/`log`/`redact`/`approve`/`block`, fail modes and reversible redaction (`Vault`); `StreamGuard` for OpenAI / Anthropic SSE streams; and `createGuardrails(options)`, which puts it all on the loop's processor seams — `guardrails.input` / `guardrails.output`, `wrapTool` for tool arguments, `screenTool` for tool definitions — with per-call rule resolution and an audit hook. The entry point imports nothing, so it works without NestJS and without the agent loop.

## 0.15.5

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.2 ([#151](https://github.com/DavideCarvalho/nestjs-agent/issues/151))

## 0.15.4

### Patch Changes

- [#135](https://github.com/DavideCarvalho/nestjs-agent/pull/135) [`3a3e75f`](https://github.com/DavideCarvalho/nestjs-agent/commit/3a3e75f6aa3b3efaaeb6235a0d4bb4048357458b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A memory provider written as a class keeps its receiver, so `remember` can actually write

  `writeMemory` read the method off the config and called it detached:

  ```ts
  const write = config.provider.write;
  …
  const record = await write({ … });
  ```

  A provider is normally a class — a Nest `@Injectable()` holding its repository on `this` — and a detached method has lost its receiver, so the first `this.` inside it throws a `TypeError`. The loop reports that as a failed tool call, the model narrates the failure (in one deployment, as not having the tool at all), and nothing is ever written down. Reads were unaffected: `list` and `forget` are called through the object.

  `offerMemories` detached `search` the same way, which breaks the same host on the RECALL path — and that one runs on every turn, so it breaks before anything is ever written. Both are bound now.

  Every provider in this repo's own specs is an object literal of arrow functions, which needs no receiver — which is exactly why it went unseen. The regression test is a provider written the way a host writes one, with both `search` and `write` reading its storage off `this`.

## 0.15.3

### Patch Changes

- [#131](https://github.com/DavideCarvalho/nestjs-agent/pull/131) [`df889d9`](https://github.com/DavideCarvalho/nestjs-agent/commit/df889d953f7d92ace46d22b1d33db2cdab88f7c2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A declined action reads as a decision, not as a malfunction

  When a person pressed "Not now" on an action tool, the loop handed the model a tool result whose error text was the single word `rejected`. That names no actor and is indistinguishable from a tool that threw, so the answer that followed diagnosed the refusal — "the key may not exist", "there may be permission restrictions", "the cache system may have rejected it for another reason" — and offered to retry the same action, asking the person to say no twice.

  The same word went out on the `tool-output-error` frame, so a client drew the refusal with the treatment a crash gets. And a reloaded thread was worse: the stored result mapped to `output-available`, which reads as a completed call, so after a refresh the action a person had refused was shown as one that had been carried out.

  - `ToolResult` gains `denied?: true`. It is set instead of a failure and read by everything that has to tell the two apart; `error` still carries what the model is told, because that is the channel a model reads an outcome on.
  - The model-facing text now says who decided, that nothing ran, and what not to do next — do not explain it as an error, do not guess at causes, do not retry or reach for another way to do the same thing. A reason given when declining is included.
  - New `tool-output-denied` stream frame, mapped by the React transport onto the SDK's `output-denied` tool part state.
  - `storedMessageToUiMessage` reloads a declined call as `output-denied`, including for threads written before the `denied` flag existed.

## 0.15.2

### Patch Changes

- [#129](https://github.com/DavideCarvalho/nestjs-agent/pull/129) [`648fef6`](https://github.com/DavideCarvalho/nestjs-agent/commit/648fef61c336022ffb126ac15ab325387c05c49a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A tool call's kind travels with the call, so the approval gate does not depend on which process replays the turn

  `claimToolCall` settles a call's kind inside `persist:toolcall` and journals it from there, which makes every replay agree. It does not make the first writer right: a dispatched turn resumes on whichever instance consumes the model step's result, and settling an approval resumes it on whichever instance took the decision — neither is chosen by role. An instance that registers no tool classes (it serves HTTP and replays run bodies) read `undefined` from its own registry, journaled `read` for an action tool, and auto-executed it. The executor's own guard then refused the dispatch, so the call surfaced as a failure rather than an unapproved side effect — but the approval card never appeared, intermittently, depending on which instance won the race.

  The kind is now stamped where the tool was OFFERED: inside the llm checkpoint, by the process that built the definition list the model chose from. A call can only exist because some process offered that tool, so that process is the one that certainly knows it. It rides the step result into the journal from there, and `claimToolCall` writes that value rather than asking its own registry.

  - `stampToolKinds(result, deps)` is exported from core for the dispatched `AgentRunSteps.llm` handler, on the same footing as `withAskTool`/`withSkillTool`/`withMemoryTool` — a step handler has to reach the same answer the loop would.
  - The inline branch stamps inside `llm:<i>`, so the kinds are journaled rather than re-derived on replay.
  - A call that arrives unstamped still falls back to the local registry, so a journal written before kinds travelled replays unchanged.

  No checkpoint name, position or count changes.

## 0.15.1

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.1 (#110)

## 0.15.0

### Minor Changes

- [#118](https://github.com/DavideCarvalho/nestjs-agent/pull/118) [`3061f77`](https://github.com/DavideCarvalho/nestjs-agent/commit/3061f77548d48a8aa88b02eca46b04d24848646a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `McpToolsService.refresh` only ever added. A tool an MCP server had stopped exporting stayed
  registered, stayed in the catalog the model is offered, and failed at the remote when called — a
  tool the model is told it has and cannot use.

  It now hands those names back. The distinction that makes that safe is between a server that could
  not be REACHED and one that answered with an empty list: the first says nothing about what it
  offers, so nothing is retired; the second is a real answer. Only names the server OWNS are given
  back, so a name it lost a collision for — to the application, or to a server configured earlier —
  is untouched.

  `ToolRegistry.unregister(name)` is new, and is what the importer hands a name back through. The
  registry cannot tell whether a caller owns a name, so it does not try: whoever registered a name is
  responsible for tracking that it did, and unregistering one it does not own would silently take a
  tool away from whoever does.

## 0.14.0

### Minor Changes

- [#102](https://github.com/DavideCarvalho/nestjs-agent/pull/102) [`d7f2cf2`](https://github.com/DavideCarvalho/nestjs-agent/commit/d7f2cf260ab0e87a012b21d681f805eb6758129a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A run now holds which of its optional prompt stages it had, so switching one on cannot move the
  positions of a turn already in flight.

  `memory:digest`, `retrieve` and `skills:catalog` are checkpoint positions that exist only where a
  host wired `memory`, `retrieval` or `skills`. Until now each was decided by reading module config at
  replay time. So a turn journaled before a deployment enabled memory — `persist:user`,
  `load:thread`, `run:started-at`, `persist:run:start`, `patch:agent:cancellation`, `llm:0`,
  `persist:toolcall:<id>`, parked on an action tool's approval — resumed into a body that asks for
  `memory:digest` at the position its history spent on `patch:agent:cancellation`. The approval a
  person was waiting on died with:

  ```
  non-determinism at <runId>#7: code expects "memory:digest" but history recorded
  "patch:agent:cancellation". The workflow changed under an in-flight run
  ```

  The three answers are now read from config ONCE, at a single marker's position, and journaled as
  `run:prompt-stages`. Every later replay reads them back, so the enabled set is a fact about the RUN
  rather than about the deployment replaying it — in both directions: enabling memory cannot insert a
  position into a parked run, and disabling it cannot take one away.

  **One marker, not one per stage.** Three separately configurable switches invite three markers, one
  guarding each stage's own position. That is wrong, and not marginally: a stage's position is already
  occupied on every deployment that has the stage switched on. A journal written with memory enabled
  holds `memory:digest` exactly where that marker would sit; `ctx.patched` rewinds there and answers
  `false`; the guard then skips a checkpoint the history holds and the run dies a few positions later
  with `code expects "stream:step-start:0" but history recorded "memory:digest"` — on every in-flight
  run of every host already using the feature, with no config change at all. `agent:dispatched-steps`
  can be guarded per-position only because its marker and the behaviour it guards shipped together, so
  no journal can hold the new shape without the marker. Memory, retrieval and skills have been
  shipping for releases. So the marker records a property of the BODY ("this run journals which stages
  it had") and the three independent answers ride in a checkpoint, where they can be stated separately
  without one boolean standing in for all of them.

  **`quota` shares the hole and is NOT fixed.** `quota:check` is the loop's first position, so the only
  marker position that precedes it is the loop's first — which, for a top-level run on a deployment
  that has not opted into `dispatchedSteps`, is the workflow's first, and that one is
  `agent:dispatched-steps`'s. Two different `patch:` markers at one position is the case `ctx.patched`
  refuses outright rather than rewinding, so a quota marker there would convert opting into
  `dispatchedSteps` under a parked run from a safe rewind into
  `code expects "patch:agent:dispatched-steps" but history recorded "patch:agent:quota"`. Enabling a
  quota store under a run in flight therefore still shifts its sequence. A test pins the first position
  as the dispatch marker's to spend, so the next reader meets the constraint rather than rediscovering
  it.

  `pricingStore` (`pricing:list`), `intake` (`intake:ask`/`intake:answers`), `inputProcessors`
  (`process:input:<step>`), `outputProcessors` (`process:output:<step>` and the follow-ups gate),
  `followUpsCount` (`followups:<step>` and its usage row) and `outputSchema` (`structured:*`) sit on the
  same footing and are likewise not covered. They all sit AFTER the marker, so they can join
  `run:prompt-stages` later: a field added for one of them reads back `undefined` on a run journaled
  before it, which means "fall back to config", leaving that run's exposure unchanged rather than
  inverted.

  **The marker cannot be retired.** Not while any run journaled by an older release can still resume —
  and a turn parked on a human's approval has no upper bound on how long that is. `agent:prompt-stages`
  answering `false` is the only thing that keeps such a run deciding its stages the way the body that
  wrote its journal did, so removing the guard and keeping the new branch would break exactly the runs
  the guard exists for. The same is true of `agent:dispatched-steps`, `agent:selected-history`,
  `agent:cancellation` and `agent:parallel-tools`: these markers are permanent fixtures, not a
  migration step with an end date.

  **What stays module config, deliberately.** The turn's tool list. Whether the model is offered `skill`
  or `remember` is uniform across a deployment and is re-derived on whichever worker serves a
  dispatched model call, and both handlers already answer a call they have no catalog or digest for as
  a tool failure. Only positions are journaled here.

  Costs one marker and one checkpoint per run. Nothing about a fresh run's behaviour changes: the
  stages it takes are the ones its config names, read one position earlier than before.

### Patch Changes

- [#104](https://github.com/DavideCarvalho/nestjs-agent/pull/104) [`31caa9e`](https://github.com/DavideCarvalho/nestjs-agent/commit/31caa9e48e9b8be948b54dd252057a01355f4924) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A delegation cycle names the hop that closed it.

  `AgentRunInput.delegationPath` is the chain that REACHED a run, so it stops short of the agent
  running now — a runner appends its own name only on the way into a child. The refusal read the path
  alone, which cost two things:

  - **The named chain dropped the running agent.** A real `alpha → beta → alpha` handoff was refused
    as `alpha → alpha`, an edge no deployment declares and nothing an operator can find in their
    configuration.
  - **An agent delegating to ITSELF from a top-level turn was not caught.** Nothing has reached such a
    run, so its path is empty and the only thing making the call a cycle is the agent's own name. The
    self-call spent a whole hop before anything noticed.

  This run's agent now joins the end of the ancestry, so both the count and the message see the hop
  being taken. Found by the AdonisJS sibling while porting this capability, which is what a reference
  implementation is for.

  The specs pinning this were passing against a `delegationPath` that contained the running agent —
  a shape neither runner produces. They now use what a runner actually writes, which is why they can
  fail.

## 0.13.0

### Minor Changes

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `RecentRunRow.parentRunId` — the delegation edge reaches the read-model.

  The run row records which turn delegated it, but the governance read-model did not carry it, so every
  surface built on `recentRuns` / `runsPage` / `runDetail` / `threadDetail` still saw a flat list of runs.
  `RecentRunRow` gains `parentRunId: string | null`, mapped by all three adapters — `null` for a turn
  nobody delegated, and for any run recorded before the column existed.

  That is what a console needs to draw a delegation tree and roll a child's cost up to the turn that asked
  for it. For a DETACHED child it is the only link there is: it outlives its parent's turn, so nothing in
  the transcript pairs them.

  `RecentRunRow.status` also stops documenting three terminals. `cancelled` is a fourth value these rows
  carry, and a consumer computing a failure rate has to be able to leave it out rather than fold it into
  `failed` — a user pressing Stop is not an error.

  **Upgrading.** No schema change and no behaviour change; an existing consumer that ignores the new field
  is unaffected. A consumer asserting exhaustively on a run row (`toEqual`) will see the added key.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A delegation cycle is now detected as a cycle, not guessed at from depth.

  The loop only ever received a delegation COUNT, so a count was all it could reason about. That
  conflates two different faults. A mutual handoff (A→B→A→B…) ran five agent turns before anything
  stopped it and then reported `delegation depth limit of 5 reached`, which leaves the reader to work
  out whether their chain was looping or merely long — the one question a count cannot answer. And a
  legitimate chain of six DISTINCT agents was refused for resembling a cycle it was not.

  The chain of agent names costs exactly what the counter cost to thread. `AgentRunInput.delegationPath`
  carries it, both runners append their own agent for each child they start, and the loop compares the
  delegation target against its own ancestry. A repeat IS the cycle:

      (delegation cycle: alpha → beta → alpha — alpha 2 times on one chain)

  `AgentLoopDeps.maxAgentAppearances` / `@Agent({ maxAgentAppearances })` defaults to **1**. It counts
  APPEARANCES, so `2` admits exactly one deliberate return to an earlier agent. The depth ceiling stays
  as the backstop for a chain that is long without repeating, and is reported only when nothing is
  circular.

  **Upgrading.** Nothing to configure. A runner that threads no chain — a custom one — reads an empty
  ancestry, finds no repeat, and falls back to the depth ceiling exactly as before. Both bundled
  runners thread it.

  **Behaviour that changes.** A chain that revisits an agent is now cut at the first repeat instead of
  at depth 5. If you depended on an agent being delegated to twice on one chain, set
  `maxAgentAppearances`. Note this is strictly earlier, not stricter in the end: such a chain was
  already being cut, just four agent runs later and under a message that named the wrong reason.

  Also: the `Required<AgentOptions>` gate added alongside the depth ceiling caught its own author
  forgetting to surface `maxAgentAppearances` on the decorator, within the hour. It only bites under
  `typecheck:specs`, which `@dudousxd/nestjs-agent` does not yet run.

  **Known limit, unchanged by this.** `@Agent({ handoff })` cannot express A↔B directly, because a
  class cannot name a class declared after it. Mutual edges arrive through circular imports between
  agent modules, which is the shape this guard is for.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Start a sub-agent and keep talking.

  A delegation was synchronous: an `agent`-kind tool mapped to a child run the parent **awaited**, so
  the conversation was held open for as long as the specialist took. For a specialist that takes
  minutes, that is the wrong shape — the user sits watching a spinner for work they never needed to
  watch.

  An edge can now be declared detached, and then it isn't:

  ```ts
  @Agent({
    name: 'ops-orchestrator',
    handoff: [
      WeatherAnalystAgent,                           // awaited  -> ask_weather_analyst
      { agent: DeepResearchAgent, detached: true },  // detached -> start_deep_research
    ],
  })
  ```

  The turn ends with a **receipt** (`{ detached: true, status: 'started', agent, runId, note }`) as the
  call's result instead of an answer, and the started run posts its answer into the same thread later,
  as its own message stamped with its own `runId` and `agentName` — so a client renders "the research
  agent finished" rather than the assistant's next reply. The `note` says the same thing in prose,
  because a tool result is the only vocabulary a model reliably acts on, and a model handed something
  shaped like a result will report one.

  **The author declares it, per edge — the model does not.** A model that can decide to detach can
  decide to detach the one thing the user is sitting there waiting for, and it has no way to know which
  that is. The same specialist can be both: `ask_<name>` and `start_<name>` are separate tools.

  **Determinism.** Whether a call detaches is settled inside its `persist:toolcall` checkpoint, beside
  the kind and target that already live there, and read back from the journal on every replay — never
  from a registry lookup in whichever process happens to be replaying. Flipping an edge therefore
  changes what new runs do and nothing about a run already in flight. The loop writes the SAME
  checkpoint names for both branches; only the runner's own positions differ (`ctx.startChild`'s
  `spawn:<id>` instead of the awaited child's suspend-and-join). A deployment that declares no detached
  edge writes byte-identical checkpoints, payloads included, and needs no patch marker.

  **Streaming and approvals.** A detached run owns its own sink and its `action` tools park on its own
  run, so its tokens and its approval card never land in a stream whose reader has already seen `done`,
  nor in whatever unrelated turn happens to be open next. Its approval goes to the pending-approvals
  inbox, which it reaches for free — the call is persisted `pending_approval` against the child's own
  `runId`, and that is what `runForToolCall` answers with. The run is subscribable on its own id.

  **Lifecycle.** It parks on an approval nobody gives, with no library-owned timeout — a deadline on a
  human decision is the host's policy — and stays visible and cancellable meanwhile. Cancelling the
  turn that started it takes it with it (the durable runtime cascades to children). Delivery is skipped
  when the thread was deleted. A run that dies or is stopped posts a message saying so and settles its
  delegation's row, because `started` is the one state a reader can neither wait on nor act on.

  **Observability.** Both the awaited and the detached child now record `parentRunId` on
  `AgentStore.recordRunStart` (optional on the SPI; a store that persists nothing for it loses the
  tree, not the run), so a delegation's cost can be rolled up to the turn that asked for it. The
  `aviary:agent:delegated` event carries `detached`.

  **The client.** `useAgentChat({ background: true })` exposes `background.runs` / `background.isWorking`
  / `background.refresh()`, and appends a delegate's answer to `messages` when it lands — no reload.
  Both halves come from one thread read, so a reload or a second tab sees what the tab that started it
  sees; the interval (`backgroundPollMs`, default 5000) exists only while something is outstanding.
  `storedThreadToUiMessages` also stops merging consecutive assistant rows from **different runs**,
  which it had to: a detached answer merged into the previous turn reads as the assistant having said
  both.

  **Breaking.** `delegateToolName(target)` now takes `delegateToolName({ target, detached })` — a
  detached edge needs its own name, since one agent can be both awaited and backgrounded by the same
  orchestrator and one tool name cannot carry both. `AgentDefinition.delegatesTo` is now
  `AgentDelegation[]` (`string | { agent, detached? }`); a bare name still means exactly what it did.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Make a finished turn read back as a finished turn.

  A standalone client built against the published surface found two things the unit tests could not,
  because both only appear once something reads a thread BACK.

  **A turn's tool results were never persisted onto its message.** The loop appended the assistant
  message at `persist:assistant:<i>` — before the tools ran — and then attached the results to an
  in-memory object nothing ever wrote. The outputs did reach the `agent_tool_call` table, and the
  MikroORM adapter hid the consequence by rebuilding `toolResults` from those rows on read; Drizzle and
  the in-memory store return the column as written. So on those two, every tool on a reopened thread
  sat at `state: 'input-available'` forever — a UI renders that as "Running", under an answer that had
  already quoted the tool's output.

  The fix is one write, not three reads. `AgentStore` gains a **required** `setMessageToolResults`, the
  loop calls it once with the turn's complete result list, and all three adapters return the same
  column. Making it optional would have reproduced the defect for any store that declined it, silently;
  a missing method should fail to compile. MikroORM now returns the message's own results and consults
  the tool-call rows only for a message that carries calls and none of its own, so what it returns for
  anything the loop writes is byte-for-byte what the other two return, rather than a second derivation
  that happens to agree.

  **Inject-mode retrieval and structured output never reached a client at all.** Both were recorded
  with `recordToolCall` — the tool-call table only. Neither was added to the message's `toolCalls`, and
  neither emitted a stream frame, so the passages behind a grounded answer were invisible to every
  client and a validated `outputSchema` value was unreachable except by reading the store directly.
  Both now ride the whole delivery path an ordinary tool call has: the assistant message's
  `toolCalls`/`toolResults`, the `agent_tool_call` row, and a live `tool-input-available` +
  `tool-output` frame pair. No new frame kind and no new message field — a client that renders tool
  calls renders both with no change, and `@dudousxd/nestjs-agent-react` folds the retrieval into its
  provenance block on the shape of its output rather than the tool's name.

  Docs claiming these already worked (`guides/rag.mdx`: "the same surface, so citations render
  identically"; `guides/structured-output.mdx`) are now true rather than aspirational.

  **No checkpoint moved.** Every value involved is settled by a checkpoint the turn already took, so
  the results write lives inside `stream:tool-outputs:<i>` and the two synthetic calls keep their
  existing `persist:retrieval:<messageId>` / `persist:structured:<messageId>` positions. A turn that
  configures nothing new records a byte-identical sequence, so no run in flight can be refused on
  resume, and none of this needed a `patched` marker.

  **Migrating a custom `AgentStore`:** add `setMessageToolResults(messageId, results)` — replace that
  message's `toolResults` with `results`. Adapters using the bundled schemas need no migration; the
  `tool_results` column already exists.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `SkillProvider` takes named parameters.

  `load(name, scope, ctx)` put two adjacent `string` arguments in a published signature. Transposed,
  that call compiles without a complaint, returns `null`, and the skill silently fails to load — the
  failure category this release has spent its time removing. `list(scopes, ctx)` follows for
  consistency and because an object parameter can gain a field later without a breaking change.

  ```ts
  list({ scopes, ctx }); // was: list(scopes, ctx)
  load({ name, scope, ctx }); // was: load(name, scope, ctx)
  ```

  `ListSkillsInput` and `LoadSkillInput` are exported. A single-argument method keeps its positional
  form — `body(ctx)` is unchanged, because wrapping one well-named argument buys no safety.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Skills: an authored procedure the model pulls in when a task calls for it.

  The instructions a deployment needs the agent to follow had two homes, and both were wrong for most
  of them. In the system prompt they are paid for on every turn, by every user, whether or not the work
  calls for them — and an agent with a per-base ingestion quirk, a work-order rule and a normalisation
  procedure is an agent whose prompt is mostly things the current question does not need. Hardcoded as
  a tool, the instructions are a deploy away from changing and the model has to guess from a name what
  the tool will tell it.

  A skill splits the two halves. The turn's system block carries a CATALOG — one line per skill: its
  name, the scope it came from, and what task it covers. The body is read on demand, through a built-in
  `skill` tool, and arrives as an ordinary tool result. So an instruction costs a prompt line until the
  turn that needs it, and costs nothing at all on the turns that do not.

  **A skill is not an agent.** An `@Agent` is who is answering — its model, its tools, its history
  ceiling, its output schema. A `@Skill` carries none of those: it is a name, a description, a scope
  and text, and any agent may load it. An instruction that should apply to every turn of a persona is
  still that persona's `systemPrompt` or a `@SystemPromptContributor()` — a skill is for the ones that
  should apply only when the work calls for them, which is the whole of what makes them cheap.

  **Scoping is an opaque token, resolved by the host.** A skill is published at a token —
  `actor:u1`, `tenant:base-7`, `global`, or a deployment's own `sector:logistics` — and which tokens
  apply to a turn is answered by a `ScopeResolver` returning them MOST SPECIFIC FIRST. Precedence falls
  out of that order, so a new axis (a sector, a squadron, a shift) is a resolver a host writes rather
  than an enum or a column in this library. `defaultScopeResolver` covers what an `Actor` alone can
  say — the actor's own scope, their tenant's, and the deployment's — so the common case wires no host
  code at all.

  **This library owns no skill table, and adds no column to either store adapter.** The rows are the
  host's, behind a `SkillProvider` with two calls: `list(scopes, ctx)` for the catalog, on every turn,
  and `load(name, scope, ctx)` for one body, only when the model asks. A consumer that needs an admin
  UI over "every skill for sector X" joins its own `Sector` entity against the token values in its own
  read model — without writing migrations into a schema this package's boot-time heal also edits.
  Skills that are authored rather than administered are `@Skill`-decorated providers, discovered at
  boot, with a flat `body` string or a `body(ctx)` method that gets DI.

  **Conflict is reported, not resolved silently.** The most specific scope wins, and the scopes it
  outranked are recorded on the entry's `shadows` — shown to the model in the catalog block and
  returned on the endpoint — so the agent can say "I followed your base's version, which differs from
  the org default" rather than quietly choosing.

  **`GET /agent/skills`** lists what THIS actor can reach right now, scope-resolved, as
  `{ name, description, scope, shadows? }[]` — the same list the model is offered, built by the same
  `offerSkills` call against the same provider and resolver, so a `/`-autocomplete can never offer a
  skill the agent has never heard of. Ownership posture mirrors `GET /agent/agents`: the actor comes
  from the resolver, and nothing a caller passes widens the answer.

  **Write authority.** There is no HTTP write surface: who administers `sector:logistics` is a fact
  this library does not have. What it ships is the rule, as a pure `skillWriteVerdict` a host calls
  from its own console — you may only write into a scope you are in; your own scope is yours; a wider
  one needs the host to say the human is elevated; and **nothing but a human may ever write above its
  own scope**, whatever elevation a host would grant. An agent that can write a `tenant:` skill is an
  agent whose prompt anyone in that tenant can edit by talking to it, and no amount of permission makes
  that a different shape.

  **Checkpoints.** One new position, `skills:catalog`, holding the WHOLE offer — the scopes the
  resolver returned and the entries that survived precedence — and reachable only through new config,
  so no in-flight run can land on it. A `skill` call spends a plain read tool's positions and adds no
  name of its own (`persist:toolcall:<id>`, `tool:<id>`, `persist:toolexec:<id>`). Both payloads are
  load-bearing rather than incidental: which instructions entered a turn's prompt is a decision about
  that turn, so it has to be readable from its journal. A replay re-reading the provider would compose
  a different prompt from a skill edited in between, on a transcript position the history already
  holds. `ToolKind` gains a fifth member, `'skill'`, carried by no `ToolSpec` — the tool is never
  registered, and its branch is settled inside the already-journaled `persist:toolcall` checkpoint, the
  same way `action` and `ask` are. Configure no skills and a turn's checkpoint sequence is
  byte-identical to one that never had the option.

  **Budget.** Five things now write the system block — the agent's base prompt, its
  `@SystemPromptContributor()` sections, memory, injected retrieval, and this catalog — assembled in
  that fixed order. Skills are deliberately the cheapest: the catalog is one line each, capped by `maxSkills`
  (default 20, widest scopes dropped first), and the bodies ride the TRANSCRIPT, where the
  `HistoryPolicy` ceiling already governs them. A new `aviary:agent:skills.resolved` diagnostics event
  reports how many were offered, how many the cap left out, and exactly how many characters the block
  added — so a turn whose input tokens jump can be attributed to a contributor by name rather than
  guessed at.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Show the structured-output pass the question and the answer, not the whole turn again.

  The formatting pass was called with `[...prompt.messages, { role: 'assistant', content: turn.text }]`
  — the entire selected transcript, tool outputs and all. It is one extra model call per turn, so
  declaring an `outputSchema` roughly **doubled** what a turn cost: measured with core's own
  `estimateMessageTokens`, a 30-turn thread with 8 KB tool outputs went from 64,826 tokens to 129,922
  (+100%); a 10-turn thread of small outputs from 2,106 to 4,482 (+113%). Prompt caching does not
  rescue it, because the pass swaps `system` for the structured-output instruction and the system
  block is the cache prefix.

  The pass is a translation of the answer, and its own instruction tells the model to use only what
  the conversation already contains. It is now given what a translation needs: the question, and the
  answer that survived the output gate. On a 10-turn thread with 8 KB outputs the extra pass falls
  from ~21,400 tokens to 10, and the turn's total from 42,798 to 21,428.

  The question comes off the **processed** prompt, not `AgentRunInput.userText`: the pass is a second
  route out of the model and has to stand behind the same `inputProcessors` chain the streamed turn
  did, so a question a processor masked cannot reappear in the clear here.

  `AgentLoopDeps.outputFromTranscript` (default off) restores the old behaviour for an agent whose
  answer genuinely cannot be restated from its own words — one that reports on rows a tool returned
  and names only their total in the prose.

  No checkpoint name or position changes: this is what is passed _inside_ the already-journaled
  `structured:<step>:<attempt>` step. The output chain still rules on each attempt before the schema
  does, and a chain that rewrote the text still gets its version re-parsed rather than the provider's.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - List staged attachments, and find the ones nothing points at any more.

  `stage()` creates media at upload time, before any message exists. A user who attached a file and
  then closed the tab left bytes in the host's object store with nothing referencing them — no
  message, no listing, no sweep, no way to even measure how much was there. In a product where an
  attachment may be a contract or a medical record, keeping it for ever by omission is the worse
  default.

  The two sides of the problem are held by different owners, so neither could answer alone, and both
  now have a method:

  - **The host owns the bytes.** `AttachmentStagingStore` gains optional
    **`list({ actor, stagedBefore?, limit? })` → `StagedAttachment[]`** — `mediaId`, `name`,
    `contentType`, `sizeBytes`, `createdAt`. Deliberately no `url`: a url is minted per turn by
    `resolve` so it can be short-lived, and a listing that returned one per row would undo that just
    to render a file list.
  - **The library owns the references.** `AgentStore` gains optional
    **`referencedMediaIds(actorRef, mediaIds)` → `string[]`**, the inverse query: of these ids, which
    a message that still exists carries. Implemented in `store-mikro-orm`, `store-drizzle` and
    `InMemoryAgentStore`.

  `AgentService.collectableAttachments(actor, { olderThan })` composes them into the candidate set for
  a sweep — inventory, minus references, minus anything too recent to be garbage. It returns
  candidates and **never deletes anything**: the bytes are the host's, and so is the decision.
  `AgentService.listAttachments(actor)` and `GET /agent/attachments` expose the inventory itself.

  **References are re-derived, never latched.** `truncateFrom` deletes messages — which is exactly
  what regenerating a turn does — so media that was referenced becomes unreferenced again. A flag set
  when a message is sent would never be unset by that delete and would pin the bytes for ever. Every
  call answers from the surviving message rows instead.

  **`olderThan` is required and has no default.** Freshly staged media is an upload in flight, not
  garbage. How long a composer may sit open with a file attached is the host's knowledge, and a
  library-chosen grace period would eventually delete a file someone was about to send. It is pushed
  down to `list` as `stagedBefore` _and_ re-applied to the result, so a store that ignores the hint
  cannot turn this into that bug silently.

  **Both halves must answer or the sweep refuses** (`501`). An unanswerable reference query means
  "cannot tell", and reading it as "nothing is referenced" would hand back every attachment the actor
  ever sent, marked safe to delete.

  **No schema change.** `referencedMediaIds` reads the `attachments` JSON column that has carried
  message attachments since they shipped, so there is nothing to migrate and nothing to backfill — an
  existing deployment gets correct answers on its existing rows the moment it upgrades. A normalized
  index table would have been faster to query and would have reported every attachment written before
  the backfill as unreferenced, which on a delete path is the one failure mode worth designing out.

  Both reads are per-actor without exception, and `GET /agent/attachments` has no `threadId` filter:
  a thread's attachments already ride on its messages in the thread payload, so a second ownership
  path would be new risk for information the client already has. Collection is not an HTTP route at
  all — it needs a host-chosen threshold and ends in deleting files, so it stays an in-process call.

  `@dudousxd/nestjs-agent-testing` also gains `InMemoryAttachmentStagingStore`, a complete staging
  store (including the per-actor checks) for testing a sweep end to end.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Constrain a turn's answer to a schema.

  Every answer this library produced was free text, so the only way to get a typed value back out of a
  turn was to declare a TOOL whose whole job was to receive it — which is how the main consumer ended
  up with a `renderResult` tool that renders nothing and exists purely to smuggle structure past the
  prose.

  `@Agent({ outputSchema })` takes any [Standard Schema](https://standardschema.dev) (Zod, Valibot,
  ArkType). The validated value comes back as `object` on the run's result, typed when the loop is
  called directly (`runAgentLoop<T>`), and is recorded on the assistant message as a synthetic
  `structured_output` tool call — the device inject-mode retrieval already uses, so it reaches every
  thread reader and the UI's existing tool-output rendering without a store gaining a column. It is
  declared on the agent rather than per request because a schema is a live object and `AgentRunInput`
  crosses a JSON boundary on its way into a durable workflow.

  **How it composes with tool calling: as a separate formatting pass, always.** The turn runs its
  model→tools iteration exactly as it would without a schema; once a step comes back with no tool
  calls, one extra non-streamed call (`structured:<step>:<n>`, `tools: []`, `outputSchema` set)
  restates that answer as the schema. Most providers cannot serve a response format and a tool set in
  the same request. Skipping the pass for an agent that happens to have no tools would be cheaper and
  is deliberately not done: that decision would read the tool registry of whichever process is
  replaying, which is how a resumed run ends up asking for a checkpoint position its history has no
  room for. So the pass is unconditional, and it costs one model call per turn, billed as its own
  `structured_output` usage row.

  The pass restates the answer that survived the output gate, never the model's raw reply, and is told
  to use only what the conversation already contains — the structured value is a translation of the
  answer, not a second route out of the model.

  **An answer that fails the schema is a defined outcome.** Up to `outputRepairAttempts` further calls
  (default 1) re-ask with the previous attempt's validation issues attached; after that the run fails
  with a `StructuredOutputError` carrying the issues, the text that failed them, and the attempt count,
  under its own `structured_output_invalid` stream error code. Bounded because a model that cannot
  satisfy a schema usually cannot satisfy it on the fourth try either, and every attempt is billed. Set
  `outputRepairAttempts: 0` to fail on the first invalid reply.

  `ModelTurnArgs` gains `outputSchema` and `ModelTurnResult` gains `object`. The AI SDK adapter maps
  the schema onto `streamText`'s `output: Output.object(...)` so the provider constrains generation,
  and passes its parsed value back — but the loop validates it regardless. "The provider says it
  matched" is not the same claim as "it matches", and a provider that ignored the schema has to fail
  where the failure is repairable rather than downstream. An adapter that cannot constrain generation
  at all still works: the loop reads the JSON out of the reply text, fences and lead-in prose included.

  `UsagePurpose` gains `'structured_output'`. Both shipped stores persist `purpose` as text, so no
  schema change is needed. A consumer who declares no `outputSchema` sees no new checkpoint, no extra
  call, and no change to the loop's checkpoint sequence.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Let an agent ask the user a structured question, and wait.

  The only way a run could pause for a human was `awaitApproval` — a yes/no about a tool call already
  proposed, mid-work. The other direction was missing entirely: collecting the SCOPE, before the work,
  while changing course is still cheap. Two surfaces now do it, and they were built to be
  indistinguishable downstream.

  **A configured intake.** `@Agent({ intake: { questions, preamble?, when? } })` declares the questions;
  the turn passes through them before its first model call. Because they are authored, the intake costs
  **no model call** and writes no usage row — and `questions.length` is known before the form appears,
  which is the only honest way a client can render "Question 1 of 3" rather than discovering a fourth
  halfway through. `when: 'thread-start'` (the default) asks once per thread; `'every-turn'` asks before
  each one.

  **A model-callable `ask`.** `forRoot({ ask: true })` (or `@Agent({ ask })`) offers the model a built-in
  `ask` tool for the case an intake cannot anticipate. Its input schema _requires_ a pre-picked
  `defaults` on every question: "I have pre-picked what I would choose, so confirming is enough" is the
  claim the surface rests on, and a schema is the only place to make it mandatory rather than
  aspirational. A malformed question set comes back as an ordinary tool failure carrying the validation
  issues, so the model fixes its own mistake instead of failing the run or parking a person.

  **One shape, one resume path.** Both write a single pending tool-call row named `ask`
  (`toolType: 'action'`, `status: 'pending_approval'`, so it surfaces in the existing approvals inbox),
  both emit the same new `elicitation` stream frame followed by the ordinary `tool-output` frame, and
  both park on the same `tool:<runId>:<callId>` durable signal a HITL approval already waits on. New
  `POST /agent/tool-call/answer` and `/skip` mirror `approve`/`reject`, with the same ownership check.
  `AgentLoopHooks` gains an optional `awaitAnswers`; a host that only implemented `awaitApproval` still
  completes an elicitation, reading approve as "confirmed the pre-picked answers" and reject as "skipped".

  **An omitted question takes its own default**, resolved server-side against the request the run
  already holds rather than in the client — so "just pressed enter" and "picked exactly the defaults"
  persist identically, and a client that never rendered the defaults cannot submit a blank. The settled
  row records `defaulted: string[]` so an auditor can still see which questions a human touched.
  **A skip is not a confirmation:** it lands on the same values, and persists as `rejected` rather than
  `executed`, because proceeding on an assumption the user declined to confirm is a different fact from
  proceeding on one they chose. Nobody answering parks the run indefinitely, exactly as an approval
  does — there is no intake timeout, because a timeout that applied the defaults would manufacture
  consent from silence.

  `ToolKind` gains a fourth member, `'ask'`. No `ToolSpec` carries it: `ask` is never registered, has no
  handler, and is offered to the model straight from module config — so the branch that decides whether
  a call parks on a human can never be settled by a process-local registry lookup. As with the other
  kinds, the value is resolved INSIDE the already-journaled `persist:toolcall:<callId>` checkpoint and
  read back from there on every replay.

  **Checkpoints.** An intake spends one position for its verdict (`intake:ask`) plus two more on the
  turns it asks; an `ask` reuses the approval path's own names and adds one (`stream:elicitation:<id>`).
  The intake's verdict is RETURNED from `intake:ask` rather than recomputed, because by the time a
  resume replays the turn the first attempt has already appended the intake's own assistant message to
  the thread — recomputing "has this thread been asked?" would answer no on the way in and yes on the way
  back, and land `stream:step-start:0` where the history holds `signal:tool:`. No `patched` marker is
  spent for either surface: an intake is reachable only through new config and an `ask` only through a
  journaled kind no existing run recorded, so no in-flight run can land on any of these positions.
  Declare neither and a turn's checkpoint sequence is byte-identical.

  `AgentStore.runForToolCall` now answers from the tool call's OWN `runId`, falling back to the thread's
  `activeStreamId` only for rows written before calls carried one. Keying off the active stream assumed
  a thread holds exactly one live run; it is about to hold more, and then the answer would reach a run
  waiting on nothing. Fixed in all three shipped adapters.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Stop taking attachment URLs, live-stream access and human replies from the request body.

  Four fixes from a security review of the HTTP surface. The first two are **breaking** — deliberately,
  because the compatible version of either is "keep trusting the client".

  **1. `POST /agent/chat` no longer accepts a url (SSRF).** `attachments` was typed
  `MessageAttachment[]` and passed through verbatim, so the caller chose the url the model provider
  fetches at turn time. Any authenticated user of an app on this library could make the server fetch
  `http://169.254.169.254/latest/meta-data/iam/security-credentials/` — or any internal address it can
  reach — and read the response back out of the model's answer. It also bypassed the upload route's
  content-type allowlist and size cap, being a different route.

  A chat turn may now only name a `mediaId`; every other field sent with it is discarded.
  `AttachmentStagingStore` gains **`resolve({ mediaId, actor })`**, which returns the
  `MessageAttachment` to send or `null` when the id is unknown _or_ is not that actor's (the two are
  indistinguishable on purpose, so the endpoint can't be used to probe media ids). The url the model
  fetches now only ever comes from the host's own store, and is resolved per turn — which also fixes
  the stale-presigned-url problem a durable run that replayed past a url's TTL used to have.

  _You are exposed if_ your app sends `attachments` on a chat turn. _To upgrade:_ implement `resolve`
  on your `AttachmentStagingStore` (TypeScript will tell you — it is a required method) and make sure
  it checks ownership; it is the ONLY thing standing between a caller and an arbitrary server-side
  fetch. Clients need no change as long as each attachment carries its `mediaId` — which the object
  returned by `POST /agent/attachments` and `AgentClient.uploadAttachment` already does. **With no
  `AGENT_ATTACHMENT_STAGING` bound there is no way to tell an actor's own media from anyone else's, so
  a turn carrying attachments is refused with `501` rather than trusted.** A text-only turn is
  unaffected. A turn may name at most 10 attachments.

  **2. `GET /agent/chat/:runId/stream` is ownership-scoped.** It resolved no actor and checked
  nothing: anyone past the module's own guards holding a `runId` read another actor's live turn — the
  answer, tool arguments, tool results, and the RAG passages and structured output that ride as
  synthetic tool calls. A `runId` is a UUID, but it is handed out in the `X-Agent-Run-Id` header, the
  SSE `meta` frame, Telescope, the durable dashboard and the logs. It now resolves the actor and
  checks the run the way `POST /agent/chat/:runId/cancel` already did: `403` for another actor's run,
  `404` for a run nobody is streaming. **A run that has already finished is now a `404` instead of a
  buffer replay** — ownership is derived from the thread's active stream, which the runner clears as
  the run ends. `AgentService.subscribeAs(actor, runId)` is the gated call; `subscribe(runId)` stays
  ungated for in-process callers that are authorized upstream, the same split
  `approve` / `signalToolCall` already uses.

  **3. `POST /agent/tool-call/*` validates its body.** `answers` was typed `Record<string, string[]>`
  and checked nowhere, so `{"answers":{"q1":"oops"}}` reached the elicitation resolver and threw on
  `.filter` of a string. The signal payload is journaled, so _every replay reproduced the crash_ — one
  malformed request killed a run permanently and burned its durable retries. Shape and size are now
  checked before anything is signalled (at most 100 questions, 100 values each, 4096 characters per
  value), as is `reject`'s `reason` (a string, at most 4096 characters — it reaches the model as a
  tool result) and every route's `toolCallId`. Well-formed requests, including an empty `answers`,
  behave exactly as before.

  **4. `POST /agent/attachments` bounds the upload before buffering it.** `FileInterceptor` ran with
  no `limits`, so the entire body was read into memory and only then measured against
  `attachments.maxBytes` — one request could OOM the pod. Multer now aborts mid-stream at
  `HARD_MAX_ATTACHMENT_BYTES` (32 MiB), with the configured cap still applying as the second
  gate. `attachments.maxBytes` narrows that ceiling and cannot raise it: a host that set it above 32
  MiB now gets `413` at the ceiling.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add a `HistoryPolicy` seam so a turn no longer carries the entire thread.

  The loop mapped every message `getThread` returned into the model's messages, with no window, no
  budget and no summarization. A long-lived thread therefore grew until the provider rejected the
  request outright, and every turn before that one paid for the whole transcript — the lib priced that
  spend and enforced a quota against it, but nothing bounded what generated it.

  `AgentModule.forRoot({ history: { maxMessages, maxTokens } })` keeps the newest messages that fit,
  and `@Agent({ history })` lets one persona set a tighter ceiling than the module's. Adding
  `summarize: true` folds what the window left out into a leading `system` summary, produced by one
  extra model call and recorded as a `history_summary` usage row so bounding context cost cannot
  itself become spend nothing accounts for. `historyPolicy` takes a `HistoryPolicy` of your own for a
  window the built-in cannot express; `windowHistory`, `summarizeWithModel` and `estimateMessageTokens`
  are exported for composing one.

  Nothing changes for a consumer who configures none of this: the turn still carries the whole thread,
  and the loop's checkpoint names and positions are byte-identical, so a run already in flight keeps
  replaying. Selection is deliberately a pure function called OUTSIDE any checkpoint — that is what
  lets a policy exist without moving a position — and summarization, which calls a model, runs inside a
  `history:summarize` checkpoint so a resumed run reads back the summary the suspended attempt
  produced rather than prompting with a different one.

  `UsagePurpose` gains `'history_summary'`. Both shipped stores persist `purpose` as text, so no
  schema change is needed; widen your own store's column if it constrains the value.

  Detect durable control-flow signals in core instead of relying on the host to.

  `AgentLoopHooks.isControlFlowError` is optional, so a host that omitted it had every durable suspend
  swallowed by the tool try/catch and written to the journal as a tool failure — a run that should have
  resumed on approval instead came back as a failed call, and the replay it left behind could not line
  up. The loop and `invokeWithTransientRetry` now recognize the `Symbol.for('aviary:durable:control-flow')`
  marker the durable runtimes stamp on their signals, checked as a property so it works across the two
  packages that raise them and across duplicate module copies. Core gains no dependency on either
  durable package. The hook remains, as an override for a runner whose signals carry no marker.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Add input and output processors — a seam on each side of the model call.

  `PromptContributor` could append to the system prompt and nothing at all could look at the answer.
  For an application that runs generated SQL over sensitive data that is a gap in the controls, not a
  missing convenience: the one place where the model's output can still be stopped is between the
  provider and the reader, and there was no such place.

  `AgentModule.forRoot({ inputProcessors, outputProcessors })` (or `AgentLoopDeps` directly) adds both.
  An `InputProcessor` rewrites `{ system, messages }` before every model call of a turn — every call,
  not once per run, because the transcript grows between steps and a redactor that only saw the opening
  prompt would wave through whatever a tool result carried back. An `OutputProcessor` sees each step's
  answer and returns `pass`, `replace` (a redaction is a replacement), or `reject`, which ends the run
  with an `OutputRejectedError` and an `output_rejected` stream error rather than an answer. Processors
  are module-wide and apply to every agent: a control one persona can opt out of is not a control.

  **They are not a second `HistoryPolicy`.** Selection — which of the thread's messages ride into the
  turn — stays with `history`/`historyPolicy`, which is pure and runs outside any checkpoint.
  Processors transform what selection produced, and run inside one, so they may call a model. The
  loop's canonical transcript is untouched by them: a redaction is what leaves the process, never the
  thread's own memory of what was said.

  **Registering an output processor turns off live token streaming for the turn, and that is the
  honest trade.** A gate that must read the whole answer cannot run after the answer has already
  reached the reader. So the turn's model call writes to a buffer instead of the sink, and the loop
  releases it — as one `text` frame — only once the chain has passed. The subscriber still gets step
  boundaries and the turn's tool-call frames live; what it loses is token-by-token text, plus any
  frame the gate cannot classify (a provider writing bare bytes rather than the `AgentStreamEvent`
  vocabulary gets its text reconstructed from the gated answer, because forwarding bytes it cannot
  read would not be a gate). Configure no output processor and the turn streams exactly as it always
  did.

  The buffer rides the `llm:<step>` CHECKPOINT rather than a local variable, and the release happens
  inside the same `process:output:<step>` checkpoint that carries the verdict. Both matter under
  durable replay: a run that suspends between the model call and the gate resumes in a process that
  never saw the model's stream, and a release outside the verdict's checkpoint would flush the same
  answer again on every replay. Under `dispatchedSteps: true` — the production default — the model
  runs on another worker entirely, so `LlmStepEnvelope` carries a `bufferOutput` flag and
  `AgentRunSteps.llm` hands the held frames back on its result. Without that, the gate would have been
  bypassed on precisely the deployment that needs it.

  A processor that throws surfaces as `ProcessorFailedError` naming the phase and the processor, so it
  can never be read as the model call failing. A refused turn still records its `chat` usage row before
  it fails: those tokens were genuinely spent, and a gate that hid its own cost could burn a budget
  invisibly.

  Nothing changes for a consumer who registers neither: the loop's checkpoint names and positions are
  byte-identical, so a run already in flight keeps replaying.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Record which run wrote each message.

  `AppendMessageInput`/`StoredMessage` gain an optional `runId`, persisted by all three store adapters,
  and the loop stamps it on the user message and on every assistant message. Until now nothing tied a
  message to a turn, so a reader could only compare timestamps against the run's `startedAt` — and a
  regenerate breaks that comparison: it truncates the replaced answer and re-answers the surviving user
  message without appending a new one, leaving one prompt followed by the newest answer. Walking
  forward by time then hands the older run the replacement's text.

  `GovernanceRunSampleSource` (`-evals`) now attributes on the stamp. A transcript carrying no stamp at
  all is treated as legacy and still resolved by time; a stamped transcript holding nothing for a run
  reads as empty for that run rather than borrowing a neighbour's answer. A regenerated run may still
  borrow the prompt it re-answered — that message genuinely is its input — but never an answer.

  The MikroORM adapter adds the column on its next boot through the schema heal it already runs. The
  Drizzle adapter's `ensureAgentSchema` was `CREATE TABLE IF NOT EXISTS` only, inert against an
  existing table, so it gains an additive-column pass that adds `run_id` where the table predates it.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Make `cancel` cancel.

  `POST /agent/chat/:runId/cancel` answered `{ aborted: true }` and the run carried on to completion,
  tool calls included. The durable runner's `cancel` was `await Promise.resolve()`; the inline one only
  ended the sink, so the stream went quiet while the loop kept spending. A Stop control now ships in
  the React package on top of that, which turns a missing feature into a button that says "Stopping…"
  and stops nothing — worse than not having it.

  **The loop observes a cancel and unwinds.** `AgentLoopHooks.cancelled()` is asked at the points where
  stopping is safe and cheap — between steps, before the next model call, and before a turn's tool
  calls are dispatched — and a set flag throws `RunCancelledError`, which unwinds through the same path
  a durable suspend already uses.

  **A tool already executing is not interrupted, and that is the design rather than a gap.** There is
  no un-executing a side effect, and abandoning a dispatched step mid-flight would leave the journal
  holding a dispatch whose result never lands. A tool that has started runs to completion and is
  recorded exactly as it would have been; the cancel is taken at the next point. So a cancel landing
  mid-tool costs that one tool, and nothing after it.

  **The observation is journaled, because the loop body is replayed.** `hooks.cancelled()` is only ever
  called from inside a `hooks.step` checkpoint, so the first process to reach a position writes the
  answer there and every replay reads it back. A cancel arriving between two replays is therefore seen
  at the first position the history does not yet hold, and cannot change the branch a replayed position
  already took. The positions themselves sit behind `hooks.patched('agent:cancellation')`, so a run in
  flight when this ships keeps replaying against the sequence it recorded; a runner that wires no hook
  adds no checkpoint at all.

  **A cancelled run is distinguishable from a failed one and from a completed one.** `RecordRunEndInput.status`
  gains `'cancelled'` — a third terminal, with no `errorCode`/`errorMessage`, so a consumer's failure
  rate can leave a user pressing Stop out of it. On the wire, `AgentStreamEvent` gains `{ kind: 'cancelled' }`,
  written as the stream's last frame before a normal `end()` — never a `fail()`, so a client that
  retries a failed stream does not retry a deliberate stop, and a reader can tell a truncated answer
  from a complete one. `agentFailureCode` answers `'cancelled'` rather than `'run_failed'`.

  **Per runner.** The inline runner holds the request in-process and additionally REJECTS any wait
  parked on a human, so a turn sitting on an approval stops immediately instead of waiting forever. The
  durable runner calls the runtime's own cancel in its compensating form through `RUN_GATEWAY` (bound
  under both durable topologies, unlike `WorkflowEngine`): that moves the run to `cancelling` — which is
  what the workflow's cancel observation reads — and re-drives it, so an in-process turn unwinds at its
  next safe point, child runs cascade, and a turn parked on `waitForSignal` still settles `cancelled`.
  That last case is the one thing no in-body observation can reach: it is suspended inside a checkpoint
  its journal already holds, so nothing new is ever evaluated there.

  The runner settles the run row and the subscriber's stream (both keyed by run id alone); the run body
  releases the thread's `activeStreamId`, because only it knows which thread the run was streaming.

  Unknown stream frames are already ignored by the bundled transport, so a client that has not learned
  `cancelled` sees the `end()` it always saw.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Let an output processor declare that it can gate a prefix, so the turn keeps streaming.

  Registering any output processor turned off live token streaming for every agent. That is the right
  answer for a moderation pass that has to read the whole answer, and much too expensive for a regex
  redactor that does not: on a live demo the same turn went from 66 streamed text frames to 1. The
  module-wide SCOPE stays — a control a persona can opt out of is not a control — but the streaming
  cost was welded to it, and now it is proportional to what the processor actually needs.

  ```ts
  const redactEmails: OutputProcessor = {
    name: "redact-emails",
    incremental: { lookbackChars: 320 },
    process: (answer) => ({
      action: "replace",
      text: answer.text.replace(EMAIL, "[email]"),
    }),
  };
  ```

  **Undeclared still means whole-answer**, i.e. exactly today's behaviour, and a chain is incremental
  only when EVERY member declares it. An author who wrote `process` against the complete text is never
  downgraded because a neighbour opted in.

  Declaring `incremental` is a promise about every prefix of the answer. The chain sees the growing
  PREFIX rather than each new chunk, so it always gets well-formed text and "stable under chunking"
  becomes a claim about prefixes: outside the last `lookbackChars` characters of its own output, a
  `replace` never changes as the prefix grows. `lookbackChars` is per-processor (default 64) and the
  gate uses the widest in the chain — an author who matches longer patterns says so, instead of a
  library constant silently truncating one. A rejection promises to be decidable from a prefix; one
  that only emerges from the whole answer still fails the run, but the reader has already seen text.
  That is the cost of opting in, and it is documented rather than hidden.

  **The whole-answer pass stays authoritative** for both the stream and the store — the incremental
  release only emits its prefix early. The gate then asserts the settled answer `startsWith` what was
  already released and raises `ProcessorFailedError` if not, so stream/store agreement is structural
  rather than assumed, and a window too short for a pattern fails loudly instead of streaming the text
  it was supposed to redact.

  Determinism is unchanged. `process:output:<step>` keeps its name and position in all three modes, so
  switching a declaration never moves a checkpoint. The released prefix rides the `llm:<step>`
  checkpoint as `releasedText`, and the gate step reads WHICH release it still owes from that journaled
  value rather than from the chain configured on whichever process resumed the run — so a run that
  suspended under an incremental chain cannot flush the answer twice under a re-declared one. A refusal
  reached from a prefix rides the same checkpoint as `gateRejection` and is raised only after
  `persist:usage:<step>` and `quota:bump:<step>`: those tokens were spent, and a gate that hid its own
  cost would let a mis-tuned chain burn a budget invisibly.

  `hooks.dispatchLlm` (`dispatchedSteps: true`, the production default) falls back to full buffering.
  The handler streams into a worker-side sink the loop cannot interpose on, so there is no prefix to
  release; the envelope still asks for `bufferOutput` and the turn is held whole.

  New in `-core`: `OutputProcessor.incremental`, `IncrementalGating`,
  `DEFAULT_INCREMENTAL_LOOKBACK_CHARS`, `OutputGateMode`, `resolveOutputGateMode`,
  `resolveGateLookback`, `createIncrementalGate`, `gateTail`, and
  `BufferedModelTurnResult.releasedText` / `.gateRejection`. Register nothing, or nothing declared, and
  the emitted stream and the journal are byte-identical to before.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Put the structured pass and the follow-ups through the output gate.

  Output processors are presented as the place a model's output can still be stopped, and a reader
  reasonably assumes the gate covers everything a model wrote. It covered the streamed answer only.
  Three model-generated values never entered `runOutputProcessors`, and one of them is a real hole: the
  `outputSchema` formatting pass restates the finished answer into a schema via its own `runTurn` into
  a discard sink, and its validated object is persisted on the assistant message and pushed to the
  client as a `tool-output` frame. A model can restate anything the chain held back into a field, and
  it went out ungated.

  **The structured pass is now gated, before validation.** The chain runs over each attempt's restated
  text at `process:output:structured:<step>:<attempt>`, and what the schema validates — and what is
  persisted and streamed — is the gated version. Where the chain rewrote the text, a provider-reported
  parsed `object` is discarded and the gated text re-parsed: that object describes the answer the gate
  just changed, and trusting it would hand the reader exactly what was removed. A rejection fails the
  run with `OutputRejectedError`, as on the prose.

  **Each follow-up suggestion is now gated**, one at a time, at `process:output:followups:<step>` — so a
  refusal is confined to the one that earned it and a `replace` cannot smear across a neighbour. A
  refused suggestion is **dropped**, not a failed run: follow-ups are generated after the turn's answer
  has already cleared the same chain, and retracting a cleared answer because a question nobody asked
  for was refused would make a run's outcome depend on a by-product. Dropping removes it just as
  completely, which is what the refusal was for. `gateFollowUps` is exported.

  **The folded history summary is deliberately NOT gated, and this documents why.** It never reaches a
  reader — it re-enters the next prompt as a leading `system` message, which makes it input, and the
  input seam already owns it: `inputProcessors` see the summary on every step of every turn that
  carries one, because it is part of `prompt.messages`. Running answer-shaped controls over prompt text
  would apply a contract the processor's author never agreed to, and the seam that does apply is
  already there.

  **Neither new pass is streamed**, so an `incremental` declaration buys nothing on them — there is no
  prefix to release, and both always run the whole-answer pass whatever the chain declared. Both
  checkpoints are reachable only when an output chain is registered _and_ the feature they gate is
  configured, and each sits immediately after the usage row for the call it rules on, so a refusal can
  never hide the tokens it already spent.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Journal the messages a turn sends, not the thread the store returned.

  `load:thread` checkpointed the whole `ThreadDetail` — every message row, its id and timestamp, and
  every tool output the thread ever recorded. `hooks.step` checkpoints its OUTPUT, so that object was
  written to a JSON column, re-read by the engine on every workflow execution of the run, and
  re-parsed by every process that resumed it. Measured on a 20-turn thread with 8 KB tool outputs:
  **176 KB of a 185 KB journal, 95% of everything the turn wrote down** — and a configured
  `historyPolicy` did nothing about it, because selection ran after the checkpoint. The ceiling the
  model's prompt respected was not a ceiling on the journal.

  `HistoryPolicy.select` now runs **inside** `load:thread`, and the checkpoint holds the selection:
  the messages the turn will send, the title, whether the thread already had an assistant message,
  and — only where a summarizer is configured to fold them in — the messages the ceiling dropped. On
  the same thread with `history: { maxMessages: 10 }`, `load:thread` goes from 175,829 to 42,925
  bytes and the whole journal from 184,818 to 51,914 (a 4-tool turn: 209,742 → 76,838). With no
  policy configured the payload still sheds the store's own bookkeeping: 15,989 → 12,424 bytes on a
  20-turn thread of small tool outputs.

  `select` is still contractually pure and still costs no checkpoint position of its own. What it
  costs is the payload, which is why the change is guarded.

  **Replay.** `load:thread` keeps its name and its position, but a checkpoint's payload is a wire
  contract with every run in flight just as its name is: a run recorded under the old shape carries no
  record of the split, so a resume that read it as the new shape would skip the `history:summarize`
  position its history has already spent. The loop therefore asks `ctx.patched('agent:selected-history')`
  and keeps the whole-thread load for a run that answers `false` — the marker is position-transparent
  for such a run, so it replays exactly the sequence it recorded. A runner that wires no `patched`
  hook (an inline one, which records nothing) takes the new shape and spends no position at all.

  A marker rather than tolerating both payload shapes, because the two cannot be told apart where it
  matters: both carry `messages` and a `title`, and an empty thread serializes to something either
  release could have written. The marker is a fact the journal holds, at a position the runtime hands
  back; the bytes are a guess.

  This does not fix the underlying read. `AgentStore.getThread` still returns the entire transcript,
  unprojected and unlimited — the loop just stops writing it down again.

  `AgentLoopHooks.patched` is unchanged and still optional.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The delegation nesting ceiling belongs to the host.

  `MAX_DELEGATION_DEPTH = 5` was a constant nobody could change, sitting next to a `maxSteps` that
  has always been `deps.maxSteps ?? 8`. It is now `AgentLoopDeps.maxDelegationDepth`, surfaced as
  `@Agent({ maxDelegationDepth })` and defaulting to the same 5. The refusal message reports the
  ceiling that actually applied rather than the default.

  **What this is not.** It does not cap FAN-OUT — how many agents a turn delegates to has always been
  the model's decision, one tool call per target agent, and nothing in the library limits it. What the
  ceiling bounds is a chain the model cannot see: in a `delegatesTo` cycle (A→B→A) every agent is
  making one reasonable call, and the recursion is a property of the wiring, not of any decision. That
  is why it stays a guard and not a removable knob — but why the number should be yours.

  Also gated: `@Agent` options are copied into the registered `AgentDefinition` by one hand-written
  spread per field, so an option added to the decorator and forgotten there was accepted and discarded
  with nothing to fail. A new spec builds an agent from a fixture typed `Required<AgentOptions>` and
  asserts all thirteen reach the definition — it stops compiling when an option is added, which is
  earlier than any assertion could catch it.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The loop asks for the window, instead of taking the transcript.

  Both SQL stores could already hand a turn the messages it was about to send. Nothing asked them to:
  `runAgentLoop` loaded every thread with `getThread`, which materializes the whole transcript — every
  message row, every attachment, every tool output the thread ever recorded — to build a prompt bounded
  to its last few messages. Measured on a 50-turn thread whose turns each ran a 50 KB tool: **2.6 MB per
  load, 99% of it tool output**, paid on every turn and again on every replay. The same thread read
  through a four-message window is 103 KB.

  `ThreadTurnReader` is now a core SPI seam, and `load:thread` probes the store for it:

  ```ts
  interface ThreadTurnReader {
    loadThreadForTurn(query: {
      threadId: string;
      messageLimit?: number;
    }): Promise<ThreadTurnPage | null>;
  }
  ```

  Probed STRUCTURALLY, not declared on `AgentStore`, the same seam `defaultAgentForThread` uses. A store
  that does not implement it keeps working through the full read — no config change, no deprecation
  warning, nothing to do. Both SQL adapters now implement the core interface rather than re-declaring
  its shape, so the adapter and the seam the loop probes for cannot drift apart.

  **Which row bound the store is given.** `HistoryPolicy` gains an optional `maxMessages`: the most
  messages `select` can ever keep. Declaring it is a promise about `select` — that it keeps at most that
  many, and that they are the NEWEST ones — so a window that size is indistinguishable to it from the
  full transcript. `windowHistory({ maxMessages })` declares it; two cases deliberately do not, and read
  everything:

  - **A policy that summarizes.** `summarize` is handed what `select` DROPPED, and a read bounded to what
    `select` keeps drops nothing. The turn would fold an empty summary into a prompt that is missing the
    messages it stands in for, with no error anywhere.
  - **A ceiling expressed only in tokens.** No row count follows from a token budget — one message can be
    four tokens or forty thousand. Naming one too low reads fewer rows than `select` would have kept,
    which changes the prompt; leaving it out only costs the read. A policy that wants its bound to reach
    the database states `maxMessages` alongside `maxTokens`.

  **Determinism.** This changes how the data is FETCHED, not what is journaled. `load:thread` keeps its
  name, its position and its payload: both reads produce the same messages, the same title and the same
  `hasAssistantMessage`, so the recorded string is byte-identical and a resume reads it back without
  calling the store at all. No new checkpoint, and no patch marker — `agent:selected-history` is
  untouched, and the pre-marker `loadWholeThread` path still calls `getThread` exactly as it did. A spec
  pins both halves: the two read paths agree byte for byte, and the payload's KEYS are named, so a field
  added to what the checkpoint records fails rather than silently stranding runs in flight.

  `hasAssistantMessage` comes from the page's own whole-thread flag, never from its messages. It decides
  a `thread-start` intake, and a window that happens to hold only the user's last questions belongs to a
  conversation that has still been answered — derived from the page, such a thread re-introduces itself
  every turn.

  **Upgrading.** Nothing to run, and nothing to configure. A deployment on a store without the method
  behaves exactly as before; one on either SQL adapter gets the bounded read on its next turn. Runs
  already in flight replay against the payload their journal holds, unchanged.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Memory: relevance selection, always-on facts, and a block that says whose note it is.

  The first cut of memory shipped a plain scoped read and no search, on the argument that _if the whole
  memory set fits in the prompt, a semantic search over it is a search for something the model is
  already reading_. That is true given the ceiling — and the ceiling was 20, which made the argument
  circular: it justified not retrieving by pointing at a limit that existed because nothing retrieved.
  A person accumulates preferences over months; twenty facts is an afternoon.

  **The prompt budget must be bounded. The store has no reason to be.** `MemoryDigest.omitted` already
  admitted it: at any real size the block was partial, and what survived was chosen by **scope**, not by
  relevance to the turn.

  **Choosing by scope fails quietly, and worse than the ceiling does.** A turn's candidates are the
  _union_ of every resolved scope — a few hundred of yours, several hundred of your unit's, thousands of
  your base's. Narrowest-first means that as soon as one person has twenty notes of their own, **nothing
  their organisation knows ever reaches the prompt again**. The facts that apply to the most people are
  the first dropped, and the only trace is a non-zero `omitted`. That looks exactly like the feature
  working.

  So **precedence** and **selection** are now two things:

  - Precedence resolves a _conflict_ — two memories at one `key`, narrower wins, the beaten value rides
    along as `overrides`. Scope decides this, unchanged.
  - Selection decides _which of thousands_ appear at all. That is relevance to the turn.

  **`MemoryProvider.search({ scopes, query, limit, ctx })`, optional.** Omit it and every turn is the
  plain scoped read, byte-identical to before — a deployment with twenty memories must not have to stand
  up an index, and one with two thousand uses whatever it already runs. The host owns the index for the
  same reason it owns the rows; the library owns resolution, precedence, budget and the journal. Three
  clauses: filter to `scopes` **before** ranking, rank the _keys_ and take the best `limit` (precedence
  resolves a key to one line, so keys are the block's unit), and return **every record sharing a
  returned key** — a search that returned the `global` half of a conflict and not the `actor:` half would
  render the org default as the answer, and nothing downstream can detect that. One SQL query either way.

  **Scope gates, and gates first.** A search that ranks before it filters is a cross-tenant leak wearing
  a relevance score: the nearest neighbour to _"what is our rollback policy"_ is another base's rollback
  policy. `resolveMemoryDigest` drops anything returned outside the resolved scopes — not even carried as
  a beaten value, since an `overrides` line prints it just the same — so a host's filter bug costs
  throughput rather than privacy. The drop is a backstop, not the boundary.

  **It is searched with the user's own turn text, and nothing else.** The only thing available before the
  first model call, which is where memory has to be; and already a journaled input to the run, so it
  needs no determinism machinery of its own. **What it fails at is a turn with no topic** — _"and the
  other thing?"_, _"yes"_. A rolling transcript window drifts toward whatever dominated the conversation,
  and asking the model to request a recall makes it recall-on-demand, which is what working memory
  deliberately is not. The answer is pinning.

  **`MemoryRecord.pinned` — always-on, and categorical rather than a priority number.** _"Never purge the
  app-config cache during business hours"_ is never semantically close to a question about rollbacks, so
  under pure relevance it silently stops appearing. A number would inflate (everybody picks 100, then
  something has to outrank 100), carry no reviewable meaning (no natural scale, and an admin's 100 sorts
  identically to an end user's while meaning something else), and compete with relevance, which is
  already a continuous ordering — does priority 8 beat a substantially better match, and by how much? A
  category becomes a **budget** instead: pinned entries are taken from `maxMemories` first, recall fills
  the rest, and the ceiling stays the product of two numbers an operator set. Overflow still bites, but
  is reported on its own as `MemoryDigest.pinnedOmitted` (and on `memory.resolved`) — ordinary omission is
  the budget working, a dropped always-on memory is a deployment's standing policies having stopped
  reaching any prompt. A pin belongs to the _question_, so a personal override of a pinned key is pinned
  too. **An agent cannot pin its own writes:** `StoreMemoryInput` has no such field and the `remember`
  tool no such parameter, the same enforcement-by-shape that keeps `scope` off it — an agent that could
  pin its own conclusion has granted itself a permanent place in every future prompt.

  **The block is framed by `origin.author`, in two sections.** A wide-scope memory is usually _published
  by an administrator_, not concluded by the agent — that is what the write-authority rules make
  promotion a human act for. One framing over the whole list told the model to treat an organisational
  decision as its own guess, and _"prefer what the user says now"_ handed any user an override of company
  policy by asserting the opposite. Not a jailbreak: the documented instruction. Now what a person
  **stated** is framed as an instruction, with a user contradiction to be surfaced as a conflict naming
  the note and its scope; what the agent **concluded** keeps the hedge exactly as it was. A section with
  no entries is not rendered, so an agent-written deployment reads as it always did. And a **partial**
  block now says so, because a model reading a selection as the whole set turns an absence into a claim.

  `OverriddenMemory` gains `author` for the same reason, one level down: precedence is blind to it, so an
  agent's own inference at `actor:` outranks an administrator's published policy at `global`. Precedence
  is unchanged — but the block now renders a beaten value a person wrote as _"a person stated"_ rather
  than _"instead has"_, so the model can say which of the two it is departing from.

  **Determinism.** The search runs _inside_ `memory:digest`, the checkpoint that already holds the whole
  digest. A ranking is the most re-derivable thing in this library — the index moves, a neighbour is
  written, embeddings are recomputed — so its result is what every replay reads back rather than
  something a resuming pod asks again. A run that suspends for an approval and resumes an hour later
  rebuilds the identical block. No new checkpoint position; a turn that configures no memory is still
  byte-identical to one that never had the option.

  `aviary:agent:memory.resolved` gains `pinnedOmitted` and `recalled` — the latter because "this
  deployment holds few memories" and "this turn drew twenty out of two thousand" are reported identically
  by `offered` alone. `GET /agent/memories` **never** searches: a read-back that ranked would show a
  person the slice one question happened to need and hide the rest behind having asked the right thing.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Memory: what the assistant concluded about a person, carried across turns and across threads.

  Everything the agent works out about someone dies at the end of the turn. The next conversation
  re-asks which units they report in, which fiscal year their org uses, that they were corrected about
  this last week. The two places a deployment can put that today are both wrong: the system prompt,
  which is authored by a developer and identical for everyone, or retrieval, which answers from
  documents nobody wrote about this person.

  A **memory** is a keyed fact at a scope. `{ key: 'fiscal-year', text: 'they report on the calendar
year', scope: 'actor:u1' }`. It rides the system block as one line, the model writes it through a
  built-in `remember` tool, and the person it is about can read every one of them back and delete any
  of them.

  **It is not RAG, and the difference is not cosmetic.** Retrieval answers _what do the documents say_
  and cites them; memory answers _what did I decide about you_ and has no source to go and fix. So
  every record carries an origin (which conversation, which run, written by the agent or by a person),
  the block tells the model these are its own fallible notes and to prefer what the user says now, and
  `MemoryProvider.forget` is a **required** method rather than an optional one — a deployment may
  reasonably serve memory read-only, but none may reasonably hold conclusions about someone that the
  someone cannot delete.

  **Scoping is the same opaque token skills use**, resolved by the same `ScopeResolver`, most specific
  first — `actor:u1`, `sector:logistics`, `tenant:base-7`, `global`. One resolver, so a deployment
  cannot end up with two answers to "which scopes does this actor have". And as with skills, **this
  library owns no memory table**: the rows are the host's, behind a provider with `list` / `forget` /
  optional `write`.

  **Conflict is shown with both values, which is where memory departs from a skill.** A skill's entry
  records only _which_ scope it outranked — the agent follows one procedure either way. A memory is a
  value, so the entry carries the beaten **text** too, and the block prints it underneath:

  ```text
  - [actor:u1] fiscal-year: they report on the calendar year
      ↳ [global] instead has: the fiscal year starts in October
  ```

  An agent that knew only that a wider value existed could tell the user nothing except which one it
  picked.

  **Write authority: an agent proposes, a person publishes.** `memoryWriteVerdict` carries the same
  four rules as `skillWriteVerdict`, and rule three bites harder here — nothing but a human may write
  above its own scope, whatever elevation a host grants. A tenant _skill_ an agent could publish is a
  procedure anyone in the tenant can edit by talking to the assistant; a tenant _memory_ is a fact
  everyone in the tenant is then answered from, with no document to inspect and nobody aware it was
  written. The `remember` tool enforces it by shape as well as by check: **it has no scope parameter**,
  so there is no request rule three has to refuse. Promotion to a wider scope is a human act in the
  host's own console.

  **Forgetting is part of the feature, not a console someone might build.** `GET /agent/memories`
  returns everything this actor can reach — scope-resolved, with origins and overrides, and
  deliberately ignoring `maxMemories`, because that ceiling is a budget on what a _turn_ carries and
  applying it to the read-back would hide a belief the assistant is one write away from acting on
  again. `DELETE /agent/memories/:id` deletes one held at the actor's own scope; an id the actor cannot
  see is answered as missing rather than refused, so the endpoint cannot be used to discover what the
  assistant believes about other people. A memory whose source conversation has since been truncated
  away is **kept**: it is shown with an origin that no longer resolves, because a history ceiling is a
  cost control and must never double as an eraser.

  **Recall over a transcript is a different feature and is not folded in here.** Searching what was
  _said_ earlier is retrieval over messages, and `Retriever`/`Reranker`/`EmbeddingProvider` already
  exist for that. Memory is the set of conclusions that ride every turn. Selecting _which_ of them ride
  a given turn, once there are more than the block holds, is `MemoryProvider.search` — see the
  relevance-selection changeset.

  **Budget.** The block is `maxMemories` lines (default 20), each capped at `maxFactChars` (default 240) when it is **written** — so the ceiling is a product of two numbers an operator set, rather than
  however much the model felt like writing down, and the push-back lands at the moment the model is
  writing an essay instead of a fact. Unlike a skill, a memory has no body/catalog split: a fact that
  cannot be stated in a line is a document, and documents are retrieval's job. Two new diagnostics
  events — `aviary:agent:memory.resolved` (scopes, offered, omitted, `promptChars`) and
  `aviary:agent:memory.written` (scope, chars) — so a turn whose input tokens jump can be attributed by
  name, and an operator can watch the agent's own write volume without reading anyone's rows.

  **Checkpoints.** One new position, `memory:digest`, holding the WHOLE digest — the scopes the
  resolver returned and the entries that survived precedence and the ceiling — placed after
  `persist:run:start` so `promptHash` keeps identifying a prompt version rather than a person. It is
  both what the block is rendered from and what a later `remember` call is authorized against, so a
  replay on a pod that would resolve the actor differently rebuilds the identical prompt and cannot
  widen what the turn may write. A `remember` call spends a plain read tool's positions
  (`persist:toolcall:<id>`, `tool:<id>`, `persist:toolexec:<id>`) and the write happens _inside_
  `tool:<id>`, which is what makes it idempotent under replay: a resumed run reads the stored record
  back instead of storing a second copy of a fact the model decided once. The digest is resolved once
  per run, so a memory written mid-turn reaches the model as that call's tool result rather than by
  rewriting a system block no journal position covers. `ToolKind` gains a sixth member, `'memory'`,
  carried by no `ToolSpec` — the tool is never registered and its branch is settled inside the
  already-journaled `persist:toolcall` checkpoint, the same way `ask` and `skill` are. Configure no
  memory and a turn's checkpoint sequence is byte-identical to one that never had the option.

### Patch Changes

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Let an operator approve a parked question set without killing the run.

  An elicitation is deliberately persisted as `toolType: 'action'`, `status: 'pending_approval'`, which
  is what puts it in the approvals inbox a deployment already has instead of needing one of its own.
  The cost of that choice was never paid: pressing **Approve** there sends a `Decision`
  (`{ approved: true }`), and `resolveElicitation` read `reply.answers[question.id]` off an object with
  no `answers` — a `TypeError`, thrown outside the loop's tool `catch`, so the run recorded as failed.
  The signal payload is journaled, so every replay reproduced it. The run was unrecoverable.

  `awaitElicitation` had a fallback that translated a `Decision` into a reply, but only when
  `hooks.awaitAnswers` was undefined — and both shipped runners always define it, so the fallback was
  dead on every production path.

  `normalizeElicitationReply` (exported) now reduces a reply **where it is consumed**, on both paths:
  a reply with no `answers` becomes `{ answers: {} }` — which takes every question's own pre-picked
  default, exactly what "just submit" already means on this surface — and `approved === false` becomes
  a skip, which is already this surface's word for declining to answer. `executedByRef` carries through
  as `answeredByRef`, so the audit row still names who settled it. A reply that already carries answers
  is returned unchanged.

  `resolveElicitation` / `settleElicitation` accept `ElicitationReply | Decision`, and
  `AgentLoopHooks.awaitAnswers` is declared as returning `HumanReply` — which is what the channel
  really carries. It also makes the documented claim ("a host that only implemented `awaitApproval`
  still completes an elicitation") true on the shipped runners rather than only on paper.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Apply an agent's tool allow-list before the gates that may do I/O, not after.

  `ToolRegistry.definitionsFor` ran the allow-list last, so an agent pinned to three tools out of two
  hundred still asked every gate about all two hundred: 200 `isEnabled` calls, 200 `RolesPolicy.can`
  calls and 200 `canUse` calls, **once per model step**. With in-memory gates that is 0.1–1.8 ms and
  would not be worth fixing. With I/O-backed ones — an authz service, a feature-flag store,
  MCP-imported tools — it is 3N round trips per step: measured 4.7 ms per step against 1 ms gates,
  16 ms against 5 ms gates, and 180 calls per step at a connection pool.

  The allow-list is a pure name-set match that only ever removes, and the method's contract is that
  every layer only removes, so the order cannot change what a turn reaches. It now runs first; the
  three gates see only the tools that can still be offered. Same tools, in the same order.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Run a turn's read tool calls concurrently instead of one at a time.

  A model routinely asks for several tools in one turn, and the loop executed them back to back — two
  independent three-second reads cost six seconds. They now overlap, and the turn costs the slowest
  call rather than their sum.

  What made this a determinism problem rather than a `Promise.all` is that the loop body is replayed
  by the durable engine, which hands out checkpoint positions from a monotonic counter as the body
  runs. Interleaving whole per-call blocks would order those positions by whichever tool happened to
  finish first, which differs between a run and its replay. Under dispatched steps it is worse than a
  `NonDeterminismError`: every dispatched tool call checkpoints under the SAME routing name, so a
  swapped pair raises no refusal at all and simply hands one call's output to another.

  So only the INVOCATIONS overlap. The `persist:toolcall` claims before them and the
  `persist:toolexec`/`persist:toolfail` writes after them stay strictly sequential in call order, and
  the invocations are all launched in one tick — both durable step primitives take their position on
  the call, before their first `await`, so the block is pinned in call order however the tools then
  settle. A turn is eligible only when every call's journaled kind is `read`: an `action` suspends on
  a human approval (parallelism buys nothing, and reserving an invocation position for a call that may
  be rejected spends a position the rejected branch never fills), and an `agent` delegation is
  `ctx.child`, whose parallel form is the runtime's own `ctx.all`.

  Two new optional `AgentLoopHooks`, so core stays runtime-agnostic:

  - `parallel(tasks)` — run tasks concurrently, resolve once EVERY one has settled, outcomes in input
    order. Its absence keeps the loop sequential, which is the honest answer for a runner that assigns
    positions anywhere other than the call. `settleAll` is the implementation both bundled runners
    pass. Settling all of them is load-bearing: a durable runner unwinds a turn by throwing, and a
    sibling abandoned part-way through its own dispatch is a tool nobody ever runs.
  - `patched(id)` — the runner's version gate (`ctx.patched`). Batching moves the `persist:toolcall`
    checkpoints ahead of the first execution, so a run that suspended mid-turn under the old shape
    keeps replaying against that shape instead of failing its resume.

  A turn with fewer than two calls, or one the runner has not opted in for, records exactly the
  checkpoint sequence it always did.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Resolve a tool call's kind inside its `persist:toolcall` checkpoint instead of in the loop body.

  The kind decides the call's control flow — an `action` suspends the run on an approval signal
  (`signal:tool:<runId>:<callId>`), anything else records a step — and it was read from
  `deps.registry` in the workflow body, so the branch depended on the registry of whichever process
  ran it. A process whose registry lacks the tool (a module that never declared it, a surface that
  mounts no tools, a pod still booting) read `undefined`, fell back to `'read'`, and asked for a
  `tool:` checkpoint where the history held `signal:tool:` — `NonDeterminismError` on resume. Where
  the execution is dispatched, that same misresolution sent the call on to a worker that DOES have
  the tool, running an action nobody approved.

  The lookup now happens inside the already-journaled `persist:toolcall:<callId>` step and is
  returned from it, so replays read the recorded kind instead of asking their own registry. Same step
  name at the same position, so in-flight runs keep replaying. `AgentRunSteps.tool` additionally
  refuses to run a tool its own registry knows as an `action` when the dispatch says it was
  auto-executed.

  Replay-integrity failures now propagate out of the agent loop and the `agent.run` workflow
  untouched. Both `catch` blocks reacted to one by writing more checkpoints — a `persist:toolfail`, a
  `persist:run:fail`, a `deactivate` — and on a journal that has already diverged each of those asks
  for a position the history cannot supply, so the recovery attempt raised its own refusal and THAT
  is what surfaced: a message naming the wrong seq and two checkpoints from the recovery path rather
  than the two that actually disagreed. The workflow still settles the stream, so a subscriber does
  not hang on a run the engine is about to fail.

## 0.12.0

### Minor Changes

- [#63](https://github.com/DavideCarvalho/nestjs-agent/pull/63) [`70f3d57`](https://github.com/DavideCarvalho/nestjs-agent/commit/70f3d57dcebd9aec631adc66c40d0715472115d9) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Let a tool say whether it exists here, and who may use it

  Two optional methods on `ToolHandler`, both evaluated per turn and both with DI available:

  - `isEnabled()` — is this capability part of this deployment? The feature-flag seam.
  - `canUse(actor)` — may THIS actor use it? The per-user seam, on the tool rather than in one
    app-wide policy.

  Neither existed before. `roles`/`ability` are checked by a single `RolesPolicy` shared by every
  tool, and an agent's `tools` allow-list is fixed when the agent is declared — so "turn this tool
  off in staging" or "only accounts on the paid plan get it" had nowhere to live but conditionally
  registering the provider, which happens while `@Module` metadata is built, in most apps before
  configuration is even loaded.

  Both gates run when the turn's tool list is built, so a tool that fails either is never shown to
  the model, and again on invoke, which is what stops a HITL action approved before a flag moved from
  executing after it. Order is `isEnabled` → `RolesPolicy` → `canUse` → the agent's allow-list; every
  layer only removes tools, so none of them can widen what a turn reaches.

  Also `@AiTool({ enabled })` for availability that needs no injected service — a boolean, or a
  predicate re-read every turn — and a new `ToolDisabledError`, kept distinct from
  `ToolForbiddenError` (wrong actor) and `ToolNotFoundError` (no such tool) so a log says which of
  the three to go fix.

  Purely additive: a tool that declares none of this behaves exactly as before.

## 0.11.0

### Minor Changes

- [#56](https://github.com/DavideCarvalho/nestjs-agent/pull/56) [`7c27376`](https://github.com/DavideCarvalho/nestjs-agent/commit/7c273763eeb6d5841028612d81acc63b2a8dd4eb) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Page the approvals inbox, open a run or a thread, and report p50 next to p95

  The governance read-model could answer "what happened" but not "how much of it is there" or
  "what happened _here_". Three gaps, one shape of fix.

  **The approvals inbox was capped and silently truncating.** `pendingApprovals(limit)` returns a
  capped list with no total, so a backlog past the cap was invisible — nothing on screen said so.
  That is the worst failure a human-in-the-loop queue can have. `approvalsPage` gives it the same
  paged treatment `runsPage`/`threadsPage`/`toolCallsPage` already have, with a `total` and filters
  on `toolName`/`threadId`/`actorRef`/`agentName`/day bounds, exposed as `GET approvals-page`.
  Ordering is `createdAt asc, id asc` — the `id` makes it a total order, and ascending means a newly
  requested approval appends past the last page instead of shifting the page an operator is reading.
  `GET approvals` stays: the console's own SPA still calls it, and telescope's inbox table reads the
  SPI method directly. Telescope's pending-approvals STAT now reads `approvalsPage(...).total`, which
  replaces an explicitly-documented undercount (it counted a 500-row capped list).

  **Every table row was a dead end.** `runDetail(runId)` returns a run, its owning thread's headline
  and its tool calls; `threadDetail({ threadId, messageLimit, runLimit })` returns a thread, its
  lifetime token/cost rollup, its newest runs and its newest messages. One round trip each, and a
  fixed query count inside — per-message tool-call counts are one batched read, not one per message.
  Exposed as `GET runs/:runId` and `GET threads/:threadId`, 404 on an unknown id (a console that
  renders an empty detail instead sends an operator hunting a bug that isn't there). A soft-deleted
  thread is returned flagged `deleted: true` rather than 404'd — an audit needs the thread it just
  lost. Run detail carries no cost figure: the token ledger has no run column, so per-run spend is
  not attributable without a store migration, and inventing a number would be worse than omitting it.

  **`toolStats` reported only a tail.** It had p95 and no measure of the typical call, so a tool whose
  median is 100ms and whose p95 is 10s looked the same as one that is uniformly slow. Added
  `p50ExecutionMs` alongside. Not a mean: latency is long-tailed, and an average of nine 100ms calls
  and one 10s call is ~1s — a number no call in the sample ever produced. Percentiles stay in-process
  off the sorted sample, as they already were, because MySQL has no `PERCENTILE_CONT` and one portable
  implementation beats three dialect-specific ones.

  Also in this change:

  - `where[threadId]` on `GET runs-page` now works. Every adapter's `RunWhere` already supported it;
    only the query parser rejected it, so "show me this thread's runs" 400'd with "Unknown where
    field" — exactly the follow-up query a drill-down leads to.
  - `recentThreads`/`threadsPage` no longer issue two queries per row. Both SQL adapters batch the
    message counts and token totals across the whole page, so a 200-row page costs two statements
    instead of four hundred round trips.
  - The typed client (`@dudousxd/nestjs-agent-dashboard/client`) gains `approvalsPage`, `runDetail`
    and `threadDetail`, and picks up `runId` on the tool-call and pending-approval rows — the server
    had been sending it and the mirror had drifted.

  `AgentGovernanceQueries` gains three required methods (`approvalsPage`, `runDetail`,
  `threadDetail`), matching how the paged reads were added. An out-of-tree adapter implementing the
  interface must add them; all three in-tree adapters (MikroORM, Drizzle, in-memory) do.

## 0.10.0

### Minor Changes

- [`70114eb`](https://github.com/DavideCarvalho/nestjs-agent/commit/70114ebb9a7a3702d2efdb11e0dea6956a7ba8db) - Retry a classified-transient tool error (DB deadlock, lock-wait timeout, serialization failure) in
  place — no new durable checkpoint, just repeated attempts inside the same tool-call step:

  - `isTransientToolError` (core): structural classifier for MySQL (`ER_LOCK_DEADLOCK` /
    `ER_LOCK_WAIT_TIMEOUT`, codes `1213`/`1205`), Postgres (SQLSTATE `40001`/`40P01`), `SQLITE_BUSY`,
    and a matching `deadlock|lock wait timeout|serialization failure` message — checked on the error
    and one level of `cause`.
  - `invokeWithTransientRetry` (core): wraps a thunk with `{ attempts, backoffMs, classify }`,
    rethrowing immediately on a non-transient or control-flow error.
  - `toolTransientRetry` option (on the same surface as `toolTimeoutMs`): default ON
    (`{ attempts: 2, backoffMs: 150 }` with the default classifier); `{ classify }` to widen/narrow;
    `false` to disable. Wired at BOTH execution sites — the local agent-loop path and the
    durable-dispatched `AgentRunSteps.tool` handler (via `ToolStepEnvelope.transientRetry`'s
    wire-safe numeric half; a custom `classify` never rides the wire, resolved from local module
    options on the serving worker instead).
  - New `aviary:agent:tool.retry` diagnostics point event (`{ toolName, toolCallId, attempt, message
}`) emitted per retry.

## 0.9.0

### Minor Changes

- [`107fcc2`](https://github.com/DavideCarvalho/nestjs-agent/commit/107fcc2c0079f97c3cc9ff8c83f2dc41070244d5) - Trace navigation + paged Agent tab + headless docs:

  - Tool calls carry their `runId` end to end (RecordToolCallInput → both stores' nullable run_id →
    ToolCallActivityRow/PendingApprovalRow), and `RunWhere.threadId` filters runs by thread — every
    activity row can now deep-link to its run's trace.
  - Telescope Agent tab: tool-call/run rows link to the TRACES waterfall (`#/traces/{runId}`,
    internal default); the three activity tables use the paged SPI reads with real pagination
    controls (`paged: true`, telescope >= 1.18, dep floor raised); the dashboard regrouped into six
    coherent sections with no orphan half-width panels.
  - react README documents "Bring your own UI" — the package is headless by design; the snippets
    compile against the current API.

## 0.8.0

### Minor Changes

- [`3d256d4`](https://github.com/DavideCarvalho/nestjs-agent/commit/3d256d4027c7ad819f8ec908425d52887e67da3f) - Console navigability + paginated, queryable lists:

  - Sections live on ROUTES now — hash routing (`/ai-gateway#/reliability`, `#/approvals`, …),
    deep-linkable on full page load, consistent with the durable console, zero new dependencies.
  - The list surfaces (tool calls, threads, runs) are paginated and filterable end to end:
    `AgentGovernanceQueries` grew `toolCallsPage`/`threadsPage`/`runsPage` (neutral
    `GovernancePageQuery` with typed `where` — REQUIRED members, implemented in both bundled stores
    with real COUNT + offset, deterministic id tiebreaks, case-insensitive title search, one-sided
    day bounds; in-memory testing impls included). The dashboard API speaks the ecosystem's familiar
    wire grammar (`page`, `limit`, `where[field]=value`, unknown field → 400) and the SPA tables get
    prev/next pagination with per-table debounced filters. The latest-N reads remain for the
    telescope bridge.

## 0.7.0

### Minor Changes

- [`6263338`](https://github.com/DavideCarvalho/nestjs-agent/commit/6263338cf86df7b51cb082d5d2d575987cd13383) - Agent run tracing — every run now emits diagnostics SPANS correlated by `traceId = runId`, so the
  Telescope TRACES tab renders the turn as a nested waterfall (llm calls, tool executions, retrieval,
  follow-ups, with durations and error phases):

  - core: four span events (`llm.turn`, `tool.execution`, `retrieval`, `follow-ups`) on the agent
    diagnostics channel, emitted from INSIDE the checkpointed step bodies — replayed (cached) steps
    never re-emit. Payloads are metadata-only (model id, token counts, tool name/type, step index —
    never prompt/output text). `traceLlmTurn`/`traceToolExecution` are exported for remote execution
    sites.
  - nestjs: the dispatched-step handlers (`AgentRunSteps.llm`/`.tool`) emit the identical spans from
    whichever worker actually executes; the dispatch envelopes gained the additive fields the span
    identity needs (`step` on the llm input; `toolCallId`/`toolType` on the tool input).

  Rendering requires the span-aware diagnostics bridge (`@dudousxd/nestjs-diagnostics-telescope`
  0.7+) and `@dudousxd/nestjs-telescope` 1.17+ (explicit `RecordInput.traceId`); without them the
  spans are emitted but unobserved (zero cost — phase envelopes are gated on subscriber presence).

## 0.6.0

### Minor Changes

- [`eb3aaff`](https://github.com/DavideCarvalho/nestjs-agent/commit/eb3aaff531cc923de1d0bccebb2b0690b4c92263) - Governance wave — approvals inbox, tool stats, prompt hash:

  - **HITL approvals inbox**: new `AGENT_APPROVAL_PORT` SPI (`AgentApprovalPort`) bound by the agent
    runtime — console-side approve/reject routed through the SAME decision path chat approvals use
    (durable signal or inline resolution), WITHOUT re-authorization (the console's own guards front
    it). `Decision` gained optional `executedByRef`; the loop persists the decider on both executed
    and rejected action tools (`decision.executedByRef ?? the run's actor`). Governance read
    `pendingApprovals(limit)` (oldest first, joined to thread/actor). Dashboard: Approvals section
    (pending list, approve/reject with reason, nav badge) + `GET approvals` / `POST
approvals/:toolCallId`; new `approvalActorRef` dashboard option stamps WHO decided from the live
    request; the API returns 501 (and the SPA renders read-only) when no port is bound.
  - **Tool governance**: `toolStats(range)` — per-tool calls/failed/rejected + p95 executionMs —
    and a dashboard Tools section.
  - **Prompt hash**: each run records the sha256 of its resolved system prompt (pre-RAG, so it
    identifies the prompt VERSION), surfaced on recent runs in the dashboard — correlate error-rate
    shifts with prompt changes.

- [`781a30f`](https://github.com/DavideCarvalho/nestjs-agent/commit/781a30f6579d5b9a69f341b8eeac02c273dbb8a1) - Telescope bridge catches up with the governance data (audit items 1-8, 10):

  - The Agent tab surfaces the durable governance reads: Reliability (success/error rate stats, run
    duration as a `distribution` panel with p50/p95 markers, runs-by-agent, error breakdown, run
    trend, recent runs with promptHash chips and 500-char-capped errorMessage — `DataProvider`
    output bypasses Telescope's entry-level `redact()`, so the provider self-caps), durable recent
    tool calls / threads, pending-approvals count + table, and tool stats.
  - The watcher now records ALL agent diagnostics events — `run.failed`, `delegated`, and
    `retrieved` were silently dropped — driven by the new canonical `AGENT_DIAGNOSTIC_EVENTS` export
    (compile-time-checked against the channel registry) + `agentDiagnosticKey()` helper (core). Pass
    those keys to the generic diagnostics bridge's `exclude` to avoid double-recording (doc note
    added, mirroring the media bridge).
  - `agentTelescopeExtension({ threadHref?, runHref? })` — deep-link columns on every thread/run
    table, matching the durable/media bridges' convention. The watcher gained `dispose()`.
  - The ephemeral event-storage tools provider is deprecated and no longer bundled: the durable
    writes always land before the diagnostics event fires, and only the durable read-model sees
    `pending_approval`, so the ephemeral view had no unique value left.

## 0.5.0

### Minor Changes

- [`1c44152`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c4415295a6280527e762f13e6aed48099ae5ca5) - Dispatched turn steps — opt-in `dispatchedSteps: true` (requires `durable: true`) dispatches the
  turn's two LONG steps as routed durable steps instead of in-process localSteps, so a run is no
  longer pinned to its pod while the model call or a tool executes:

  - `AgentRunSteps.llm` (`@Step({ retries: 3 })`): resolves the model/sink/tool definitions from the
    serving worker's own DI and streams from wherever it runs. `AgentRunSteps.tool` (no retries —
    tool idempotency is the app's domain): rebuilds the tool ctx and applies the tool timeout
    handler-side. Both are ALWAYS registered by `AgentDurableModule` (worker groups always served);
    the flag only controls dispatching. Bookkeeping steps (persist/quota/stream markers) stay local —
    dispatching a 10ms DB write through a queue buys nothing.
  - Core: serializable `LlmStepEnvelope`/`ToolStepEnvelope` (`ToolStepCtx` excludes `host`, re-attached
    from DI handler-side; the llm envelope carries the `actor` and the handler re-derives tool
    definitions — live schema instances never cross the wire), optional `dispatchLlm`/`dispatchTool`
    loop hooks (absent = behavior identical to before), exported `withToolTimeout`.
  - Core: new `AgentLoopHooks.isControlFlowError` — the durable runner's suspend/continue-as-new
    signals now escape the loop's tool catch instead of being mispersisted as tool failures (which
    diverged on replay).
  - Multi-pod fleets MUST wire a cross-process token sink (e.g. `RedisTokenStreamSink`); a boot
    warning fires when `dispatchedSteps` is on with the default in-process sink.

- [`1c44152`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c4415295a6280527e762f13e6aed48099ae5ca5) - Run reliability metrics — run outcomes are now durably recorded and surfaced as governance reads
  and a dashboard Reliability section:

  - Store SPI: optional `recordRunStart`/`recordRunEnd`/`bumpRunRetries` on `AgentStore` (absent =
    graceful no-op). The loop records start/completed (with duration) as checkpointed steps; the
    runners (durable workflow + inline) record failures with error code/message. Both bundled store
    adapters ship the new `agent_run` table (autoSchema-managed, in the managed-tables lists).
  - `AgentGovernanceQueries` grew `runMetrics`, `runsByAgent`, `runErrors`, `runTrend`, `recentRuns`
    (REQUIRED members — external adapters must implement them; return zeros/empty when the backing
    store never records runs). In-memory testing impls included.
  - Dashboard: `GET <api>/reliability?from&to` + `GET <api>/runs?limit`, and a Reliability section in
    the SPA — success/error rate, retries, p95 duration, run/failure trend, failure breakdown by
    error code, recent runs table.
  - `DispatchedLlmInput` carries `runId` so llm-step retries can be attributed to the run; the retry
    counter stays 0 until the durable runtime exposes the attempt number to remote step handlers.

## 0.4.0

### Minor Changes

- [#3](https://github.com/DavideCarvalho/nestjs-agent/pull/3) [`abb32bc`](https://github.com/DavideCarvalho/nestjs-agent/commit/abb32bc0396c65a59ee2b92a1a8b07d772215e31) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `AgentModule.forRoot()`/`forRootAsync()` gain a `guards` option (`Type<CanActivate>[]`), stamped
  uniformly on every mounted controller (chat, threads, tool-call, quota, agents, and attachments) via
  `@nestjs/common`'s own `@UseGuards` metadata key with REPLACE semantics — a repeated module
  registration never accumulates guards onto the shared controller classes. Guard classes are added to
  the module's `providers` for DI.

  Tool-related `AgentStreamEvent` frames (`tool-input-start`, `tool-input-available`) now carry an
  additive `toolKind: 'read' | 'action'` (collapsing the `agent` delegation kind into `read`, since
  that's the distinction a client actually needs — approval-gated or not), stamped from the tool
  registry so a UI no longer has to hardcode a tool-name allowlist to know which calls need approval.
  Persisted tool calls (`StoredMessage.toolCalls[].kind`) carry the full `ToolKind` (`read | action |
agent`) for the same reason on the thread-read side.

  Per-step/message token usage now prices into `costUsd: number | null` — on the `step-finish` stream
  frame and the persisted assistant message's `usage` — via the optionally-bound `AGENT_PRICING_STORE`
  (a provider-reported cost wins when the model turn reports one). The price list is fetched once per
  run and reused for every step, not re-fetched per message. `null` (never a fabricated `0`) when no
  pricing store is bound or the model has no price row.

  `AgentStore` gains two OPTIONAL SPI methods so existing stores keep compiling: `updateThread(threadId,
{ title?, defaultAgent? })` and `activeRunForThread(threadId)`. Thread read/list payloads add
  `defaultAgent: string | null` and `activeRunId: string | null` (`null` when the bound store doesn't
  implement the corresponding method). `PATCH /agent/threads/:id` now accepts `{ title?, defaultAgent?
}` (title-only patches still work against any store via the required `setTitle`; a `defaultAgent`
  change 501s with a clear message against a store that lacks `updateThread`). `chat()` without an
  explicit `agentName` on a thread whose `defaultAgent` is set now uses it — explicit `agentName` still
  wins, the module's configured default is the final fallback. `@dudousxd/nestjs-agent-testing`'s
  `InMemoryAgentStore` implements both new methods (the latter by reading the same `activeStreamId`
  field `setActiveStream` already maintains, now correctly cleared to `null` when a run finishes or
  fails instead of staying stamped forever).

  New core SPIs, both optional and unbound by default: `ActorDirectory` (`AGENT_ACTOR_DIRECTORY`) —
  resolves opaque store `actorRef`s to display labels for governance/dashboard read surfaces — and
  `AttachmentStagingStore` (`AGENT_ATTACHMENT_STAGING`) — persists an uploaded file and returns the
  `MessageAttachment` to send with the next chat message. When the latter is bound and
  `AgentModuleOptions.attachments.upload` is `true` (a static flag — controllers are build-time; DI is
  run-time), `POST /agent/attachments` mounts (multipart, single `file` field, buffered in memory,
  validated against a configurable size cap / content-type allowlist) under the same path prefix and
  guards as the other controllers. `upload: true` with nothing bound to `AGENT_ATTACHMENT_STAGING` fails
  boot loudly instead of mounting a controller that would 501 on every request.

## 0.3.3

### Patch Changes

- [`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46) - Carry image/PDF attachments through a chat turn so a vision-capable model sees them natively. A new
  `MessageAttachment` (`{ mediaId, url, contentType, name }`) rides an optional `attachments` field on
  `AgentRunInput`, `AppendMessageInput`, `StoredMessage`, and `ModelMessage`: the chat controller and
  `AgentService` accept it, the loop persists it on the user message and replays it, the MikroORM store
  round-trips it as a JSON column on `agent_message` (auto-added by the additive schema heal — no
  migration), and the AI-SDK adapter renders a user message with attachments as native `image`/`file`
  content parts (`image/*` → image, else file — Bedrock Claude reads a PDF this way). The React
  transport forwards per-send attachments via the request body
  (`sendMessage({ text }, { body: { attachments } })`).

  All fields are optional, so text-only consumers are unaffected. The lib stays provider-agnostic: it
  passes the attachment `url` straight through as the part's source — making that URL reachable by the
  provider (presigned S3, a proxy) is the consumer's concern; the lib never fetches bytes or talks to a
  store.

- [`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46) - Stream structured turn events so clients render text, reasoning, and live tool-call cards — not just
  text. The sink now carries an NDJSON `AgentStreamEvent` vocabulary (`step-start`/`step-finish`,
  `text`, `reasoning`, `tool-input-start`/`-delta`/`-available`, `tool-output`/`-error`): the AI-SDK
  adapter emits model parts, the loop emits tool results, the chat controller forwards each line as an
  SSE frame, and the React transport maps them back to the AI SDK UI-message chunk protocol. Tool
  cards (input streaming → rendered output) and reasoning now appear live via `useAgentChat`, matching
  a native `streamText().toUIMessageStream()` while keeping the sink a format-agnostic byte buffer
  (durable buffering/replay untouched).

  Note: this changes the on-the-wire chat SSE protocol from `{delta}` text frames to
  `AgentStreamEvent` frames — upgrade backend (`@dudousxd/nestjs-agent`) and client
  (`@dudousxd/nestjs-agent-react`) together.

- [`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46) - Fix multi-tool agent turns dying with `AI_MissingToolResultsError`. The loop stored a turn's tool
  results on a synthetic `role:"user"` carrier message, but every model adapter's `mapMessages` only
  reads `toolResults` off `assistant` messages — so the results were dropped and the next model call
  saw a tool-call with no matching result. Tool results now ride on the assistant message that made
  the calls (matching the store's one-row shape), so the loop can complete a `read → render` turn.

## 0.3.2

### Patch Changes

- Add a `GET <agentPath>/agents` catalog endpoint that lists the discovered
  `@Agent` classes (`{ name, description, isDefault? }`) from the `AgentRegistry`,
  so a frontend picker can source personas from the backend instead of hardcoding
  them. `@Agent({ description })` is now also carried through discovery onto the
  `AgentDefinition` (it was previously declared but dropped). `ActorResolver` is
  made generic over the request type (`ActorResolver<TReq = unknown>`) so hosts
  can implement it against their concrete request without an `unknown`-narrowing
  guard; the default type parameter keeps every existing call site source-compatible.
- ad8e446: Behavior-preserving simplification pass across the governance surfaces.

  - **core**: extract the shared, pure governance aggregation helpers
    (`estimateCost`, `bucketByModel`, `bucketByActor`, `bucketByThread`,
    `bucketUsageTrend`, `dayBoundsUtc`) so the cost formula, bucketing, and
    day-bounds math live in one place.
  - **store-mikro-orm / store-drizzle / testing**: the three
    `AgentGovernanceQueries` adapters now only fetch their DB-specific rows,
    map them to the shared `GovernanceUsageInput` shape, and call the core
    helpers — deleting the duplicated cost/bucket/day-bounds code.
  - **codegen**: fix the `USAGE`/`StoredMessage` wire contracts that had
    drifted from core's real types, and inject the four missing controller
    routes (agents catalog, thread rename/promote/truncate-from-message).
  - **telescope**: collapse the eight governance data providers into a single
    `governanceStatProvider(name, fetch, format)` factory.

## 0.3.1

### Patch Changes

- [`60dcc7d`](https://github.com/DavideCarvalho/nestjs-agent/commit/60dcc7db3764a7d60cb6e4d586f1c0fe7b05ee04) - Governance queries: add `spendByThread(range, limit)` (top threads by cost) and
  `ActorSpendRow.threadCount`. Cost is now priced through the injected
  `AGENT_PRICING_STORE` instead of reading `agent_model_pricing` directly, and both
  store modules accept a `pricingStore` option so a host can bind its own pricing
  table as the single source of cost truth for every governance surface. Default
  behavior (the store's own pricing table) is unchanged.

  The dashboard (`/ai-gateway`) and the Telescope Agent tab gain a "Top threads by
  cost" panel fed by `spendByThread`.
