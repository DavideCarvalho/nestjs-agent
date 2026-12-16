// The slot contracts live in core, shared with the MCP server; re-exported for this package's API.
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
