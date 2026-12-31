# @dudousxd/nestjs-agent-mcp-server

## 1.0.2

### Patch Changes

- [#506](https://github.com/DavideCarvalho/nestjs-agent/pull/506) [`f4cfa7c`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4cfa7c14a01fbc6819d613fb787ca594e84d5dd) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The sandbox kit docs generator works with TypeScript 7.1, which moved its API from `typescript/unstable/sync` to `typescript/sync`; 7.0 keeps working. Turns on `@nestjs/ai` models honour the `chunkTimeout` that `@nestjs/ai` 1.1 added to model settings and `defaults`. The React package accepts `@streamdown/mermaid` 2 as well as 1. The MCP SDK dependencies are on their latest releases.

## 1.0.1

### Patch Changes

- [#494](https://github.com/DavideCarvalho/nestjs-agent/pull/494) [`5b73b23`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b73b23fed8ebdbbdbc6b04a011507a7f4827075) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A tool's input schema is converted to JSON Schema once per schema object instead of on every request and every model call. With 50 Zod tools, serving one MCP request takes 0.16 ms of CPU for registration instead of 29 ms, and one model call through the AI SDK adapter 1.2 ms instead of 5.7 ms. A tool whose schema depends on the caller (`describe`) hands over its own object, and is converted for each.

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 0.10.1

### Patch Changes

- [#451](https://github.com/DavideCarvalho/nestjs-agent/pull/451) [`7aa541b`](https://github.com/DavideCarvalho/nestjs-agent/commit/7aa541b6eac7e2323bd5ad5279bff8f653d3ca9e) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Accept the 1.0 releases of NestJS's official packages alongside the versions already supported: `@nestjs/ai` `^0.0.2 || ^1.0.0` and `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent`), `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-dashboard`), and `@nestjs/mcp` `~0.0.4 || ^1.0.0` with `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-mcp-server`, whose server binding already awaits `@nestjs/mcp` 1.0's now-async `McpServerFactory.create()`).

## 0.10.0

### Minor Changes

- [#435](https://github.com/DavideCarvalho/nestjs-agent/pull/435) [`d387d76`](https://github.com/DavideCarvalho/nestjs-agent/commit/d387d764a6983548b9d1a09e5c3964472e981d3e) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `devTools.actions` is now authorized per caller. Besides `'refuse'`, `'execute'` and a list, it takes a map of lib ids or tool names to a console `authorize` (`{ durable: authorizeByToken({ token }), durable_cancel_run: (ctx) => … }`, a tool key winning over its lib's), or a function `(request, { lib, tool, destructive, caller }) => boolean`. A refused action is neither listed nor callable; an action matching no key, a throw or `{ redirectTo }` refuses; each `authorize` runs once per request; refusals log at `debug`. The instructions say read-only unless the request is actually served an action. New types: `DevToolsActions` (widened), `DevToolsActionsMap`, `DevToolsActionsAuthorizer`, `DevToolsActionRequest`. The dev-tools contract version is unchanged.

## 0.9.1

### Patch Changes

- [#433](https://github.com/DavideCarvalho/nestjs-agent/pull/433) [`11be0dd`](https://github.com/DavideCarvalho/nestjs-agent/commit/11be0dd3c156bf39e940107571e7e09a51d5cee5) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Dev MCP tools no longer print `[circular]` for a value that appears twice in a result (the same object under two fields, or twice in a list). Only a real cycle is marked `[circular]` now.

## 0.9.0

### Minor Changes

- [#428](https://github.com/DavideCarvalho/nestjs-agent/pull/428) [`ff78ef4`](https://github.com/DavideCarvalho/nestjs-agent/commit/ff78ef4d39cc0c7496c650a9368afc5ecf4dbf11) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `devTools.authorize` gates the dev MCP endpoint's tools of libraries that have no console (resilience, authz, diagnostics, filter). It takes any console `authorize` form (function, class, lazy import, `{ policy, ability }`, gate name) and runs at most once per request; libraries with a console keep their own gate. Without it those libraries are open outside production and denied in production, with one boot warning naming them. A lib may now register without `authorize` when the slot `supports('endpoint-authorize')`, which the endpoint sets before any module registers. `@nestjs/authorization` is an optional peer (for the `{ policy, ability }` form).

## 0.8.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 0.7.0

### Minor Changes

- [#423](https://github.com/DavideCarvalho/nestjs-agent/pull/423) [`5e65baa`](https://github.com/DavideCarvalho/nestjs-agent/commit/5e65baa49572109362cb6acdb029f7b67c177060) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - A dev MCP endpoint at `/mcp/aviary`, on by default: it serves the developer tools Aviary libs register in the process-wide `Symbol.for('@dudousxd/aviary:dev-tools')` slot, each lib gated by its own console `authorize`. Configure it with `devTools: { path, exclude, actions, decorators }`, or turn it off with `devTools: false`. It is stateless and read-only by default. Results are capped at 48 KB, secret-looking keys are redacted, and every call is audited. It shares nothing with the product endpoint.

## 0.6.0

### Minor Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `decorators: ClassDecorator[]` on every module that mounts controllers — `AgentModule` (its routes, the protocol adapters' and the engine's), `AgentDashboardModule`, `AgentChannelsModule`, `AgentPoppyConnectionsModule`, `AgentMediaAttachmentsModule` and `AgentMcpServerModule` (added after the agent's own guard and filter) — the ecosystem's convention, like `@nestjs/mcp`'s: decide who reaches the routes with the official tools, e.g. `[UseGuards(AuthenticationGuard), Can(AgentPolicy, 'chat')]`. They are applied to a subclass of each controller made for that registration (`withControllerDecorators` in core), so nothing sticks to the shared classes or leaks into another registration. Without them the routes stay open to `@nestjs/authorization`'s deny-by-default guard (`CanAnyone()`), and a `@Can()` passed here is still checked.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The MCP server is NestJS's `@nestjs/mcp`. `AgentMcpServerModule` mounts `@nestjs/mcp`'s endpoint (Streamable HTTP, stateless, the 2025 and 2026-07-28 protocol revisions, stdio) and serves the agent's tools on it, beside whatever `@Tool()` / `@Resource()` / `@Prompt()` methods the application declares. What `@nestjs/mcp` has no word for stays this package's: the agent's `ActorResolver` (401 with its `WWW-Authenticate` challenge), the personal-agent `insufficient_scope` step-up, the `action` exposure policy, `allowedTools`, `@Mcp()` routes, and per-caller listing — the server built for a request registers only the tools its actor may use. Built on the MCP SDK v2 (`@modelcontextprotocol/server`).

  `@nestjs/mcp` has no hook for tools that are not decorated methods, nor for listing a tool to one caller and not another, so the module wraps its internal `McpServerFactory`; `@nestjs/mcp` is pinned (`>=0.0.4 <0.0.5`) and a test fails if the factory stops being found.

  Breaking:

  - NestJS 12, Node 22, `@nestjs/mcp` as a peer; MCP SDK v2 instead of `@modelcontextprotocol/sdk`.
  - Stateless: `McpSessionStore`, `McpSession` and the session-ownership checks are gone (every request is authenticated on its own), as are `AgentMcpServerController` and `createAgentMcpServer` — use `registerAgentTools(server, { actor, registry, policy })` on an SDK `McpServer`.
  - A tool the caller may not use is not registered for its request: calling it is the protocol's "tool not found", not a tool result. A status a `@Mcp()` route answered with is a tool result with `isError`, the status leading its text and in `_meta.httpStatus` (the SDK v2 reports whatever a tool throws as a result).
  - Zod 3 input schemas are advertised as a permissive object (no JSON Schema extension); calls are still validated against them.

  New: `mcp` passes `@nestjs/mcp`'s own settings through (`instructions`, `http.allowedHosts`, …), and `stdio: { actor }` serves the agent's tools over stdio as that actor.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tool authorization is NestJS's `@nestjs/authorization`. A tool's `@Can()` — on an `@AiTool` class or its `execute()`, on an `@AgentFunction()` method, on a route exposed with `@Mcp()` — is read off the decorator: an ability that needs only the user decides whether the model (or an MCP client) is offered the tool, asked of `AuthorizationService` for the turn's actor, and the guard checks every call; an ability whose arguments read the call is the guard's alone. `staticCanArgs(...)` marks fixed arguments so they gate the offer too.

  Breaking:

  - `ability: string` is gone from `ToolSpec`, `@AiTool`, `@Mcp()`, `@Agent({ handoff })`, `genuiTools` / `AgentGenuiModule` and the MCP-client and Poppy options. Tools with nothing to decorate take `can: [{ policy, ability }]` instead; `@Mcp({ ability })` refuses the boot and points at `@Can()`.
  - `@dudousxd/nestjs-agent-authz` is removed (`AgentAuthzModule`, `AuthzRolesPolicy`): use `@nestjs/authorization`'s `AuthorizationModule` and `@Can()`.
  - A tool that requires an ability with no `AuthorizationModule` imported reaches nobody (fail closed); an `@AiTool` whose `@Can()` reads the call refuses the boot without `AiModule`, since only its guard could check it.

  `AuthorizationModule`'s global guard denies whatever declares no `@Can()`. The library's own controllers, and the tools it governs (`@AiTool`, this library's `@AgentFunction()`), carry `CanAnyone()` (`Can.Anyone()`'s mark, without the dependency): the actor resolver, `guards` and the roles policy decide who reaches them, and a `@Can()` they declare is still checked.

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Mount the agent's routes yourself, as NestJS's own packages let you. `AgentModule.forRoot({ routes: false })` and `AgentDashboardModule.forRoot({ routes: false })` mount no controllers while everything else runs, and the controllers are exported to extend under your own path and decorators (`ChatController`, `ThreadsController`, `ToolCallController`, `QuotaController` and `AgentsController` are now exported too). `AgentMcpServerModule.forRoot({ path: false })` mounts no endpoint: serve `@nestjs/mcp`'s `McpHttpService` from a controller of your own behind `AgentMcpAuthGuard` and `McpChallengeFilter`, which whoever imports the module can now use. The docs recommend, in order: mounting the routes yourself and protecting them with `@nestjs/authentication` / `@nestjs/authorization`, then `decorators`, with `guards` kept for compatibility.

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

## 0.5.0

### Minor Changes

- [#377](https://github.com/DavideCarvalho/nestjs-agent/pull/377) [`25ccb40`](https://github.com/DavideCarvalho/nestjs-agent/commit/25ccb408fd03cd284036503b8443b7ea6b6694aa) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Personal agents (Poppy, experimental Draft 0.1): the server's policy is wrapped in `personalAgentGate`, and a `tools/call` to an offered tool whose scope the personal agent was not granted is refused before it runs with `403` and `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`. `poppyActorResolver` verifies a Poppy session's token with the resolver in `Symbol.for('@adonis-agora/poppy:authenticate')` (or `authenticate`) and answers a signed-out session with `403 sign_in_required`; `asPersonalAgent(actor, scopes)` for apps that verify tokens themselves. Every 401/403 carries a `WWW-Authenticate` challenge (`McpChallengeException` / `McpChallengeFilter`); the 401 body is now `{ statusCode, error, message }`. New `oauth` / `baseUrl` options serve RFC 9728 protected-resource metadata, whose `authorization_servers` include the Poppy issuer announced in `Symbol.for('@adonis-agora/poppy:issuer')`.

## 0.4.0

### Minor Changes

- [#317](https://github.com/DavideCarvalho/nestjs-agent/pull/317) [`8ba61cd`](https://github.com/DavideCarvalho/nestjs-agent/commit/8ba61cda56bb3c158284d5539325d971f332374f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Engines: `AgentModule.forRoot({ engine })` runs turns on something other than the library's loop, and `@dudousxd/nestjs-agent-opencode`'s `openCode({ host })` runs them on OpenCode 2 sessions — the library's routes, stream protocol, approvals, questions and queue over OpenCode's loop. `model` is optional when an engine is set. Durable turns via `openCodeDurable()` (`/durable`); approval policy, `@AiTool`s over MCP, skills, memory and regenerate reach the OpenCode session. `AgentMcpServerModule`'s `context` option ties a tool call to the conversation it serves (from `_meta`); under OpenCode, tools' `ctx.emitUi` reaches the turn, `remember` writes memory, and `keyValueOpenCodeSessionStore` shares sessions across processes.

## 0.3.2

### Patch Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - The MCP server no longer lists or runs tools whose result is shown elsewhere (`presentation.result.kind === 'elsewhere'`), such as the generative-UI `ui__show_*`, `ui__show` and tree tools. They are `read` tools, so they used to be exposed. But all they do is push a component, an MCP client has no screen to show it on, and the model got nothing back.

## 0.3.1

### Patch Changes

- fix(deps): update dependency @modelcontextprotocol/sdk to v1.31.0 ([#297](https://github.com/DavideCarvalho/nestjs-agent/issues/297))

## 0.3.0

### Minor Changes

- [#267](https://github.com/DavideCarvalho/nestjs-agent/pull/267) [`43fa891`](https://github.com/DavideCarvalho/nestjs-agent/commit/43fa891a5a48bcf2130d01c4952b7b767d5dd502) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Confirmed writes — preview, signed single-use `confirmToken`, commit (port of adonis-agora-agent#233).

  `defineConfirmedTool(options, { prepare, preview, commit })` returns a functional tool whose human gate lives inside it, so the same write serves the chat loop and MCP (where an `action` tool has no approval channel): a call without `confirm` validates and previews without writing and returns a `confirmToken`; the same arguments plus `confirm: true` and the token commit. The token is an HMAC over the tool, actor, tenant, expiry and canonical arguments. A `ConfirmTokenStore` makes it single use — claimed right before `commit`, released if `commit` throws.

  - core: `defineConfirmedTool`, `withConfirmFields`, `ConfirmTokenError`, `signConfirmToken` / `verifyConfirmToken` / `hashConfirmToken` / `canonicalJson`, the `ConfirmTokenStore` SPI, `InMemoryConfirmTokenStore`, `AGENT_CONFIRM_TOKEN_STORE`, and `SchemaExtension` / `schemaExtensionOf` (a schema that is another schema plus a few JSON properties).
  - ai-sdk, mcp-server: a `SchemaExtension` schema is converted through its inner schema, so a Zod 3 tool wrapped by `withConfirmFields` shows the model its real shape plus `confirm` / `confirmToken`.
  - store-drizzle, store-mikro-orm: `DrizzleConfirmTokenStore` / `MikroOrmConfirmTokenStore` on a new `agent_confirm_token` table (created by `ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`), bound to `AGENT_CONFIRM_TOKEN_STORE` by the store modules.
  - testing: `CONFIRM_TOKEN_STORE_CONTRACT`, the cases every store runs.

## 0.2.0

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

## 0.1.2

### Patch Changes

- [#219](https://github.com/DavideCarvalho/nestjs-agent/pull/219) [`50f76db`](https://github.com/DavideCarvalho/nestjs-agent/commit/50f76db3a7c283bdd576697578c449a4c5b7fcd2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI, reworked around the three packages apps already use.

  - **core**: the catalog moves to `@dudousxd/nestjs-agent-core/genui` (+ `/genui/builtins`), an isomorphic entry a browser can import (it bundles nothing server-only). `genuiTools` gains `resolveCatalog` (a per-request catalog consulted on every call and every turn's description) and `showTool` (one generic `ui__show` taking `{ component, props }`, for components no boot-time tool can name). `AiToolCtx.emitUi` is now always present — `createNoopEmitUi()` where there is no conversation — so tools call `ctx.emitUi(…)` without `?.`; genui tools no longer fall back to returning props. New `ToolHandler.describe(scope)` lets a tool vary its model-facing description/schema per turn; `definitionsFor` takes an optional `{ threadId, agentName }` scope and `LlmStepEnvelope` carries `threadId`.
  - **nestjs**: `@dudousxd/nestjs-agent/genui` — `AgentGenuiModule.forRoot({ catalog, mode, terminal, treeToolName, treeInstructions, roles, presentation, showTool, resolver })` / `forRootAsync({ imports, inject, useFactory, resolver })` registers the genui tools as agent tools; `GENUI_CATALOG` + `@InjectGenuiCatalog()`; `GenuiCatalogResolver` for per-tenant, versioned catalogs; `provideAgentTools` registers a factory-produced list of tools.
  - **react**: `<GenuiProvider registry catalog resolveComponent fallback treeRenderer>` at the root; `<GenerativeUI part />` and `useGenerativeUI(part)` read it (own props win), and `MessageItem` draws pushed components with no `renderUi` inside one. json-render is an option — `GenuiProvider` from `/genui/json-render` takes `jsonRender` (a json-render registry, or `true` to derive one) — instead of a `genui:tree` registry entry.
  - **mcp-server**: tools get a no-op `ctx.emitUi`.

  The never-published `@dudousxd/nestjs-agent-genui` package is gone; import from `@dudousxd/nestjs-agent-core/genui`.

## 0.1.1

### Patch Changes

- [#79](https://github.com/DavideCarvalho/nestjs-agent/pull/79) [`d950e64`](https://github.com/DavideCarvalho/nestjs-agent/commit/d950e6499cf1835a00bfa87a99c511874bd59f36) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Say what `BearerTokenActorResolver`'s token comparison actually guarantees: the contents are compared in time that does not depend on them, while the length check short-circuits by design.

## 0.1.0

### Minor Changes

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `@Mcp()` — expose a controller route you already wrote as an MCP tool.

  Every Nest app already states its capabilities as routes, with validated DTOs and
  the authorization its author wrote. Re-declaring each one as an `@AiTool` is the
  same statement twice, and the copy drifts.

  ```ts
  @Controller('orders')
  export class OrdersController {
    @Get(':id')
    @UseGuards(JwtGuard, OrderAccessGuard)
    @Mcp({ kind: 'read', description: 'Read one order by its id.', roles: ['ANALYST'] })
    findOne(@Param('id', ParseIntPipe) id: number) { ... }
  }
  ```

  An MCP client sees `orders_find_one`, taking `{ params: { id } }` — derived from
  the route's own `@Param()` / `@Query()` / `@Body()` declarations.

  **A call runs through the route's request pipeline, not its method.** Dispatch
  goes through Nest's `ExternalContextCreator`, the seam Nest itself uses to run a
  controller method from a transport that is not HTTP: the `@UseGuards` run first,
  against an `ExecutionContext` whose `switchToHttp().getRequest()` is the
  dispatched request; then the param pipes and the app's global ones; then the
  interceptors; then the handler. Calling the method directly would skip all of it
  — which is to say it would skip the authorization that made the route safe to
  expose in the first place.

  A route that fails its own guard fails the MCP call, as a protocol error carrying
  the status the route chose (`data: { httpStatus: 403 }`), not a result with an
  error in it.

  **`kind` is explicit and never inferred.** A `GET` can have a side effect and a
  `POST` is often a search, so deriving it from the verb is wrong in both
  directions. Omitting it does not compile, and does not boot.

  **The MCP actor is the principal.** The resolved `Actor` is put on
  `request.user`, where a roles guard reads it. Nothing is carried over from the
  inbound MCP request — the credential presented to `/mcp` authenticated the caller
  to _that_ surface, and replaying it at an internal route would both
  re-authenticate a token the route's guards never meant to accept and let an MCP
  caller choose the headers in front of them. `routes.principal` is the seam for a
  deployment whose guards read something else.

  **The same gates, on a second door.** Route-derived tools are ordinary
  `ToolSpec`s in a registry of their own: the `RolesPolicy` is asked about them,
  `enabled` drops them, an `action` is neither listed nor callable without
  `actions: 'execute'`, and `allowedTools` is re-checked on the call. The registry
  is separate from the agent's so that mounting an MCP server does not change what
  the loop offers a model, and a name claimed by both a route and an `@AiTool`
  fails the boot naming both claimants.

  **What fails the boot**, each naming the route: no `kind`, no description, a
  route with no single verb (`@All()`), and a route declaring `@Res()`, `@Next()`,
  `@Session()`, `@UploadedFile(s)()` or `@RawBody()` — slots a dispatched call has
  nothing to fill.

- [#75](https://github.com/DavideCarvalho/nestjs-agent/pull/75) [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An external MCP client can now reach this deployment's tools — through the gates a turn goes
  through, and no wider.

  `@dudousxd/nestjs-agent-mcp-server` mounts a Streamable HTTP MCP endpoint (`POST|GET|DELETE /mcp`)
  on the app. `tools/list` is `ToolRegistry.definitionsFor(actor, policy, allowedTools)` and
  `tools/call` is `ToolRegistry.invoke` — the agent's OWN registry and the injected
  `AGENT_ROLES_POLICY`, not a second gate written to agree with them. A role-checked tool stays
  role-checked, a `canUse` still runs, a disabled tool is still absent, and the input is re-validated
  against the real schema before any handler does.

  It is a package of its own rather than a second entry point on `@dudousxd/nestjs-agent-mcp`. The
  two directions share no code: the client's public surface is entirely about importing a remote
  server's tools (`McpToolSource`, `localToolName`, `isTransientMcpError`), it needs no HTTP surface —
  a worker pod imports tools without one — and the server needs `@nestjs/core` and a mounted
  controller that the client's peer set does not ask for.

  **An `action` tool is not callable here by default.** In a turn an `action` never auto-executes: it
  parks until a person approves it. Nobody is attached to an MCP connection, so that approval cannot
  happen, and the answer is to keep the tool off a surface that cannot honour its gate — it is neither
  listed nor callable. `actions: 'execute'` is the deployment stating that this caller may act without
  approval; it removes the human from every `action` the caller's roles reach, which is why it is a
  named option rather than the default.

  **Loop-served kinds are never exposed, whatever `actions` says.** A handoff (`agent`) tool is
  registered with a stub handler because the LOOP performs the delegation — invoking it through the
  registry answers `{}` and delegates to nobody. `ask`, `skill` and `memory` are settled against a run
  and are never registered at all. Refusing them keeps that true of this surface even if something
  registers one out of band.

  **`allowedTools` is enforced on the call, not only on the list.** `ToolRegistry.invoke` knows nothing
  about the allow-list — `definitionsFor` applies it where the LIST is built, and nothing applies it on
  the way in. Without the second check a caller who simply guesses a name reaches a tool the deployment
  deliberately left off its MCP surface.

  **Identity is required and never invented.** `auth` is an `ActorResolver` — the same seam
  `AgentModule.forRoot({ actorResolver })` takes — with no default and no fallback actor: pass the
  resolver your app already uses, or the bundled `BearerTokenActorResolver` (a fixed list of issued
  tokens, each bound to the actor it acts as, compared in constant time, and refusing to be
  constructed with an empty token, which a bare `Authorization: Bearer ` header would match). A caller
  that cannot be identified is answered **401**, not 500 — including one whose host resolver threw a
  plain `Error`, which would otherwise reach the client as "Internal server error" with a logged stack.
  No role is granted by default either: an actor with no roles reaches no tools.

  **A session belongs to the actor that opened it.** The MCP session id travels in a plain header and
  owns an open SSE stream that answers are written to. A request that authenticates as a different
  actor is refused 403 rather than served on it; an unknown id is 404, so a client re-initializes
  instead of retrying a session this process no longer holds.

  **Not in scope, deliberately.** There is no approval flow for MCP callers: parking a `tools/call` on
  a human decision means a run, a persisted tool-call row and a signal to wait on, and a half-built
  version of that is worse than an explicit refusal. Rate limiting, IP allow-lists and DNS-rebinding
  checks are host middleware on the route. Sessions are in-memory per pod, so a fleet needs session
  affinity on the MCP route.

  This closes the last `to build` row in `PARITY.md`: the MCP server originated in `adonis-agent`, and
  now exists on both sides.
