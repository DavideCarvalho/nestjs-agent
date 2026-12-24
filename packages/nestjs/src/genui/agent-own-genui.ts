import {
  type Catalog,
  type GenuiTool,
  genuiTools,
  type SandboxClientConfig,
} from '@dudousxd/nestjs-agent-core/genui';
import { Injectable } from '@nestjs/common';
import { type AgentGenuiOptions, resolveCatalogOf } from './agent-genui.module.js';

/**
 * The UI one agent draws (`@Agent({ genui })`): its own components, its own sandbox and the tool it
 * draws them with.
 */
export interface AgentOwnGenuiOptions
  extends Pick<
    AgentGenuiOptions,
    | 'can'
    | 'presentation'
    | 'roles'
    | 'sandbox'
    | 'sandboxKit'
    | 'streaming'
    | 'streamingThrottleMs'
    | 'telemetry'
    | 'terminal'
    | 'treeLimits'
    | 'treeSchema'
  > {
  /** The name of the tool this agent draws a screen with. Its own: no other agent is offered it. */
  tool: string;
  /** The components it composes a screen from. {@link AgentGenuiOptions.sandbox} adds `Sandbox`. */
  catalog: Catalog;
  /** Text prepended to the tool's description: when to call it, house rules. */
  instructions?: string;
}

/** One agent's UI, with its sandbox's kit and theme found. */
export interface AgentOwnGenuiSetup {
  agentName: string;
  toolName: string;
  catalog: Catalog;
  tools: GenuiTool[];
  sandboxClient?: () => SandboxClientConfig;
}

/** The UI of every agent that declares its own (`@Agent({ genui })`), filled at boot. */
@Injectable()
export class AgentOwnGenui {
  readonly #setups = new Map<string, AgentOwnGenuiSetup>();

  async add(agentName: string, options: AgentOwnGenuiOptions): Promise<void> {
    const { tool, catalog: declared, instructions, sandbox, sandboxKit, ...rest } = options;
    const { catalog, sandboxClient } = await resolveCatalogOf({
      catalog: declared,
      ...(sandbox !== undefined ? { sandbox } : {}),
      ...(sandboxKit !== undefined ? { sandboxKit } : {}),
    });
    const tools = genuiTools(catalog, {
      ...rest,
      mode: 'tree',
      treeToolName: tool,
      ...(instructions !== undefined ? { treeInstructions: instructions } : {}),
    }).map((built) => ownedBy(agentName, built));
    this.#setups.set(agentName, {
      agentName,
      toolName: tool,
      catalog,
      tools,
      ...(sandboxClient !== undefined ? { sandboxClient } : {}),
    });
  }

  get(agentName: string): AgentOwnGenuiSetup | undefined {
    return this.#setups.get(agentName);
  }

  list(): AgentOwnGenuiSetup[] {
    return [...this.#setups.values()];
  }
}

/**
 * `tool`, offered to `agentName` alone. A list built with no agent to go by (an MCP server's
 * `tools/list`) still names it; the call says whose turn it is and is refused to any other.
 */
function ownedBy(agentName: string, tool: GenuiTool): GenuiTool {
  const { describe } = tool.handler;
  return {
    spec: tool.spec,
    handler: {
      ...tool.handler,
      describe: async (scope) => {
        if (scope.agentName !== undefined && scope.agentName !== agentName) {
          return { available: false };
        }
        return describe?.(scope);
      },
    },
  };
}
