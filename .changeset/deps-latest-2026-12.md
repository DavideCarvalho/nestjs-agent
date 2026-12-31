---
'@dudousxd/nestjs-agent': patch
'@dudousxd/nestjs-agent-core': patch
'@dudousxd/nestjs-agent-mcp': patch
'@dudousxd/nestjs-agent-mcp-server': patch
'@dudousxd/nestjs-agent-opencode': patch
'@dudousxd/nestjs-agent-poppy': patch
'@dudousxd/nestjs-agent-react': patch
---

The sandbox kit docs generator works with TypeScript 7.1, which moved its API from `typescript/unstable/sync` to `typescript/sync`; 7.0 keeps working. Turns on `@nestjs/ai` models honour the `chunkTimeout` that `@nestjs/ai` 1.1 added to model settings and `defaults`. The React package accepts `@streamdown/mermaid` 2 as well as 1. The MCP SDK dependencies are on their latest releases.
