# @dudousxd/nestjs-agent-dashboard

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 0.30.1

### Patch Changes

- [#451](https://github.com/DavideCarvalho/nestjs-agent/pull/451) [`7aa541b`](https://github.com/DavideCarvalho/nestjs-agent/commit/7aa541b6eac7e2323bd5ad5279bff8f653d3ca9e) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Accept the 1.0 releases of NestJS's official packages alongside the versions already supported: `@nestjs/ai` `^0.0.2 || ^1.0.0` and `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent`), `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-dashboard`), and `@nestjs/mcp` `~0.0.4 || ^1.0.0` with `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-mcp-server`, whose server binding already awaits `@nestjs/mcp` 1.0's now-async `McpServerFactory.create()`).

## 0.30.0

### Minor Changes

- [#442](https://github.com/DavideCarvalho/nestjs-agent/pull/442) [`8e1e78d`](https://github.com/DavideCarvalho/nestjs-agent/commit/8e1e78d0e52e7fe6d269eb6244df845a230e0063) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Federated agent console: `AgentDashboardModule.forRoot({ federation: { apps: { [name]: { queries, approvals?, pricing?, label? } } } })` lets one hub console show the threads, runs, tool calls and approvals of several apps. The viewer picks the app with a switcher (`?app=<name>`, sent as the `x-agent-app` header). Reads come from the selected app's own store; approve/reject run on the app, sent over its Redis with the new `RedisConsoleApprovalClient` and answered by the app's `RedisConsoleActionResponder` through its own approval port. `authorize` can grant an `apps` list; an unknown or ungranted app answers 404. The live feed and setting prices stay on the hub's own process and answer 501 for a federated app, with a notice in the console.

## 0.29.0

### Minor Changes

- [#441](https://github.com/DavideCarvalho/nestjs-agent/pull/441) [`7084fab`](https://github.com/DavideCarvalho/nestjs-agent/commit/7084fabc955abfb6aa52b4a7a32ca46dffb2f1bb) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Console filters now live in the URL, so a filtered view can be shared, bookmarked and reloaded, and Back/Forward step through it: the day range (kept across pages), the chart metric on Spend and Generative UI, the Reliability runs table's status, agent, thread and page, the Runs & tools tables' filters and pages, and the Approvals page. They sit in the hash's query (`#/reliability?status=failed&agent=support`), read and written with nuqs through the console kit's hash adapter; a value at its default is left out, so existing `#/<page>` and `?threadId=` links open as before.

## 0.28.0

### Minor Changes

- [#440](https://github.com/DavideCarvalho/nestjs-agent/pull/440) [`56e2f9e`](https://github.com/DavideCarvalho/nestjs-agent/commit/56e2f9eb2cef5457b695630559c011e943082bae) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Console kit r3. Charts move from recharts to the console kit's charts on TanStack Charts: the usage trend (Spend and Generative UI), Reliability's runs vs failed trend (with the failure rate in the tooltip) and the share donuts (spend by model, failures by error code) keep their captions and legends, show a themed tooltip on hover and keyboard focus, and follow the light/dark theme. `recharts` and `react-is` are no longer dependencies of this package. ⌘K now navigates: it lists every page of the sidebar (also found by words such as "cost", "errors", "threads") and every other Aviary console you can open ("Go to Workflows", found by "durable" too), matched case- and accent-insensitively and forgiving plural endings, before the cross-console search hits; it keeps working for pages and consoles when the app doesn't serve `/consoles/search`. The sidebar spacing matches the authkit admin console (32px nav rows, 69px brand header, left-aligned theme toggle).

## 0.27.1

### Patch Changes

- [#439](https://github.com/DavideCarvalho/nestjs-agent/pull/439) [`8bc1dc2`](https://github.com/DavideCarvalho/nestjs-agent/commit/8bc1dc29009af7a931fd93d48f8052e8143c4f50) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - ⌘K console search now degrades gracefully when the app doesn't serve the search endpoint (a console mounted with `routes: false` and the host's own controllers). A 404/405/501 from `/consoles/search` marks search as not enabled for the page's life: the dialog says "Search isn't enabled in this app." once (never "Nothing found" or a retry loop), the endpoint is not asked again, and the ⌘K trigger and shortcut are hidden (kept for console-local commands). A 404 from `/consoles` keeps the plain brand and is no longer re-requested on every search. Other failures (5xx, network) keep the quiet error line with Retry.

## 0.27.0

### Minor Changes

- [#436](https://github.com/DavideCarvalho/nestjs-agent/pull/436) [`f4b3988`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4b398839c08ada93d7067d446984d8540209fa8) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The console's list endpoints now speak the Aviary list wire. `GET runs`, `tool-calls`, `threads` and `approvals` are offset lists: `page` (1-based), `size` (default 25, clamped to 200), `filter[field]=value` (the fields the old `where[...]` accepted; the thread title search is `filter[title][contains]`) and a `sort` that accepts only the list's fixed order (`-startedAt`, `-createdAt`, `-lastActivityAt`, `requestedAt`). They answer `{ data, meta: { total, perPage, currentPage, lastPage, firstPage } }`; an unknown filter field, an unsupported operator, a malformed `page`/`size`, another sort or any query param the list does not read (the removed `limit`, `where[...]`, a bare `?status=`) is a 400 that names the replacement.

  Breaking for direct HTTP callers: the `*-page` twins (`runs-page`, `tool-calls-page`, `threads-page`, `approvals-page`) and the bare-array `?limit=` forms are gone, with no aliases. `GET top-threads` takes `size` instead of `limit` (plus its `from`/`to` window; `page`, `filter` or `sort` is a 400) and answers `{ data }`. `GET threads/:id` keeps its `messages`/`runs` caps.

  The `/client` export follows: `runs`, `toolCalls`, `threads` and `approvals` take `{ page?, size?, filter? }` and resolve to `{ data, meta }`; `runsPage`/`toolCallsPage`/`threadsPage`/`approvalsPage` are removed; `GovernancePage`/`GovernancePageQuery` give way to `OffsetPage`/`ListQuery`, and the `*Where` filter types are now `*Filter`. `topThreads(range, size)` resolves to `{ data }`. The MCP dev tools keep their `{ items, next }` output.

## 0.26.0

### Minor Changes

- [#434](https://github.com/DavideCarvalho/nestjs-agent/pull/434) [`c62c0ee`](https://github.com/DavideCarvalho/nestjs-agent/commit/c62c0ee0addbdba73ba503ca29f10703db83dc3b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The console moves onto the shared Aviary console kit: a sidebar shell (console switcher, MONITOR · Spend & usage / Models / Reliability / Live, ACTIVITY · Runs & tools / Generative UI, GOVERNANCE · Approvals / Actors & budgets, CONFIG · Tools / Pricing, signed-in user, light/dark toggle, sign-out), a topbar with the organization, the day range, the live indicator and ⌘K, bundled Sora + JetBrains Mono, Tailwind 4 + React 19, shaped skeletons, error boundaries and empty states, light mode, and a phone-width drawer. Every page, route, drill-down and the access-denied page are kept.

  ⌘K lists the console's pages first and searches each console on its own, streaming the groups in as they answer (`GET <api>/consoles/search?q=&console=<id>` answers for one console). New `AgentDashboardModule.forRoot` options feed the sidebar footer: `viewer: (request) => ({ label, email?, role? })` (default: `request.user` read structurally) and `signOut: '/path' | { href } | { action, csrfToken? } | false` (default: the `account.signOut` an account console announces on the Aviary consoles registry). `AgentUiController.index()` is now async: a host subclass that overrides `index()` must make its override async too (`async index(request?): Promise<string>`).

## 0.25.1

### Patch Changes

- [#432](https://github.com/DavideCarvalho/nestjs-agent/pull/432) [`3bf0692`](https://github.com/DavideCarvalho/nestjs-agent/commit/3bf0692f2180cd78befa45fd000885b686b00567) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `anyAuthorize` keeps a `redirectTo` from any form. Before, when an earlier form answered `unauthenticated` without one (a guest with no token, in `anyAuthorize(authorizeByToken(...), SessionAuthorizer)`), the console answered a bare 401 and ignored a later form's redirect to the sign-in page.

## 0.25.0

### Minor Changes

- [#429](https://github.com/DavideCarvalho/nestjs-agent/pull/429) [`14fd457`](https://github.com/DavideCarvalho/nestjs-agent/commit/14fd457b94578fbb443e5575456d078575f8e405) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Global search across the Aviary consoles. A console entry may expose `search(context, q, limit)`; `GET <api>/consoles/search?q=` fans out to this console and every other console the viewer may open (300 ms and 5 hits each, `partial: true` when one did not answer). The agent console searches runs and threads (exact ids, thread titles, agent names), scoped by tenancy like its other reads. The console gets a Ctrl/Cmd-K search palette, a Search button and a "Search all consoles" item in the switcher menu; hits open the run or thread drill-down (`#/runs?run=<id>`, `#/runs?thread=<id>`). While the switcher runs another console's `authorize`, the request carries `aviaryProbe = true`, so an auditing authorizer can skip it.

- [#429](https://github.com/DavideCarvalho/nestjs-agent/pull/429) [`14fd457`](https://github.com/DavideCarvalho/nestjs-agent/commit/14fd457b94578fbb443e5575456d078575f8e405) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tenancy follows the full `@dudousxd/nestjs-context` contract (2.1+), and still works with older contexts.

  - **Nested tenants.** `tenancy: { kinds }` picks the level of the request's tenant chain. With `kinds: ['clinic']`, a request in a unit gets its clinic as `tenantRef`, so every unit of a clinic shares its threads, runs, the console and `quota.per: 'tenant' | 'actor-in-tenant'`. `family` scopes by a secondary tenant.
  - **`required`.** From the agent's `tenancy.required`, else the context's. With no tenant, thread and run reads, a new thread and the console answer 403 (`E_TENANT_REQUIRED`) instead of running tenantless. An actor whose resolver sets `tenantRef` is never refused. Work outside a request never throws: `recordUsage` (workers, durable turns, schedules) and the actor resolver read with `required: false`, and the console search answers no hits.
  - **Organization labels.** `GET <api>/tenancy` returns the Organization the console is scoped to, each level labelled by the context's `tenancy.label` (else slug, else id). The console header shows it.
  - Core exports `tenantLabels`, `ContextTenantLevel` and `ReadTenancyOverrides`. `readTenancy` takes an optional third argument, `{ required }`.

## 0.24.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 0.23.0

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

## 0.22.0

### Minor Changes

- [#424](https://github.com/DavideCarvalho/nestjs-agent/pull/424) [`493f295`](https://github.com/DavideCarvalho/nestjs-agent/commit/493f295d5b37ea468b0eb724ac4d14caa6788c77) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Console switcher: when other Aviary consoles are mounted in the same app, the governance console's brand becomes a menu linking to the ones the viewer may open (each one's own `authorize` decides). The console lists itself as "Agents" while its routes are mounted. New `GET <apiBasePath>/consoles`, behind the console's `authorize`. The page now carries a JSON config block (`agent-dashboard-config`).

## 0.21.0

### Minor Changes

- [#423](https://github.com/DavideCarvalho/nestjs-agent/pull/423) [`5e65baa`](https://github.com/DavideCarvalho/nestjs-agent/commit/5e65baa49572109362cb6acdb029f7b67c177060) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The governance console's reads are now developer tools on the agent MCP server's dev endpoint (`/mcp/aviary`): `agent_list_runs`, `agent_get_run`, `agent_get_spend`, `agent_get_tool_stats`, `agent_get_reliability`, `agent_list_pending_approvals` and `agent_list_recent_tool_calls`. They are gated by the console's own `authorize` and registered while the console is mounted. Set `devTools: true` with `routes: false` to keep them, or `devTools: false` to turn them off. New `anyAuthorize(...forms)`: it allows when any of its `authorize` forms allows, for example a token or an admin session. An allow may now name its caller, `{ allowed: true, caller }`, which the dev endpoint logs; `authorizeByToken` names it `token:<hash>`, and `anyAuthorize` keeps the caller of the form that allowed.

## 0.20.0

### Minor Changes

- [#422](https://github.com/DavideCarvalho/nestjs-agent/pull/422) [`1c3996e`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c3996ec4c947bcd5ddaeac009b845dd8ec072db) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The governance console takes one `authorize` option, the same contract as every Aviary console.

  - `AgentDashboardModule.forRoot({ authorize })` decides who reaches the SPA and every API/SSE route. It accepts an inline function, an `@Injectable()` `ConsoleAuthorizer` class, a lazy import of one, `{ policy, ability }` from `@nestjs/authorization`, or a gate name from `@dudousxd/nestjs-authz`. It runs after your `decorators`, so `request.user` is set.
  - Denials: `403 { error: 'forbidden' }` (an access-denied page for a browser navigation), `401 { error: 'unauthenticated' }` (a sign-in-required page for a browser navigation), and `{ redirectTo }` → `302` for a page, `401` JSON with `redirectTo` for the API. A throwing `authorize` is a `403`. The SPA follows `redirectTo` and shows an access-denied screen on `403`.
  - New exports: `authorizeByToken({ token })` (Bearer header, timing-safe), `resolveConsoleAuthorize`, `ConsoleAuthorizeGuard`, `UseConsoleAuthorize()` for controllers you mount yourself with `routes: false`, and the `ConsoleAuthorize*` types. The `/client` subpath exports `onConsoleAccess(listener)`.
  - **Breaking:** the console no longer refuses to boot in production without `decorators`. Without `authorize` it is open outside production, answers `403` to every request in production, and logs one warning at boot (also with `routes: false`). `decorators` no longer count as protection: move the access decision to `authorize` (e.g. `decorators: [UseGuards(AuthenticationGuard)], authorize: { policy: ConsolePolicy, ability: 'view' }`).
  - `@nestjs/authorization` is now an optional peer (used only by the `{ policy, ability }` form).

  `-core`: the `ActorResolver` docs now say what happens without one (the anonymous resolver), not that it throws.

## 0.19.1

### Patch Changes

- [#411](https://github.com/DavideCarvalho/nestjs-agent/pull/411) [`b9825db`](https://github.com/DavideCarvalho/nestjs-agent/commit/b9825db7994c55b0d3bf4685d108c9f387593ee7) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Depend on `@dudousxd/nestjs-diagnostics` `>=0.7.0 <1.0.0` instead of the exact `0.7.2`, so an app on diagnostics 0.8.0 shares one copy (and one channel registry) instead of installing a second one.

- [#413](https://github.com/DavideCarvalho/nestjs-agent/pull/413) [`0bff991`](https://github.com/DavideCarvalho/nestjs-agent/commit/0bff991992ab609482d693cd84d1db6ca34b6d5f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Docs: the boot warning about both a `rolesPolicy` option and a bound `AGENT_ROLES_POLICY` no longer names the removed `AgentAuthzModule` (ability checks are `@Can()` from `@nestjs/authorization`). `CanAnyone()`'s doc names `decorators`, not the removed `guards`. The dashboard README no longer refers to the removed `./react` entry, the Poppy README says its 1.0 is not a stability promise, and `transport-redis` ships a README.

## 0.19.0

### Minor Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `decorators: ClassDecorator[]` on every module that mounts controllers — `AgentModule` (its routes, the protocol adapters' and the engine's), `AgentDashboardModule`, `AgentChannelsModule`, `AgentPoppyConnectionsModule`, `AgentMediaAttachmentsModule` and `AgentMcpServerModule` (added after the agent's own guard and filter) — the ecosystem's convention, like `@nestjs/mcp`'s: decide who reaches the routes with the official tools, e.g. `[UseGuards(AuthenticationGuard), Can(AgentPolicy, 'chat')]`. They are applied to a subclass of each controller made for that registration (`withControllerDecorators` in core), so nothing sticks to the shared classes or leaks into another registration. Without them the routes stay open to `@nestjs/authorization`'s deny-by-default guard (`CanAnyone()`), and a `@Can()` passed here is still checked.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Who reaches the agent's routes is decided only with NestJS's own tools — `decorators` on the module, or the app mounts the routes itself (`routes: false`) — with `@nestjs/authentication` / `@nestjs/authorization`. The options that did it before are gone:

  - `guards` on `AgentModule` and on the media upload routes → `decorators: [UseGuards(MyGuard)]` (a function works too, as a guard instance: `UseGuards({ canActivate })`). `guards` registered each guard class as a provider of the module; `decorators` does not need to (Nest builds a `UseGuards` class in the module itself), but whatever the guard injects must now resolve in the agent's module: export it from a global module, or from a module in `forRootAsync({ imports })`. A guard that injects an app service and moved over as-is fails the boot with an unresolved dependency until it does.
  - The AI-gateway console's own sign-in — `dashboardAuth` (session and login modes), its `/auth/*` routes, the session cookie, `forRootAsync` (which only built `dashboardAuth`), and the `/react` launcher and `/client` session helpers (`openAgentConsole`, `OpenAgentConsoleButton`) → the app's own session, and `decorators` or `routes: false` on `AgentDashboardModule`; its `guards` → `decorators`.
  - In production the console refuses to boot with neither `decorators` nor `routes: false`, so it is never served open by default.

  An engine's own controllers (OpenCode's tools endpoint) keep their own authentication and do not take the app's `decorators`.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Mount the agent's routes yourself, as NestJS's own packages let you. `AgentModule.forRoot({ routes: false })` and `AgentDashboardModule.forRoot({ routes: false })` mount no controllers while everything else runs, and the controllers are exported to extend under your own path and decorators (`ChatController`, `ThreadsController`, `ToolCallController`, `QuotaController` and `AgentsController` are now exported too). `AgentMcpServerModule.forRoot({ path: false })` mounts no endpoint: serve `@nestjs/mcp`'s `McpHttpService` from a controller of your own behind `AgentMcpAuthGuard` and `McpChallengeFilter`, which whoever imports the module can now use. The docs recommend, in order: mounting the routes yourself and protecting them with `@nestjs/authentication` / `@nestjs/authorization`, then `decorators`, with `guards` kept for compatibility.

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tool authorization is NestJS's `@nestjs/authorization`. A tool's `@Can()` — on an `@AiTool` class or its `execute()`, on an `@AgentFunction()` method, on a route exposed with `@Mcp()` — is read off the decorator: an ability that needs only the user decides whether the model (or an MCP client) is offered the tool, asked of `AuthorizationService` for the turn's actor, and the guard checks every call; an ability whose arguments read the call is the guard's alone. `staticCanArgs(...)` marks fixed arguments so they gate the offer too.

  Breaking:

  - `ability: string` is gone from `ToolSpec`, `@AiTool`, `@Mcp()`, `@Agent({ handoff })`, `genuiTools` / `AgentGenuiModule` and the MCP-client and Poppy options. Tools with nothing to decorate take `can: [{ policy, ability }]` instead; `@Mcp({ ability })` refuses the boot and points at `@Can()`.
  - `@dudousxd/nestjs-agent-authz` is removed (`AgentAuthzModule`, `AuthzRolesPolicy`): use `@nestjs/authorization`'s `AuthorizationModule` and `@Can()`.
  - A tool that requires an ability with no `AuthorizationModule` imported reaches nobody (fail closed); an `@AiTool` whose `@Can()` reads the call refuses the boot without `AiModule`, since only its guard could check it.

  `AuthorizationModule`'s global guard denies whatever declares no `@Can()`. The library's own controllers, and the tools it governs (`@AiTool`, this library's `@AgentFunction()`), carry `CanAnyone()` (`Can.Anyone()`'s mark, without the dependency): the actor resolver, `guards` and the roles policy decide who reaches them, and a `@Can()` they declare is still checked.

## 0.18.0

### Minor Changes

- [#396](https://github.com/DavideCarvalho/nestjs-agent/pull/396) [`c50a292`](https://github.com/DavideCarvalho/nestjs-agent/commit/c50a292932182c78318e6eccfcef70310660c931) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - One usage ledger for every AI cost, and where a run's time goes (paired with `@adonis-agora/agent`).

  - `AgentService.recordUsage(input, { throwOnError? })` records AI spend from outside agent turns (transcription, TTS, batch embeddings, direct SDK calls): `actorRef` (`null` → `PLATFORM_ACTOR_REF`, `'@platform'`), `feature`, `modelId`, `provider`, tokens, `audioSeconds` / `characters` / `requests`, `costUsd` / `costSource`, optional `threadId` / `runId` / `tenantRef` / `metadata`. Never throws unless `throwOnError`; answers `{ recorded }`. Framework-free as `recordAiUsage` / `aiUsageRow` in core.
  - `RecordUsageInput.threadId` is optional and gains `runId`, `feature`, `provider`, `tenantRef`, the units and `metadata`; `UsagePurpose` gains `'external'`. Drizzle and MikroORM relax `agent_token_usage.thread_id` at boot (the FK and cascade stay) and add the new columns. Agent-turn rows are labelled `agent:<agent name>`.
  - New `aviary:agent:usage.recorded` diagnostic for every ledger row (amounts and attribution, never content); `AGENT_DIAGNOSTIC_EVENTS` has 14 events.
  - Governance: `spendByFeature` / `usageBreakdown` (shared `bucketByFeature` / `bucketUsageBreakdown`), `RecentRunRow` timing totals, `GovernanceRunDetail.timings`.
  - Run timings on `agent_run` (`queue_ms`, `model_ms`, `tools_ms`, `model_calls`, `tool_calls`, `timings`), from the runtime's run `createdAt`, the `llm.turn` span and the `tool.execution` measurement, journaled with the steps that measured them. `run.finished` / `run.failed` / `run.cancelled` carry `queueMs`, `modelMs`, `toolsMs`, `modelCalls`, `toolCalls`, `stepTimings`; `runEndTimings(error)` hands a failure's to the runner.
  - Testing: `USAGE_LEDGER_STORE_CONTRACT`. Dashboard: spend by feature and a "where the time went" run panel.

## 0.17.0

### Minor Changes

- [#386](https://github.com/DavideCarvalho/nestjs-agent/pull/386) [`70a6f26`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a6f26f5d7eaa7502ef34069f23b1b1fac8b503) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Run metrics: time to first token, cost and model on the run, and settle diagnostics with context.

  - `run.finished` carries `durationMs`, `ttftMs` (turn start to the first non-empty `text` frame), `costUsd` (sum of the model calls with a known cost), `modelId` (the last call's) and the run's context (`actorId`, `agentName`, `tenantRef`, `parentRunId`). The start is the journaled `run:started-at` and the first-text instant is journaled with the checkpoint that wrote it, so a resumed run keeps its figures.
  - `run.failed` gains `threadId`, `durationMs` and `context` (it keeps `message`); the new `run.cancelled` is published instead of it when a run is stopped — by the inline and durable runners and by OpenCode. `runDurationMs(error)` and `agentRunContext(input)` give a runner the same figures.
  - `tool-call` gains `toolCallId` and `replayed: true` (an outcome re-published by a durable replay); its `durationMs` is now measured inside the `tool:<callId>` checkpoint, or on the worker for a dispatched call.
  - `agent_run` gains nullable `ttft_ms`, `cost_usd` and `model_id` (in-memory, Drizzle — added by `ensureAgentSchema` — and MikroORM, schema revision 4); `RecordRunEndInput` and `RecentRunRow` carry them, and `RunMetrics` gains `ttftP50Ms`/`ttftP95Ms` over completed top-level runs.
  - Dashboard: a TTFT stat in Reliability, TTFT/cost/model in the run detail, and `run.failed`/`run.cancelled` in the live feed. Telescope: a TTFT distribution and TTFT p50/p95 stats, failures by code and a cancelled count.

## 0.16.0

### Minor Changes

- [#375](https://github.com/DavideCarvalho/nestjs-agent/pull/375) [`94d74ba`](https://github.com/DavideCarvalho/nestjs-agent/commit/94d74ba70bf5ed7250ee30a2ce1820b01fbb3284) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: the sandbox's code is checked before a call is accepted, and every UI call is recorded as telemetry for a new dashboard page.

  - **Validated before accepted.** `ui__sandbox` (and a `Sandbox` inside a `ui__render` tree) parses its JSX with the frame's own transpiler plus acorn/acorn-jsx, and its HTML scripts, `on*=` handlers, `jsFunctions` and `jsExpressions` with acorn. It checks that `App` exists, refuses any bridge other than `agent.send` (`flippy.send(…)`, `window.x.send`, `agent.post`) and any `<Component>` the kit's docs do not have, and warns about undeclared props. The model gets a short error with line, column and a one-line fix: `` invalid Sandbox code: jsx line 12:5: `flippy.send` — the bridge is `agent.send(payload)`  ``. A component of your own can do the same with `defineComponent({ check })`. The parsers load on first use, server side only. `validateSandboxCode` is exported.
  - **An example per mode.** `ui__sandbox`'s description ends with one minimal valid call: JSX with the kit, or HTML. The JSX is a quoted JSON string. It adds about 70–77 prompt tokens (o200k), only on turns that offer `ui__sandbox`.
  - **Telemetry.** Genui tools are marked `ToolSpec.genui` (`{ mode, telemetry? }`). For each UI call the loop records tool, channel, mode, model, attempt, validity (`first_try` / `retried` / `failed`), error category, the call's share of its step's tokens and cost, and the time from turn start to its first and complete frame. It goes through the new optional `AgentStore.recordGenuiCalls`, into the in-memory store, or into the library-owned table `agent_genui_call`, which the Drizzle (`ensureAgentSchema`) and MikroORM (boot heal) stores create themselves.
  - **OpenCode.** The UI calls OpenCode's code mode makes through the MCP endpoint are recorded too, with attempts counted per run (`GenuiRunRecorder`). There the tokens are not split per call and the frames are not timed.
  - **Privacy.** A row is metadata only, with quoted values scrubbed from error messages. Nothing app-side needs migrating. `telemetry: { samplePayloads: true }` also stores the call's input, for debugging only. `telemetry: false` records nothing.
  - **Dashboard.** A new "Generative UI" page, backed by `GET <api>/genui` and the optional `AgentGovernanceQueries.genuiStats`, shows first-try success per tool and model, common errors, UI cost per turn and per day, and p50/p95 time to first and complete frame.

## 0.15.5

### Patch Changes

- [#336](https://github.com/DavideCarvalho/nestjs-agent/pull/336) [`80630c6`](https://github.com/DavideCarvalho/nestjs-agent/commit/80630c660568a6d57c68effc50abdf85a1da8501) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An independent proposal's tool-call record follows the proposal. In `actionApprovalMode: 'independent'` the turn records the call as `proposed` and ends; approving, executing, rejecting, expiring or superseding the proposal only changed the proposal row, so the dashboard (and anything reading `agent_tool_call`) showed an executed action as PROPOSED forever. Every store (in-memory, MikroORM, Drizzle) now settles the call on each proposal transition, in the same write path: `executed` with the output, `failed` with the error, `rejected`, or `expired` (lapsed, or superseded by a newer proposal). New in core: `toolCallUpdateForProposal` / `toolCallUpdateForTransition`; in testing: `PROPOSED_TOOL_CALL_CONTRACT`. The Drizzle read-model accepts the `proposed` status filter, and the dashboard shows `proposed` as live.

## 0.15.4

### Patch Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `aviary:agent:quota.exceeded` is now published when the send gate refuses a turn with `429`, and when the message queue pauses on quota. Before, only the loop's legacy `deps.quota` path published it, and `AgentModule` never sets that path, so the dashboard and Telescope never saw a quota refusal.

  `AgentQuotaExceeded` now has optional `period`, `reason`, `usedUsd` and `limitUsd`. `usedTokens` and `limitTokens` are now optional, because a USD-only spend cap has no token figures. The dashboard's live feed shows a USD ceiling when the window has no token ceiling. Also fixed the `QuotaProvider` JSDoc: the option is `AgentModule.forRoot({ quota })`, not `quotaProvider`.

## 0.15.3

### Patch Changes

- fix(deps): update react monorepo to v19.3.0 ([#172](https://github.com/DavideCarvalho/nestjs-agent/issues/172))

## 0.15.2

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.2 ([#151](https://github.com/DavideCarvalho/nestjs-agent/issues/151))

## 0.15.1

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.1 (#110)

## 0.15.0

### Minor Changes

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Record which run delegated a run.

  `RecordRunStartInput.parentRunId` is populated for awaited and detached children alike, by both
  runners — and all three stores dropped it on the floor. Each declared its own structural parameter
  for `recordRunStart` (`{ runId; threadId; actorRef; agentName?; promptHash? }`) instead of the SPI's
  input, so a field added to the input was accepted and discarded with nothing to fail.

  What that costs is the delegation tree. The durable runtime journals the parent→child edge, but only
  there: a reader of run ROWS — every reliability and cost surface — cannot pair a child with the turn
  that asked for it, so a delegation's spend is unattributable. For a **detached** child it is worse,
  because it outlives its parent's turn, so nothing in the transcript pairs them either.

  Both SQL adapters gain a nullable `parent_run_id` column on `agent_run` and persist it; the
  in-memory store carries it on its run row and its `GovernanceRunRow`. All three now take
  `RecordRunStartInput` itself, so the next field cannot drift the same way, and each adapter's spec
  round-trips a fixture typed `Required<RecordRunStartInput>` — which fails to COMPILE until the row
  can name what the input carries.

  The console reads the edge off `RecentRunRow`: the run drill-down names the run that delegated the
  one being read, which for a detached child is the only link back to the turn that asked for it.

  **Upgrading.** Nothing to run by hand on either adapter.

  - MikroORM: `ensureAgentSchema` heals it, and the column is appended last, so the diff is a plain
    `alter table agent_run add column parent_run_id text null` on every dialect — no SQLite table
    rebuild.
  - Drizzle: `CREATE TABLE IF NOT EXISTS` is inert against an existing table, so `parent_run_id` is
    also registered in the additive-column pass and lands on the next boot.

  Runs recorded before the upgrade keep `parent_run_id` null: the edge for a turn that has already
  finished exists only in the durable journal, and is not backfilled.

### Patch Changes

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Offer `cancelled` in the run status filter.

  The recent-runs table is filtered server-side, so the dropdown is the only way to ask for a status —
  and it listed `running`, `completed` and `failed`. Cancelled runs were being written and were
  unreachable in the console: the one terminal an operator most often wants to exclude from a failure
  count could not be selected, in or out.

  The terminals now come from a `Record<RecordRunEndInput['status'], string>`, so a fourth terminal
  added to the SPI has to be answered for here before this file compiles.

  **Upgrading.** Nothing to run — a dashboard asset rebuild picks it up.

## 0.14.1

### Patch Changes

- [`fe9fb99`](https://github.com/DavideCarvalho/nestjs-agent/commit/fe9fb9985131643ad9b2733a3c3658decdc585ab) - Add NestJS 12 to the supported peer range.

  Every `@nestjs/common`, `@nestjs/core` and `@nestjs/platform-express` peer that read
  `^10.0.0 || ^11.0.0` now reads `^10.0.0 || ^11.0.0 || ^12.0.0`. NestJS 12.0.1 shipped the framework
  as pure ESM and raised its floor to Node >= 20.19; these packages are already `"type": "module"`,
  so nothing needed porting — the turn loop, the `/api/agent/*` controllers, HITL approval as a durable
  signal, the stores and the dashboard all behave identically on 11 and 12.

  The dev and test matrix moved to the 12.x line with the ranges, including the demo app, so the added
  range is tested rather than merely declared: build, both typecheck passes, and the unit and
  database suites are green against 12.0.1.

  11 and 10 stay in every range. Nothing in the source depends on a 12-only API, so the widened range
  is additive and a consumer still on 11 sees no change.

## 0.14.0

### Minor Changes

- [#57](https://github.com/DavideCarvalho/nestjs-agent/pull/57) [`c8ba932`](https://github.com/DavideCarvalho/nestjs-agent/commit/c8ba932cf17f230934b6c8bc860e5fbf7b2a12cf) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Sections that fetch only when you open them, fail out loud, and open their rows

  The governance console had one `refetchInterval: 5000` on the QueryClient, every one of its eleven
  queries mounted unconditionally at the top of `App`, and no error boundary anywhere. Those three
  facts compound: opening any single section fetched all nine, forever, and when a read failed the
  section rendered its empty state — "no spend in this range" is what a governance console said when
  the truth was "I could not ask".

  **One container per section, each owning its own reads.** `src/app/containers/` replaces the wall
  of hooks in `App` and the props drilled down through `ActiveSection`. A section that is not on
  screen issues no requests: loading Spend now costs `spend` + `top-threads`, and navigating to
  Reliability adds `reliability` and nothing else. The shell keeps two data sources of its own,
  because both have to outlive the section being viewed — the SSE subscription (reopening it per nav
  would reset the feed and make the header's connection dot lie) and the pending-approvals count
  behind the nav badge, which is the one number that must be true while an operator is looking
  somewhere else. It reads `approvalsPage({ page: 1, pageSize: 1 }).total`.

  **An error boundary per section, and error copy that says what to do.** A failed read now names
  itself, shows what the server actually said, and offers a retry when retrying could plausibly
  help — `describeError` distinguishes an unreachable API from a rejected session from a `501` that
  means "this host bound no store", because those lead to three different next actions and a red box
  saying "error" leads to none. Paged tables render their failures INLINE, next to the last page that
  did load, rather than throwing the whole section away over one bad page.

  **The interval is gone.** Freshness is `staleTime` per query plus react-query's own
  `refetchOnWindowFocus`, which the old config had explicitly disabled — fresh the moment someone
  looks, silent when the tab is in the background. Day-range aggregates go stale after a minute (a
  minute of traffic moves a 30-day rollup by a rounding error), activity lists after fifteen seconds,
  the HITL queue immediately, pricing after five.

  Removing the poll made the invalidation gaps it was hiding load-bearing, so both mutations were
  audited against what they actually change:

  - Deciding an approval invalidated `['approvals']` alone. It also flips that tool call's status,
    which `tool-calls`, `tool-calls-page` and an open `run-detail` all render, and a rejection
    increments the tool's `rejected` count in `tool-stats`. All of them now.
  - Upserting a price invalidated `['pricing']` alone. Cost is priced at READ time —
    `governance/compute.ts` estimates from the price table for every ledger row with no
    provider-reported cost — so a price edit retroactively restates historical spend. `spend`,
    `top-threads` and `thread-detail` are invalidated too, or the console shows a new rate next to
    totals computed from the old one.

  **Suspense for a section's spine, plain queries for its tables.** `useSuspenseQuery` gives loading
  and error handling for free but has no `placeholderData`, so a paged table on it would unmount into
  a fallback on every page click. It also waterfalls, which is measured rather than assumed: with two
  suspense hooks side by side, loading Spend against a dead API issued `spend` twice and `top-threads`
  zero times, because the first throws and the render never reaches the second. Equal-standing reads
  go through `useSuspenseQueries` now.

  **Wired up what the server gained in 0.13.** The approvals inbox is paged over `approvals-page` and
  states its backlog outright ("2 of 7 waiting") instead of silently truncating at 50 — a queue that
  hides its own depth is the worst failure a human-in-the-loop surface has. Every table row opens a
  drill-down drawer: a run shows its full error text (the table could only truncate it), its thread
  headline and its tool calls; a thread shows its lifetime token/cost rollup, its newest runs and its
  newest messages, and links to `#/reliability?threadId=…` for all of them, which works because
  `where[threadId]` on `runs-page` no longer 400s. A `404` from either detail says the row is gone
  rather than showing a generic failure. The drawer is a native `<dialog>`, so the focus trap, the
  inert background and Esc-to-close come from the platform. The Tools table shows p50 next to p95.

  `ToolCallActivityRow.runId`, `PendingApprovalRow.runId` and `ToolStatRow.p50ExecutionMs` are
  REQUIRED in the typed client now. They were optional only because the previous change did not own
  the mock data that would have broken; the server has always sent all three, and a drill-down that
  has to null-check a field the API guarantees is a drill-down written against a lie.

  Section-local page and filter state is a deliberate trade: leaving a section and returning clears
  its filters, in exchange for eight unviewed sections not holding page state for tables they are not
  rendering. Filters worth surviving a nav belong in the URL, which is what the `threadId` deep link
  is.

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

- [#54](https://github.com/DavideCarvalho/nestjs-agent/pull/54) [`c303eda`](https://github.com/DavideCarvalho/nestjs-agent/commit/c303eda81d72db799a896e8d651765deb2cd5a03) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Draw the governance console's charts with recharts, so they can be read rather than just looked at.

  The spend trend, the run/failure trend and both share donuts were hand-rolled inline SVG. They had no
  interactivity of any kind — no hover, no tooltip, no axes — so the only way to learn what a day cost
  was to guess from the curve's height. The trends were also drawn into a fixed 720-wide `viewBox` with
  `preserveAspectRatio="none"`, which stretched the geometry horizontally at every other container
  width; stroke weights and dot radii distorted along with it.

  All three are now recharts, inside a `ResponsiveContainer` that re-measures instead of scaling:

  - Tooltips give the exact value and the day it belongs to. The run/failure tooltip also states that
    day's failure rate, which previously could only be eyeballed from the gap between two lines.
  - Real x/y axes, tick labels, and a `<figcaption>` naming the range and the peak — an ops console is
    read far more often than it is hovered.
  - Keyboard-navigable plots (recharts' accessibility layer, on by default in v3) and honest semantics:
    a `<figure>`/`<figcaption>` pair rather than a `role="img"` wrapper around interactive content.

  Chart chrome (axis ticks, grid hairlines, hover cursor, tooltip surface) is themed once in
  `src/app/chart-ui.tsx` against the console's existing CSS custom properties, so the charts read as
  part of the console rather than as a library's defaults.

  `recharts` is declared as a real dependency of this package, never as an undeclared import — and it is
  reachable only from the SPA under `src/app/`, which is pre-built into `dist/spa`. The published
  `./react` entry still resolves to four modules and pulls in no charting code, so a host that imports
  `<OpenAgentConsoleButton />` does not get recharts in its bundle. The SPA build now emits recharts as
  its own chunk (~408 kB raw / ~118 kB gzip) so console releases do not invalidate it in browser caches.

  The pure SVG-geometry modules `trend-path.ts` and `run-trend-path.ts` are gone — recharts owns that
  projection now — replaced by `trend-summary.ts` (range/peak/total for the captions) and `format-day.ts`
  (calendar-day labels that never go through `Date`, so a `YYYY-MM-DD` never renders as the day before
  in a negative-offset timezone). Both are unit-tested, as their predecessors were.

- [#58](https://github.com/DavideCarvalho/nestjs-agent/pull/58) [`2301c39`](https://github.com/DavideCarvalho/nestjs-agent/commit/2301c39cb162c04b44cdc7b40296e01cc3b98174) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Bring the governance console onto the shared Aviary look, and onto shadcn/Base UI primitives.

  The console's neutrals had drifted from the other three consoles on every single value (`#08080b`
  vs `#09090b`, `#e8e8ee` vs `#e7e7ea`, and four more nobody had chosen). They now match `AVIARY-UI.md`
  byte for byte, with `--live` adopted for in-flight states; the violet `--accent` stays, because that
  is the deliberate per-console signature.

  While normalising them this turned up a bug nothing could see: Tailwind 3 cannot apply an opacity
  modifier to an arbitrary `var()` colour, so `bg-[var(--accent)]/10` compiled to **no rule at all**.
  Every tinted surface in the console — the active nav pill, the Approve/Reject buttons, the failure
  panels' borders — was rendering untinted, and a missing background is indistinguishable from one
  that was meant to be absent. The tokens are now declared as Tailwind colour functions that
  `color-mix` the modifier in, so those tints exist for the first time.

  The hand-rolled kit is rebuilt on vendored shadcn primitives (Button, Badge, Input, Card, Table,
  Select, Tabs, Tooltip, Popover, Dialog) generated against those tokens, with Base UI underneath.
  `Stat`, `BarMeter`, `StatusPill` and `Pagination` are kept but now sit on the same primitives. The
  drill-down drawer is a Base UI Dialog rather than a native `<dialog>`, so an overlay that has to
  paint over it can. Base UI, `class-variance-authority`, `clsx` and `tailwind-merge` are
  devDependencies: this package ships a pre-bundled SPA and its published entries import none of them,
  so a host installs nothing extra.

## 0.13.1

### Patch Changes

- [#41](https://github.com/DavideCarvalho/nestjs-agent/pull/41) [`a32a2da`](https://github.com/DavideCarvalho/nestjs-agent/commit/a32a2daedd07ea1fe2aa8297b3d4fbb3de8178aa) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix the console launcher spinning forever after a Back navigation. `useOpenAgentConsole` keeps `isPending` true after a successful mint on purpose — the page is leaving, and clearing it flashes a "ready to click again" button. With the browser's back/forward cache the page is frozen rather than destroyed, so pressing Back restored the launcher with that flag still set: a permanent spinner on a permanently disabled button. The hook now clears `isPending` on `pageshow` with `persisted: true` — a bfcache restore only, so a fresh load and a mint that is still genuinely in flight both keep their current behaviour.

## 0.13.0

### Minor Changes

- [#37](https://github.com/DavideCarvalho/nestjs-agent/pull/37) [`8378970`](https://github.com/DavideCarvalho/nestjs-agent/commit/8378970805d0e420108966f9af79ef978351af6f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **React tier for the console launcher: `useOpenAgentConsole` / `openAgentConsoleMutationOptions` / `<OpenAgentConsoleButton>`, from the new `@dudousxd/nestjs-agent-dashboard/react` subpath.**

  `openAgentConsole` is headless on purpose, but every React host was then rewriting the same three
  things around it: an in-flight flag, an error slot, and a button that disables itself. Three tiers
  now, pick the one that fits:

  ```tsx
  import { OpenAgentConsoleButton } from "@dudousxd/nestjs-agent-dashboard/react";

  <OpenAgentConsoleButton
    headers={() => ({ Authorization: `Bearer ${token()}` })}
  />;
  ```

  - **`<OpenAgentConsoleButton>`** — drop-in. Deliberately unstyled: a bare `<button>` that forwards
    `className`/`style`/every other button prop, so it inherits the host's design system rather than
    importing CSS that fights it. Disables itself and sets `aria-busy` while the mint is in flight.
    A refusal renders as `<p role="alert">` by default — a launcher that silently does nothing reads
    as broken rather than forbidden. `renderError` substitutes your own node; `renderError={null}`
    opts out for a host that surfaces errors its own way.
  - **`useOpenAgentConsole(options?)`** → `{ open, isPending, error, reset }` — the state a launcher UI
    needs, your markup. `open()` never rejects; the refusal lands in `error` as `ConsoleSessionError`.
    It deliberately does **not** clear `isPending` on success: the navigation is already underway, and
    flipping back to idle flickers "ready to click again" on a page that is leaving.
  - **`openAgentConsoleMutationOptions(options?)`** → `{ mutationKey, mutationFn }` — the shape
    `useMutation` takes, so a host already on TanStack Query wires the launcher into its own cache,
    devtools and error handling with no adapter. This package never imports `@tanstack/react-query`,
    so a host that doesn't use Query pays nothing.

  `react`/`react-dom` are **optional** peer dependencies: a host that only mounts
  `AgentDashboardModule` is not forced to install React. The `./react` entry also re-exports the
  `./client` console-session primitives, so a React consumer needs one import path rather than two.

  Additive only: nothing existing changes.

## 0.12.0

### Minor Changes

- [#35](https://github.com/DavideCarvalho/nestjs-agent/pull/35) [`8cac7dd`](https://github.com/DavideCarvalho/nestjs-agent/commit/8cac7dd65ef59b778f32e633ccaa4ec1d3f9d0a3) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Headless console launcher: `openAgentConsole` / `mintAgentConsoleSession` / `agentConsoleSessionUrl`, exported from `@dudousxd/nestjs-agent-dashboard/client`.**

  The console is entered from the HOST's app: a browser navigation to it carries no identity, so
  something inside the host has to mint the Mode A session cookie first (an XHR that _does_ carry the
  host's auth), then navigate. Every host was writing that by hand, which meant hardcoding two things
  this package owns:

  - **the session endpoint's path** — `<basePath>/auth/session`. Nothing tells a host when that moves; the break
    only shows up as a runtime 404 after a version bump.
  - **`redirect: 'manual'`** — and this one is a real trap. `fetch` follows redirects by default, so a
    host whose auth layer rewrites a 401 into a sign-in redirect gets a resolved 200 against the
    sign-in HTML. `response.ok` reads true, the caller navigates, and the user lands in a console with
    no session — indistinguishable from a permissions bug. The helper detects the redirect (browser
    opaque response _and_ Node/undici 3xx) and throws a message naming the likely cause.

  ```ts
  import { openAgentConsole } from "@dudousxd/nestjs-agent-dashboard/client";

  await openAgentConsole({
    headers: () => ({ Authorization: `Bearer ${token()}` }),
  });
  ```

  No UI: the host owns the button, the page and the copy. `headers` accepts a sync or async function
  so a refreshing token is read at call time rather than captured at wiring time. `fetch` and
  `navigate` are injectable (tests, routers, non-browser callers). A refused mint throws
  `ConsoleSessionError` (carrying `status` and `url`) and **does not navigate** — a denied user gets a
  real error instead of the console's "no session" page.

  Additive only: nothing existing changes.

## 0.11.0

### Minor Changes

- [#33](https://github.com/DavideCarvalho/nestjs-agent/pull/33) [`a67ccd9`](https://github.com/DavideCarvalho/nestjs-agent/commit/a67ccd9fefe4605816995a78c4da9f69495000c9) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **`dashboardAuth.unauthenticatedPage` — hosts can now render the console's unauthenticated page themselves.**

  Under Mode A, a browser reaching the console without a session is redirected to
  `<basePath>/auth/session-required`, which served a fixed, library-rendered card: _"Open this console
  from your application."_ Deliberately generic, because the library cannot know who hosts it — it
  can't name the host's launcher, link to it, or look like the rest of the host's product.

  The new `unauthenticatedPage` hook hands the whole response to the host:

  ```ts
  dashboardAuth: {
    secret: process.env.AGENT_DASHBOARD_SECRET,
    session: (request) => resolveAdmin(request),
    unauthenticatedPage: ({ request, response, basePath }) => {
      (response as Response).status(401).render('console-locked', { returnTo: basePath });
    },
  }
  ```

  It receives the platform-native request/response (Express, Fastify — same `unknown` typing as
  `session`, for the same reason) plus `basePath`, and owns the response: it must write AND end it. It
  changes what `<basePath>/auth/session-required` _contains_, not the flow that reaches it, so the
  existing redirect behaviour is untouched.

  Fail-closed by construction: the hook only ever runs on a request that has ALREADY been denied, so
  it cannot grant access — an accompanying test asserts the API stays `401` and a page navigation is
  still bounced even when the hook answers `200`. A hook that throws, or that returns without writing,
  logs one warning and falls back to the built-in page rather than hanging the request or turning a
  denial into a `500`. It is also not a mode: `unauthenticatedPage` alone still fails boot on the
  existing "at least one of `session` or `login`" check. Under Mode B the route continues to `404` —
  configuring a page hook does not conjure it into being.

  Not a replacement for Mode B's built-in login form. A host that wants its own _login_ UI combines
  Mode A with this hook and posts to `<basePath>/auth/session` from its own page; that mint endpoint
  is the supported primitive for it.

  Fully backward compatible — omit the option and the built-in page is unchanged.

## 0.10.1

### Patch Changes

- [#28](https://github.com/DavideCarvalho/nestjs-agent/pull/28) [`bbea1b7`](https://github.com/DavideCarvalho/nestjs-agent/commit/bbea1b70bb4feebbefffb8f96d4781770d44be9d) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **`dashboardAuth` fixes: `modes` is now load-bearing, and `revalidate` no longer stampedes under concurrent requests.**

  - `ResolvedDashboardAuth.modes` (computed by `resolveDashboardAuth`, exported on the published type) is now the single source of truth every mode-gated route reads — `DashboardAuthPageGuard`'s deny target and `AgentDashboardAuthController`'s login/session/session-required/logout branches all switched from hook-presence truthiness (`!!auth.login`/`!!auth.session`) to `auth.modes.includes(...)`. For any config built through `resolveDashboardAuth` (the only supported path) this is behavior-neutral — `modes` and hook presence were always in sync there by construction. It only matters for a host that hand-builds `ResolvedDashboardAuth` directly (bypassing the resolver) with `modes` and hook presence disagreeing; that case now follows `modes`.
  - `revalidate` de-dupes concurrent renewals of the same session (same user + cookie generation) into a single host call. Previously every in-flight request carrying the same past-half-life cookie invoked `revalidate` independently — a console page load firing N parallel API calls could trigger up to N host round-trips before the refreshed cookie landed. Each request still gets its own renewed `Set-Cookie`; only the host round-trip is now shared. The `RevalidateHook` doc comment is corrected to match.

  No action needed for existing `dashboardAuth` configs — both fixes are behavior-neutral for any config built the normal way (via the `dashboardAuth` module option).

## 0.10.0

### Minor Changes

- [#26](https://github.com/DavideCarvalho/nestjs-agent/pull/26) [`a5e34a9`](https://github.com/DavideCarvalho/nestjs-agent/commit/a5e34a9ef8f9013aba6113e719dd2a0ce6e67500) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Dashboard auth gains Mode A (`session`) and a `revalidate` hook; `login` is now optional.** Previously the AI-gateway console could only be gated by the built-in, server-rendered `login` screen — forcing a host that already has its own identity provider (SSO/OIDC/whatever) to invent a shared credential this library could check. And once a session cookie was minted, the sliding renewal that kept an active tab logged in never re-checked the user, so a deactivated or demoted operator kept console access for as long as the tab stayed open.

  - `dashboardAuth.session?: (request) => SessionUser | null` — the host frontend, already carrying its own auth, POSTs to `<basePath>/auth/session`; the hook validates the raw request and returns the session user (or `null` to deny), and the library mints its usual signed cookie from that. No credential this library understands ever exists.
  - `dashboardAuth.login` is now optional (Mode B, a standalone fallback with no host frontend/IdP to lean on) — at least one of `session`/`login` is still required, or `resolveDashboardAuth` throws at boot (an un-mintable gate is a boot error, not a silently-open or silently-stuck console).
  - A Mode-A-only mount serves a small instruction page in place of the login redirect (there is no login page to redirect to) when a page-level request has no valid session.
  - `dashboardAuth.revalidate?: (session) => Promise<boolean> | boolean` — re-checks a _live_ session on the sliding renewal path (at most once per `ttl/2` per cookie generation, per in-flight request — concurrent requests still carrying the same not-yet-renewed cookie each invoke it, so a page load firing N parallel calls can trigger up to N before the refreshed cookie lands). Returning `false`, or throwing, clears the cookie and denies the request in place — the same treatment as an absent cookie. Distinct from `session`: that hook reads the host's own auth off a fresh request, which a console XHR does not carry; `revalidate` receives the already-minted session instead. `revalidate` alone cannot mint a session, so it doesn't count toward the `session`/`login` "at least one" requirement.

  Compatible with existing `dashboardAuth: { secret, login }` configs unchanged.

## 0.9.1

### Patch Changes

- [`dc4a586`](https://github.com/DavideCarvalho/nestjs-agent/commit/dc4a5866c3225602c8887c569751f5e5ceedf830) - Fix: the built-in `dashboardAuth` login screen no longer rejects an empty password before it
  reaches the host `login` hook. Previously `AgentDashboardAuthController` blocked any POST with a
  blank password with the generic uniform-failure redirect, so a host whose `login` hook only checks
  the username/email (password deliberately ignored) could never sign in through the built-in form.

  Password is now optional end-to-end: `username` stays required (non-empty, trimmed), and
  `password` is passed through to `login` AS-IS — `''` when blank or omitted — so the hook alone
  decides whether an empty password is accepted. The uniform-failure semantics (identical response
  for an unknown user and a wrong/rejected password, no user enumeration) are unchanged. A malformed
  password shape (present but not a string) is still rejected before the hook runs.

## 0.9.0

### Minor Changes

- [`f614883`](https://github.com/DavideCarvalho/nestjs-agent/commit/f614883c65685f1aeb494a43aaab93e30a281281) - Add `dashboardAuth`, a built-in cookie-session login screen for the AI-gateway console — the
  simplest way to protect `/ai-gateway` when the host has no ready-made guard the console can reuse
  (e.g. header-only auth a browser navigation can't attach). Mirrors
  `@dudousxd/nestjs-telescope`'s `dashboardAuth` mechanics (stateless HMAC-SHA256 signed cookie,
  `node:crypto` only, no JWT dependency), adapted to a server-rendered login page since this
  package's console is a built React SPA with no auth-aware UI of its own:

  - `AgentDashboardOptions.dashboardAuth: { secret, ttl?, login }` — a required signing secret, an
    optional cookie TTL (default `8h`, sliding renewal past 50% TTL), and a `login(username,
password)` hook the host wires to its own user store. Missing `secret`/`login` is a boot error
    (fail closed).
  - `AgentDashboardModule.forRootAsync({ useDashboardAuth, inject, ... })` for a `login` hook that
    needs injected services (e.g. an EntityManager) — `basePath`/`apiBasePath`/`guards` stay static
    (module-build-time), only the auth config is resolved through DI.
  - A dependency-free login page at `<basePath>/auth/login` (GET renders the form, POST validates
    and mints the cookie) plus `POST <basePath>/auth/logout`. Bad credentials get a uniform,
    generic failure — the response is identical for an unknown user and a wrong password, so the
    endpoint never reveals which one was wrong.
  - Built-in guards, no-ops unless `dashboardAuth` is configured: an unauthenticated PAGE navigation
    is redirected (302) to the login screen (with a `returnTo` honored after login); an
    unauthenticated API call gets `401`. Composes with the existing `guards` option — AND semantics,
    both gates must pass — via APPEND-onto-baseline guard stamping (`guards.ts`), replacing the
    previous straight-REPLACE semantics.
  - Docs: a new "Console auth" section in the package README comparing `dashboardAuth` vs `guards`
    vs leaving the console open, with a cookie-guard example for the `guards` path.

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

- [`71b8d42`](https://github.com/DavideCarvalho/nestjs-agent/commit/71b8d42d211d28516929298c44e6868d8925cc02) - Live-testing fixes from the first dispatched-steps consumer:

  - **CRITICAL — durable turns on the BullMQ thin worker no longer corrupt their history.** The
    workflow's control-flow classification used `instanceof WorkflowSuspended`, but the thin worker's
    suspends throw `@dudousxd/durable-worker`'s `Suspend` — a different class — so every dispatched
    llm step's suspend was misclassified as a real failure: the failure path ran DURING the suspend,
    emitted extra checkpoints, and the resumed replay died with NondeterminismError ("Something went
    wrong: workflow suspended" on every turn). All three classification sites (workflow catch, the
    loop's `isControlFlowError` hook, the runner's start-suspend swallow) now use durable-core
    0.52.0's marker-based `isWorkflowControlFlowSignal` — the peer floor rises to
    `@dudousxd/nestjs-durable-core >= 0.52.0` accordingly.
  - **Dashboard mounted in an Inertia host:** an Inertia `<Link>` visit to the console received plain
    HTML and rendered it inside the client's about:srcdoc error modal, where relative assets die on
    CORS. The UI controller now answers `X-Inertia` requests with the protocol's own external-redirect
    mechanism (`409` + `X-Inertia-Location`), so in-app links full-load the console correctly.
  - **Approvals attribution defaults to the AgentModule-configured actor resolver** (`@Global`,
    already exported) — zero config for hosts whose console auth matches chat auth; the
    `approvalActorRef` override is now generically typed (`AgentDashboardOptions<TReq>`, mirroring
    `ActorResolver<TReq>`) for hosts where it differs.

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

## 0.5.0

### Minor Changes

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

## 0.4.1

### Patch Changes

- [#5](https://github.com/DavideCarvalho/nestjs-agent/pull/5) [`619a097`](https://github.com/DavideCarvalho/nestjs-agent/commit/619a09771830db31739594813b0b937b844939f6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Guards with dependencies now resolve: guard classes and the host's `imports` are threaded into
  `AgentApiModule` (the API controller's HOST module) and registered as providers on both host
  modules — enhancers DI-instantiate from their controller's own module, never a parent, so the
  previous wiring failed boot with "Nest can't resolve dependencies ... in the AgentApiModule
  context" for any guard that injects something.

## 0.4.0

### Minor Changes

- [#3](https://github.com/DavideCarvalho/nestjs-agent/pull/3) [`abb32bc`](https://github.com/DavideCarvalho/nestjs-agent/commit/abb32bc0396c65a59ee2b92a1a8b07d772215e31) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `AgentDashboardModule.forRoot()` gains a first-class `guards` option (`Type<CanActivate>[]`, stamped
  on both the SPA and API controllers via `@nestjs/common`'s own `@UseGuards` metadata — REPLACE
  semantics) plus an `imports` passthrough for the guards' own dependencies, replacing the "front the
  routes with your own guard" doc note with a real mechanism. A new `agentDashboardMountPaths()` helper
  returns the four route roots (UI + API, each with a `{*splat}`) a host's `setGlobalPrefix('api',
{ exclude })` needs to keep the dashboard resolving outside the prefix — mirrors
  `telescopeMountPaths()`.

  Every actor-scoped API row (`spend().byActor`, `GET top-threads`, `GET threads`) now carries an
  additive `actorLabel: string | null`, resolved via the optionally-injected `AGENT_ACTOR_DIRECTORY`
  (batched into one `resolveDisplay()` call per response) — `null` on every row when nothing is bound,
  so existing consumers keep working unchanged. `ActorsSection` renders the label when present.

  The dashboard API gains pricing CRUD backed by the optionally-injected `AGENT_PRICING_STORE`:
  `GET <api>/pricing` (list current prices) and `POST <api>/pricing` (upsert a model's price, minimally
  validated), both 501ing with a clear message when no pricing store is bound. A new "Pricing" tab in
  the SPA lists current rates and offers a minimal upsert form, replacing the hand-written pricing
  controller + curation UI consumers otherwise maintain themselves.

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
