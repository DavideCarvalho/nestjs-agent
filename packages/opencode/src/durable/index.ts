import type { AgentEngine } from '@dudousxd/nestjs-agent';
import { type OpenCodeEngineOptions, openCodeControllers, openCodeProviders } from '../engine.js';
import { OPENCODE_TURNS } from '../tokens.js';
import { OpenCodeTurns } from '../turns.js';
import { DurableOpenCodeAgentRunner } from './runner.js';
import { OpenCodeToolWorkflow } from './tool-workflow.js';
import { OpenCodeRunWorkflow } from './workflow.js';

/**
 * `openCode()` whose turns are durable workflows — `AgentModule.forRoot({ engine:
 * openCodeDurable({ host }) })` next to a configured `DurableModule`. A turn waiting on a person
 * survives restarts and is resumed by whichever process receives the decision, and each tool call
 * OpenCode makes over the engine's MCP endpoint runs as a durable step on a worker.
 */
export function openCodeDurable(options: OpenCodeEngineOptions): AgentEngine {
  return {
    name: 'opencode-durable',
    providers: [
      ...openCodeProviders(options),
      OpenCodeRunWorkflow,
      OpenCodeToolWorkflow,
      DurableOpenCodeAgentRunner,
    ],
    runner: DurableOpenCodeAgentRunner,
    exports: [OpenCodeTurns, OPENCODE_TURNS],
    controllers: openCodeControllers(options),
  };
}

export { DurableOpenCodeAgentRunner } from './runner.js';
export {
  OPENCODE_TOOL_WORKFLOW,
  OpenCodeToolWorkflow,
  type OpenCodeToolOutcome,
} from './tool-workflow.js';
export {
  OPENCODE_RUN_WORKFLOW,
  OpenCodeRunWorkflow,
  type OpenCodeRunWorkflowResult,
  decisionToken,
} from './workflow.js';
