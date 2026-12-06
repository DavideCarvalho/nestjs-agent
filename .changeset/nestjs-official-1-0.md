---
'@dudousxd/nestjs-agent': patch
'@dudousxd/nestjs-agent-mcp-server': patch
'@dudousxd/nestjs-agent-dashboard': patch
---

Accept the 1.0 releases of NestJS's official packages alongside the versions already supported: `@nestjs/ai` `^0.0.2 || ^1.0.0` and `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent`), `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-dashboard`), and `@nestjs/mcp` `~0.0.4 || ^1.0.0` with `@nestjs/authorization` `^0.1.3 || ^1.0.0` (`@dudousxd/nestjs-agent-mcp-server`, whose server binding already awaits `@nestjs/mcp` 1.0's now-async `McpServerFactory.create()`).
