---
'@dudousxd/nestjs-agent-mcp-server': patch
'@dudousxd/nestjs-agent-ai-sdk': patch
---

A tool's input schema is converted to JSON Schema once per schema object instead of on every request and every model call. With 50 Zod tools, serving one MCP request takes 0.16 ms of CPU for registration instead of 29 ms, and one model call through the AI SDK adapter 1.2 ms instead of 5.7 ms. A tool whose schema depends on the caller (`describe`) hands over its own object, and is converted for each.
