---
"@dudousxd/nestjs-agent": minor
---

The chat stream writes an SSE comment (`: keepalive`) every 15 seconds while it has nothing to send, so a proxy or load balancer that closes idle connections (an AWS ALB closes them after 60 seconds by default) no longer cuts a stream while a long tool call runs. `streamKeepAliveMs` sets the interval; 0 turns it off.
