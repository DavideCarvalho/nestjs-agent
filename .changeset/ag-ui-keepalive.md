---
'@dudousxd/nestjs-agent': minor
---

The AG-UI adapter's stream writes an SSE comment (`: keepalive`) every `streamKeepAliveMs` while a run is silent, as the native chat stream does, so a load balancer that closes idle connections (an AWS ALB's default is 60 s) does not cut it during a long tool call. The A2UI adapter's JSON Lines stream writes none, since JSON Lines has no comment.
