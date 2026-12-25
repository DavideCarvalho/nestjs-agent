import {
  type ActionProposal,
  type Actor,
  AGENT_MEMORY,
  AGENT_MODEL,
  AGENT_MODEL_CATALOG,
  AGENT_OPTIONS,
  AGENT_PRICING_STORE,
  AGENT_PROMPT_CONTRIBUTORS,
  AGENT_REGISTRY,
  AGENT_ROLES_POLICY,
  AGENT_SINK,
  AGENT_SKILLS,
  AGENT_STORE,
  AGENT_TOOL_REGISTRY,
  type AgentDefinition,
  type AgentHistoryWindow,
  type AgentPricingStore,
  AgentRegistry,
  type AgentRunInput,
  type AgentStore,
  assertIndependentActionCapabilities,
  type ChooseTurnComponents,
  createToolUiChannelGuide,
  findPersona,
  type HistoryPolicy,
  intersectAllowLists,
  type MemoryConfig,
  type ModelCatalog,
  type ModelProvider,
  normalizeDelegation,
  type Persona,
  type PersonaCatalogEntry,
  type PromptBuilder,
  type PromptContext,
  type PromptContributor,
  personaCatalogEntry,
  type RolesPolicy,
  resolvePersonaAlias,
  type SkillsConfig,
  summarizeWithModel,
  type TokenStreamSink,
  type ToolDescribeScope,
  ToolRegistry,
  type ToolUiChannelGuide,
  windowHistory,
} from '@dudousxd/nestjs-agent-core';
import {
  type Catalog,
  catalogOfTurn,
  chosenComponents,
  turnChannel,
} from '@dudousxd/nestjs-agent-core/genui';
import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { AgentModuleOptions } from './agent.options.js';
import type { AgentDeps } from './agent-deps.js';
import { AGENT_GENUI, type AgentGenui, GENUI_CATALOG } from './genui/agent-genui.module.js';
import { AgentOwnGenui } from './genui/agent-own-genui.js';
import { type ConfiguredModel, describeConfigured, resolveTurnModel } from './model-resolution.js';

/**
 * The synthesized `agent`-kind tool name an orchestrator uses to hand off to `target`.
 *
 * A detached edge gets its own verb — `start_research` next to `ask_research` — for two reasons.
 * One agent can be both awaited AND backgrounded by the same orchestrator, and one name cannot
 * carry both. And the name is the part of a tool the model reads first: `ask` promises an answer,
 * `start` does not.
 */
export function delegateToolName(args: { target: string; detached?: boolean }): string {
  const slug = args.target.replace(/[^a-zA-Z0-9]+/g, '_');
  return args.detached === true ? `start_${slug}` : `ask_${slug}`;
}

/** Builds the per-agent loop deps. The single-agent case is just the one registered `@Agent`. */
@Injectable()
export class AgentDepsFactory {
  constructor(
    @Inject(AGENT_OPTIONS) private readonly options: AgentModuleOptions,
    @Inject(AGENT_MODEL) private readonly model: ModelProvider,
    @Inject(AGENT_STORE) private readonly store: AgentStore,
    @Inject(AGENT_SINK) private readonly sink: TokenStreamSink,
    @Inject(AGENT_ROLES_POLICY) private readonly rolesPolicy: RolesPolicy,
    @Inject(AGENT_TOOL_REGISTRY) private readonly registry: ToolRegistry,
    @Inject(AGENT_REGISTRY) private readonly agents: AgentRegistry,
    @Inject(AGENT_PROMPT_CONTRIBUTORS) private readonly promptContributors: PromptContributor[],
    // Optional: AGENT_PRICING_STORE has no local provider in this module — it's bound externally
    // (e.g. by a store module), so a plain @Inject would throw when nothing binds it.
    @Optional()
    @Inject(AGENT_PRICING_STORE)
    private readonly pricingStore: AgentPricingStore | undefined,
    // Optional for the same reason, plus one of its own: `undefined` is the CONFIGURED state for a
    // host that declared no skills, not an unbound dependency.
    @Optional()
    @Inject(AGENT_SKILLS)
    private readonly skills: SkillsConfig | undefined,
    // Optional for the same reason: `undefined` is the CONFIGURED state for a host that wired no
    // memory, not an unbound dependency.
    @Optional()
    @Inject(AGENT_MEMORY)
    private readonly memory: MemoryConfig | undefined,
    @Optional() @Inject(GENUI_CATALOG) private readonly uiCatalog?: Catalog,
    // Carries the per-request resolver too. Never inject `GenuiCatalogResolver` by class here: this
    // bundle's copy of it is not the one `/genui` exports, so it would silently be `undefined`.
    @Optional() @Inject(AGENT_GENUI) private readonly genui?: AgentGenui,
    @Optional() @Inject(AGENT_MODEL_CATALOG) private readonly modelCatalog?: ModelCatalog,
    @Optional() private readonly ownGenui?: AgentOwnGenui,
  ) {
    if (options.actionApprovalMode === 'independent')
      assertIndependentActionCapabilities(store, options.backgroundActorResolver);
  }

  /** The turn's memory seam, shared with the read-back endpoint. Undefined → memory is not configured. */
  memoryConfig(): MemoryConfig | undefined {
    return this.memory;
  }

  /** The turn's skills seam, shared with the listing endpoint. Undefined → skills are not configured. */
  skillsConfig(): SkillsConfig | undefined {
    return this.skills;
  }

  /**
   * The agent a turn uses when the caller names none: the explicit `defaultAgent` option, else the
   * sole registered `@Agent` when there is exactly one, else `'default'` (a bare assistant).
   */
  defaultAgentName(): string {
    if (this.options.defaultAgent !== undefined) {
      return this.options.defaultAgent;
    }
    const registered = this.agents.list();
    return registered.length === 1 ? (registered[0]?.name ?? 'default') : 'default';
  }

  private effectiveTools(definition: AgentDefinition | undefined): string[] | undefined {
    if (definition === undefined) {
      return undefined;
    }
    const delegated = (definition.delegatesTo ?? []).map((edge) => {
      const { agent, detached } = normalizeDelegation(edge);
      return delegateToolName({ target: agent, detached });
    });
    if (definition.tools === undefined && delegated.length === 0) {
      return undefined; // no restriction
    }
    const own = this.ownGenui?.get(definition.name)?.toolName;
    return [
      ...new Set([...(definition.tools ?? []), ...(own !== undefined ? [own] : []), ...delegated]),
    ];
  }

  /**
   * The agent a name stands for: itself when it is a registered agent (or unknown — the bare
   * assistant), else the agent whose persona took the name over (`Persona.aliases`) and that persona.
   */
  resolveAgent(name: string): { agentName: string; persona?: string } {
    if (this.agents.has(name)) {
      return { agentName: name };
    }
    const alias = resolvePersonaAlias(this.agents.list(), name);
    return alias === undefined
      ? { agentName: name }
      : { agentName: alias.agent, persona: alias.persona };
  }

  /**
   * The models configured for a turn of `agentName` under `persona`, most specific first: the
   * persona's own `model`, then the agent's. A name a persona took over ({@link Persona.aliases})
   * reads that persona. Empty → neither sets one.
   */
  configuredModels(agentName: string, persona?: string): ConfiguredModel[] {
    const target = this.resolveAgent(agentName);
    const definition = this.agents.get(target.agentName);
    const own = findPersona(definition, persona ?? target.persona);
    return [
      ...(own?.model !== undefined
        ? [{ model: own.model, agent: target.agentName, persona: own.id }]
        : []),
      ...(definition?.modelId !== undefined
        ? [{ model: definition.modelId, agent: target.agentName }]
        : []),
    ];
  }

  /** Every model an agent or persona configures, for the boot check. */
  allConfiguredModels(): ConfiguredModel[] {
    return this.agents
      .list()
      .flatMap((definition) => [
        ...(definition.modelId !== undefined
          ? [{ model: definition.modelId, agent: definition.name }]
          : []),
        ...(definition.personas ?? []).flatMap((persona) =>
          persona.model !== undefined
            ? [{ model: persona.model, agent: definition.name, persona: persona.id }]
            : [],
        ),
      ]);
  }

  readonly #labelWarned = new Set<string>();

  /**
   * Warn, once per agent/persona and name, that a configured `model` names no model the catalog
   * lists: it stays an accounting label (an agent's) or is ignored (a persona's).
   */
  warnModelLabel = (configured: ConfiguredModel): void => {
    const key = `${configured.agent}\u0000${configured.persona ?? ''}\u0000${configured.model}`;
    if (this.#labelWarned.has(key)) return;
    this.#labelWarned.add(key);
    new Logger('AgentModule').warn(
      `${describeConfigured(configured)} sets model "${configured.model}", which names no configured model, so ${
        configured.persona !== undefined ? 'it is ignored' : 'it is only the usage accounting label'
      }. Configure it (AgentModule.forRoot({ model: { ${configured.model}: provider } }), aiSdkModels, or AiModule's models) to run the agent on it.`,
    );
  };

  /**
   * The model a delegation to `target` runs on: its alias persona's or its default persona's
   * `model`, else its own, else the catalog's lock — checked against the catalog for `actor`.
   */
  resolveDelegateModel = async (actor: Actor, target: string): Promise<string | undefined> => {
    const resolved = this.resolveAgent(target);
    const persona = resolved.persona ?? this.defaultPersona(resolved.agentName);
    return resolveTurnModel({
      catalog: this.modelCatalog,
      actor,
      agent: resolved.agentName,
      ...(persona !== undefined ? { persona } : {}),
      configured: this.configuredModels(resolved.agentName, persona),
      onLabel: this.warnModelLabel,
    });
  };

  /** `agentName`'s personas as a picker reads them. Empty when it declares none. */
  personaCatalog(agentName: string): PersonaCatalogEntry[] {
    return (this.agents.get(agentName)?.personas ?? []).map(personaCatalogEntry);
  }

  /** The persona `agentName` runs under when nothing names one. Undefined → none. */
  defaultPersona(agentName: string): string | undefined {
    return this.agents.get(agentName)?.defaultPersona;
  }

  /**
   * The persona a turn of `agentName` runs under, most specific first: the one the send names
   * (refused with `400 persona_not_found` when the agent does not declare it), else the thread's
   * pinned one when this agent declares it, else the agent's default. Undefined → none.
   */
  resolvePersona(args: {
    agentName: string;
    requested?: string;
    threadPersona?: string | null;
  }): string | undefined {
    const definition = this.agents.get(args.agentName);
    if (args.requested !== undefined) {
      if (findPersona(definition, args.requested) === undefined) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'persona_not_found',
          message: `agent "${args.agentName}" has no persona "${args.requested}"`,
        });
      }
      return args.requested;
    }
    const pinned = args.threadPersona ?? undefined;
    if (pinned !== undefined && findPersona(definition, pinned) !== undefined) {
      return pinned;
    }
    return definition?.defaultPersona;
  }

  forProposal(proposal: ActionProposal, _actor: Actor): AgentDeps {
    const name = proposal.executionContext?.agentName;
    if (
      name !== undefined &&
      !this.agents.has(name) &&
      !(
        name === 'default' &&
        this.defaultAgentName() === 'default' &&
        this.agents.list().length === 0
      )
    )
      throw new Error(`Recorded agent ${name} no longer exists`);
    const deps = this.forAgent(name);
    const id = proposal.executionContext?.persona;
    if (id !== undefined) {
      const persona = deps.personas?.find((persona) => persona.id === id);
      if (!persona) throw new Error(`Recorded persona ${id} no longer exists`);
      return this.withPersona(deps, persona);
    }
    return deps;
  }
  /**
   * The turn's UI catalog: the agent's own (`@Agent({ genui })`), else the per-request resolver's,
   * else the app's, narrowed to the components the turn may draw.
   */
  private readonly resolveUiCatalog = async (scope: ToolDescribeScope): Promise<Catalog> => {
    const catalog =
      this.ownGenui?.get(scope.agentName ?? this.defaultAgentName())?.catalog ??
      (await this.genui?.resolveCatalog?.({
        ...scope,
        ...(scope.actor.tenantRef !== undefined ? { tenant: scope.actor.tenantRef } : {}),
      })) ??
      this.uiCatalog;
    if (!catalog) throw new Error('UI catalog unavailable');
    return catalogOfTurn(catalog, scope.uiComponents);
  };

  /** Asks the agent's `@TurnComponents()` which components a turn may draw. */
  private async turnComponents(
    agentName: string,
    choose: ChooseTurnComponents,
    input: AgentRunInput,
  ): Promise<readonly string[] | undefined> {
    const channel = turnChannel(input.pageContext);
    const choice = await choose({
      actor: input.actor,
      threadId: input.threadId,
      agentName,
      ...(input.actor.tenantRef !== undefined ? { tenant: input.actor.tenantRef } : {}),
      ...(input.persona !== undefined ? { persona: input.persona } : {}),
      channel,
      ...(input.pageContext !== undefined ? { pageContext: input.pageContext } : {}),
    });
    if (choice === 'all') return undefined;
    const catalog = await this.resolveUiCatalog({
      actor: input.actor,
      threadId: input.threadId,
      agentName,
      channel,
    });
    return chosenComponents(catalog, choice);
  }

  #uiChannelGuide: ToolUiChannelGuide | null | undefined;
  /** genui `channels`: what the model is told per channel. Built once; `undefined` without channels. */
  private uiChannelGuide(): ToolUiChannelGuide | undefined {
    if (this.#uiChannelGuide === undefined) {
      const channels = this.genui?.channels;
      this.#uiChannelGuide =
        channels === undefined ||
        (this.uiCatalog === undefined && this.genui?.resolveCatalog === undefined)
          ? null
          : createToolUiChannelGuide({
              channels,
              base: this.genui?.base ?? {},
              resolveCatalog: this.resolveUiCatalog,
            });
    }
    return this.#uiChannelGuide ?? undefined;
  }

  forAgent(agentName?: string): AgentDeps {
    const name = agentName ?? this.defaultAgentName();
    if (agentName !== undefined && !this.agents.has(agentName)) {
      const alias = resolvePersonaAlias(this.agents.list(), agentName);
      const persona =
        alias === undefined ? undefined : findPersona(this.agents.get(alias.agent), alias.persona);
      if (alias !== undefined && persona !== undefined) {
        return this.withPersona(this.forAgent(alias.agent), persona);
      }
    }
    const definition = this.agents.get(name);
    const toolAllowList = this.effectiveTools(definition);
    const followUpsCount = this.followUpsCount();
    const retrieval = this.options.retrieval;
    const historyPolicy = this.historyPolicy(definition);
    const ask = definition?.ask ?? this.options.ask;
    const uiChannelGuide = this.uiChannelGuide();
    const chooseComponents = definition?.turnComponents;
    return {
      model: this.model,
      store: this.store,
      ...(this.options.actionApprovalMode !== undefined
        ? { actionApprovalMode: this.options.actionApprovalMode }
        : {}),
      sink: this.sink,
      rolesPolicy: this.rolesPolicy,
      ...(this.options.approvalPolicy !== undefined
        ? { approvalPolicy: this.options.approvalPolicy }
        : {}),
      registry: this.registry,
      ...(this.uiCatalog !== undefined ||
      this.genui?.resolveCatalog !== undefined ||
      this.ownGenui?.get(name) !== undefined
        ? { resolveUiCatalog: this.resolveUiCatalog }
        : {}),
      ...(uiChannelGuide !== undefined ? { uiChannelGuide } : {}),
      ...(chooseComponents !== undefined
        ? {
            turnComponents: (input: AgentRunInput) =>
              this.turnComponents(name, chooseComponents, input),
          }
        : {}),
      promptContributors: this.promptContributors,
      systemPrompt:
        definition?.systemPrompt ?? this.options.systemPrompt ?? 'You are a helpful assistant.',
      maxSteps: definition?.maxSteps ?? 8,
      ...(definition?.maxDelegationDepth !== undefined
        ? { maxDelegationDepth: definition.maxDelegationDepth }
        : {}),
      ...(definition?.maxAgentAppearances !== undefined
        ? { maxAgentAppearances: definition.maxAgentAppearances }
        : {}),
      ...(definition?.modelId !== undefined ? { modelId: definition.modelId } : {}),
      // A delegation from this agent runs the target on the TARGET's model, never this turn's pick.
      resolveDelegateModel: this.resolveDelegateModel,
      ...(this.pricingStore !== undefined ? { pricingStore: this.pricingStore } : {}),
      ...(historyPolicy !== undefined ? { historyPolicy } : {}),
      inputProcessors: this.options.inputProcessors ?? [],
      outputProcessors: this.options.outputProcessors ?? [],
      ...(definition?.outputSchema !== undefined ? { outputSchema: definition.outputSchema } : {}),
      ...(definition?.outputRepairAttempts !== undefined
        ? { outputRepairAttempts: definition.outputRepairAttempts }
        : {}),
      ...(definition?.intake !== undefined ? { intake: definition.intake } : {}),
      // Most specific wins, exactly as `historyPolicy` resolves: the agent's own `@Agent({ ask })`,
      // else the module-wide flag. Both are module config, so every process of a deployment agrees.
      ...(ask === true ? { ask: true } : {}),
      // Module-wide, never per-agent: a skill is a procedure, not a persona, and an agent that could
      // opt out of one would make the catalog depend on which agent a turn happened to select — a
      // per-turn fact the worker re-deriving the tool list cannot see.
      ...(this.skills !== undefined ? { skills: this.skills } : {}),
      // Module-wide, never per-agent, for the same reason skills are: which memories a turn carries
      // cannot depend on which persona answered it, or the worker re-deriving a dispatched turn's
      // tool list would disagree with the loop about whether `remember` was offered.
      ...(this.memory !== undefined ? { memory: this.memory } : {}),
      ...(toolAllowList !== undefined ? { toolAllowList } : {}),
      ...(definition?.personas !== undefined ? { personas: definition.personas } : {}),
      ...(this.options.toolTimeoutMs !== undefined
        ? { toolTimeoutMs: this.options.toolTimeoutMs }
        : {}),
      ...(this.options.toolTransientRetry !== undefined
        ? { toolTransientRetry: this.options.toolTransientRetry }
        : {}),
      ...(followUpsCount !== undefined ? { followUpsCount } : {}),
      ...(retrieval?.mode === 'inject'
        ? {
            retriever: retrieval.retriever,
            ...(retrieval.topK !== undefined ? { retrievalTopK: retrieval.topK } : {}),
          }
        : {}),
    };
  }

  /**
   * A persona baked into an agent's deps — how a run journaled under an agent name that a persona
   * has since taken over (`Persona.aliases`) is served. That run names no persona of its own (it
   * predates them, and its input cannot change), so the persona applies the way the old agent's own
   * config did: as config, re-read on every replay, with no checkpoint of its own.
   */
  private withPersona(deps: AgentDeps, persona: Persona): AgentDeps {
    const base = deps.systemPrompt;
    const ref = { id: persona.id, label: persona.label };
    const resolve = async (prompt: string | PromptBuilder, ctx: PromptContext) =>
      typeof prompt === 'function' ? prompt(ctx) : prompt;
    const own = persona.systemPrompt;
    const systemPrompt: PromptBuilder = async (ctx) => {
      const scoped: PromptContext = { ...ctx, persona: ref };
      if (own === undefined) {
        return resolve(base, scoped);
      }
      const basePrompt = typeof own === 'function' ? await resolve(base, scoped) : undefined;
      return resolve(own, { ...scoped, ...(basePrompt !== undefined ? { basePrompt } : {}) });
    };
    const toolAllowList = intersectAllowLists(deps.toolAllowList, persona.allowedTools);
    return { ...deps, systemPrompt, ...(toolAllowList !== undefined ? { toolAllowList } : {}) };
  }

  /**
   * The ceiling on how much of a thread this agent's turns carry, most specific wins: the agent's
   * own `@Agent({ history })`, else a module-wide custom `historyPolicy`, else the module-wide
   * `history` window. Undefined → unbounded, the behaviour of a module that configures none.
   */
  private historyPolicy(definition: AgentDefinition | undefined): HistoryPolicy | undefined {
    if (definition?.history !== undefined) {
      return this.window(definition.history);
    }
    if (this.options.historyPolicy !== undefined) {
      return this.options.historyPolicy;
    }
    return this.options.history === undefined ? undefined : this.window(this.options.history);
  }

  /** Build the built-in window policy from the declarative `{ maxMessages, maxTokens, summarize }`. */
  private window(config: AgentHistoryWindow): HistoryPolicy {
    return windowHistory({
      ...(config.maxMessages !== undefined ? { maxMessages: config.maxMessages } : {}),
      ...(config.maxTokens !== undefined ? { maxTokens: config.maxTokens } : {}),
      // The shared module model, not a per-agent one: an agent's `modelId` is an accounting label,
      // and only one provider is ever bound.
      ...(config.summarize === true ? { summarize: summarizeWithModel(this.model) } : {}),
    });
  }

  /** Normalize the `followUps` option (`true` → 3, `{ count }` → count) to a number, or undefined. */
  private followUpsCount(): number | undefined {
    const followUps = this.options.followUps;
    if (followUps === true) {
      return 3;
    }
    if (typeof followUps === 'object') {
      return followUps.count;
    }
    return undefined;
  }
}
