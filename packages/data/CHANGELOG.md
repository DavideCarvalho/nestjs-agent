# @dudousxd/nestjs-agent-data

## 1.0.3

### Patch Changes

- Updated dependencies [[`f4cfa7c`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4cfa7c14a01fbc6819d613fb787ca594e84d5dd)]:
  - @dudousxd/nestjs-agent-core@1.1.1

## 1.0.2

### Patch Changes

- Updated dependencies [[`29faf07`](https://github.com/DavideCarvalho/nestjs-agent/commit/29faf0723cc742f0457968f703ce6a431a8bcb41)]:
  - @dudousxd/nestjs-agent-core@1.1.0

## 1.0.1

### Patch Changes

- Updated dependencies [[`5b73b23`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b73b23fed8ebdbbdbc6b04a011507a7f4827075)]:
  - @dudousxd/nestjs-agent-core@1.0.1

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

### Patch Changes

- Updated dependencies [[`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558)]:
  - @dudousxd/nestjs-agent-core@1.0.0

## 0.5.2

### Patch Changes

- Updated dependencies [[`14fd457`](https://github.com/DavideCarvalho/nestjs-agent/commit/14fd457b94578fbb443e5575456d078575f8e405)]:
  - @dudousxd/nestjs-agent-core@0.66.0

## 0.5.1

### Patch Changes

- Updated dependencies [[`9a0bf06`](https://github.com/DavideCarvalho/nestjs-agent/commit/9a0bf06e0c54ca5246521809adb03c1a96dbc4a6)]:
  - @dudousxd/nestjs-agent-core@0.65.0

## 0.5.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

### Patch Changes

- Updated dependencies [[`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270)]:
  - @dudousxd/nestjs-agent-core@0.64.0

## 0.4.34

### Patch Changes

- Updated dependencies [[`6ee4edc`](https://github.com/DavideCarvalho/nestjs-agent/commit/6ee4edcf8c86bc5d2ee951dec9a9d23ad4d28d73)]:
  - @dudousxd/nestjs-agent-core@0.63.0

## 0.4.33

### Patch Changes

- Updated dependencies [[`1c3996e`](https://github.com/DavideCarvalho/nestjs-agent/commit/1c3996ec4c947bcd5ddaeac009b845dd8ec072db)]:
  - @dudousxd/nestjs-agent-core@0.62.2

## 0.4.32

### Patch Changes

- Updated dependencies [[`b9825db`](https://github.com/DavideCarvalho/nestjs-agent/commit/b9825db7994c55b0d3bf4685d108c9f387593ee7), [`0bff991`](https://github.com/DavideCarvalho/nestjs-agent/commit/0bff991992ab609482d693cd84d1db6ca34b6d5f)]:
  - @dudousxd/nestjs-agent-core@0.62.1

## 0.4.31

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

- Updated dependencies [[`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33), [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33)]:
  - @dudousxd/nestjs-agent-core@0.62.0

## 0.4.30

### Patch Changes

- [#403](https://github.com/DavideCarvalho/nestjs-agent/pull/403) [`22c8dd7`](https://github.com/DavideCarvalho/nestjs-agent/commit/22c8dd76a78b36767e97cf6ce7b4e44b870686cb) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Depend on `zod` `^4.6.6` instead of `3.25.76`, which GHSA-mrhx-c7xc-m3w5 covers (`zod` before 4.6.6; no 3.x is patched). Your own tools can stay on Zod 3 or use Zod 4. If your app keeps Zod 3, the AI SDK converts this library's built-in tool schemas with its own older converter, so the `executeSql` input loses its `description` and `minLength` in the JSON Schema the model sees. The input is still validated.

## 0.4.29

### Patch Changes

- Updated dependencies [[`2b48120`](https://github.com/DavideCarvalho/nestjs-agent/commit/2b481204a2e7e967bb59afd0481e211264284da8)]:
  - @dudousxd/nestjs-agent-core@0.61.0

## 0.4.28

### Patch Changes

- Updated dependencies [[`c50a292`](https://github.com/DavideCarvalho/nestjs-agent/commit/c50a292932182c78318e6eccfcef70310660c931)]:
  - @dudousxd/nestjs-agent-core@0.60.0

## 0.4.27

### Patch Changes

- Updated dependencies [[`5b54d94`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b54d94ea9096f3224a48213a60d688e197fd84c)]:
  - @dudousxd/nestjs-agent-core@0.59.0

## 0.4.26

### Patch Changes

- Updated dependencies [[`96c0303`](https://github.com/DavideCarvalho/nestjs-agent/commit/96c0303da581c1df0c1fb43020e987ced750b54c), [`2fbcd57`](https://github.com/DavideCarvalho/nestjs-agent/commit/2fbcd57719060a94a711b6107f9715cda3570897)]:
  - @dudousxd/nestjs-agent-core@0.58.1

## 0.4.25

### Patch Changes

- Updated dependencies [[`70a6f26`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a6f26f5d7eaa7502ef34069f23b1b1fac8b503)]:
  - @dudousxd/nestjs-agent-core@0.58.0

## 0.4.24

### Patch Changes

- Updated dependencies [[`25ccb40`](https://github.com/DavideCarvalho/nestjs-agent/commit/25ccb408fd03cd284036503b8443b7ea6b6694aa)]:
  - @dudousxd/nestjs-agent-core@0.57.0

## 0.4.23

### Patch Changes

- Updated dependencies [[`94d74ba`](https://github.com/DavideCarvalho/nestjs-agent/commit/94d74ba70bf5ed7250ee30a2ce1820b01fbb3284)]:
  - @dudousxd/nestjs-agent-core@0.56.0

## 0.4.22

### Patch Changes

- Updated dependencies [[`4d99636`](https://github.com/DavideCarvalho/nestjs-agent/commit/4d9963656f51da4a0f709f996d0346da66c4fc4a), [`62f2bec`](https://github.com/DavideCarvalho/nestjs-agent/commit/62f2becf8d76e9b1125ddfd77af1af7f75818aa4)]:
  - @dudousxd/nestjs-agent-core@0.55.0

## 0.4.21

### Patch Changes

- Updated dependencies [[`889454d`](https://github.com/DavideCarvalho/nestjs-agent/commit/889454d26b3eb5f6afc76f316f4f231d0079271f)]:
  - @dudousxd/nestjs-agent-core@0.54.3

## 0.4.20

### Patch Changes

- Updated dependencies [[`382c564`](https://github.com/DavideCarvalho/nestjs-agent/commit/382c5645268f49045fecd14a0c5d1cc8e0504c7d)]:
  - @dudousxd/nestjs-agent-core@0.54.2

## 0.4.19

### Patch Changes

- Updated dependencies [[`02956ae`](https://github.com/DavideCarvalho/nestjs-agent/commit/02956aed1e2da917d65a364bc97bb4b983fcf844)]:
  - @dudousxd/nestjs-agent-core@0.54.1

## 0.4.18

### Patch Changes

- Updated dependencies [[`3a2d01c`](https://github.com/DavideCarvalho/nestjs-agent/commit/3a2d01cebdd54cc6f1009b937d2a1bafdd94cb4a)]:
  - @dudousxd/nestjs-agent-core@0.54.0

## 0.4.17

### Patch Changes

- Updated dependencies [[`44c5310`](https://github.com/DavideCarvalho/nestjs-agent/commit/44c5310cc57abac9cb7d41d89bff8c1ab3410ff1)]:
  - @dudousxd/nestjs-agent-core@0.53.0

## 0.4.16

### Patch Changes

- Updated dependencies [[`07066f5`](https://github.com/DavideCarvalho/nestjs-agent/commit/07066f5b7833c5a12d439f56aa3f912255acef2a)]:
  - @dudousxd/nestjs-agent-core@0.52.1

## 0.4.15

### Patch Changes

- Updated dependencies [[`9ddad78`](https://github.com/DavideCarvalho/nestjs-agent/commit/9ddad7833f9403e8f22bcc8a502519d413ae934c)]:
  - @dudousxd/nestjs-agent-core@0.52.0

## 0.4.14

### Patch Changes

- Updated dependencies [[`943568c`](https://github.com/DavideCarvalho/nestjs-agent/commit/943568c0bbda75e607bb98d4f41a7181ad5cb3a8)]:
  - @dudousxd/nestjs-agent-core@0.51.0

## 0.4.13

### Patch Changes

- Updated dependencies [[`6a6495a`](https://github.com/DavideCarvalho/nestjs-agent/commit/6a6495a3c2f0457de360a271c163176535cd24e6)]:
  - @dudousxd/nestjs-agent-core@0.50.0

## 0.4.12

### Patch Changes

- Updated dependencies [[`8fd6323`](https://github.com/DavideCarvalho/nestjs-agent/commit/8fd632324abf783d88b71384803745d71206e374)]:
  - @dudousxd/nestjs-agent-core@0.49.0

## 0.4.11

### Patch Changes

- Updated dependencies [[`52f914f`](https://github.com/DavideCarvalho/nestjs-agent/commit/52f914f2e8ed5e23429e9194f73c874533437d67)]:
  - @dudousxd/nestjs-agent-core@0.48.0

## 0.4.10

### Patch Changes

- Updated dependencies [[`e66d435`](https://github.com/DavideCarvalho/nestjs-agent/commit/e66d4353da2df32fa1bfc0937d14481769d77742), [`e66d435`](https://github.com/DavideCarvalho/nestjs-agent/commit/e66d4353da2df32fa1bfc0937d14481769d77742)]:
  - @dudousxd/nestjs-agent-core@0.47.0

## 0.4.9

### Patch Changes

- Updated dependencies [[`4ee64b0`](https://github.com/DavideCarvalho/nestjs-agent/commit/4ee64b0953c2dc94f0cfbd681987e2838172518b)]:
  - @dudousxd/nestjs-agent-core@0.46.0

## 0.4.8

### Patch Changes

- Updated dependencies [[`6630829`](https://github.com/DavideCarvalho/nestjs-agent/commit/6630829df0f8ccc34310d7db125270d4984f12cd)]:
  - @dudousxd/nestjs-agent-core@0.45.2

## 0.4.7

### Patch Changes

- Updated dependencies [[`80630c6`](https://github.com/DavideCarvalho/nestjs-agent/commit/80630c660568a6d57c68effc50abdf85a1da8501)]:
  - @dudousxd/nestjs-agent-core@0.45.1

## 0.4.6

### Patch Changes

- Updated dependencies [[`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0), [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0), [`141715c`](https://github.com/DavideCarvalho/nestjs-agent/commit/141715cbba01263f28719edce62829a6b75d75d0)]:
  - @dudousxd/nestjs-agent-core@0.45.0

## 0.4.5

### Patch Changes

- Updated dependencies [[`bb635d1`](https://github.com/DavideCarvalho/nestjs-agent/commit/bb635d19a7763024c13421f90aa21ca12c8fe58b)]:
  - @dudousxd/nestjs-agent-core@0.44.1

## 0.4.4

### Patch Changes

- Updated dependencies [[`754b0d0`](https://github.com/DavideCarvalho/nestjs-agent/commit/754b0d00c8631a88763539958e6fe11823d81a3c)]:
  - @dudousxd/nestjs-agent-core@0.44.0

## 0.4.3

### Patch Changes

- Updated dependencies [[`a4a098c`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4a098c61b3246bce716a124b3fa3372b1af6cf5)]:
  - @dudousxd/nestjs-agent-core@0.43.0

## 0.4.2

### Patch Changes

- Updated dependencies [[`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96), [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96), [`d516616`](https://github.com/DavideCarvalho/nestjs-agent/commit/d51661667fe477f11c2cca25483ded3678d53f96)]:
  - @dudousxd/nestjs-agent-core@0.42.1

## 0.4.1

### Patch Changes

- Updated dependencies [[`52703f0`](https://github.com/DavideCarvalho/nestjs-agent/commit/52703f077f5ae22ade28fbb5838d6591abcadc6e)]:
  - @dudousxd/nestjs-agent-core@0.42.0

## 0.4.0

### Minor Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Tighten the governed SQL tool:

  - **Behavior change:** `TenantScopeRewriter.rewrite` now refuses a query on a scoped table when the actor has no `tenantRef`. Before, it ran the query unscoped. To keep the old "no tenant means every tenant" path, pass `onMissingTenant: 'passthrough'`. Queries that read no scoped table still run.
  - Subqueries are now scoped too. A scoped table read in a subquery in the select list, `WHERE`, `HAVING` or a `JOIN ... ON` used to run unconstrained. CTEs, set operations and subqueries in `FROM` are refused at any depth.
  - **Behavior change:** `injectLimit` (and so `executeSql`) caps an explicit `LIMIT` larger than `maxRows`. Before, any explicit `LIMIT` was trusted.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Security:** the governed SQL tool's tenant scoping could be bypassed with `OR`. `TenantScopeRewriter` treated any `tenant_column = '<current tenant>'` it found in the WHERE as covering the query, even under an `OR`. So `WHERE tenant_id = 'mine' OR 1 = 1` got no constraint added and read every tenant's rows. The rewriter now always wraps the query's WHERE in parentheses and ANDs `<alias>.<tenant_column> = '<tenant>'` for every scoped table, in the top-level query and in every subquery. A literal naming another tenant is still refused. The added predicate is now always qualified with the table's alias.

### Patch Changes

- Updated dependencies [[`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`66305c4`](https://github.com/DavideCarvalho/nestjs-agent/commit/66305c47f0624ca3eafa0f9c298e40ad977ff064), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da), [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da)]:
  - @dudousxd/nestjs-agent-core@0.41.0

## 0.3.46

### Patch Changes

- Updated dependencies [[`7136543`](https://github.com/DavideCarvalho/nestjs-agent/commit/71365431cd5afd16e937ab39bdcf886a71d7c5ae), [`cb8b15a`](https://github.com/DavideCarvalho/nestjs-agent/commit/cb8b15aa26bd5d7f68af40d41b4ddeba3d9b71dd), [`b233a41`](https://github.com/DavideCarvalho/nestjs-agent/commit/b233a418b411215e03e8bb02c32e13d685089f53), [`db48ea8`](https://github.com/DavideCarvalho/nestjs-agent/commit/db48ea8a7c281a111f4079a8e4ba9036244068c5), [`133975e`](https://github.com/DavideCarvalho/nestjs-agent/commit/133975e7b9aa9da44f708ce4a95940fb6f6440e4)]:
  - @dudousxd/nestjs-agent-core@0.40.0

## 0.3.45

### Patch Changes

- Updated dependencies [[`86afcb7`](https://github.com/DavideCarvalho/nestjs-agent/commit/86afcb75e11f4b676439c215885371c706389ab2)]:
  - @dudousxd/nestjs-agent-core@0.39.0

## 0.3.44

### Patch Changes

- Updated dependencies [[`dbd5592`](https://github.com/DavideCarvalho/nestjs-agent/commit/dbd55926dbda26d300d4a913173e7ad1182f4afc), [`dbd5592`](https://github.com/DavideCarvalho/nestjs-agent/commit/dbd55926dbda26d300d4a913173e7ad1182f4afc)]:
  - @dudousxd/nestjs-agent-core@0.38.1

## 0.3.43

### Patch Changes

- Updated dependencies [[`2e3ae25`](https://github.com/DavideCarvalho/nestjs-agent/commit/2e3ae254d33123ee589008a1711d10c7b7c3f0ee)]:
  - @dudousxd/nestjs-agent-core@0.38.0

## 0.3.42

### Patch Changes

- Updated dependencies [[`43fa891`](https://github.com/DavideCarvalho/nestjs-agent/commit/43fa891a5a48bcf2130d01c4952b7b767d5dd502)]:
  - @dudousxd/nestjs-agent-core@0.37.0

## 0.3.41

### Patch Changes

- Updated dependencies [[`3ed6542`](https://github.com/DavideCarvalho/nestjs-agent/commit/3ed654296e98ba93474c9edbf397ca10f1eb7c92)]:
  - @dudousxd/nestjs-agent-core@0.36.0

## 0.3.40

### Patch Changes

- Updated dependencies [[`754998a`](https://github.com/DavideCarvalho/nestjs-agent/commit/754998aee31b6e2325bf34371cd75806ef6a408b)]:
  - @dudousxd/nestjs-agent-core@0.35.0

## 0.3.39

### Patch Changes

- Updated dependencies [[`3c9cb61`](https://github.com/DavideCarvalho/nestjs-agent/commit/3c9cb617a4ca911b201f224f148c34a345a3f573)]:
  - @dudousxd/nestjs-agent-core@0.34.0

## 0.3.38

### Patch Changes

- Updated dependencies [[`6cfebc7`](https://github.com/DavideCarvalho/nestjs-agent/commit/6cfebc785e9d0350864dedcba3a15ec928dd28b1)]:
  - @dudousxd/nestjs-agent-core@0.33.0

## 0.3.37

### Patch Changes

- Updated dependencies [[`68aee17`](https://github.com/DavideCarvalho/nestjs-agent/commit/68aee1787ea8a63279859ed99376849e1e8937b1)]:
  - @dudousxd/nestjs-agent-core@0.32.0

## 0.3.36

### Patch Changes

- Updated dependencies [[`4c69aed`](https://github.com/DavideCarvalho/nestjs-agent/commit/4c69aedd3e4e81f32c08af5f3a52e7f9b561fced)]:
  - @dudousxd/nestjs-agent-core@0.31.0

## 0.3.35

### Patch Changes

- Updated dependencies [[`9bf7efd`](https://github.com/DavideCarvalho/nestjs-agent/commit/9bf7efd574aabcceeebd9730ddbe5f2eaaae6822)]:
  - @dudousxd/nestjs-agent-core@0.30.0

## 0.3.34

### Patch Changes

- Updated dependencies [[`39b6d0b`](https://github.com/DavideCarvalho/nestjs-agent/commit/39b6d0b56b3b165e2c685ba35192b3af2dcf6cfb)]:
  - @dudousxd/nestjs-agent-core@0.29.0

## 0.3.33

### Patch Changes

- Updated dependencies [[`37e2c2d`](https://github.com/DavideCarvalho/nestjs-agent/commit/37e2c2de47b5ec36dc209a0f11678f3627a93fa6)]:
  - @dudousxd/nestjs-agent-core@0.28.0

## 0.3.32

### Patch Changes

- Updated dependencies [[`cd2c790`](https://github.com/DavideCarvalho/nestjs-agent/commit/cd2c7909df1c88cc914ec6aa28940800e0dcd705)]:
  - @dudousxd/nestjs-agent-core@0.27.0

## 0.3.31

### Patch Changes

- Updated dependencies [[`50f76db`](https://github.com/DavideCarvalho/nestjs-agent/commit/50f76db3a7c283bdd576697578c449a4c5b7fcd2)]:
  - @dudousxd/nestjs-agent-core@0.26.0

## 0.3.30

### Patch Changes

- Updated dependencies [[`104c3a6`](https://github.com/DavideCarvalho/nestjs-agent/commit/104c3a6a0cc0cbf2d6b101fb648daa2565e1b856)]:
  - @dudousxd/nestjs-agent-core@0.25.0

## 0.3.29

### Patch Changes

- Updated dependencies [[`a4dc582`](https://github.com/DavideCarvalho/nestjs-agent/commit/a4dc5823eea59e971404a53b4d7ce0fc7cda88b6)]:
  - @dudousxd/nestjs-agent-core@0.24.0

## 0.3.28

### Patch Changes

- Updated dependencies [[`75eb415`](https://github.com/DavideCarvalho/nestjs-agent/commit/75eb415c98cde1ba3fdd8d0366774c5d7514bfdf)]:
  - @dudousxd/nestjs-agent-core@0.23.0

## 0.3.27

### Patch Changes

- Updated dependencies [[`13b50e2`](https://github.com/DavideCarvalho/nestjs-agent/commit/13b50e24461194aec197e96b82bbee1afc4570c8)]:
  - @dudousxd/nestjs-agent-core@0.22.0

## 0.3.26

### Patch Changes

- Updated dependencies [[`26254d2`](https://github.com/DavideCarvalho/nestjs-agent/commit/26254d2020408e1712555d074a1814a9ba97b66c)]:
  - @dudousxd/nestjs-agent-core@0.21.0

## 0.3.25

### Patch Changes

- Updated dependencies [[`b410e83`](https://github.com/DavideCarvalho/nestjs-agent/commit/b410e836782605c13103ea3782e4146cb07aeefd)]:
  - @dudousxd/nestjs-agent-core@0.20.0

## 0.3.24

### Patch Changes

- Updated dependencies [[`b6edbab`](https://github.com/DavideCarvalho/nestjs-agent/commit/b6edbab8897179a87dce50e6ac45f90b91f4b91f)]:
  - @dudousxd/nestjs-agent-core@0.19.0

## 0.3.23

### Patch Changes

- Updated dependencies [[`70a3766`](https://github.com/DavideCarvalho/nestjs-agent/commit/70a3766ffa662392394c28f3336146cc157b7f96)]:
  - @dudousxd/nestjs-agent-core@0.18.0

## 0.3.22

### Patch Changes

- Updated dependencies [[`7e06e5a`](https://github.com/DavideCarvalho/nestjs-agent/commit/7e06e5ac9c3ec81732e3ff3b1714b627876097cd)]:
  - @dudousxd/nestjs-agent-core@0.17.0

## 0.3.21

### Patch Changes

- Updated dependencies [[`8a4ec35`](https://github.com/DavideCarvalho/nestjs-agent/commit/8a4ec35a9da5b697d71955a0a8437c810221e208)]:
  - @dudousxd/nestjs-agent-core@0.16.0

## 0.3.20

### Patch Changes

- Updated dependencies []:
  - @dudousxd/nestjs-agent-core@0.15.5

## 0.3.19

### Patch Changes

- Updated dependencies [[`3a3e75f`](https://github.com/DavideCarvalho/nestjs-agent/commit/3a3e75f6aa3b3efaaeb6235a0d4bb4048357458b)]:
  - @dudousxd/nestjs-agent-core@0.15.4

## 0.3.18

### Patch Changes

- Updated dependencies [[`df889d9`](https://github.com/DavideCarvalho/nestjs-agent/commit/df889d953f7d92ace46d22b1d33db2cdab88f7c2)]:
  - @dudousxd/nestjs-agent-core@0.15.3

## 0.3.17

### Patch Changes

- Updated dependencies [[`648fef6`](https://github.com/DavideCarvalho/nestjs-agent/commit/648fef61c336022ffb126ac15ab325387c05c49a)]:
  - @dudousxd/nestjs-agent-core@0.15.2

## 0.3.16

### Patch Changes

- Updated dependencies []:
  - @dudousxd/nestjs-agent-core@0.15.1

## 0.3.15

### Patch Changes

- Updated dependencies [[`3061f77`](https://github.com/DavideCarvalho/nestjs-agent/commit/3061f77548d48a8aa88b02eca46b04d24848646a)]:
  - @dudousxd/nestjs-agent-core@0.15.0

## 0.3.14

### Patch Changes

- Updated dependencies [[`d7f2cf2`](https://github.com/DavideCarvalho/nestjs-agent/commit/d7f2cf260ab0e87a012b21d681f805eb6758129a), [`31caa9e`](https://github.com/DavideCarvalho/nestjs-agent/commit/31caa9e48e9b8be948b54dd252057a01355f4924)]:
  - @dudousxd/nestjs-agent-core@0.14.0

## 0.3.13

### Patch Changes

- Updated dependencies [[`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4), [`d17dbae`](https://github.com/DavideCarvalho/nestjs-agent/commit/d17dbaed49c118f65d5fc9421ccb2677201b5bd4)]:
  - @dudousxd/nestjs-agent-core@0.13.0

## 0.3.12

### Patch Changes

- Updated dependencies [[`70f3d57`](https://github.com/DavideCarvalho/nestjs-agent/commit/70f3d57dcebd9aec631adc66c40d0715472115d9)]:
  - @dudousxd/nestjs-agent-core@0.12.0

## 0.3.11

### Patch Changes

- Updated dependencies [[`7c27376`](https://github.com/DavideCarvalho/nestjs-agent/commit/7c273763eeb6d5841028612d81acc63b2a8dd4eb)]:
  - @dudousxd/nestjs-agent-core@0.11.0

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
