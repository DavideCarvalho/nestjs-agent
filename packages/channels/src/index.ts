/**
 * `@dudousxd/nestjs-agent-channels` — the agent on text channels (WhatsApp, Telegram, …): one webhook
 * route per channel that verifies, deduplicates, acknowledges at once and answers in the background
 * (durably, one message at a time per conversation, on a `@dudousxd/nestjs-durable` engine), with the
 * channel's markdown, length limit, reply buttons and files; proposals, questions, media and hooks.
 */

// The store contract lives in core, where the store packages implement it.
export { type ChannelStore, InMemoryChannelStore } from '@dudousxd/nestjs-agent-core';
export { type EvolutionApiOptions, evolutionApi } from './adapters/evolution-api.js';
export { type TelegramOptions, telegram } from './adapters/telegram.js';
export { type WhatsappCloudOptions, whatsappCloud } from './adapters/whatsapp-cloud.js';
export { type WhatsmiauOptions, whatsmiau } from './adapters/whatsmiau.js';
export { AgentChannelsController } from './agent-channels.controller.js';
export { AgentChannelsModule } from './agent-channels.module.js';
export type {
  AgentChannelsModuleAsyncOptions,
  AgentChannelsModuleOptions,
  AgentChannelsModuleRootOptions,
} from './agent-channels.options.js';
export { AgentChannelsService } from './agent-channels.service.js';
export {
  CHANNELS_ORIGIN,
  type ChannelExecutor,
  type ChannelJob,
  type ChannelRetryOptions,
  type ChannelWorkflowCtx,
  type ChannelWorkflowEngine,
  retryableByDefault,
} from './executor.js';
export {
  type ChannelAddress,
  type ChannelDelivery,
  type ChannelGate,
  type ChannelGenui,
  ChannelHandler,
  type ChannelHookContext,
  type ChannelHttpResponse,
  type ChannelInbound,
  type ChannelOptions,
  type ChannelPreparedMedia,
  type ChannelReply,
  type ChannelSettledProposal,
  type ChannelTurnEnded,
  type ChannelTurnOutcome,
  type ChannelTurnService,
  type ChannelTurnStarted,
  type ChannelWebhookEvent,
  channelOfProposal,
  proposalButtonIds,
} from './handler.js';
export { ChannelDeliveryError, type ChannelFetch, ChannelMediaTooLargeError } from './http.js';
export {
  escapeTelegramMarkdown,
  toChannelMarkdown,
  unescapeTelegramMarkdown,
} from './markdown.js';
export {
  type ChannelAnswer,
  type ChannelQuestionTexts,
  DEFAULT_CHANNEL_QUESTION_TEXTS,
  formatChannelQuestion,
  parseChannelAnswer,
  ptBrChannelQuestionTexts,
} from './questions.js';
export {
  type ChannelHttpReply,
  type ChannelHttpRequest,
  channelRequestOf,
  sendChannelResponse,
} from './request.js';
export { splitMessage } from './split.js';
export {
  type ChannelComponent,
  type ChannelMediaRefusal,
  type ChannelProposal,
  type ChannelTexts,
  type ChannelTextsOverrides,
  channelTextsFor,
  DEFAULT_CHANNEL_TEXTS,
  mergeChannelTexts,
  ptBrChannelTexts,
} from './texts.js';
export { AGENT_CHANNELS_OPTIONS } from './tokens.js';
export type {
  ChannelAdapter,
  ChannelButton,
  ChannelCapabilities,
  ChannelChallengeResponse,
  ChannelIgnored,
  ChannelListRow,
  ChannelMarkdown,
  ChannelMediaFile,
  ChannelRequest,
  InboundMedia,
  InboundMessage,
  OutboundList,
  OutboundMedia,
  OutboundMessage,
} from './types.js';
