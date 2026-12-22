# @dudousxd/nestjs-agent-transport-redis

## 1.0.1

### Patch Changes

- [#494](https://github.com/DavideCarvalho/nestjs-agent/pull/494) [`5b73b23`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b73b23fed8ebdbbdbc6b04a011507a7f4827075) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An open Poppy event stream looks for new events with one store call where the store has `pollEvents`. On Redis, a stream idle for 10.5 s sends 16 commands instead of 39, a page of events 2 instead of 3, and pruning 300 events 7 instead of 304.

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 0.9.0

### Minor Changes

- [#443](https://github.com/DavideCarvalho/nestjs-agent/pull/443) [`9eb3a92`](https://github.com/DavideCarvalho/nestjs-agent/commit/9eb3a92dd30da60f98085de23c284a76e79bd486) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `RedisTokenStreamSink` costs about 2 Redis commands per streamed frame instead of 3 for the writer plus 1 per subscriber (measured with a real Redis at 400 tokens 20 ms apart: 4.02 → 2.02 per frame with one subscriber, 6.04 → 2.04 with three). The `PUBLISH` now carries the frames and their list index, so live subscribers append them directly and read the list with `LRANGE` only to catch up: on attach, when a published index skips past what they have, when a message carries no frames, and at the end. The TTL is armed on the first write and re-armed at most once a minute (for `ttlSeconds` plus that minute) instead of on every frame, and set to exactly `ttlSeconds` on both keys when the run ends or fails.

  `RedisStreamClient.rpush` may now resolve to the list length (`Promise<number | void>`), as `ioredis` and `node-redis` do; an adapter that resolves to nothing keeps working with bare wakes. Old and new writers and subscribers interoperate during a rolling deploy.

## 0.8.0

### Minor Changes

- [#442](https://github.com/DavideCarvalho/nestjs-agent/pull/442) [`8e1e78d`](https://github.com/DavideCarvalho/nestjs-agent/commit/8e1e78d0e52e7fe6d269eb6244df845a230e0063) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Federated agent console: `AgentDashboardModule.forRoot({ federation: { apps: { [name]: { queries, approvals?, pricing?, label? } } } })` lets one hub console show the threads, runs, tool calls and approvals of several apps. The viewer picks the app with a switcher (`?app=<name>`, sent as the `x-agent-app` header). Reads come from the selected app's own store; approve/reject run on the app, sent over its Redis with the new `RedisConsoleApprovalClient` and answered by the app's `RedisConsoleActionResponder` through its own approval port. `authorize` can grant an `apps` list; an unknown or ungranted app answers 404. The live feed and setting prices stay on the hub's own process and answer 501 for a federated app, with a notice in the console.

## 0.7.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 0.6.3

### Patch Changes

- [#413](https://github.com/DavideCarvalho/nestjs-agent/pull/413) [`0bff991`](https://github.com/DavideCarvalho/nestjs-agent/commit/0bff991992ab609482d693cd84d1db6ca34b6d5f) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Docs: the boot warning about both a `rolesPolicy` option and a bound `AGENT_ROLES_POLICY` no longer names the removed `AgentAuthzModule` (ability checks are `@Can()` from `@nestjs/authorization`). `CanAnyone()`'s doc names `decorators`, not the removed `guards`. The dashboard README no longer refers to the removed `./react` entry, the Poppy README says its 1.0 is not a stability promise, and `transport-redis` ships a README.

## 0.6.2

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

## 0.6.1

### Patch Changes

- [#393](https://github.com/DavideCarvalho/nestjs-agent/pull/393) [`1c071f9`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c071f9ffb7bf2b1e00f30153bf9e6252c37caf2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Redis sink subscribers no longer follow a run that is gone forever.

  - `@dudousxd/nestjs-agent-transport-redis`: a `RedisTokenStreamSink` subscriber ends once the run's
    keys are gone — `close()` deleted them (it now publishes a wake-up so caught-up subscribers notice),
    or `ttlSeconds` passed with nothing written, after which the keys have expired. A run that writes
    again within its TTL is still followed, and chunks whose wake-up was lost are read rather than
    dropped.
  - `@dudousxd/nestjs-agent` (`/sink-redis`): a Streams subscriber to a run whose stream never
    appears gives up after `ttlSeconds` instead of polling until aborted.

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

## 0.6.0

### Minor Changes

- [#377](https://github.com/DavideCarvalho/nestjs-agent/pull/377) [`25ccb40`](https://github.com/DavideCarvalho/nestjs-agent/commit/25ccb408fd03cd284036503b8443b7ea6b6694aa) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Poppy (Personal Agent Protocol, experimental) persistence: `DrizzlePoppyStore` / `DrizzlePoppyConnectionStore` and `MikroOrmPoppyStore` / `MikroOrmPoppyConnectionStore`, bound to `AGENT_POPPY_STORE` / `AGENT_POPPY_CONNECTION_STORE` by the store modules on five library-owned, boot-healed tables (`agent_poppy_conversation`, `agent_poppy_event`, `agent_poppy_message`, `agent_poppy_connection`, `agent_poppy_connect`; nothing app-side to migrate); `RedisPoppyStore` / `RedisPoppyConnectionStore` in transport-redis; `POPPY_STORE_CONTRACT` / `POPPY_CONNECTION_STORE_CONTRACT` in testing. On MySQL a connection's issuer is capped at 512 characters (index key length).

## 0.5.0

### Minor Changes

- [#326](https://github.com/DavideCarvalho/nestjs-agent/pull/326) [`a4a098c`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4a098c61b3246bce716a124b3fa3372b1af6cf5) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Text channels — WhatsApp (Evolution API, Cloud API) and Telegram (port of adonis-agora-agent#313).

  New package `@dudousxd/nestjs-agent-channels`: `AgentChannelsModule.forRoot({ channels: [{ adapter, actor, thread, onThreadCreated?, pageContext?, … }], store?, path? })` (or `forRootAsync`) mounts `/channels/<name>` (and `/channels/<name>/:token`) for every channel. Each webhook is verified (`401` otherwise; WhatsApp Cloud's `GET hub.challenge` answered), deduplicated by the provider's message id, acknowledged with `200` at once and answered in the background (`AgentChannelsService.drain()`; drained on module destroy). The turn is sent with text-only capabilities and `pageContext.channel = { name, conversation }`; text decisions get their reply; the reply (prose and component `fallbackText`) is converted to the channel's markdown (`toChannelMarkdown`: WhatsApp, Telegram MarkdownV2, none) and split at its length limit (`splitMessage`). Media is downloaded within the attachment limits, staged with `AgentService.stageAttachment` and attached as `{ mediaId }` — or refused with `texts.mediaRefused`. Questions (`ask`, intakes) go out as numbered text one at a time; the next messages answer them (`parseChannelAnswer`, `skip`), and `questionTimeoutMs` skips them. Pending proposals get Confirm/Cancel buttons (`agora:approve|reject:<last 32 of the id>`) decided through `AgentService.decideActionProposal` with `via` = the channel's name, or a text instruction in the configured `actionProposalText` vocabulary; an approved proposal's outcome is relayed after `outcomeTimeoutMs`, and later ones through the worker's settled hook, each once. Adapters: `evolutionApi`, `whatsappCloud` (`X-Hub-Signature-256` over the raw body — create the app with `rawBody: true`), `telegram`; any `ChannelAdapter` works. `path: false` + `AgentChannelsService.handle(name, req, res)` serve the webhook from a controller of your own.

  - core: the `ChannelStore` SPI (`claim` / `get` / `set` / `delete` with TTLs, optional `purgeExpired`), `InMemoryChannelStore`, and the `AGENT_CHANNEL_STORE` token.
  - nestjs: `AgentService.actionApprovalMode()`, `actionProposalVocabulary()`, `actionProposalReply(result, decision)`, `listActionProposals(actor, threadId)`, `attachmentLimits()` and `stageAttachment(actor, file)` (the upload route's checks: `501` / `415` / `413`); `ActionProposalWorkerService.onSettled(listener)` and `actionProposalWorker.onSettled` run after each proposal the worker settles; `ActionProposalService.textVocabulary()`.
  - store-drizzle, store-mikro-orm: `DrizzleChannelStore` / `MikroOrmChannelStore` on a new `agent_channel_state` table (created by `ensureAgentSchema`; MikroORM: also in `agentEntities()` / `agentManagedTables()`), bound to `AGENT_CHANNEL_STORE` by the store modules — the channels' default store when present.
  - transport-redis: `RedisChannelStore` (`SET … PX … NX`), taking an `ioredis` client as is.
  - testing: `CHANNEL_STORE_CONTRACT`, the cases every channel store runs.

## 0.4.0

### Minor Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Redis stream keys now expire.

  - `@dudousxd/nestjs-agent-transport-redis`: `RedisTokenStreamSink` takes a `ttlSeconds` option (default 3600; `0` keeps keys until `close()`). Nothing calls `close()` on its own, so before this, every run's `:chunks` and `:state` keys stayed in Redis forever. The TTL slides from the run's last write and is set on both keys when the run ends or fails. `RedisStreamClient` gains an `expire(key, seconds)` method. An adapter that doesn't implement it still streams, but its keys never expire.
  - `@dudousxd/nestjs-agent/sink-redis`: the TTL is now also re-armed on every write, so a run that crashes without ending still expires. `ttlSeconds: 0` now means "keep until `close()`". Before, it sent `EXPIRE 0`, which deleted the stream when the run ended.

## 0.3.11

### Patch Changes

- [#59](https://github.com/DavideCarvalho/nestjs-agent/pull/59) [`d115cb7`](https://github.com/DavideCarvalho/nestjs-agent/commit/d115cb7973aafa539eafbb1e488259044a562069) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Stop a `core` minor from promoting half the monorepo to 1.0.0.

  Five packages declared their peer dependency on `@dudousxd/nestjs-agent-core` as `workspace:*`. Changesets treats a peer-dependency bump as breaking for the dependent, and "breaking" on a `0.x` package means `1.0.0` — so the moment `core` took a minor, `ai-sdk`, `rag`, `store-mikro-orm`, `testing` and `transport-redis` were all queued to publish as `1.0.0`. `rag-media` went with them by cascade: its own range on `core` was correct, but its `>=0.4.0 <1.0.0` on `rag` stopped being satisfied once `rag` majored.

  The ranges are now `>=0.10.0 <1.0.0`, matching what `dashboard` and `rag-media` already declared. `onlyUpdatePeerDependentsWhenOutOfRange` is already set in the changesets config, and with a range that a `0.11.0` core still satisfies it does its job. `dashboard` is the control: it peer-depends on `core` too, and it was the one package that did _not_ major, because its range was written this way from the start.

  Verified by running `changeset version` against the same set of changesets before and after: six `1.0.0` bumps become the minors and patches those changesets actually asked for.

  Consumers would have felt this as silence rather than breakage. A dependant on `^0.7.0` of `rag` does not match `1.0.0`, so it simply stops receiving updates, with nothing failing anywhere to say so.

## 0.3.10

### Patch Changes

- Updated dependencies [[`70114eb`](https://github.com/DavideCarvalho/nestjs-agent/commit/70114ebb9a7a3702d2efdb11e0dea6956a7ba8db)]:
  - @dudousxd/nestjs-agent-core@0.10.0

## 0.3.9

### Patch Changes

- Updated dependencies [[`107fcc2`](https://github.com/DavideCarvalho/nestjs-agent/commit/107fcc2c0079f97c3cc9ff8c83f2dc41070244d5)]:
  - @dudousxd/nestjs-agent-core@0.9.0

## 0.3.8

### Patch Changes

- Updated dependencies [[`3d256d4`](https://github.com/DavideCarvalho/nestjs-agent/commit/3d256d4027c7ad819f8ec908425d52887e67da3f)]:
  - @dudousxd/nestjs-agent-core@0.8.0

## 0.3.7

### Patch Changes

- Updated dependencies [[`6263338`](https://github.com/DavideCarvalho/nestjs-agent/commit/6263338cf86df7b51cb082d5d2d575987cd13383)]:
  - @dudousxd/nestjs-agent-core@0.7.0

## 0.3.6

### Patch Changes

- Updated dependencies [[`eb3aaff`](https://github.com/DavideCarvalho/nestjs-agent/commit/eb3aaff531cc923de1d0bccebb2b0690b4c92263), [`781a30f`](https://github.com/DavideCarvalho/nestjs-agent/commit/781a30f6579d5b9a69f341b8eeac02c273dbb8a1)]:
  - @dudousxd/nestjs-agent-core@0.6.0

## 0.3.5

### Patch Changes

- Updated dependencies [[`1c44152`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c4415295a6280527e762f13e6aed48099ae5ca5), [`1c44152`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c4415295a6280527e762f13e6aed48099ae5ca5)]:
  - @dudousxd/nestjs-agent-core@0.5.0

## 0.3.4

### Patch Changes

- Updated dependencies [[`abb32bc`](https://github.com/DavideCarvalho/nestjs-agent/commit/abb32bc0396c65a59ee2b92a1a8b07d772215e31)]:
  - @dudousxd/nestjs-agent-core@0.4.0

## 0.3.3

### Patch Changes

- Updated dependencies [[`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46), [`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46), [`d1679b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/d1679b01f65b09ab35ac2cbb304d1f21c0a1ad46)]:
  - @dudousxd/nestjs-agent-core@0.3.3

## 0.3.2

### Patch Changes

- Updated dependencies
- Updated dependencies [ad8e446]
  - @dudousxd/nestjs-agent-core@0.3.2

## 0.3.1

### Patch Changes

- Updated dependencies [[`60dcc7d`](https://github.com/DavideCarvalho/nestjs-agent/commit/60dcc7db3764a7d60cb6e4d586f1c0fe7b05ee04)]:
  - @dudousxd/nestjs-agent-core@0.3.1
