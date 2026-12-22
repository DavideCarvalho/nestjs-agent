---
'@dudousxd/nestjs-agent-rag': patch
---

`PgVectorStore` indexes the document id its per-document statements filter on. Replacing, removing, listing or re-tagging one document no longer scans the table: 42 ms to 4 ms to replace one of 5,000 documents, 40 ms to 0.4 ms to list its chunks. `ensureSchema()` adds the index (`<table>_document_idx`) to an existing table, which blocks writes while it builds (0.1 s for 100,000 chunks); on a very large table create it `CONCURRENTLY` first, with the statement `schemaStatements()` returns. Both HNSW settings of a search are set in one statement.

`RedisVectorStore` lists and removes a document with a quarter of the `SCAN` calls, and reads a document's chunks in one round trip.
