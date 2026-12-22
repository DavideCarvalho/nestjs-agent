# @dudousxd/nestjs-agent-rag

Retrieval-Augmented Generation for [`@dudousxd/nestjs-agent`](../nestjs). Chunking, ingestion, an
embedding-backed `Retriever`, and three vector stores — in-memory, pgvector and RediSearch.
Framework-agnostic: it depends only on `-core`, and you bring your own embedding model and (for the
pgvector / RediSearch stores) database driver.

## Install

```bash
pnpm add @dudousxd/nestjs-agent-rag @dudousxd/nestjs-agent-core
```

## Build a retriever + ingest

```ts
import { EmbeddingRetriever, MemoryVectorStore, ingestDocuments } from '@dudousxd/nestjs-agent-rag';
import { aiSdkEmbedding } from '@dudousxd/nestjs-agent-ai-sdk';
import { openai } from '@ai-sdk/openai';

const embedder = aiSdkEmbedding(openai.embedding('text-embedding-3-small'));
const store = new MemoryVectorStore(); // or PgVectorStore for production

await ingestDocuments(
  [{ id: 'refund-policy', text: '…', source: 'docs/refunds' }],
  { embedder, store, chunkSize: 800 },
);

const retriever = new EmbeddingRetriever(embedder, store);
```

## Embedding models and rerankers over HTTP

No SDK needed for the two HTTP contracts nearly every provider and self-hosted server speaks:

```ts
import { HttpReranker, RerankingRetriever, openAiEmbeddings } from '@dudousxd/nestjs-agent-rag';

// Any OpenAI-compatible POST /v1/embeddings: OpenAI, a gateway, Ollama, TEI, vLLM, LocalAI…
const embedder = openAiEmbeddings({
  baseUrl: 'http://tei:8080/v1', // default https://api.openai.com/v1
  model: 'BAAI/bge-m3',
  apiKey: process.env.EMBEDDINGS_API_KEY, // optional
  onUsage: (tokens) => meter.add(tokens), // optional cost accounting
});

// Cohere / Jina / Voyage / TEI-style POST /rerank
const reranker = new HttpReranker({
  url: 'https://api.cohere.com/v2/rerank',
  model: 'rerank-v3.5',
  apiKey: process.env.COHERE_API_KEY,
});
const precise = new RerankingRetriever(retriever, reranker, { fetchTopK: 30 });
```

Both throw an `HttpModelError` (with the HTTP `status` and the provider's message) on failure. For
offline tests, `hashedEmbeddings(dimensions)` from `@dudousxd/nestjs-agent-testing` is a
deterministic hashed bag-of-words embedder.

## Chunking record-shaped text

The default chunker is structure-blind: it fills a `chunkSize` window, breaks at the latest
paragraph → sentence → word boundary inside it, and carries `overlap` characters across the seam.
That is the right rule for prose — the two halves are still sentences, and the overlap rescues the
one that got cut.

It is the wrong rule for text whose boundaries mean something. A spreadsheet flattened to one
field-labelled record per row has real boundaries the chunker does not know exist, so a cut lands
mid-record routinely — and the half holding the row identifier and the half holding the value end up
in different chunks, where **neither can answer a question about that row**. Tell it where the
records are:

```ts
await ingestDocuments([{ id: 'pallet-manifest-2026', text: rows.join('\n') }], {
  embedder,
  store,
  chunkSize: 800,
  separator: '\n', // one record per line; a record is never split across chunks
});
```

Records are packed greedily up to `chunkSize` and never split — except one longer than `chunkSize`,
which has nowhere to go and is character-split as usual. That fallback is confined to the single
record that could not fit, rather than applied to the whole document.

**`overlap` is ignored when `separator` is set**, deliberately. Overlap exists to rescue a sentence a
boundary cut in half; a boundary that never falls inside a record has nothing to rescue, and carrying
the previous chunk's tail in would duplicate whole records into their neighbours — paying for the
same rows twice at embedding time and letting one row match from two places.

Measured on a 200-row, 15-column sheet ingested twice — same bytes, same embedder, same questions,
only the cut positions differing — blind chunking left 27% of records split, and on questions
targeting a field on the far side of such a cut, BM25 answered 54/66 (MRR 0.818) against 66/66
(MRR 1.000) with records kept whole. The dense leg scored 7/66 either way: 200 near-identical rows
produce near-identical vectors, so that leg cannot do row lookup at all and chunking does not change
it. The win is the lexical leg's, and it only shows up on questions whose answer sits far from the
row's rare identifying token — ask about a field next to the vehicle id and both arms score 1.000,
because BM25 finds that token whatever the chunking did around it.

Leave `separator` unset for prose. Nothing about the default path changed.

## Two ways to use it with the agent

**Agentic (default) — the model decides when to search:**

```ts
import { createRetrievalTool } from '@dudousxd/nestjs-agent-rag';
import { provideAgentTool } from '@dudousxd/nestjs-agent';

@Module({ providers: [provideAgentTool(createRetrievalTool(retriever))] })
export class AppModule {}
```

**Inject (always-on) — augment every turn's prompt with retrieved context:**

```ts
AgentModule.forRoot({
  // …model, store, actorResolver…
  retrieval: { mode: 'inject', retriever, topK: 5 },
});
```

Either way, retrieved passages carry a `source` and surface as citations through the normal
tool-call machinery (rendered in the chat UI, shown in the `-telescope` Agent tab). Each retrieval
also emits an `aviary:agent:retrieved` diagnostics event.

## Retrieval telemetry

A tool-call row says a retrieval *happened*. It cannot say how long it took, how much came back, how
good the scores were, which store answered, or whether it found nothing at all — a retrieval that
returns zero passages and one that returns five perfect ones are the same row with the same `ok`
status. So retrieval also publishes its own event, on `aviary:rag:retrieval`:

```ts
// envelope: { durationMs, ts, traceId }  ·  payload:
{
  retriever: 'embedding' | 'keyword' | 'lexical' | 'hybrid' | 'filtered' | 'reranking' | 'unknown',
  store?: 'memory' | 'pg' | 'redis',   // absent for an in-process retriever
  collection?: string,                 // pg table / RediSearch index, or your own label
  topK: number,
  chunks: number,
  zeroHit: boolean,
  topScore?: number,                   // 4dp; absent on a zero-hit
  meanScore?: number,
  failed: boolean,
  error?: string,
}
```

Counts, durations and kinds only — never the query text, never passage text.

`createRetrievalTool` instruments the retriever it wraps **by default**, so agentic retrieval needs
no wiring. Wrap it yourself for inject mode, or for any code path that calls `retrieve` directly:

```ts
import { instrumentRetriever } from '@dudousxd/nestjs-agent-rag';

const retriever = instrumentRetriever(
  new HybridRetriever([new EmbeddingRetriever(embedder, store), new LexicalRetriever(store)]),
  // optional: name the collection per call, when one index holds many
  { collection: (filter) => (typeof filter?.collectionId === 'string' ? filter.collectionId : undefined) },
);
```

Three things worth knowing:

- **A composed retrieval is ONE event.** The outermost instrumented retriever reports; anything
  instrumented inside it stays silent. `RerankingRetriever` over a `HybridRetriever` over two legs is
  one retrieval, reported as `retriever: 'reranking'` with the duration and scores the caller got.
  Wrapping a leg as well as the composite is safe — it will not double-count.
- **It costs nothing when nobody listens.** `emit` is gated on `channel.hasSubscribers`, and the
  wrapper checks the same gate before it reads a clock or touches a score, so an install with no
  Telescope (or no subscriber at all) delegates straight through.
- **It never changes behaviour.** Passages come back verbatim; a throwing retriever is reported as
  `failed` and rethrown unchanged.

`@dudousxd/nestjs-agent-telescope` subscribes to this channel and renders the **Retrieval** and
**Retrieval sources** sections of the Agent tab. Anything else can subscribe too —
`RAG_RETRIEVAL_CHANNEL` is the exported wire contract, and a host that needs retrieval history to
outlive a restart persists it from there.

## pgvector store

`PgVectorStore` takes a `pg` `Pool`, a Drizzle database (`drizzle(pool)` or `drizzle(sql)` — no
`$client` cast), a `postgres.js` `sql`, or a hand-written `PgClient` (`{ query(sql, params) → rows }`).
The package still pulls in no driver; `toPgClient` does the adapting and is exported if you need it.

```ts
import { Pool } from 'pg';
import { PgVectorStore } from '@dudousxd/nestjs-agent-rag';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const store = new PgVectorStore(pool, { dimensions: 1536 }); // or new PgVectorStore(db) with Drizzle
await store.ensureSchema(); // CREATE EXTENSION vector + table + HNSW cosine index + document index
```

`store.schemaStatements()` returns the same DDL as strings, for a migration instead of a boot-time
side effect. On a table that already holds chunks, `ensureSchema()` adds what is missing, such as the
`<table>_document_idx` btree that replacing, removing or listing one document reads by. That is a plain
index build and blocks writes while it runs: about 0.1 s for 100,000 chunks. On a very large table,
create it `CONCURRENTLY` in a migration first. Other options (all off by default, so existing tables behave exactly as before):

- **`vectorType`** (default `vector`) — `halfvec` stores 2 bytes per dimension and its HNSW index goes
  up to 4000 dimensions, where `vector` stops at 2000. Needs a single width. Converting an existing
  table is a migration of yours.
- **`upsertBatchSize`** (default 100) — `upsert` writes multi-row `INSERT … ON CONFLICT` statements;
  duplicate ids in one call collapse to the last occurrence. NUL bytes are stripped from every
  text/jsonb binding (Postgres rejects them).
- **`nullableEmbeddings: true`** — `embedding: []` is stored as `NULL`: index text now, embed later,
  or keep full-text-only chunks. `search` skips them; the lexical leg below still finds them.
- **`dimensions: [768, 1536]`** — mixed widths in one table (say, while migrating models). The column
  becomes an untyped `vector` with one partial HNSW index per width
  (`USING hnsw ((embedding::vector(768)) vector_cosine_ops) WHERE vector_dims(embedding) = 768`), and
  `search` only compares vectors as wide as the query. Put the model in the chunk metadata and filter
  on it when two models share a width.
- **`iterativeScan: 'strict_order' | 'relaxed_order'`**, **`efSearch`** — pgvector ≥ 0.8 keeps
  walking the HNSW graph until `topK` rows pass a selective filter (one tenant of many), instead of
  returning short. Applied with `SET LOCAL` in a transaction, so it needs a client that can run one
  (Pool, Drizzle and postgres.js can; a hand-written `PgClient` can add `transaction`). Skipped on
  an older pgvector.

Every filtered statement goes through one protected method, `whereConditions(filter, params)`, so a
subclass that maps its filter onto its own columns (a tenant id, an ACL) overrides just that.

### Full-text search on Postgres

`PgLexicalVectorStore` is the same store plus `searchText` — a `LexicalVectorStore`, so
`LexicalRetriever` and `HybridRetriever` work on Postgres as they do on RediSearch:

```ts
import { PgLexicalVectorStore } from '@dudousxd/nestjs-agent-rag';

const store = new PgLexicalVectorStore(db, {
  dimensions: 1536,
  fullText: { config: 'simple' }, // or { column: 'tsv' } for a tsvector column you maintain
});
```

A question is searched by its meaningful terms: its stop words are dropped (English, Portuguese and
Spanish lists by default, only the language(s) the question is written in; `stopWords` to change or
`false` to keep every word), and rows holding any remaining term are ranked by the sum of the
matched terms' IDF (BM25 without term frequencies), `ts_rank_cd` breaking ties, so three rare terms
beat a row full of "the/of/which". Quoted phrases and `-word` go through `websearch_to_tsquery` as
written first; `anyTermFallback: false` keeps only that (every word must appear). `keywordTerms()`
is exported for other stores. Without `column`, `ensureSchema`/`schemaStatements` add a GIN index over
`to_tsvector(config, text)` — the exact expression the query uses. On a populated table create it
`CONCURRENTLY` in a migration rather than at boot (see below).

## RediSearch store

`RedisVectorStore` takes anything that can send a raw command — `node-redis`, or `ioredis` wrapped —
so this package pulls in no Redis driver either. Needs the RediSearch module (Redis Stack / Redis 8+):

```ts
import { createClient } from 'redis';
import { RedisVectorStore } from '@dudousxd/nestjs-agent-rag';

const client = createClient({ url: process.env.REDIS_URL });
await client.connect();

const store = new RedisVectorStore(
  { sendCommand: (args) => client.sendCommand(args) },
  { dimensions: 1536, filterableFields: ['audience'] },
);
await store.ensureSchema(); // FT.CREATE: TEXT + TAG + HNSW cosine vector field
```

`filterableFields` declares which metadata keys become filterable `TAG` fields — RediSearch needs them
up front, so only those keys can be used in a `filter`. This store also does lexical search; see below.

`ensureSchema()` belongs at boot. It creates the index if missing — and if the index already exists,
it compares it against your configuration rather than assuming they agree. A `filterableFields` entry
added after the index was created is repaired in place with `FT.ALTER … SCHEMA ADD` (chunks written
before the repair only become filterable on that key once re-ingested). A changed `dimensions` — a
model swap — can't be repaired without a full reindex, so it throws `RedisVectorSchemaMismatchError`
instead of silently leaving the index on the old width.

## Changing metadata without re-embedding

Some metadata is derived from the document's content and only changes when the content does (its
size, its mime type, its ingestion fingerprint). Some isn't: who may see it, which bases or teams it
is relevant to, what it was last classified as. That second kind changes on its own schedule, and
without a way to say so you are left choosing between re-embedding a whole document to change a
string — paying the model bill, and the ingestion budget, for a reclassification — or refusing to
stamp the dimension onto chunks at all and resolving it at query time instead, which turns a filter
the index could have applied into a join you have to.

`updateMetadata` is that way to say so. It rewrites the metadata of **every chunk** of a document and
touches neither the text nor the embeddings:

```ts
// this document now covers bases B and C, and no longer A. No embedding is recomputed.
const chunks = await store.updateMetadata(documentId, { bases: ['B', 'C'] });
```

The patch is applied as a shallow [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7386):

| in the patch | effect |
| --- | --- |
| key absent | the stored value is kept — this is a **partial** update, not a replacement |
| `key: value` | the stored value is replaced |
| `key: [a, b]` | replaced **wholesale** — an array is a set-valued dimension, not something to append to |
| `key: null` | the key is **removed**. This is the only way to remove one |
| `key: undefined` | **ignored**, as if the patch had not mentioned the key |

`undefined` is ignored rather than treated as a removal on purpose. It does not survive
`JSON.stringify`, and a patch routinely crosses a JSON boundary (an HTTP body, a workflow step
payload) on its way in, so honouring it would make `{ audience: undefined }` mean *delete* on one
side of that boundary and *no-op* on the other. It is also what `{ ...doc, audience: doc.audience }`
produces by accident — and an accidental deletion of an access-control dimension is the worst thing
this API could do. The cost is that a literal `null` cannot be stored as a value, which is no loss:
"absent" and "null" filter identically anyway.

The return value is the number of chunks written. **An unknown document id updates nothing and
returns `0` rather than throwing** — like `remove`, this is a reconciliation-shaped call, made by a
loop diffing your source of truth against the index, and such a loop races with ingestion and
deletion by construction; an exception would make the ordinary case an error you had to catch and
swallow. (A patch that writes nothing also returns `0`: the count is chunks *written*, not chunks
*matched*.)

Both representations move together. `RedisVectorStore` stores metadata twice — as `meta_<field>`
TAGs, which is what RediSearch filters on, and as a `metadata_json` blob, which is what comes back on
a `Passage` — and `updateMetadata` rewrites both from the same merged object, dropping the TAG of a
removed key rather than leaving it matching a value the document no longer carries. A patched chunk
is indistinguishable from a re-ingested one: filtering on the new value finds it, filtering on the
old value does not, and the metadata read back off a retrieved passage agrees with both. (A plain
`HSET` is all RediSearch needs to re-index — proven against a real Redis Stack, not assumed.)

## Hybrid search (dense + lexical)

`HybridRetriever` fuses several retrievers with Reciprocal Rank Fusion. RRF is **rank**-based, so the
two halves need no common score scale — cosine similarity and BM25 fuse as they are.

There are two ways to get the lexical half, and which one you want is decided by your deployment, not
your taste.

**Store-backed (the default for anything multi-process).** `RedisVectorStore` already declares the
chunk text as a RediSearch `TEXT` field, so the lexical index is *already there* — `LexicalRetriever`
just queries it with BM25:

```ts
import { EmbeddingRetriever, HybridRetriever, LexicalRetriever } from '@dudousxd/nestjs-agent-rag';

const retriever = new HybridRetriever([
  new EmbeddingRetriever(embedder, store),
  new LexicalRetriever(store), // ← same store, no second index
]);
```

### The fused score is not a similarity — do not threshold it

Rank-based fusion is what makes RRF robust across incompatible scales, and the price is that its
output is a function of **rank alone**. It never sees a similarity. Two things follow:

- The score on a fused passage is **not comparable** to the score on one from `EmbeddingRetriever`,
  even though it arrives in the same field, of the same type, through the same `Retriever` interface.
  There is no discriminator — a consumer holding a `Passage[]` cannot tell which kind of number it
  has. If you show scores to a user or a model, know which retriever produced them.
- Its range is narrow, fixed and quality-blind: every possible value lies in
  `[minWeight / (k + fetchTopK), Σ weights / (k + 1)]`, which with the defaults is
  `[0.0125, 0.0328]`. A perfect match and the least-bad member of a set of terrible matches both land
  around `0.016`.

What a fused score measures is how strongly the legs *agree*, and agreement tracks nothing about
correctness: two legs returning the same nearest nothing reinforce it to the same ceiling a unanimous
correct answer gets. Measured on one corpus, the dense leg alone separated cleanly (weakest real
answer `0.244`, loudest absent-topic answer `0.143`) while those same queries after fusion scored
`0.032` and `0.033` — inverted.

So a relevance floor goes on the legs, never on the fusion:

```ts
const retriever = new HybridRetriever([
  new EmbeddingRetriever(embedder, store, { minScore: 0.2 }), // ← floor here
  new LexicalRetriever(store),
]);
```

`HybridRetriever` has no `minScore` of its own on purpose: the option would be an invitation to
apply one to a number that cannot support it.

Nothing else changes: no chunks to hand the retriever, no state in the process, no deletes to mirror.
This is the only option that works when **ingestion and search run in different processes** — a
worker that ingests and an API pod that searches. The API pod never sees the chunks, so an in-process
index there would be permanently empty (or kept warm by scanning the corpus into JS heap on every
pod, which is the workaround this exists to delete). It also means a document is lexically findable
the moment it is upserted, with no refresh window.

`searchText` applies `filter` with exactly the same semantics as `search` — array = OR, **empty array
= deny** — so a lexical hit can never escape a filter a vector hit would have respected. That matters
when the filter is carrying capability tokens rather than a hint.

A query is reduced to letter/digit/`_` terms before it is sent, so RediSearch query syntax in user
input (`*`, `@field:{…}`, `|`, `-`, `=>[KNN …]`) is inert rather than escaped-but-live. A query with
no searchable terms left — empty, whitespace, or pure punctuation — returns `[]` rather than matching
the corpus.

**In-process (`KeywordRetriever`).** Still the right answer for `MemoryVectorStore`, for a store with
no lexical capability, and for single-process deployments where you control both halves. It is a full
BM25 implementation over chunks you feed it, so chunk once and give the SAME chunks to both halves —
their ids line up and `HybridRetriever` can fuse the rankings:

```ts
const chunks = chunkDocuments(docs);
await ingestChunks(chunks, { embedder, store });
keyword.add(chunks); // its own copy of the corpus, in this process only

const retriever = new HybridRetriever([new EmbeddingRetriever(embedder, store), keyword]);
```

Because that is a second index, **deletes have to hit both**, and only this process can see it.
`KeywordRetriever` keeps its own copy of each chunk's text, so a document dropped from the vector
store alone stays fully retrievable — `retrieve` will keep returning the removed passage:

```ts
await store.remove(documentId);
keyword.remove(documentId); // ← the other half. Same document id; chunk ids collapse for you.
```

`KeywordRetriever` also exposes `clear()` and `size` for rebuilding the index wholesale. None of this
bookkeeping exists on the store-backed path above, which is the point of it.

Ask the store which it supports rather than hard-coding:

```ts
import { isLexicalVectorStore } from '@dudousxd/nestjs-agent-rag';

const lexical = isLexicalVectorStore(store) ? new LexicalRetriever(store) : keywordRetriever;
```

### Which stores implement `LexicalVectorStore`

| Store | Lexical | Why |
| --- | --- | --- |
| `RedisVectorStore` | ✅ | RediSearch indexes the chunk text as `TEXT`; BM25 is already there |
| `PgLexicalVectorStore` | ✅ | Postgres full-text search over a GIN-indexed `tsvector` you opt into |
| `PgVectorStore` | ❌ | the plain chunks table has no `tsvector`/GIN index; use the subclass above |
| `MemoryVectorStore` | ❌ | single-process by definition — use `KeywordRetriever` |

On Postgres it is a separate class rather than a new method on `PgVectorStore`, deliberately.
Lexical search there needs new DDL (a GIN index), and `CREATE INDEX` in `ensureSchema` would take a
write lock on an already-populated chunks table at boot; it also forces a text-search-configuration
choice that must match between index and query or Postgres silently falls back to a sequential scan.
Had `PgVectorStore` simply grown `searchText`, every `isLexicalVectorStore(store)` check would have
started using it against an unindexed table on upgrade. Constructing `PgLexicalVectorStore` is the
opt-in; the index is a migration you run and watch (`schemaStatements()` prints it).

## RAG for a model: `RagRepository`

One class per model, as `nestjs-filter` does with filters. The entity or Drizzle table doesn't change.

```ts
import { RagModule, RagRepository } from '@dudousxd/nestjs-agent-rag/nestjs';

// Once in the app
RagModule.forRoot({ store, embedder, onUsage: (usage) => meter.add(usage) });

@Injectable()
export class DocumentsRag extends RagRepository<ProjectDocument> {
  protected readonly name = 'project_documents';
  readonly scope = { projectId: (d: ProjectDocument) => d.project.id };

  id(d: ProjectDocument) { return d.id; }
  protected text(d: ProjectDocument) { return d.textContent; }
}

// In the feature module
RagModule.forFeature([DocumentsRag]);

// Injected by type
await documentsRag.index(doc);
await documentsRag.search('question', { scope: { projectId } });
await documentsRag.remove(doc);
```

With Drizzle, only the row type changes: `type Row = typeof documents.$inferSelect`, then
`RagRepository<Row>` and `scope = { projectId: (d: Row) => d.projectId }`.

**The scope can't be skipped.** Leaving out `scope`, returning a nullable column, or calling `search`
without it doesn't compile. At runtime a missing, empty or malformed value throws
`RagScopeRequiredError` before any embedding is paid for, and `filter` can't override it. Values are
compared as strings. To search several, use `anyOf(ids)`, where an empty list matches nothing; a plain
array is refused so a request can't widen a search. A corpus shared by everyone says `scope = {}`.

**Saving doesn't index.** Embedding is slow and paid for, so call `index` from a job or wherever the
text changed. It embeds first, so a provider failure keeps the old chunks. On `PgVectorStore` the swap is
one transaction. On Redis, it is one script, and concurrent calls wait for each other. A Redis document
of more than 256 chunks, counting old and new, is written in steps so it doesn't block the server: a
search can briefly see both versions, but concurrent calls still can't leave a mix behind. On stores
without `replaceDocument`, it is two statements.

**Deleting.** With Drizzle, use `.returning()` and call `remove`. With MikroORM, add
`provideRagDeleteSync(ProjectDocument, DocumentsRag)` from `@dudousxd/nestjs-agent-store-mikro-orm` to
your providers; it removes after the commit and sees only `em.remove` (on MikroORM 6, not inside a
nested transaction). For everything no hook sees
(`ON DELETE CASCADE`, `nativeDelete`, raw SQL), run `reconcile`:

```ts
await documentsRag.reconcile(allLiveIds, { dryRun: true }); // { orphans, missing }
await documentsRag.reconcile(liveIdsOfProject, { scope: { projectId } });
```

`liveIds` must be complete for the part compared: whatever it leaves out is removed.

**Agents.** `documentsRag.tool({ name, scope: (ctx) => ({ projectId: ctx.actor.tenantRef as string }) })`
gives a tool whose scope comes from the context, for `provideAgentTool`. `scoped(scope)` gives a
`Retriever` for composing. `retrieval: { mode: 'inject' }` passes no actor, so it can't scope per
request: use the tool for multi-tenant agents.

On Redis, declare the keys up front: `filterableFields: ragFilterableFields('projectId')`.

Without Nest, `RagIndex` from the main entry does the same with a plain definition.

## Tree navigation retrieval (PageIndex-style)

Chunk search ranks passages; on a **long structured document** (a regulation, an RFP, a contract, a
10-K, a manual) it usually finds the right document and then loses the right page among hundreds of
look-alike clause or financial-statement chunks. Tree navigation ("vectorless", reasoning-based, the
method of [PageIndex](https://github.com/VectifyAI/PageIndex)) builds a table of contents per long
document at ingestion — sections with page ranges and summaries — and at query time an LLM reads that
outline and walks to the sections that answer, returning their text with the path it took.

Measured on Flippy (149 questions, same answering model): on long GovCon regulations it beat hybrid
dense+lexical search by **+24 points**, on FinanceBench 10-Ks by **+30**, and gave nothing on short
wiki notes — at seconds of latency and LLM spend per query instead of 0.3 s. Hence the recommended
shape: **hybrid first, tree navigation only inside the top long documents**.

```ts
import {
  PgDocumentTreeStore, TreeNavigationRetriever, TwoStageRetriever, HybridRetriever,
  createNavigateDocumentTool, createRetrievalTool, indexDocumentTree, openAiChatTreeLlm,
} from '@dudousxd/nestjs-agent-rag';

const trees = new PgDocumentTreeStore(db); // pg Pool, Drizzle db, postgres.js sql — like PgVectorStore
await trees.ensureSchema();                // or copy trees.schemaStatements() into a migration
const llm = openAiChatTreeLlm({ model: 'gpt-4.1-mini', apiKey }); // or treeLlmFromModelProvider(provider)

// At upload, next to chunk + embed: only long documents get a tree (default ≥ 20 pages or ≥ 60k chars).
await indexDocumentTree(
  { pages, title: file.name },              // or { sections: [{ title, level, text, page }] }, + outline
  { store: trees, documentId: file.id, llm, metadata: { tenant }, source: file.name },
);

const navigator = new TreeNavigationRetriever({ store: trees, llm });
// Hybrid picks documents; long ones among the top 3 get navigated (at most 2), short ones keep chunks.
const retriever = new TwoStageRetriever(hybrid, navigator, { navigateDocuments: 2 });
// …or let the agent decide: search first, then open a long document.
providers: [
  provideAgentTool(createRetrievalTool(hybrid)),
  provideAgentTool(createNavigateDocumentTool(navigator, { filter: (ctx) => ({ tenant: ctx.actor.tenantRef }) })),
];
```

**Building a tree** (`buildDocumentTree` / `indexDocumentTree`) takes the cheapest structure that works
and never loops:

1. the document's own `outline` (PDF bookmarks), when you pass one;
2. section titles/levels (`sections` input) or headings found in the text — markdown headers and the
   keyword/numbered headings of regulations and filings (`PART 52`, `Subpart 19.8`, `Item 7.`,
   `52.236–5 Material and Workmanship.`), with running page headers and table-of-contents listings
   dropped;
3. only when there is no usable structure, the LLM proposes the sections window by window — and only
   if the whole document fits `maxStructureCalls`;
4. otherwise, or on any failure, page groups (`Pages 21–25: <first line>`), grouped again when wide.

Summaries go top-down (top levels matter most for navigation) until the **hard per-document budget**
runs out (`budget: { maxCalls, maxInputTokens, maxOutputTokens, timeoutMs, callTimeoutMs }`, default 60
calls / 400k input tokens / 5 min); the rest summarize themselves with their opening text. Every call
is checked against the budget before it is made and nothing is retried, so a document the LLM cannot
structure costs a bounded amount and still gets a usable tree (`tree.stats` records calls, tokens and
`fallbackReason`). Builds are deterministic for a deterministic model and fingerprinted: re-indexing an
unchanged document costs one store read and no LLM call, a changed one re-summarizes only the sections
whose text changed (`reusedSummaries`), and `cachedTreeLlm(llm, cache)` makes repeated prompts free.

**Navigating** (`TreeNavigationRetriever`): a tree whose outline fits `singlePassMaxChars` (default
40k chars) is navigated in one call that sees the whole outline; a larger one is walked level by level
(a beam of `beamWidth` nodes, at most `maxSteps` levels), the model choosing to `expand` or `read` each
candidate. Each navigation has its own hard budget (default 6 calls / 60k input tokens / 60 s); running
out returns what was chosen so far. `navigate()` / `search()` return the audit trail with the passages
— every step's candidates, choices and stated reasoning, and each node's path — and every passage
carries `documentId`, `nodeId`, `title`, `pageStart`/`pageEnd` and `path` in its metadata. As a plain
`Retriever` it navigates every tree passing `filter` (the LLM picks `maxDocuments` of them from their
descriptions when there are more).

**Access control.** `DocumentTreeStore` filters (`get`, `getMany`, `list`) have exactly the vector
stores' semantics — scalar equality, array match-any, empty-array deny — and the navigator, the
two-stage retriever and the tool pass the caller's filter to every tree read.

**LLM.** `TreeLlm` is one prompt in, one text reply out: `openAiChatTreeLlm` (any OpenAI-compatible
`/chat/completions`; pass `body: { enable_thinking: false }` or similar to keep a reasoning model from
spending the reply budget on thoughts), `treeLlmFromModelProvider` (the agent's `ModelProvider`), or
your own function. Each request also carries its `task` as data, which is what `keywordTreeLlm()` — a
deterministic, model-free stand-in for tests — answers from.

PageIndex (© 2025 Vectify AI, MIT) is the method and the prompts' origin; this is an independent
TypeScript implementation. See [NOTICE](./NOTICE).

## API

- `chunkText(text, { chunkSize?, overlap?, separator? })` — overlapping, boundary-aware chunks;
  `separator` packs whole records instead and never splits one (`overlap` is ignored in that mode).
- `ingestDocuments(docs, { embedder, store, chunkSize?, overlap?, separator? })` — chunk → embed →
  upsert.
- `EmbeddingRetriever(embedder, store, { minScore? })` — the core `Retriever` from an embedder +
  vector store. `minScore` drops passages below a similarity floor, so an unanswerable query can
  return nothing.
- `LexicalRetriever(store)` — the core `Retriever` from a store's own full-text index (BM25).
- `KeywordRetriever` — in-process BM25 over chunks you feed it; the single-process lexical half:
  `add(chunks)`, `remove(documentId)`, `clear()`, `size`.
- `HybridRetriever(retrievers, { k?, fetchTopK?, weights? })` — RRF fusion of the two.
- `MemoryVectorStore` / `PgVectorStore` / `PgLexicalVectorStore` / `RedisVectorStore` — `VectorStore` adapters:
  `upsert(records)`, `search(embedding, opts)`, `remove(documentId)`,
  `updateMetadata(documentId, patch)`, `listDocuments(filter?)`,
  `listChunks(documentId, { limit?, offset? })`.
- `applyMetadataPatch(metadata, patch)` — the `MetadataPatch` merge semantics, exported so your own
  `VectorStore` can implement `updateMetadata` with exactly the same ones.
- `isLexicalVectorStore(store)` — type guard for the optional `LexicalVectorStore` capability.
- `createRetrievalTool(retriever, { name?, description?, topK?, telemetry? })` — the
  agentic-retrieval tool. `telemetry` defaults to on; pass `false` to opt out.
- `instrumentRetriever(retriever, { describe?, collection? })` — wrap any `Retriever` so each
  retrieval publishes on `aviary:rag:retrieval` (`RAG_RETRIEVAL_CHANNEL`).
- `openAiEmbeddings({ model, baseUrl?, apiKey?, dimensions?, batchSize?, maxInputChars?, headers?,
  timeoutMs?, onUsage?, onWarn?, fetch? })` — an `EmbeddingProvider` over any OpenAI-compatible
  `/embeddings`. A batch the server refuses as too large (413, or TEI's `batch size N > maximum
  allowed batch size M`; see `isBatchTooLarge`) is split in halves and retried, and later requests to
  that server and model use the size that worked; each split is reported through `onWarn`.
- `buildDocumentTree(input, { documentId, llm?, maxDepth?, budget?, summaries?, describe?,
  detectHeadings?, llmStructure?, maxStructureCalls?, groupSize?, maxLeafUnits?, previous?, metadata?,
  source? })` — a document's navigation tree (`{ tree, units, unchanged }`). `indexDocumentTree(input,
  { store, minUnits?, minChars?, …build options })` builds, stores and skips short/unchanged documents.
- `DocumentTreeStore` (SPI), `MemoryDocumentTreeStore`, `PgDocumentTreeStore(client, { table?,
  unitsTable? })` with `schemaStatements()` / `ensureSchema()`.
- `TreeNavigationRetriever({ store, llm, singlePassMaxChars?, beamWidth?, maxSteps?, maxNodes?, budget?,
  maxPassageChars?, maxContextChars?, maxDocuments?, concurrency? })` — `retrieve`, `search` (with the
  trail), `navigate(query, documentIds, { filter?, budget? })`.
- `TwoStageRetriever(firstStage, navigator, { fetchTopK?, considerDocuments?, navigateDocuments?,
  budget?, keepFirstStageChunks?, documentIdOf?, onNavigation? })`.
- `createNavigateDocumentTool(navigator, { name?, description?, filter?, budget? })` — the
  `navigate_document({ documentId, question })` tool.
- `openAiChatTreeLlm`, `treeLlmFromModelProvider`, `cachedTreeLlm`, `keywordTreeLlm` — `TreeLlm`s.
- `HttpReranker({ url, model?, apiKey?, format?, headers?, timeoutMs?, fetch? })` — a `Reranker` over
  a Cohere/Jina/Voyage/TEI-style `/rerank` endpoint.

## Collection maintenance

`remove` and `listDocuments` can only enumerate documents *with* their metadata and delete them *one
at a time*, which makes routine maintenance quadratic-ish: dropping a 2 000-document collection that
way is one `listDocuments()` that parses a metadata blob per chunk, then 2 000 `remove()` calls — and
on Redis each of those is a `SCAN` over the whole keyspace, queues and app cache included.

So `VectorStore` **requires** four more methods, each doing the same work as one filtered query. They
are not an optional capability and there is nothing to narrow to — every store has them:

```ts
await store.countChunks({ collection: 'handbook' });     // FT.SEARCH LIMIT 0 0 / count(*)
await store.listDocumentIds({ collection: 'handbook' }); // ids only — no metadata round-trip
await store.removeWhere({ collection: 'handbook' });     // one query, returns chunks removed
await store.removeMany(['doc-a', 'doc-b']);              // N documents, one pass
```

`removeWhere` is the destructive one, so it has two rules worth knowing before you call it:

| filter | result |
|---|---|
| `{ collection: 'handbook' }` | deletes that scope, returns the chunk count |
| `{ audience: [] }` (or any empty array) | **deletes nothing**, returns `0` — the empty array is this package's deny primitive, and a deny must never be read as "no filter" |
| `{ tenantId: undefined }` | throws `UnsafeRemovalError` with reason `undefined-value` — a missing value is a bug, and on every read method it matches nothing |
| `{}` | throws `UnsafeRemovalError` — an empty filter is far more often a filter built wrong than a deliberate request to wipe the store |
| `{ notFilterable: 'x' }` (Redis) | throws `UnsafeRemovalError` — the key has no `meta_*` TAG to match on |

Deliberate mass deletion is still available; it just has to be spelled out:
`await store.removeMany(await store.listDocumentIds())`.

`VectorStore.remove` deliberately stays a `SCAN` on the Redis adapter. Turning it into an `FT.SEARCH`
would mean stamping the document id as an indexed field at write time, and chunks written before that
change carry no such field — the search would find none of them and `remove` would silently stop
deleting. The methods above need no new field, so they have no migration.

## Reading chunks back

Everything above enumerates *documents*. The text itself is otherwise write-only: `search` needs an
embedding, `searchText` needs a query, and both return what **matched**, in relevance order, capped
at `topK`. Neither answers "show me what was indexed for this document, in order" — the question you
ask when retrieval returned the wrong passage and you need to know whether the chunker cut badly or
the retriever chose badly.

```ts
const chunks = await store.listChunks('handbook.pdf', { limit: 20 });
// [{ id: 'handbook.pdf#0', index: 0, text: 'Chapter 1 …', metadata: { collection: 'handbook' } }, …]
```

Ordered by `index` (the `n` of `${documentId}#<n>`, numerically — `#10` after `#2`), so paging with
`limit`/`offset` walks the document front to back. A document stored under a bare id is chunk `0`. An
unknown `documentId` yields `[]`.

Document-scoped rather than filter-scoped, matching `remove` and `updateMetadata`: ordering only
means something once a document is picked, so enumerate with `listDocumentIds(filter)` first when you
need to sweep. Two things it deliberately is not:

- **not an access-control seam** — it takes no filter and applies none, so a consumer that gates
  retrieval on a metadata field must resolve that gate itself before calling, exactly as before
  `remove`. It is shaped for an operator/debug surface, not for serving end users;
- **not a hot path** — on Redis it costs one keyspace `SCAN`, the same as `remove`. Fine for one
  document on demand, wrong inside a loop over a corpus.

### Why these are required and `searchText` is optional

A method is **required on `VectorStore`** when every backend can implement it from what it already
stores. Enumeration and bulk deletion are CRUD over records the store already holds — the same
footing as `remove` and `listDocuments` — so making them optional would only cost every consumer a
permanent `if (supported)` and an unreachable "and if it isn't?" branch.

A method goes in an **optional capability interface** when some backend genuinely *cannot* provide it
without infrastructure the consumer has to adopt. `LexicalVectorStore.searchText` is the only one
today, and it earns it: RediSearch has BM25 natively, Postgres needs a GIN-indexed `tsvector` and a
migration you run and watch (hence the separate `PgLexicalVectorStore`), and `MemoryVectorStore` would have to implement BM25 itself.

The test is whether a backend can do it at all — not whether adding it would inconvenience an
implementer who has already shipped.
