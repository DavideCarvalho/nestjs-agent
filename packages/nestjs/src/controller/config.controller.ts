import {
  type ActorResolver,
  AGENT_ACTOR_RESOLVER,
  AGENT_ATTACHMENT_STAGING,
  AGENT_MODEL_CATALOG,
  AGENT_OPTIONS,
  type AgentClientConfig,
  type AttachmentStagingStore,
  CanAnyone,
  type ModelCatalog,
} from '@dudousxd/nestjs-agent-core';
import { Controller, Get, Inject, Optional, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { AgentModuleOptions } from '../agent.options.js';
import { attachmentLimits } from '../attachment-limits.js';
import { mergeSandboxClients } from '../genui/agent-genui.module.js';
import { AGENT_GENUI, type AgentGenui } from '../genui/agent-genui.token.js';
import { AgentOwnGenui } from '../genui/agent-own-genui.js';
import { AnonymousActorResolver } from '../resolver/anonymous-actor-resolver.js';

@CanAnyone()
@Controller('config')
export class ConfigController {
  constructor(
    @Inject(AGENT_OPTIONS) private readonly options: AgentModuleOptions,
    @Inject(AGENT_ACTOR_RESOLVER) private readonly actorResolver: ActorResolver,
    @Optional()
    @Inject(AGENT_ATTACHMENT_STAGING)
    private readonly staging: AttachmentStagingStore | undefined,
    @Optional()
    @Inject(AGENT_MODEL_CATALOG)
    private readonly models: ModelCatalog | undefined,
    @Optional()
    @Inject(AGENT_GENUI)
    private readonly genui: AgentGenui | undefined,
    @Optional() private readonly ownGenui?: AgentOwnGenui,
  ) {}

  @Get()
  async config(@Req() req: Request): Promise<AgentClientConfig> {
    // Resolved like every other route: the same guards apply, and an anonymous browser gets its
    // identity on the first request whichever route that is.
    await this.actorResolver.resolve(req);
    // One answer for the page: the module's sandbox first, then the agents' own.
    const sandboxes = [this.genui, ...(this.ownGenui?.list() ?? [])].flatMap(
      (setup) => setup?.sandboxClient ?? [],
    );
    return {
      attachments: attachmentLimits(this.options, this.staging),
      models: { enabled: this.models !== undefined },
      quota: { enforced: this.options.quota !== undefined },
      identity: { anonymous: this.actorResolver instanceof AnonymousActorResolver },
      ...(sandboxes.length > 0 ? { genui: { sandbox: mergeSandboxClients(sandboxes) } } : {}),
    };
  }
}
