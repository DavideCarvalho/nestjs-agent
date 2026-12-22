# @dudousxd/nestjs-agent-rag

## 1.0.1

### Patch Changes

- [#494](https://github.com/DavideCarvalho/nestjs-agent/pull/494) [`5b73b23`](https://github.com/DavideCarvalho/nestjs-agent/commit/5b73b23fed8ebdbbdbc6b04a011507a7f4827075) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `PgVectorStore` indexes the document id its per-document statements filter on. Replacing, removing, listing or re-tagging one document no longer scans the table: 42 ms to 4 ms to replace one of 5,000 documents, 40 ms to 0.4 ms to list its chunks. `ensureSchema()` adds the index (`<table>_document_idx`) to an existing table, which blocks writes while it builds (0.1 s for 100,000 chunks); on a very large table create it `CONCURRENTLY` first, with the statement `schemaStatements()` returns. Both HNSW settings of a search are set in one statement.
  
  `RedisVectorStore` lists and removes a document with a quarter of the `SCAN` calls, and reads a document's chunks in one round trip.

## 1.0.0

### Major Changes

- [#473](https://github.com/DavideCarvalho/nestjs-agent/pull/473) [`7b7243e`](https://github.com/DavideCarvalho/nestjs-agent/commit/7b7243e632e1f5b843ddbcad1dd5ac9aeeaad558) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Refresh dependencies to their latest versions and promote every package still at 0.x to 1.0.0.

## 0.15.0

### Minor Changes

- [#426](https://github.com/DavideCarvalho/nestjs-agent/pull/426) [`93179c1`](https://github.com/DavideCarvalho/nestjs-agent/commit/93179c121f7fe1b38dc57267958c3e82ef490270) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Require Node.js 24 or newer: `engines.node` is now `>=24` (was `>=20`, `>=22`, or unset). CI tests on Node 24 and 26. Upgrade Node, then the packages.

  Removed, with no alias (see the docs' Upgrading page):

  - `@dudousxd/nestjs-agent-core`: `AGENT_QUOTA_STORE` (nothing has bound it since the quota rework; use `AGENT_QUOTA_PROVIDER`), `announcedPoppyIssuer` (use `globalPoppyIssuer`, the same function), and `assertNoLegacyKitOptions` with the migration errors `genuiSandboxKit()`, `writeSandboxKitDocs()` and `defineSandbox()` threw for options removed in 0.53.
  - `@dudousxd/nestjs-agent`: `AgentService.renameThread()`. Use `updateThread(actor, threadId, { title })`.
  - `@dudousxd/nestjs-agent-mcp-server`: the `announcedPoppyIssuer` re-export. It now re-exports `globalPoppyIssuer`.
  - `@dudousxd/nestjs-agent-telescope`: `agentToolsProvider()`, the ephemeral `agent.tools` table the extension no longer registered. Use `agentRecentToolCallsTableProvider()`.

  `@dudousxd/nestjs-agent` and `@dudousxd/nestjs-agent-opencode` inject the run gateway by the `RunGateway` class instead of the deprecated `RUN_GATEWAY` alias from `@dudousxd/nestjs-durable`. It is the same DI token in every `@dudousxd/nestjs-durable` they support.

## 0.14.6

### Patch Changes

- [#411](https://github.com/DavideCarvalho/nestjs-agent/pull/411) [`b9825db`](https://github.com/DavideCarvalho/nestjs-agent/commit/b9825db7994c55b0d3bf4685d108c9f387593ee7) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Depend on `@dudousxd/nestjs-diagnostics` `>=0.7.0 <1.0.0` instead of the exact `0.7.2`, so an app on diagnostics 0.8.0 shares one copy (and one channel registry) instead of installing a second one.

## 0.14.5

### Patch Changes

- [#406](https://github.com/DavideCarvalho/nestjs-agent/pull/406) [`2163635`](https://github.com/DavideCarvalho/nestjs-agent/commit/21636350636930791f99d8decc4e0056b30e4f33) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Fix packages that could be published without files their `exports` point to. The two tsup passes (ESM, CJS) no longer each clean `dist/` while running at the same time; `dist/` is cleaned once before the build. A new `check:exports` step (also `prepack`) fails the release if any `exports`/`main`/`types` path is missing.

## 0.14.4

### Patch Changes

- [#403](https://github.com/DavideCarvalho/nestjs-agent/pull/403) [`22c8dd7`](https://github.com/DavideCarvalho/nestjs-agent/commit/22c8dd76a78b36767e97cf6ce7b4e44b870686cb) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `RedisVectorStore.updateMetadata` now takes the same per-document lock as `replaceDocument` and `remove`. Without it, a chunk they deleted mid-update came back as a hash holding only metadata.

## 0.14.3

### Patch Changes

- [#402](https://github.com/DavideCarvalho/nestjs-agent/pull/402) [`bc17ff1`](https://github.com/DavideCarvalho/nestjs-agent/commit/bc17ff1fa21615448d7ef1f15d0affe3ed949164) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `RedisVectorStore.removeMany` and `removeWhere` wait for a `replaceDocument` in progress, so they can't leave part of a document behind. `RedisVectorStore.replaceDocument` swaps a document in one script, so a search no longer sees both versions; a document of more than 256 chunks is still written in steps. In `MemoryVectorStore`, `remove`, `removeMany` and `removeWhere` take their turn with `replaceDocument`.

## 0.14.2

### Patch Changes

- [#401](https://github.com/DavideCarvalho/nestjs-agent/pull/401) [`e5f91f4`](https://github.com/DavideCarvalho/nestjs-agent/commit/e5f91f4bcc3842466c9defa072b94f2ebb360af4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `RedisVectorStore.remove` waits for a `replaceDocument` in progress, so it can't leave part of a document behind. `MemoryVectorStore` gains `replaceDocument`, which queues calls per document.

## 0.14.1

### Patch Changes

- [#400](https://github.com/DavideCarvalho/nestjs-agent/pull/400) [`43d5ec7`](https://github.com/DavideCarvalho/nestjs-agent/commit/43d5ec72a751c6830de9b1906893ebd30a43a826) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `replaceDocument` no longer leaves a mix of versions when the same document is replaced concurrently. `PgVectorStore` takes an advisory lock per document, which also stops the deadlocks. `RedisVectorStore` gains `replaceDocument`, with a per-document lease that needs `SET` and `EVAL` on the client.

## 0.14.0

### Minor Changes

- [#399](https://github.com/DavideCarvalho/nestjs-agent/pull/399) [`9b9107f`](https://github.com/DavideCarvalho/nestjs-agent/commit/9b9107fd664fb68a036a745d7d28161b80b82039) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - RAG declared per model. `RagRepository` and `RagModule` (`@dudousxd/nestjs-agent-rag/nestjs`, with `@nestjs/common` as an optional peer) and the framework-free `RagIndex`: a scope a search can't omit or override, no indexing on save, embeddings before replacing chunks, `reconcile` for what no hook sees, and `onUsage`. `provideRagDeleteSync` in the MikroORM store removes chunks after the commit. Also new: `vectorType: 'halfvec'` on `PgVectorStore`, `filter: (ctx) => ...` on `createRetrievalTool`, and `embedWithUsage` on `openAiEmbeddings`.

- [#398](https://github.com/DavideCarvalho/nestjs-agent/pull/398) [`109aab9`](https://github.com/DavideCarvalho/nestjs-agent/commit/109aab92f148d38256c14aa5ca8293beea8dc074) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - An `undefined` filter value now matches nothing, in every store. On pgvector it used to drop the key and match every row, so `new FilteredRetriever(base, { tenantId: undefined })` returned all tenants and `removeWhere({ tenantId: undefined })` deleted the table. `removeWhere` now throws `UnsafeRemovalError` with reason `undefined-value`. If you pass `{ lang: maybeUndefined }` to mean "no filter", omit the key instead.

## 0.13.1

### Patch Changes

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Docs only. The `DrizzleAgentStore` doc comment now says it takes a SQLite, Postgres or MySQL handle. The Drizzle README's upgrade `ALTER` list now matches the schema, and it points to drizzle-kit or `agentSchemaDdl` for the tables added later. Its sections that came after "License" now sit before it. The `@dudousxd/nestjs-agent-rag` package description now mentions the Redis vector store.

- [#319](https://github.com/DavideCarvalho/nestjs-agent/pull/319) [`6b7de84`](https://github.com/DavideCarvalho/nestjs-agent/commit/6b7de84eca7dd094baf21a19be8144d8ae2409da) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `KeywordRetriever` now tokenizes Unicode text. It uses the same `[\p{L}\p{N}_]+` term class as the Redis lexical path and folds accents, so "manutenção" is one term instead of "manuten" + "o", and a query typed without accents (`manutencao`) still matches. An in-memory index is rebuilt with the new tokenizer the next time you `add` documents.

## 0.13.0

### Minor Changes

- [#194](https://github.com/DavideCarvalho/nestjs-agent/pull/194) [`96dc0f2`](https://github.com/DavideCarvalho/nestjs-agent/commit/96dc0f247704f1ab8d99ecec9b2e759a96a78904) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - PageIndex-style tree navigation retrieval for long structured documents ("vectorless", reasoning-based: a table-of-contents tree per document, navigated by an LLM). In a 149-question benchmark it beat hybrid dense+lexical search by +24 points on long GovCon regulations and +30 on FinanceBench 10-Ks, with no gain on short notes — so it is built to sit behind the existing search, not replace it.

  - `buildDocumentTree` / `indexDocumentTree`: structure from the PDF outline, section titles or detected headings (markdown, `PART 52`, `Item 7.`, `52.236–5 …`; running headers and contents listings dropped) before any LLM; LLM structuring only for documents with no usable outline; page groups as the never-failing fallback. Hard per-document budget (calls, input/output tokens, timeout) checked before every call, no retries; top-down summaries within it. Deterministic and fingerprinted: unchanged documents cost no LLM call, changed ones re-summarize only changed sections. `minUnits`/`minChars` threshold (default 20 pages / 60k chars).
  - `DocumentTreeStore` SPI with `MemoryDocumentTreeStore` and `PgDocumentTreeStore` (same clients as `PgVectorStore`, Drizzle included; `schemaStatements()`/`ensureSchema()`; filters with the vector stores' semantics).
  - `TreeNavigationRetriever`: single-pass over small outlines, a bounded beam over large ones, per-navigation budget, passages with `documentId`/`nodeId`/pages/path metadata and an auditable trail of every step's choices and reasoning. Implements `Retriever`.
  - `TwoStageRetriever`: first stage picks documents; the top long ones (those with a tree) are navigated, short ones keep their chunks.
  - `createNavigateDocumentTool`: the `navigate_document({ documentId, question })` agent tool, with a per-call access filter.
  - `TreeLlm` adapters: `openAiChatTreeLlm`, `treeLlmFromModelProvider`, `cachedTreeLlm`, and the deterministic `keywordTreeLlm` for tests.

  Credits: PageIndex (Vectify AI, MIT) — see the package NOTICE.

### Patch Changes

- [#192](https://github.com/DavideCarvalho/nestjs-agent/pull/192) [`ce7cacf`](https://github.com/DavideCarvalho/nestjs-agent/commit/ce7cacf62a9d274ebb2e81e2f3f3400eedcc4825) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `openAiEmbeddings`: a batch the server refuses as too large — HTTP 413, or TEI's `batch size 64 > maximum allowed batch size 32` (its `--max-client-batch-size` defaults to 32 while `batchSize` defaults to 64) — is split in halves and retried instead of failing the whole ingestion, and later requests to the same server and model start at the size that worked (remembered for the process). Each split is reported through the new `onWarn` option. New export: `isBatchTooLarge(error)`.

## 0.12.0

### Minor Changes

- [#190](https://github.com/DavideCarvalho/nestjs-agent/pull/190) [`9e44bd7`](https://github.com/DavideCarvalho/nestjs-agent/commit/9e44bd7b53eefb3b40ffd1501ea022f306b8b191) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `PgLexicalVectorStore.searchText`: natural-language questions are searched by their meaningful terms. The question's stop words are dropped (new `fullText.stopWords`, default `DEFAULT_STOP_WORDS`: English, Portuguese and Spanish, only the language(s) the question is written in; `false` keeps every word) and rows holding any remaining term are ranked by the sum of the matched terms' IDF among the matching rows (BM25 without term frequencies), `ts_rank_cd` breaking ties. Before, a question had to match every word and then fell back to any word including stop words, ranked by `ts_rank_cd`, so rows dense in "the/of/which" won: in a 149-question benchmark over 12k chunks this took the keyword-only evidence hit rate from 18% to 75% (hybrid 69% to 80%), and it is faster (each row/term match evaluated once, `ts_rank_cd` only for rows within `topK`). Quoted phrases and `-word` still go through `websearch_to_tsquery` as written first; `anyTermFallback: false` keeps the old every-word-only behavior. New exports: `keywordTerms`, `hasSearchSyntax`, `anyTermTsquery`, `DEFAULT_STOP_WORDS`.

## 0.11.0

### Minor Changes

- [#187](https://github.com/DavideCarvalho/nestjs-agent/pull/187) [`505702e`](https://github.com/DavideCarvalho/nestjs-agent/commit/505702e5df0b769d6cd78f76696c1bd569c11e68) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - New `openAiEmbeddings` (an `EmbeddingProvider` over any OpenAI-compatible `/v1/embeddings` — OpenAI, gateways, TEI, Ollama, vLLM) and `HttpReranker` (a `Reranker` over Cohere/Jina/Voyage/TEI-style `/rerank`), both dependency-free and throwing `HttpModelError`. `@dudousxd/nestjs-agent-testing` adds `hashedEmbeddings(dimensions)` and a `tokens: 'unicode'` option on `FakeEmbeddingProvider`.

- [#186](https://github.com/DavideCarvalho/nestjs-agent/pull/186) [`f4d1827`](https://github.com/DavideCarvalho/nestjs-agent/commit/f4d1827ac9445e73889c96fa0f6e87f0f2013406) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `PgVectorStore` takes a `pg` Pool, a Drizzle database or a `postgres.js` `sql` directly (`toPgClient`), upserts in batched multi-row statements, and gains opt-in `nullableEmbeddings`, mixed-dimension tables (`dimensions: [768, 1536]` with one partial HNSW index per width), pgvector ≥ 0.8 `iterativeScan`/`efSearch`, `schemaStatements()` and an overridable `whereConditions`. New `PgLexicalVectorStore` adds Postgres full-text `searchText`, so hybrid search works on Postgres.

## 0.10.3

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.2 ([#151](https://github.com/DavideCarvalho/nestjs-agent/issues/151))

## 0.10.2

### Patch Changes

- [#144](https://github.com/DavideCarvalho/nestjs-agent/pull/144) [`45f62f7`](https://github.com/DavideCarvalho/nestjs-agent/commit/45f62f73e5e85b7704f3a909e937e68a553ff453) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `PgVectorStore` strips the NUL byte (0x00) from every id, text, source, metadata and filter binding it sends to Postgres, which rejects it in `text`/`jsonb` columns.

## 0.10.1

### Patch Changes

- fix(deps): update dependency @dudousxd/nestjs-diagnostics to v0.7.1 (#110)

## 0.10.0

### Minor Changes

- [#65](https://github.com/DavideCarvalho/nestjs-agent/pull/65) [`2ab59e2`](https://github.com/DavideCarvalho/nestjs-agent/commit/2ab59e291529f70324e51b9d7a31f5d6e01121a4) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Retrieval telemetry: one `aviary:rag:retrieval` event per retrieval — duration, chunks returned, score distribution, retriever kind, store and collection.

  Retrieval reached observability only as the tool call that wrapped it. That row says a retrieval happened and nothing else: a retrieval that returned zero passages and one that returned five perfect ones are the same row, with the same `ok` status. Every question an operator actually arrives with — is retrieval slow, is it returning nothing, is one collection colder than the rest, did the scores fall off a cliff after the embedding model changed — was unanswerable from that side.

  The event carries counts, durations and kinds only. Never the query text, never passage text; the duration rides the envelope (`opts.durationMs`), which is the field Telescope's OTel exporter turns into a latency histogram rather than a number somebody reads out of a JSON blob.

  ```ts
  { retriever, store?, collection?, topK, chunks, zeroHit, topScore?, meanScore?, failed, error? }
  ```

  `createRetrievalTool` instruments the retriever it wraps by default (opt out with `telemetry: false`), so agentic retrieval is covered with no host change. Every other call path — inject mode, a service that calls `retrieve` itself — wraps once with `instrumentRetriever(retriever)`.

  Instrumentation is a wrapper over the `Retriever` SPI, not code inside each retriever. One wrapper covers all six shipped retrievers and every retriever outside this package; an `emit` per `retrieve` method would have had to be repeated six times, missed third-party retrievers entirely, and triple-counted a hybrid over two legs.

  **A composed retrieval is one event.** The outermost instrumented retriever reports; anything instrumented inside it stays silent, enforced with an `AsyncLocalStorage` flag rather than by asking hosts to wrap carefully. Reranking over hybrid over a dense and a lexical leg is one retrieval, reported as `retriever: 'reranking'` with the duration and the scores the caller actually got back. Wrapping a leg as well as the composite is safe — the alternative was a retrieval count roughly twice the query count and a zero-hit rate computed over a mixture of legs and composites.

  **It costs nothing when nobody listens.** `emit` is gated on `channel.hasSubscribers`, and the wrapper checks the same gate before it reads a clock, enters the `AsyncLocalStorage` scope, or touches a score — a host with no subscriber pays two map lookups and a boolean per retrieval. Behaviour is unchanged either way: passages come back verbatim, a throwing retriever is reported as `failed` and rethrown unchanged.

  Retrievers and stores now describe themselves for this (`describeRetrieval()`, an optional capability rather than a member of `VectorStore` or `Retriever`, which would have broken every existing implementation for a field only observability reads). A hybrid reports a store only when every leg agrees on one: the dense and lexical halves of the same RediSearch index genuinely were served by that store, whereas a hybrid fusing pgvector with an in-process BM25 index was not served by either alone, and picking the first leg would have quietly attributed the whole retrieval to a store that answered half of it.

  Also exported: `RAG_RETRIEVAL_CHANNEL` (the wire contract — subscribe to it directly to persist retrieval history that outlives a restart), `RagRetrievalEvent`, `RetrievalDescriptor`, `RetrieverKind`, `VectorStoreKind`, and the `describeRetrieval` / `describeSource` / `describeSharedSource` helpers.

  The channel is deliberately not declared on the typed `ChannelRegistry`: `@dudousxd/nestjs-agent-rag-media` already emits `media.*` on the same `rag` lib, and narrowing `EventOf<'rag'>` to this one key would turn each of those sibling emits into a compile error in any project that installs both.

## 0.9.0

### Minor Changes

- [#61](https://github.com/DavideCarvalho/nestjs-agent/pull/61) [`783b5d5`](https://github.com/DavideCarvalho/nestjs-agent/commit/783b5d5facea463b1108b7eafd10923f6c1c94b6) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - `VectorStore.listChunks(documentId, { limit?, offset? })` — read a document's chunks back, in order.

  Stored text was write-only. `search` needs an embedding and `searchText` needs a query; both return
  what _matched_, ranked, capped at `topK`, so neither can answer "what was indexed for this document,
  in order" — the question you ask when retrieval returns the wrong passage and you need to tell a bad
  chunk boundary from a bad ranking. The only way to see it was to reach around the adapter into Redis
  or Postgres directly.

  Implemented on all three adapters. Ordered numerically by the `n` of `${documentId}#<n>` (so `#10`
  sorts after `#2` — a plain `ORDER BY id` gets that wrong past ten chunks), with a bare document id
  treated as chunk `0`. An unknown id yields `[]` rather than throwing, matching `remove` and
  `updateMetadata`.

  It is deliberately not an access-control seam: it takes no metadata filter and applies none, so a
  consumer gating retrieval on tenant/audience/collection must resolve that gate before calling, as it
  already must before `remove`. On the Redis adapter it costs one keyspace `SCAN`, same as `remove` —
  sized for an operator/debug surface, not a hot path.

  Also exported: the `StoredChunk` and `ListChunksOptions` types, and `chunkIndexOf(chunkId)`.

## 0.8.0

### Minor Changes

- [#53](https://github.com/DavideCarvalho/nestjs-agent/pull/53) [`2d657d1`](https://github.com/DavideCarvalho/nestjs-agent/commit/2d657d13d3c7e5e8ba97b2a1fdf4b7f0f0fc6263) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - RAG chunking: `chunkText` can be told where the record boundaries are, so a table flattened to one record per row is never cut through the middle of a row.

  Default chunking is structure-blind. It fills a `chunkSize` window and then breaks at the latest paragraph → sentence → word boundary inside it, which is a good rule for prose: the two halves are still sentences, and `overlap` carries the seam across. It is a bad rule for record-shaped text. A spreadsheet flattened to one field-labelled record per row (`MVR row 812 | Vehicle: 4A21810 | Odometer: 41233 | … | Fuel Type: DIESEL`) has boundaries that mean something, and the blind chunker does not know they exist — so a cut lands mid-record routinely, the half holding the row identifier and the half holding the value end up in different chunks, and **neither chunk can answer a question about that row**. Retrieval finds the identifier and returns a passage without the value, or finds the value and returns a passage that cannot be attributed to a row.

  ```ts
  chunkText(text, { chunkSize: 800, separator: "\n" });
  ingestDocuments(docs, { embedder, store, chunkSize: 800, separator: "\n" });
  ```

  With `separator` set, whole records are packed greedily up to `chunkSize` and a record is never split — except one longer than `chunkSize`, which has nowhere to go and is character-split as usual. That fallback is confined to the single record that could not fit, rather than applied to the whole document, and it is the same splitting that would have happened anyway.

  **`overlap` is ignored in this mode, deliberately.** Overlap exists to rescue a sentence that a boundary cut in half. A boundary that never falls inside a record has nothing to rescue, and carrying the tail of the previous chunk in would duplicate whole records into neighbouring chunks — paying for the same rows twice at embedding time and letting one row match from two places. Passing an `overlap` alongside a `separator` is not an error; it simply has no effect, and a test pins that.

  What was measured: one 200-row, 15-column spreadsheet, flattened to one record per row and ingested **twice** into two collections — once with blind chunking, once with records kept whole. Same bytes, same embedder, same store, same questions, same `topK`; only the cut positions differed.

  - Blind chunking left **27% of records split** (146/200 intact).
  - On questions targeting a field on the _far side_ of such a cut — the last columns, `Remarks` / `Fuel Type` — scored by requiring the row locator **and** the value in one retrieved chunk: BM25 answered **54/66 (MRR 0.818)** blind against **66/66 (MRR 1.000)** record-aware. Every failure was a `Remarks` question, the last field, which is exactly where the prediction said the cut would land.
  - The dense leg scored **7/66 blind and 8/66 record-aware** (MRR 0.073 vs 0.061). 200 near-identical rows produce near-identical vectors, so that leg cannot do row lookup at all and chunking does not change it. The gain here is the lexical leg's, and only the lexical leg's.

  The questions had to be built adversarially to show anything. An earlier, non-adversarial set — asking about `Odometer` on arbitrary rows — scored a perfect 1.000 on _both_ arms, because the vehicle id is a rare exact token that BM25 finds whatever the chunking did to the row around it. So the honest claim is narrow: record-aware chunking fixes lookups whose answer sits far from the row's rare token, and changes nothing about the rest.

  Additive and opt-in. With no `separator`, output is byte-identical to before — pinned by tests against the previous implementation's exact chunks.

### Patch Changes

- [#59](https://github.com/DavideCarvalho/nestjs-agent/pull/59) [`d115cb7`](https://github.com/DavideCarvalho/nestjs-agent/commit/d115cb7973aafa539eafbb1e488259044a562069) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Stop a `core` minor from promoting half the monorepo to 1.0.0.

  Five packages declared their peer dependency on `@dudousxd/nestjs-agent-core` as `workspace:*`. Changesets treats a peer-dependency bump as breaking for the dependent, and "breaking" on a `0.x` package means `1.0.0` — so the moment `core` took a minor, `ai-sdk`, `rag`, `store-mikro-orm`, `testing` and `transport-redis` were all queued to publish as `1.0.0`. `rag-media` went with them by cascade: its own range on `core` was correct, but its `>=0.4.0 <1.0.0` on `rag` stopped being satisfied once `rag` majored.

  The ranges are now `>=0.10.0 <1.0.0`, matching what `dashboard` and `rag-media` already declared. `onlyUpdatePeerDependentsWhenOutOfRange` is already set in the changesets config, and with a range that a `0.11.0` core still satisfies it does its job. `dashboard` is the control: it peer-depends on `core` too, and it was the one package that did _not_ major, because its range was written this way from the start.

  Verified by running `changeset version` against the same set of changesets before and after: six `1.0.0` bumps become the minors and patches those changesets actually asked for.

  Consumers would have felt this as silence rather than breakage. A dependant on `^0.7.0` of `rag` does not match `1.0.0`, so it simply stops receiving updates, with nothing failing anywhere to say so.

## 0.7.0

### Minor Changes

- [#51](https://github.com/DavideCarvalho/nestjs-agent/pull/51) [`88f0ae2`](https://github.com/DavideCarvalho/nestjs-agent/commit/88f0ae222c6950e153033f4d8d4212428a3b60b0) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - RAG retrieval: a relevance floor, so a query the corpus cannot answer can return nothing — and a written rule for where a floor may live at all.

  A vector search always returns its `topK` nearest neighbours, and "nearest" is not "relevant". Ask a corpus of maintenance policy about the dining hall menu and it hands back the five least unrelated paragraphs it has, each with a score, in confident rank order. Nothing in that result says the answer is absent.

  ```ts
  new EmbeddingRetriever(embedder, store, { minScore: 0.2 });
  ```

  Passages scoring below the floor are dropped. Unset, nothing is dropped — previous behaviour exactly. Applied after the store's search rather than pushed into its query, so the floor is identical across all three adapters instead of subtly engine-specific, and `topK` keeps meaning "ask the store for this many".

  **It lives on `EmbeddingRetriever` and deliberately NOT on `HybridRetriever`.** The score on a fused passage is not a similarity and cannot carry a threshold. Not normalizing between incompatible scales is what makes RRF robust, and the price is that its output is a function of rank alone — it never sees a similarity at all. Two consequences that bite:

  - It is **not comparable** to the score from `EmbeddingRetriever`, despite arriving in the same field, of the same type, through the same `Retriever` interface. There is no discriminator: a consumer holding a `Passage[]` cannot tell which kind of number it has.
  - Its range is **narrow, fixed, and quality-blind**: every possible score lies in `[minWeight / (k + fetchTopK), Σ weights / (k + 1)]` — with the defaults, `[0.0125, 0.0328]`. A perfect match and the least-bad member of a set of terrible matches both land around `0.016`.

  What a fused score actually measures is how strongly the legs _agree_, and agreement tracks nothing about correctness: two legs returning the same nearest nothing reinforce it to the same ceiling a unanimous correct answer gets. Measured on one corpus, the dense leg alone separated cleanly (weakest real answer `0.244`, loudest absent-topic answer `0.143`) while those same queries after fusion scored `0.032` and `0.033` — inverted.

  So: threshold the legs, then fuse. A `minScore` on `HybridRetriever` would have been an invitation to apply one to a number that cannot support it, which is why the option is absent rather than merely discouraged. The band is pinned by a test, so the documented range cannot rot into a lie.

## 0.6.0

### Minor Changes

- [#48](https://github.com/DavideCarvalho/nestjs-agent/pull/48) [`740c916`](https://github.com/DavideCarvalho/nestjs-agent/commit/740c916fcd74de3cbc0cb4133d735a936b50286d) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - RAG: change a document's metadata without re-embedding it.

  `VectorStore` could `upsert` (which needs the text and a fresh embedding) and `remove` — so a
  consumer whose documents get re-classified had to either re-embed a whole document to change a
  string, or refuse to stamp the mutable dimension onto chunks at all and resolve it at query time
  instead, turning a filter the index could apply into a join the caller has to.

  New `updateMetadata(documentId, patch): Promise<number>` rewrites the metadata of every chunk of a
  document and touches neither its text nor its embeddings, returning the number of chunks written.
  The patch is a shallow JSON Merge Patch (RFC 7386): keys absent from it keep their stored value,
  `null` removes a key, `undefined` is ignored (it does not survive a JSON hop, and it is what a spread
  produces by accident), and values — arrays above all — are replaced wholesale, since an array-valued
  key is a set-valued dimension. An unknown document id returns `0` rather than throwing, matching
  `remove`: this is a reconciliation-shaped call that races with ingestion by construction.

  Implemented for all three shipped adapters. In `RedisVectorStore` the point of care is that metadata
  is stored **twice** — as `meta_<field>` TAGs (what RediSearch filters on) and as a `metadata_json`
  blob (what comes back on a `Passage`) — so the update rewrites both from the same merged object and
  `HDEL`s the TAG of a removed key; updating one and not the other would leave a chunk that filters as
  one value but reports another. Also exports `applyMetadataPatch` so a custom `VectorStore` can
  implement the same semantics.

- [#47](https://github.com/DavideCarvalho/nestjs-agent/pull/47) [`16021d0`](https://github.com/DavideCarvalho/nestjs-agent/commit/16021d0230407c553b0f4a7af907963b5a205e37) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - RAG stores: targeted enumeration and bulk deletion, so collection maintenance stops costing a full keyspace pass per document.

  Four new **required** members of `VectorStore`, implemented by all three shipped adapters:

  - `listDocumentIds(filter?)` — the distinct document ids, without fetching or JSON-parsing a metadata blob per chunk (`FT.SEARCH … NOCONTENT` / `SELECT DISTINCT`).
  - `removeMany(documentIds)` — N documents in one pass instead of N independent ones.
  - `removeWhere(filter)` — delete a whole scope with one filtered query, resolving the number of chunks removed. No keyspace scan on Redis.
  - `countChunks(filter?)` — a counted query (`FT.SEARCH … LIMIT 0 0` / `count(*)`), no chunks transferred.

  **Breaking for anyone who wrote their own `VectorStore`:** a store implementing only the previous five members no longer satisfies the interface and will not compile until the four methods are added. That is deliberate, and it is why this did not ship as an optional capability interface. These are CRUD over records the store already holds — the same footing as `remove` and `listDocuments` — so making them optional would have bought every _consumer_ a permanent `if (isEnumerableVectorStore(store))` plus an unreachable "and if it isn't?" branch, forever, to protect a case that does not exist: this package is 0.x, all three adapters are in-tree, and there are no known external implementations. It stays a **minor** accordingly.

  `LexicalVectorStore.searchText` stays optional, and the `VectorStore` doc comment now records the rule that separates the two: required when every backend _can_ do it from what it already stores; optional only when some backend genuinely cannot without infrastructure the consumer has to adopt (Postgres would need a `tsvector` column, a GIN index and a migration; `MemoryVectorStore` would have to implement BM25 itself).

  `removeWhere` honours the package's empty-array **deny** primitive: `removeWhere({ audience: [] })` deletes nothing and returns `0`, and a deny ANDed with a matching scope still denies. An empty filter object (`removeWhere({})`) throws the new `UnsafeRemovalError` instead of wiping the store — deliberate mass deletion stays available as `removeMany(await store.listDocumentIds())`. On Redis, a filter key with no declared `meta_*` TAG throws rather than being handed to the engine.

  `VectorStore.remove` is unchanged. Making it index-backed would require stamping the document id at write time, and chunks written before that change would become undeletable without any error — the new methods deliver the asymptotic win with no migration.

## 0.5.0

### Minor Changes

- [#40](https://github.com/DavideCarvalho/nestjs-agent/pull/40) [`edec68a`](https://github.com/DavideCarvalho/nestjs-agent/commit/edec68a3e7cb891df60a228ec7cc4f0da0c4f3e2) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - Store-backed lexical retrieval: hybrid search without an in-process keyword index

  `KeywordRetriever` is in-memory and per-process, so it only works where ingestion and search share a
  process. A deployment that ingests on a worker and searches on an API pod has no way to build it on
  the search side — the API process never sees the chunks — and ends up scanning the whole corpus into
  JS heap on every pod just to have something to rank.

  It never needed to. `RedisVectorStore` already declares the chunk text as a RediSearch `TEXT` field,
  so the lexical index has been sitting in the same index as the vectors all along, unused.

  - **`LexicalVectorStore`** — an optional capability interface a `VectorStore` may also implement,
    plus an `isLexicalVectorStore(store)` type guard so callers can detect it.
  - **`RedisVectorStore.searchText(query, options)`** — BM25 over the existing index, reusing the same
    filter/tag-escaping code as `search`, including the empty-array deny primitive. Scorer is
    configurable via the new `lexicalScorer` option (default `BM25`).
  - **`LexicalRetriever(store)`** — the core `Retriever` for that capability, so
    `new HybridRetriever([new EmbeddingRetriever(embedder, store), new LexicalRetriever(store)])`
    composes with no other change. `HybridRetriever` fuses by RRF, which is rank-based, so BM25 and
    cosine need no common scale.

  Consequences: no second index to build, feed or mirror deletes into; no corpus in JS heap; and a
  document is lexically findable the moment it is upserted, with no refresh window.

  Queries are reduced to letter/digit/`_` terms before being sent, so RediSearch syntax in user input
  (`*`, `@field:{…}`, `|`, `-`, `=>[KNN …]`) is inert rather than escaped-but-live and cannot widen the
  filter it is ANDed with — the filter is routinely an ACL boundary. A query with no searchable terms
  left (empty, whitespace, punctuation-only) returns `[]` rather than matching the corpus.

  `PgVectorStore` deliberately does **not** implement this: its chunks table indexes nothing lexically,
  and adding a GIN index means boot-time DDL that locks an already-populated table plus a text-search
  configuration that silently degrades to a sequential scan when it disagrees with the query. That
  wants a migration a consumer runs and observes. The interface is open for it later.

  `KeywordRetriever` is neither replaced nor deprecated by this — it remains the right answer for
  `MemoryVectorStore`, for a store with no lexical capability, and for single-process deployments. This
  is an additional path alongside it. (Where you do keep it, its own index still has to be fed and, as
  of the `remove()`/`clear()` fix shipping in this same release, explicitly emptied on delete. The
  store-backed leg has nothing to feed or empty, which is the point of it.)

## 0.4.1

### Patch Changes

- [#39](https://github.com/DavideCarvalho/nestjs-agent/pull/39) [`5eec114`](https://github.com/DavideCarvalho/nestjs-agent/commit/5eec1144d267066993225ec99c72a2c24176a302) Thanks [@DavideCarvalho](https://github.com/DavideCarvalho)! - **Three correctness fixes in RAG: a keyword index that could not forget a document, an ingestion size gate that trusted the caller, and a Redis schema check that ignored drift.**

  **`KeywordRetriever` can now forget a document — `remove()`, `clear()`, `size`.**

  The documented hybrid pattern feeds the same chunks to the vector store _and_ the keyword index, but
  only the vector store had a `remove`. `KeywordRetriever.remove` was private, so a consumer who
  followed the docs and later deleted a document left it **lexically retrievable forever** — and since
  `retrieve` returns `record.text` from the retriever's own copy, the deleted passage came back with its
  full text. That is an exposure shape, not just staleness.

  ```ts
  await store.remove(documentId); // vector half
  keyword.remove(documentId); // ...and now the lexical half
  ```

  `remove` collapses chunk ids the same way the vector stores do (`documentIdOf`, so `${id}#<n>`), spares
  prefix-siblings, is a no-op on unknown ids, and keeps the BM25 corpus statistics exact — a retriever
  you removed a document from scores identically to one that never indexed it.

  **`ingestMediaFile` no longer trusts the caller-supplied `size`.**

  `MediaAttachEvent.size` is declared upstream — in a real host it originates in the client's upload
  session — but it was the _only_ thing gating the read, and it was stamped into every chunk as the
  fingerprint `reconcileMediaRag` later compares. A client declaring `size: 0` therefore walked past the
  limit into an embedding batch, and every chunk then claimed 0 bytes, so the reconciler's fingerprint
  was permanently wrong.

  The declared value may now only ever _reject_ early (a cheap short-circuit); what authorizes the
  ingest is the real `bytes.byteLength`, re-checked after the read and skipped as `too-large` if it
  exceeds `maxBytes` — before extraction and embedding. Chunk metadata carries the real length.

  New optional `statFile` dep — `(disk, path) => Promise<number>` (S3 `HeadObject`, `fs.stat`) — moves
  the authoritative check _ahead_ of the download, so an oversized object is never fetched at all.
  `reconcileMediaRag` uses it too, keeping its fingerprint comparison real-vs-real; without it, a
  declared size that disagrees with the bytes reads as drift and re-ingests once per pass.

  **`RedisVectorStore.ensureSchema` now detects index drift instead of ignoring it.**

  It was `try { FT.INFO } catch { create }` — if the index existed, _nothing_ was compared. Adding a
  `filterableFields` entry did nothing (no `meta_*` TAG was created, so every later search filtering on
  it matched nothing), and changing `dimensions` did nothing (the index kept the old `DIM` and either
  rejected vectors or ranked garbage). Both were silent.

  `ensureSchema` now parses `FT.INFO`'s attributes and reacts by what is actually repairable:

  - **a missing filterable TAG is additive** → repaired in place with `FT.ALTER … SCHEMA ADD`. Chunks
    written before the alter carry no `meta_*` hash field at all, so they become filterable on that key
    only once re-ingested — the schema is repaired here, the backfill stays the host's call.
  - **a dimension or field-type change is not repairable** → throws the new exported
    `RedisVectorSchemaMismatchError` (carrying `index`, `field`, `expected`, `actual`). It needs a drop
    - full reindex, which would destroy the host's corpus.

  An `FT.INFO` reply the parser doesn't recognise infers no drift, so an unreadable reply can't become a
  false alarm that blocks a boot. Both wire shapes are handled (RESP2 flat arrays, RESP3 objects).

  All additive: no existing signature changes.

## 0.4.0

### Minor Changes

- [`bd5b15c`](https://github.com/DavideCarvalho/nestjs-agent/commit/bd5b15cc7db3375d54ba41acbf159a28292f0c50) - Metadata filters now accept **array values** as a **match-any** (OR / set-membership) predicate, in
  addition to the existing scalar exact-match. A record matches an array-valued filter key when its
  metadata value for that key is one of the array's elements — or, for a multi-valued record, shares
  at least one element with it. An empty array matches nothing (the deny primitive). Scalar filter
  values are unchanged, so this is backward compatible.

  This is the capability-token access-control primitive: give each document an opaque `audience` tag
  (e.g. `['public']`, `['role:ADMIN']`, `['base:…']`) and pass the caller's token set as the filter
  (`{ audience: ['public', 'role:ADMIN', 'base:…'] }`) — the store returns only documents the caller
  is entitled to, without ever knowing what a token means.

  Implemented across all three stores:

  - `MemoryVectorStore` / `KeywordRetriever` (`matchesFilter`) — membership/overlap.
  - `RedisVectorStore` — TAG alternation (`@meta_audience:{public|role\:ADMIN}`); array metadata is
    stored as a multi-valued TAG so a document can carry several tokens. Empty-array filters
    short-circuit to an empty result (RediSearch has no empty-tag syntax).
  - `PgVectorStore` — jsonb `?|` over the (array-normalized) metadata value; metadata keys are passed
    as query parameters so a caller-supplied key can't inject SQL.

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
