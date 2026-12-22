---
'@dudousxd/nestjs-agent': patch
---

Checking whether a durable run still holds a thread reads the run row where the gateway can (`getRun`), not the run's whole timeline.
