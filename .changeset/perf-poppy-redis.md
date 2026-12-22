---
'@dudousxd/nestjs-agent-poppy': patch
'@dudousxd/nestjs-agent-transport-redis': patch
---

An open Poppy event stream looks for new events with one store call where the store has `pollEvents`. On Redis, a stream idle for 10.5 s sends 16 commands instead of 39, a page of events 2 instead of 3, and pruning 300 events 7 instead of 304.
