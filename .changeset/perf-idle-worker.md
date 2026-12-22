---
'@dudousxd/nestjs-agent-core': patch
'@dudousxd/nestjs-agent-testing': patch
---

`ActionProposalWorker` asks a store that implements the new optional `hasActionProposalWork()` whether there is anything to do, and runs its three searches only then: one statement per idle poll instead of three. `PoppyStore` gains an optional `pollEvents()`, the events after a position and the conversation in one look. A store without either keeps working as before. The store contracts in `nestjs-agent-testing` cover both.
