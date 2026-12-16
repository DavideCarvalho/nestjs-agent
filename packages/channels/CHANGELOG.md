# @dudousxd/nestjs-agent-channels

## 2.0.1

### Patch Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 2.0.0

### Major Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 1.0.0

### Minor Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `decorators: ClassDecorator[]` on every module that mounts controllers — `AgentModule` (its routes, the protocol adapters' and the engine's), `AgentDashboardModule`, `AgentChannelsModule`, `AgentPoppyConnectionsModule`, `AgentMediaAttachmentsModule` and `AgentMcpServerModule` (added after the agent's own guard and filter) — the ecosystem's convention, like `@nestjs/mcp`'s: decide who reaches the routes with the official tools, e.g. `[UseGuards(AuthenticationGuard), Can(AgentPolicy, 'chat')]`. They are applied to a subclass of each controller made for that registration (`withControllerDecorators` in core), so nothing sticks to the shared classes or leaks into another registration. Without them the routes stay open to `@nestjs/authorization`'s deny-by-default guard (`CanAnyone()`), and a `@Can()` passed here is still checked.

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

## 0.7.1

### Patch Changes

- [#389](https://github.com/DavideCarvalho/nestjs-agent/pull/389) [`14ddc7d`](https://github.com/DavideCarvalho/nestjs-agent/commit/14ddc7d0c5a99d236d53b727314fcbd4751152dc) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Stamp durable runs with the package that registered them, so the durable console's ORIGIN facet
  separates library runs from the app's own.

  - `@dudousxd/nestjs-agent-channels`: the `agora.channel.job` / `agora.channel.timer` workflows are
    registered with a bare `engine.register`, so nothing derived their origin — they now pass
    `origin: CHANNELS_ORIGIN` (`'@dudousxd/nestjs-agent-channels'`, exported).
  - `@dudousxd/nestjs-agent`: `agent.run` is a `@Workflow` class whose origin `@dudousxd/nestjs-durable`
    derives from its declaring file — but only from 0.40.0 on. The peer range is raised to
    `@dudousxd/nestjs-durable >=0.40.0` / `@dudousxd/nestjs-durable-core >=0.63.0` so every supported
    install actually stamps it.

## 0.7.0

### Minor Changes

- [#377](https://github.com/DavideCarvalho/nestjs-agent/pull/377) [`25ccb40`](https://github.com/DavideCarvalho/nestjs-agent/commit/25ccb408fd03cd284036503b8443b7ea6b6694aa) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - - Channels: a card whose `confirmation.link` is set is sent as one message with the link in full, `texts.linkInstruction` and how long it works (`texts.linkValidity`, from `ChannelProposal.expiresAt`) — no buttons, no reply commands. `AgentChannelsService.follow(address, run)` delivers a run the channel did not start (a turn the server continued) to the conversation its page context names, once per run, durably under the durable executor; the module binds `AGENT_CHANNEL_FOLLOWER` to it and is now global. New `onTurnEnded` hook (`ChannelTurnEnded`, `ChannelTurnOutcome`): called once per message, resume or follow job this process ran — replied, failed, timeout, blocked, parked, stopped, handled or interrupted.
  - React: `useActionProposals` takes `onAdmitted(proposalIds)` for outcomes newly admitted; `useAgentChat().followServerTurn()` streams a turn the server started on the thread (after a sign-in finished elsewhere, say), called on its own when the chat's proposals see a new outcome.

## 0.6.0

### Minor Changes

- [#370](https://github.com/DavideCarvalho/nestjs-agent/pull/370) [`4d99636`](https://github.com/DavideCarvalho/nestjs-agent/commit/4d9963656f51da4a0f709f996d0346da66c4fc4a) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Approval prompts read as the tool's own words on every adapter. A new shared helper in core, `resolveToolConfirmation(toolName, input, presentation?)` (with `humanizeToolName` and `DEFAULT_CONFIRM_VERB`), words a prompt: the tool's `presentation.confirm` filled from the call input, else `"<presentation.label>?"`, else the humanized name (`refund_order` → "Refund order?") — never the raw identifier.

  - AG-UI: an interrupt's `message` is the confirmation title (it now outranks a free-form `reason`); without one it is the humanized name instead of `Approve <tool>?`.
  - A2UI: the approve button is labelled with the confirmation's `verb` ("Refund"), and an approval without a confirmation reads as the tool's name in words instead of `Approve?`.
  - Independent proposals: the stored confirmation is filled by the shared filler (placeholders collapse like everywhere else) and falls back to the label / humanized name instead of `Allow <tool>?`.
  - Channels: the approve button uses the tool's `confirm.verb` (the localized `texts.approve` when none was declared), a label-only press of that verb still decides the card, and the no-confirmation fallback no longer prints the identifier. Requires core >= 0.55.0.
  - OpenCode: a module tool's approval carries its filled `confirmation` (stream event and persisted row), resolved from the tool's presentation behind OpenCode's prefixed name. Requires core >= 0.55.0.

## 0.5.0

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

## 0.4.0

### Minor Changes

- [#355](https://github.com/DavideCarvalho/nestjs-agent/pull/355) [`9ddad78`](https://github.com/DavideCarvalho/nestjs-agent/commit/9ddad7833f9403e8f22bcc8a502519d413ae934c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: the app's design system inside the sandbox, and per-channel generative UI.

  - **Theme, Tailwind and the kit in the sandbox.** `defineSandbox({ theme, tailwind, kit })` (and `AgentGenuiModule.forRoot({ sandbox: { … } })`): `theme` (on by default) puts the host page's CSS custom properties on the frame's `:root` and follows light/dark changes without reloading it; `tailwind: true` inlines Tailwind CSS v4 (`@tailwindcss/browser`, now a dependency of core) with an `@theme` mapped from the host's variables, so `bg-primary` or `rounded-lg` work offline; `kit` inlines the app's own components (a bundle of `Kit`, React and ReactDOM) and lets the model write the view as JSX (`jsx`, a `function App()`), compiled in the frame by a small self-contained transpiler that draws a partial program as soon as it parses. The model is told the kit's components and props (generated from their TypeScript types), the theme's variable names and the Tailwind rule. New isomorphic helpers in `@dudousxd/nestjs-agent-core/genui`: `transpileJsx`, `prepareSandboxJsx`, `sandboxJsxRuntime`, `kitDocsToModelText`, `themeVarsFromCss`, `tailwindThemeCss`, `hostThemeCss`, `collectHostThemeVars`, `watchHostTheme`, `SandboxClientConfig`…
  - **The kit tooling** (Node-only, `@dudousxd/nestjs-agent-core/genui/kit`): `generateSandboxKitDocs`, `writeSandboxKitDocs`, `buildSandboxKitBundle`, `sandboxKitDiscovery`, `resolveSandboxServer`, `SANDBOX_KIT_MANIFEST_KEYS`. The Vite plugin is `genuiSandboxKit()` from the new `@dudousxd/nestjs-agent/vite` entry: in dev it builds and serves the kit and the Tailwind runtime under `/@genui-sandbox-kit/` (with the app's own Tailwind directives from `tailwindCss` — custom variants, `@utility`, `@theme` — on the descriptor as `tailwind.css`), writes `.genui/sandbox-kit.json` and rebuilds (with HMR) when a component changes; in a build it emits them as hashed assets plus `genui-sandbox-kit.json`, listed in the Vite manifest. `AgentGenuiModule.forRoot({ sandbox: { kit: true, tailwind: true } })` — or a `defineSandbox({ kit, tailwind })` in the catalog itself, kept under its name (`SandboxDefinition.sandboxOptions`) — finds them there (`sandboxKit: { root, descriptor, manifest, kitUrl }` overrides where), and `GET <base>/config` now answers `genui: { sandbox }` so the React renderer (`SandboxView`, `createSandboxRenderer({ config, theme })`) knows where the assets are; it waits for that config before deciding a JSX view has no kit. The frame mirrors the host's `color-scheme` only when it sets one (`hostThemeCss(vars, { colorScheme })`), so it is never painted opaque. `vite`, `typescript` and `@resvg/resvg-js` are optional peers.
  - **Per-channel generative UI.** `AgentGenuiModule.forRoot({ channels: { web, mobile, whatsapp, telegram, email, default } })` sets, per channel, the mode (`tree`, `per-component` or `text`), streaming, sandbox and rendering (`native`, `text`, `html`); each turn is offered only the tools of its channel's mode, narrowed to what that channel can draw, and told so. A turn's channel is `turnChannel(pageContext)`: `pageContext.channel` (or `AgentService.send({ channel })`), a text channel's adapter `kind`, else `web` — no channel (AG-UI, the HTTP chat, A2UI) is `web`; channel adapters stamp their `kind`. `channel` is now on `ToolDescribeScope`, `AiToolCtx`, `PromptContext` and `GenuiCatalogScope`. Components say what they are on a channel with `defineComponent(def, { channels: { whatsapp: (props) => ({ text, buttons, list, image }) } })` (or `false` to opt out); `renderChannelMessages`, `channelCatalog`, `resolveGenuiChannel`, `channelButtonAction` do the work, and `chartImages()` / `chartSvg()` (`@dudousxd/nestjs-agent-core/genui/chart-image`) draw the builtin `Chart` as a PNG for channels that take images. The genui setup is injectable as `AGENT_GENUI` (`AgentGenui`).
  - **Text channels draw natively.** A channel configured in `AgentGenuiModule.forRoot({ channels })` (by its adapter's new `kind`: `whatsapp`, `telegram`) sends each component as its conversion — text, reply buttons, a list, an image — in the order it came in the text, its text summary otherwise; a pressed button (or list entry) is the user's next turn as a UI action, also when the provider forwards only the label (Whatsmiau). Adapters gain `kind`, `capabilities.lists` and a list `OutboundMessage` (WhatsApp Cloud interactive lists, Evolution API / Whatsmiau `sendList`, a Telegram inline keyboard of one row per entry). `ChannelOptions.genui` (`false` turns it off) overrides the app's setup. Codegen's `GET /config` type carries the optional `genui` field.

## 0.3.1

### Patch Changes

- [#334](https://github.com/DavideCarvalho/nestjs-agent/pull/334) [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Generative UI: draw a `ui__render` tree while the model writes it.

  - **`streaming: 'partial'`** (tree mode, on `genuiTools` and `AgentGenuiModule`). The server parses the streaming `ui__render` arguments and pushes the tree so far as `ui` frames marked `partial: true`, under the id the final push replaces (`<toolCallId>:ui:0`). Previews are throttled (`streamingThrottleMs`, default 100 ms, and only when changed), never validated, never persisted, carry no `fallbackText` and are skipped by text channels; a turn whose client cannot draw the tree gets none. Only the final tree goes through the catalog; a preview the call does not replace (an invalid tree, a text fallback) is withdrawn with a partial frame whose `props` are `{}`. The previews a step showed ride its journaled result (inline, and the durable runner's dispatched llm step), so a replay withdraws the same ones. AG-UI sends the previews as repeated `agora.ui` events with the same id. The default stays `streaming: 'complete'`, since renderers written for validated props would otherwise receive half-written ones. Wire format identical to `@adonis-agora/agent`'s.
  - **Per component:** `defineComponent({ …, streaming: 'complete' })` holds a component back while its subtree is written — the node is a `{ held: true, props: {} }` placeholder until it closes — and `streaming: 'partial'` opts one in.
  - **Stable nodes:** every node of a partial tree carries its position as `id` (`root`, `root.0`, …), the same rule that names the final tree's nodes, and `incomplete: true` while it is being written.
  - **React:** `<GenerativeUI>` renders partial trees without remounting nodes, skips prop validation for incomplete nodes, exposes `useGenuiNode()` (`{ id, type, incomplete, held }`) for skeletons, and draws `placeholder` (new prop on `<GenerativeUI>` / `<GenuiProvider>` / `genui` on `<AgentProvider>`, default `loading`) for held nodes. The transport carries `partial` on the `data-ui` part; the transcript drops withdrawn previews and those whose call settled without replacing them; a json-render spec leaves held nodes out.
  - **Tool SPI:** `ToolHandler.previewInput(scope)` lets any tool preview its streaming input (`ToolRegistry.previewInput`, `previewToolInputs`, `registryInputPreviews`); `parsePartialJson` is exported. `AgentUiComponent.partial` joins the stream vocabulary.
  - **Channels:** a text channel never sends a preview, only the final component or its fallback text.

## 0.3.0

### Minor Changes

- [#332](https://github.com/DavideCarvalho/nestjs-agent/pull/332) [`956bb24`](https://github.com/DavideCarvalho/nestjs-agent/commit/956bb241d0f18b162f2586065bea27bbd6037ac2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels: durable processing, scoped decisions and hooks.

  - **Durable processing.** When the agent runs durably (its durable runner bound), each inbound message is persisted as an `agora.channel.job` run on the app's `WorkflowEngine` before the webhook's `200`, handled one at a time per conversation (a singleton per channel conversation), in checkpointed, retried phases, and resumed after a crash — the turn is never started twice and the reply of a turn that finished while the process was down is still sent, once. Every outgoing message takes a slot in the channel store, so nothing is sent twice when work runs again. Without an engine the same pipeline runs in-process (ordered per conversation, retried, nothing survives a restart). New module option `durable` (and `@dudousxd/nestjs-durable-core` as an optional peer), per-channel `retry`, `ChannelHandler.useEngine(engine)`.
  - **Scoped text decisions.** "yes", "no #ID" and button labels only decide proposals whose card was delivered to that channel conversation; anything else gets `texts.noPendingConfirmation`. Turns are started with `AgentService.send(params, { textDecisions: false })`.
  - **Hooks:** `unknownSender`, `beforeTurn`, `canDeliver`, `texts` as a function of the actor/message, `onTurnStarted`, `uiCapabilities` + `renderComponent` (components as files), `mediaLimits` / `prepareMedia` / `transformInbound`, `formatOutcome` (outcome plus raw follow-ups, relayed once, in order), `texts.footer` for cards, `allowRemember: false`, and `onWebhook` (accepted / duplicate / ignored / unauthorized / failed).
  - **Outbound files** (`OutboundMessage.media`, `capabilities.media`) in `evolutionApi` / `whatsmiau` (`sendMedia`), `whatsappCloud` (link or upload) and `telegram` (`sendPhoto` / `sendDocument` / …), and card footers on the providers that have them.

## 0.2.1

### Patch Changes

- [#330](https://github.com/DavideCarvalho/nestjs-agent/pull/330) [`bb635d1`](https://github.com/DavideCarvalho/nestjs-agent/commit/bb635d19a7763024c13421f90aa21ca12c8fe58b) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `whatsmiau()` / `evolutionApi()` read Whatsmiau's incoming messages, which carry no `fromMe` (Go `omitempty`) — a message without `fromMe` counts as incoming only with `status: 'received'`; `fromMe: true` and any other status stay ignored. `key.remoteLid` is recognized as the chat's LID alias. The handler now logs a webhook that parsed to no message on the `AgentChannels` logger (event and reason, no content; `warn` when it looked like a person's message, else `debug`), with the reason from the new optional `ChannelAdapter.ignored(body)`.

  `whatsmiau()` no longer appends the text reply instruction to the buttons message (its buttons render); `evolutionApi({ buttons: true })` still does, and the text fallback (a 4xx, or buttons off) keeps the full instruction.

  A Whatsmiau button press arrives without its id (`buttonsResponseMessage` with only the label): the adapter marks it `buttonWithoutId`, and the handler maps the label to the one still-pending proposal card it sent to that conversation (remembered in the channel store); with several, it falls back to the text decision.

## 0.2.0

### Minor Changes

- [#328](https://github.com/DavideCarvalho/nestjs-agent/pull/328) [`754b0d0`](https://github.com/DavideCarvalho/nestjs-agent/commit/754b0d00c8631a88763539958e6fe11823d81a3c) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels: Brazilian Portuguese texts, self-sufficient buttons, and LID chats replied to by phone.

  - `ptBrChannelTexts` (and `ptBrChannelQuestionTexts`) ship next to `DEFAULT_CHANNEL_TEXTS`. When the agent's `actionProposalText` is `ptBrActionProposalText` (its vocabulary now carries `language: 'pt-BR'` — new optional `TextActionProposalVocabulary.language` in core), each channel starts from the Portuguese texts, so the reply words ("sim"/"não") and what the channel says agree; `texts` overrides that base part by part. `channelTextsFor(vocabulary)` returns the set picked.
  - A buttons message now carries the text reply instruction (`OutboundMessage.instruction`); `evolutionApi` puts it in the buttons description, so a phone that shows no buttons can still answer by text.
  - New `whatsmiau()` adapter, exported next to `evolutionApi`: the same Evolution-format implementation for [Whatsmiau](https://github.com/verbeux-ai/whatsmiau) (built on whatsmeow), with reply buttons on by default (they render; Evolution's Baileys `nativeFlow` buttons were not shown at all on the phone in testing with 2.3.7) and the `/v1` route prefix added to a host-only `url` (a url already ending in `/v1`, `/v2`… is kept). `evolutionApi` keeps buttons off by default.
  - `evolutionApi` LID chats: with `key.remoteJidAlt` (or `senderPn`) present, `conversation` is now the phone jid instead of the `@lid` jid, so replies are sent to the phone number and a chat keeps one conversation id whether it arrives addressed by phone or by LID. Conversation → thread mappings stored under a `@lid` jid start a new thread.

## 0.1.0

### Minor Changes

- [#326](https://github.com/DavideCarvalho/nestjs-agent/pull/326) [`a4a098c`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4a098c61b3246bce716a124b3fa3372b1af6cf5) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels — WhatsApp (Evolution API, Cloud API) and Telegram (port of adonis-agora-agent#313).

  New package `@dudousxd/nestjs-agent-channels`: `AgentChannelsModule.forRoot({ channels: [{ adapter, actor, thread, onThreadCreated?, pageContext?, … }], store?, path? })` (or `forRootAsync`) mounts `/channels/<name>` (and `/channels/<name>/:token`) for every channel. Each webhook is verified (`401` otherwise; WhatsApp Cloud's `GET hub.challenge` answered), deduplicated by the provider's message id, acknowledged with `200` at once and answered in the background (`AgentChannelsService.drain()`; drained on module destroy). The turn is sent with text-only capabilities and `pageContext.channel = { name, conversation }`; text decisions get their reply; the reply (prose and component `fallbackText`) is converted to the channel's markdown (`toChannelMarkdown`: WhatsApp, Telegram MarkdownV2, none) and split at its length limit (`splitMessage`). Media is downloaded within the attachment limits, staged with `AgentService.stageAttachment` and attached as `{ mediaId }` — or refused with `texts.mediaRefused`. Questions (`ask`, intakes) go out as numbered text one at a time; the next messages answer them (`parseChannelAnswer`, `skip`), and `questionTimeoutMs` skips them. Pending proposals get Confirm/Cancel buttons (`agora:approve|reject:<last 32 of the id>`) decided through `AgentService.decideActionProposal` with `via` = the channel's name, or a text instruction in the configured `actionProposalText` vocabulary; an approved proposal's outcome is relayed after `outcomeTimeoutMs`, and later ones through the worker's settled hook, each once. Adapters: `evolutionApi`, `whatsappCloud` (`X-Hub-Signature-256` over the raw body — create the app with `rawBody: true`), `telegram`; any `ChannelAdapter` works. `path: false` + `AgentChannelsService.handle(name, req, res)` serve the webhook from a controller of your own.

  - core: the `ChannelStore` SPI (`claim` / `get` / `set` / `delete` with TTLs, optional `purgeExpired`), `InMemoryChannelStore`, and the `AGENT_CHANNEL_STORE` token.
  - nestjs: `AgentService.actionApprovalMode()`, `actionProposalVocabulary()`, `actionProposalReply(result, decision)`, `listActionProposals(actor, threadId)`, `attachmentLimits()` and `stageAttachment(actor, file)` (the upload route's checks: `501` / `415` / `413`); `ActionProposalWorkerService.onSettled(listener)` and `actionProposalWorker.onSettled` run after each proposal the worker settles; `ActionProposalService.textVocabulary()`.
  - store-drizzle, store-mikro-orm: `DrizzleChannelStore` / `MikroOrmChannelStore` on a new `agent_channel_state` table (created by `ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`), bound to `AGENT_CHANNEL_STORE` by the store modules — the channels' default store when present.
  - transport-redis: `RedisChannelStore` (`SET … PX … NX`), taking an `ioredis` client as is.
  - testing: `CHANNEL_STORE_CONTRACT`, the cases every channel store runs.
