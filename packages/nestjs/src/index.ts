// Re-export the core surface so consumers import tools/types from one place.
export * from '@dudousxd/nestjs-agent-core';
export { type A2uiAdapterOptions, A2uiRunHandler, a2uiAdapter } from './a2ui/a2ui.adapter.js';
export { type AgUiAdapterOptions, AgUiRunHandler, agUiAdapter } from './ag-ui/index.js';
export { AgentModule } from './agent.module.js';
export type {
  AgentAttachmentsOptions,
  AgentDurableOptions,
  AgentMemoryOptions,
  AgentModuleAsyncOptions,
  AgentModuleOptions,
  AgentSkillsOptions,
  AgentSurface,
} from './agent.options.js';
export { durableEngineOf } from './agent.options.js';
export {
  AgentService,
  type ChatParams,
  type ChatSendMode,
  type ChatSendResult,
  type ForkThreadParams,
  NO_USER_MESSAGE_CODE,
  type QueuedSend,
  type ThreadDefaultAgentReader,
  type ThreadModelReader,
} from './agent.service.js';
export { AgentDepsFactory, delegateToolName } from './agent-deps.factory.js';
export { type AgentDeps, utcDay } from './agent-deps.js';
export { AGENT_SERVICE } from './agent-service.token.js';
export { AgentApprovalPortAdapter } from './approval-port.adapter.js';
export {
  type AttachmentLimits,
  attachmentLimits,
  DEFAULT_ALLOWED_ATTACHMENT_CONTENT_TYPES,
  DEFAULT_MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
} from './attachment-limits.js';
export { AgentsController } from './controller/agents.controller.js';
export {
  ATTACHMENT_MAX_PAGE_SIZE,
  ATTACHMENT_PAGE_SIZE,
  AttachmentsController,
} from './controller/attachments.controller.js';
// The agent's controllers, for an app that mounts the routes itself (`routes: false`).
export { ChatController } from './controller/chat.controller.js';
export { ConfigController } from './controller/config.controller.js';
export { MemoriesController } from './controller/memories.controller.js';
export { MessagesController } from './controller/messages.controller.js';
export { type ModelCatalogListResponse, ModelsController } from './controller/models.controller.js';
export { QueueController } from './controller/queue.controller.js';
export { QuotaController } from './controller/quota.controller.js';
export { SkillsController } from './controller/skills.controller.js';
export {
  THREAD_LIST_MAX_SIZE,
  THREAD_LIST_SIZE,
  ThreadsController,
} from './controller/threads.controller.js';
export { ToolCallController } from './controller/tool-call.controller.js';
export { ToolsController } from './controller/tools.controller.js';
export {
  AGENT_METADATA,
  Agent,
  type AgentOptions,
  readAgentMetadata,
} from './decorator/agent.decorator.js';
export {
  AI_TOOL_METADATA,
  AiTool,
  type AiToolOptions,
  type ResolvedAiToolOptions,
  readAiToolMetadata,
  toolNameFromClass,
} from './decorator/ai-tool.decorator.js';
export {
  readSkillMetadata,
  SKILL_METADATA,
  Skill,
  type SkillBody,
  type SkillOptions,
  skillScope,
} from './decorator/skill.decorator.js';
export {
  SYSTEM_PROMPT_CONTRIBUTOR_METADATA,
  SYSTEM_PROMPT_METADATA,
  SystemPrompt,
  SystemPromptContributor,
} from './decorator/system-prompt.decorator.js';
export { TURN_COMPONENTS_METADATA, TurnComponents } from './decorator/turn-components.decorator.js';
export { AgentDiscoveryService } from './discovery/agent-discovery.service.js';
export { AiToolDiscoveryService } from './discovery/ai-tool-discovery.service.js';
export {
  type DeclaredSkill,
  SkillDiscoveryService,
} from './discovery/skill-discovery.service.js';
export type { AgentEngine } from './engine.js';
export {
  AGENT_TOOL_BRAND,
  defineTool,
  type FunctionalTool,
  type FunctionalToolDefinition,
  provideAgentTool,
  provideAgentTools,
} from './functional-tool.js';
export type { AgentOwnGenuiOptions } from './genui/agent-own-genui.js';
export { InProcessTokenStreamSink } from './in-process-sink.js';
export {
  LedgerQuotaProvider,
  type QuotaLimits,
  type QuotaWindowLimits,
} from './ledger-quota-provider.js';
export {
  AgentFunction,
  type AgentFunctionCaller,
  type AgentFunctionGovernance,
  authorizationGate,
  defaultAgentFunctionCaller,
  type GovernedAgentFunctionOptions,
  type NestAiModelProvider,
  type NestAiModelProviderOptions,
  NestAiModelsBinding,
  nestAiModelProvider,
} from './nest-ai/index.js';
export {
  ACTION_PROPOSAL_MAX_PAGE_SIZE,
  ACTION_PROPOSAL_PAGE_SIZE,
  ActionProposalController,
  decodeActionProposalCursor,
  encodeActionProposalCursor,
} from './proposals/action-proposal.controller.js';
export { ActionProposalService } from './proposals/action-proposal.service.js';
export {
  type ActionProposalAdmittedListener,
  type ActionProposalSettledListener,
  ActionProposalWorkerService,
} from './proposals/action-proposal-worker.service.js';
export type { AgentProtocolAdapter } from './protocol-adapter.js';
export {
  ChatQueueService,
  type QueuedTurn,
  type QueuedTurnStarter,
  type QueuePlan,
  type QueueSettleOutcome,
} from './queue/chat-queue.service.js';
export { AGENT_CHAT_QUEUE } from './queue/chat-queue.token.js';
export {
  type AnonymousActorOptions,
  AnonymousActorResolver,
} from './resolver/anonymous-actor-resolver.js';
export { HeaderActorResolver } from './resolver/header-actor-resolver.js';
export {
  defaultRequestUserMapper,
  type RequestUserMapper,
  requestUserActorResolver,
} from './resolver/request-user-actor-resolver.js';
export { RunNotActiveException } from './run-not-active.exception.js';
export { InlineAgentRunner } from './runner/inline-agent-runner.js';
export { declaredSkillProvider, resolveSkillsConfig } from './skills-config.js';
export { type ThreadPersonaReader, threadPersona } from './thread-persona.js';
