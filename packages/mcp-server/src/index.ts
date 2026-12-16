// The Poppy slot contracts are core's (shared with `@dudousxd/nestjs-agent-poppy`), re-exported.
export {
  globalPoppyAuthenticate,
  globalPoppyIssuer,
  POPPY_AUTHENTICATE_SLOT,
  POPPY_ISSUER_SLOT,
  type PoppyAuthenticate,
  type PoppyAuthFailure,
  type PoppyAuthOptions,
  type PoppyAuthRequest,
  type PoppyAuthResult,
  type PoppyPrincipal,
} from '@dudousxd/nestjs-agent-core';
export {
  AgentMcpAuthGuard,
  MCP_ACTOR,
  type McpHttpRequest,
  mcpActorOf,
} from './agent-mcp-auth.guard.js';
export { AgentMcpServerBinding, findMcpServerFactory } from './agent-mcp-server.binding.js';
export {
  describeAgentTool,
  type McpToolContextResolver,
  type RegisterAgentToolsOptions,
  registerAgentTools,
} from './agent-mcp-server.js';
export {
  AgentDevToolsModule,
  AgentMcpProtectedResourceModule,
  AgentMcpServerModule,
  AgentMcpServerOptionsModule,
} from './agent-mcp-server.module.js';
export type {
  AgentMcpServerModuleAsyncOptions,
  AgentMcpServerModuleOptions,
  McpRouteExposureOptions,
} from './agent-mcp-server.options.js';
export { authenticateMcpRequest } from './authenticate.js';
export { BearerTokenActorResolver, type McpBearerGrant } from './bearer-token-actor-resolver.js';
export * from './dev-tools/index.js';
export {
  assertToolExposedOverMcp,
  isToolExposedOverMcp,
  type McpActionPolicy,
  type McpExposureInput,
  McpToolNotExposedError,
  mcpExposureRefusal,
} from './exposed-tools.js';
export {
  actorFromAuthInfo,
  isActor,
  type McpAuthInfo,
  McpUnauthenticatedError,
} from './mcp-actor.js';
export {
  type McpChallenge,
  type McpChallengeError,
  McpChallengeException,
  McpChallengeFilter,
} from './mcp-challenge.js';
export {
  asPersonalAgent,
  type PoppyActorResolverOptions,
  poppyActorResolver,
} from './poppy-actor-resolver.js';
export {
  type McpOAuthOptions,
  type ProtectedResourceMetadata,
  protectedResourceMetadata,
} from './protected-resource.js';
export {
  Mcp,
  McpRouteDeclarationError,
  type McpRouteOptions,
  readMcpRouteMetadata,
} from './routes/mcp.decorator.js';
export { McpRouteDiscoveryService } from './routes/mcp-route-discovery.service.js';
export {
  defaultMcpRoutePrincipal,
  McpRouteDispatcher,
  McpRouteHttpError,
  type McpRoutePrincipal,
  type McpRoutePrincipalFactory,
  type McpRouteRef,
} from './routes/mcp-route-dispatcher.js';
export {
  defaultRouteToolName,
  McpRouteToolNameCollisionError,
} from './routes/mcp-route-tools.js';
export {
  type NestRoute,
  ROUTE_PARAM,
  type RouteParamDeclaration,
  readNestRoute,
} from './routes/nest-route-metadata.js';
export { type McpRouteInput, routeInputSchema } from './routes/route-input-schema.js';
export {
  AGENT_MCP_ROUTE_TOOLS,
  AGENT_MCP_SERVER_OPTIONS,
  AGENT_MCP_SERVER_PATH,
} from './tokens.js';
export { type McpInputSchema, toMcpInputSchema } from './tool-json-schema.js';
