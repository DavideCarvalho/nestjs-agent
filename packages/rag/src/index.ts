export { type ChunkOptions, chunkText } from './chunk.js';
export {
  EmbeddingRetriever,
  type EmbeddingRetrieverOptions,
} from './embedding-retriever.js';
export {
  type EmbeddingResult,
  type EmbeddingUsage,
  embedCountingUsage,
  type UsageReportingEmbeddingProvider,
} from './embedding-usage.js';
export { FilteredRetriever } from './filtered-retriever.js';
export { HttpReranker, type HttpRerankerOptions } from './http-reranker.js';
export { HybridRetriever, type HybridRetrieverOptions } from './hybrid-retriever.js';
export {
  type ChunkRecord,
  chunkDocuments,
  type IngestChunksOptions,
  type IngestDocument,
  type IngestOptions,
  ingestChunks,
  ingestDocuments,
} from './ingest.js';
export { KeywordRetriever, type KeywordRetrieverOptions } from './keyword-retriever.js';
export {
  anyTermTsquery,
  DEFAULT_STOP_WORDS,
  hasSearchSyntax,
  keywordTerms,
} from './lexical-query.js';
export { LexicalRetriever } from './lexical-retriever.js';
export { MemoryVectorStore } from './memory-vector-store.js';
export type { MetadataPatch } from './metadata-patch.js';
export { applyMetadataPatch } from './metadata-patch.js';
export {
  HttpModelError,
  isBatchTooLarge,
  type OpenAiEmbeddingsOptions,
  openAiEmbeddings,
} from './openai-embeddings.js';
export {
  type DrizzleLike,
  type NodePgQueryable,
  type PgClient,
  type PgClientSource,
  type PostgresJsSql,
  toPgClient,
} from './pg-client.js';
export {
  type PgFullTextOptions,
  PgLexicalVectorStore,
  PgVectorStore,
  type PgVectorStoreOptions,
} from './pg-vector-store.js';
export {
  anyOf,
  RAG_ENTITY_KEY,
  type RagAnyOf,
  RagIndex,
  type RagIndexDefinition,
  type RagIndexDeps,
  type RagReconcileOptions,
  type RagReconcileResult,
  type RagScopeDefinition,
  type RagScopeOf,
  RagScopeRequiredError,
  type RagScopeValue,
  type RagSearchOptions,
  type RagToolOptions,
  ragFilterableFields,
} from './rag-index.js';
export {
  type RedisSearchClient,
  RedisVectorSchemaMismatchError,
  RedisVectorStore,
  type RedisVectorStoreOptions,
} from './redis-vector-store.js';
export { RerankingRetriever, type RerankingRetrieverOptions } from './reranking-retriever.js';
export {
  type DescribesRetrieval,
  describeRetrieval,
  describeSharedSource,
  describeSource,
  describesRetrieval,
  type RetrievalDescriptor,
  type RetrieverKind,
  type VectorStoreKind,
} from './retrieval-descriptor.js';
export {
  emitRagRetrieval,
  type InstrumentRetrieverOptions,
  instrumentRetriever,
  RAG_DIAGNOSTIC_LIB,
  RAG_RETRIEVAL_CHANNEL,
  RAG_RETRIEVAL_EVENT,
  type RagRetrievalEvent,
} from './retrieval-telemetry.js';
export {
  createRetrievalTool,
  type RetrievalTool,
  type RetrievalToolOptions,
} from './retrieval-tool.js';
export * from './tree/index.js';
export type {
  AtomicReplaceVectorStore,
  IndexedDocument,
  LexicalVectorStore,
  ListChunksOptions,
  StoredChunk,
  VectorRecord,
  VectorSearchOptions,
  VectorStore,
} from './vector-store.js';
export {
  chunkIndexOf,
  documentIdOf,
  isLexicalVectorStore,
  replaceDocumentChunks,
  UnsafeRemovalError,
} from './vector-store.js';
