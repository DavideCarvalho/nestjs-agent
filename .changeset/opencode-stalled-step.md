---
"@dudousxd/nestjs-agent-opencode": minor
---

`limits.stalledStepMs`: a turn whose step got stuck is recovered instead of waiting for the wall-clock limit. When a part of the step has ended, nothing in it is open and no event comes for that long, the session is interrupted and told to go on, once; a second time, the turn is stopped with the reason `stalled`. Off unless set.
