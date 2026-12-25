import {
  AGENT_ACTOR_RESOLVER,
  AGENT_APPROVAL_PORT,
  AGENT_DEPS_FACTORY,
  AGENT_DURABLE_RUNNER,
  AGENT_MEMORY,
  AGENT_MODEL,
  AGENT_MODEL_CATALOG,
  AGENT_OPTIONS,
  AGENT_PROMPT_CONTRIBUTORS,
  AGENT_QUOTA_PROVIDER,
  AGENT_REGISTRY,
  AGENT_ROLES_POLICY,
  AGENT_RUNNER,
  AGENT_SINK,
  AGENT_SKILL_SOURCES,
  AGENT_SKILLS,
  AGENT_STORE,
  AGENT_TOOL_REGISTRY,
  AGENT_WORKFLOWS_RUNNER,
  AgentRegistry,
  type AgentRunner,
  type AgentStore,
  ClosedRolesPolicy,
  CONTEXT_ACCESSOR,
  DefaultRolesPolicy,
  InMemoryAgentStore,
  type ModelCatalog,
  type ModelProvider,
  namedModels,
  personalAgentGate,
  personalAgentScopes,
  type QuotaProvider,
  type RolesPolicy,
  ToolRegistry,
  withControllerDecorators,
} from '@dudousxd/nestjs-agent-core';
import {
  type DynamicModule,
  Global,
  Logger,
  Module,
  type Provider,
  type Type,
} from '@nestjs/common';
import { DiscoveryModule, ModulesContainer, RouterModule } from '@nestjs/core';
import {
  type AgentModuleAsyncOptions,
  type AgentModuleOptions,
  type AgentSurface,
  durableEngineOf,
} from './agent.options.js';
import { AgentService } from './agent.service.js';
import { AgentDepsFactory } from './agent-deps.factory.js';
import { AGENT_SERVICE } from './agent-service.token.js';
import { AgentApprovalPortAdapter } from './approval-port.adapter.js';
import { AgentsController } from './controller/agents.controller.js';
import { AttachmentsController } from './controller/attachments.controller.js';
import { ChatController } from './controller/chat.controller.js';
import { ConfigController } from './controller/config.controller.js';
import { MemoriesController } from './controller/memories.controller.js';
import { MessagesController } from './controller/messages.controller.js';
import { ModelsController } from './controller/models.controller.js';
import { QueueController } from './controller/queue.controller.js';
import { QuotaController } from './controller/quota.controller.js';
import { SkillsController } from './controller/skills.controller.js';
import { ThreadsController } from './controller/threads.controller.js';
import { ToolCallController } from './controller/tool-call.controller.js';
import { ToolsController } from './controller/tools.controller.js';
import { AgentDiscoveryService } from './discovery/agent-discovery.service.js';
import { AiToolDiscoveryService } from './discovery/ai-tool-discovery.service.js';
import { type DeclaredSkill, SkillDiscoveryService } from './discovery/skill-discovery.service.js';
import type { AgentEngine } from './engine.js';
import { AgentOwnGenui } from './genui/agent-own-genui.js';
import { InProcessTokenStreamSink } from './in-process-sink.js';
import { LedgerQuotaProvider } from './ledger-quota-provider.js';
import { defaultAgentFunctionCaller } from './nest-ai/agent-functions.js';
import { authorizationGate, NestAuthorizationBinding } from './nest-ai/authorization.js';
import { NestAiModelsBinding } from './nest-ai/nest-ai-models.binding.js';
import { PricingBootService } from './pricing-boot.service.js';
import { ActionProposalController } from './proposals/action-proposal.controller.js';
import { ActionProposalService } from './proposals/action-proposal.service.js';
import { ActionProposalWorkerService } from './proposals/action-proposal-worker.service.js';
import type { AgentProtocolAdapter } from './protocol-adapter.js';
import { ChatQueueService } from './queue/chat-queue.service.js';
import { AGENT_CHAT_QUEUE } from './queue/chat-queue.token.js';
import { AnonymousActorResolver } from './resolver/anonymous-actor-resolver.js';
import { tenantFillingResolver } from './resolver/tenant-filling-resolver.js';
import { InlineAgentRunner } from './runner/inline-agent-runner.js';
import { resolveSkillsConfig } from './skills-config.js';

/** Default route prefix the controllers mount under. */
const DEFAULT_PATH = 'agent';

const logger = new Logger('AgentModule');

/**
 * `AGENT_STORE` as some OTHER module binds it — a store module (`MikroOrmAgentStoreModule`,
 * `DrizzleAgentStoreModule`, a host's own), found by scanning the container. Scanning sees every
 * module's providers before any is instantiated, so the answer is complete whatever the import
 * order; the instance itself is read lazily, at first use.
 */
function externalWrapper(
  modules: ModulesContainer,
  token: symbol,
): { instance: unknown } | undefined {
  for (const module of modules.values()) {
    if (module.metatype === AgentModule) continue;
    const wrapper = module.providers.get(token);
    if (wrapper !== undefined) return wrapper as { instance: unknown };
  }
  return undefined;
}

/** A store that forwards to another module's `AGENT_STORE`, resolved on first use. */
function forwardingStore(wrapper: { instance: unknown }): AgentStore {
  const target = (): Record<PropertyKey, unknown> => {
    const instance = wrapper.instance;
    if (instance === undefined || instance === null) {
      throw new Error('AgentModule: the AGENT_STORE bound by another module is not ready yet');
    }
    return instance as Record<PropertyKey, unknown>;
  };
  return new Proxy({} as AgentStore, {
    get(_, property) {
      const store = target();
      const value = store[property];
      return typeof value === 'function' ? value.bind(store) : value;
    },
    has(_, property) {
      return property in target();
    },
  });
}

/**
 * The store: the `store` option, else one another module binds, else the in-memory default — which
 * is loud about not being for production.
 */
function resolveStore(options: AgentModuleOptions, modules: ModulesContainer): AgentStore {
  if (options.store !== undefined) return options.store;
  const external = externalWrapper(modules, AGENT_STORE);
  if (external !== undefined) return forwardingStore(external);
  logger.warn(
    'No `store` configured and no store module imported — using the in-memory store. Threads are ' +
      'lost on restart and not shared between processes: not for production. Pass `store`, or ' +
      'import a store module (e.g. MikroOrmAgentStoreModule.forFeature()).',
  );
  return new InMemoryAgentStore();
}

/**
 * The roles policy: the `rolesPolicy` option, else one a host's own module binds under
 * `AGENT_ROLES_POLICY`, else the role-based default. The same scan as the store, for the same
 * reason: Nest resolves a module's own provider before a global one, so a policy bound elsewhere
 * would otherwise never reach the agent and the role-based default would silently stand in for it.
 * Ability checks are `@nestjs/authorization`'s `@Can()` on the tool, not a roles policy.
 */
function resolveRolesPolicy(options: AgentModuleOptions, modules: ModulesContainer): RolesPolicy {
  const external = externalWrapper(modules, AGENT_ROLES_POLICY);
  if (options.rolesPolicy !== undefined) {
    if (external !== undefined) {
      logger.warn(
        'Both a `rolesPolicy` option and a module binding AGENT_ROLES_POLICY are configured — ' +
          'the `rolesPolicy` option wins. (For ability checks, use `@Can()` from ' +
          '@nestjs/authorization on the tool instead of a roles policy.)',
      );
    }
    return options.rolesPolicy;
  }
  if (external !== undefined) return forwardingPolicy(external);
  return options.emptyRoles === 'deny'
    ? new ClosedRolesPolicy(options.defaultRoles)
    : new DefaultRolesPolicy(options.defaultRoles);
}

/** A policy that forwards to another module's `AGENT_ROLES_POLICY`, resolved on first use. */
function forwardingPolicy(wrapper: { instance: unknown }): RolesPolicy {
  return {
    can(actor, tool) {
      const policy = wrapper.instance as RolesPolicy | undefined | null;
      if (policy === undefined || policy === null) {
        throw new Error(
          'AgentModule: the AGENT_ROLES_POLICY bound by another module is not ready yet',
        );
      }
      return policy.can(actor, tool);
    },
    canOffer(actor, tool) {
      const policy = wrapper.instance as RolesPolicy | undefined | null;
      if (policy === undefined || policy === null) {
        throw new Error(
          'AgentModule: the AGENT_ROLES_POLICY bound by another module is not ready yet',
        );
      }
      return policy.canOffer ? policy.canOffer(actor, tool) : policy.can(actor, tool);
    },
  };
}

function isQuotaProvider(quota: AgentModuleOptions['quota']): quota is QuotaProvider {
  return quota !== undefined && typeof (quota as QuotaProvider).report === 'function';
}

/**
 * The `model` option as one provider: a map of named providers becomes {@link namedModels} over
 * them, with `defaultModel` as the default. `defaultModel` without a map is a config mistake.
 */
function configuredModel(options: AgentModuleOptions): ModelProvider | undefined {
  const { model, defaultModel } = options;
  if (model === undefined || typeof (model as ModelProvider).runTurn === 'function') {
    if (defaultModel !== undefined) {
      throw new Error(
        'AgentModule: `defaultModel` names one of several named models, so `model` must be a map of them (`model: { fast: provider, smart: provider }`).',
      );
    }
    return model as ModelProvider | undefined;
  }
  return namedModels(model as Record<string, ModelProvider>, {
    ...(defaultModel !== undefined ? { default: defaultModel } : {}),
  });
}

/**
 * The model catalog: the `models` option, else the one the model provider carries (`aiSdkModels`, or
 * `AiModule`'s models when no `model` is configured).
 */
function resolveCatalog(
  options: AgentModuleOptions,
  model: ModelProvider | undefined,
): ModelCatalog | undefined {
  if (options.models !== undefined) return options.models;
  const carried = (model as (ModelProvider & { catalog?: ModelCatalog }) | undefined)?.catalog;
  return carried !== undefined && typeof carried.list === 'function' ? carried : undefined;
}

/**
 * The core wiring shared by `forRoot` / `forRootAsync`. `includeStore` controls whether we bind
 * `AGENT_STORE` locally: when the host omits `options.store` we leave it unbound so a globally-bound
 * store module (which binds `AGENT_STORE` app-wide) satisfies the dependency instead.
 */
function sharedProviders(
  durable: AgentModuleOptions['durable'],
  engine: AgentEngine | undefined,
): Provider[] {
  const durableEngine = durableEngineOf(durable);
  const providers: Provider[] = [
    { provide: AGENT_TOOL_REGISTRY, useFactory: () => new ToolRegistry() },
    // Starts empty; AgentDiscoveryService populates it from `@Agent`-decorated providers at boot.
    { provide: AGENT_REGISTRY, useFactory: () => new AgentRegistry() },
    // A shared, mutable list AgentDiscoveryService fills with `@SystemPromptContributor()` methods.
    { provide: AGENT_PROMPT_CONTRIBUTORS, useFactory: () => [] },
    // Likewise for `@Skill`-decorated providers — filled by SkillDiscoveryService at onModuleInit,
    // read lazily by the AGENT_SKILLS provider below (which DI builds before discovery has run).
    { provide: AGENT_SKILL_SOURCES, useFactory: () => [] },
    {
      // One resolution, shared by the loop's deps and the listing endpoint: a second one would
      // drift, and a user would be offered a skill the agent cannot reach. `undefined` when the
      // host configured none — which is what keeps the turn's checkpoint sequence unchanged.
      provide: AGENT_SKILLS,
      // Personal agents resolve no skill scope (`personalAgentScopes`): nothing of the app's to load.
      useFactory: (options: AgentModuleOptions, declared: DeclaredSkill[]) => {
        const skills = resolveSkillsConfig(options.skills, declared);
        return skills === undefined
          ? undefined
          : { ...skills, scopes: personalAgentScopes(skills.scopes) };
      },
      inject: [AGENT_OPTIONS, AGENT_SKILL_SOURCES],
    },
    {
      // One resolution, shared by the loop's deps and the read-back endpoint: a person has to be
      // shown what the model was shown, and two resolutions would eventually disagree about that.
      provide: AGENT_MEMORY,
      // Personal agents resolve no memory scope (`personalAgentScopes`): under a signed-in Poppy
      // conversation the actor is the account, and it must neither read nor write its memories.
      useFactory: (options: AgentModuleOptions) =>
        options.memory === undefined
          ? undefined
          : { ...options.memory, scopes: personalAgentScopes(options.memory.scopes) },
      inject: [AGENT_OPTIONS],
    },
    {
      provide: AGENT_SINK,
      useFactory: (options: AgentModuleOptions) => options.sink ?? new InProcessTokenStreamSink(),
      inject: [AGENT_OPTIONS],
    },
    // `@nestjs/authorization`'s AuthorizationService, when the app imports AuthorizationModule.
    NestAuthorizationBinding,
    {
      provide: AGENT_ROLES_POLICY,
      // Personal agents (a Poppy conversation, a Poppy session's MCP token) reach only the tools
      // written for them, and run only those of the scopes their user granted. A no-op for every
      // other actor. Around the roles policy, a tool's `@Can()` abilities are asked of
      // `@nestjs/authorization`, for the user its agent function calls run as.
      useFactory: (
        options: AgentModuleOptions,
        modules: ModulesContainer,
        authorization: NestAuthorizationBinding,
      ) =>
        personalAgentGate(
          authorizationGate(
            resolveRolesPolicy(options, modules),
            () => authorization.service,
            (actor) => (options.agentFunctionCaller ?? defaultAgentFunctionCaller)(actor).user,
          ),
        ),
      inject: [AGENT_OPTIONS, ModulesContainer, NestAuthorizationBinding],
    },
    {
      provide: AGENT_ACTOR_RESOLVER,
      // With tenancy on, an actor the resolver left without a `tenantRef` gets the context tenant's.
      useFactory: (options: AgentModuleOptions, contextAccessor: unknown) => {
        if (options.actorResolver !== undefined) {
          return tenantFillingResolver(options.actorResolver, options.tenancy, contextAccessor);
        }
        logger.warn(
          'No `actorResolver` configured — the agent endpoints are PUBLIC: every browser gets its ' +
            'own anonymous identity (an HttpOnly cookie). Set `actorResolver: ' +
            'requestUserActorResolver()` (or your own) to require login.',
        );
        return tenantFillingResolver(
          new AnonymousActorResolver(),
          options.tenancy,
          contextAccessor,
        );
      },
      inject: [AGENT_OPTIONS, { token: CONTEXT_ACCESSOR, optional: true }],
    },
    // No `model` (and no `engine`): the turns run on `@nestjs/ai`'s `AiModule` models.
    NestAiModelsBinding,
    {
      provide: AGENT_MODEL,
      useFactory: (o: AgentModuleOptions, nestAi: NestAiModelsBinding) =>
        configuredModel(o) ?? (nestAi.active ? nestAi : undefined),
      inject: [AGENT_OPTIONS, NestAiModelsBinding],
    },
    {
      // `quota` is either a provider of the host's own or ceilings for the built-in ledger one;
      // omitted, the ledger provider still reports usage, with no ceiling to block on.
      provide: AGENT_QUOTA_PROVIDER,
      useFactory: (o: AgentModuleOptions, store: AgentStore) =>
        isQuotaProvider(o.quota)
          ? o.quota
          : new LedgerQuotaProvider(store, o.quota?.limits, {
              ...(o.quota?.warnAt !== undefined ? { warnAt: o.quota.warnAt } : {}),
              ...(o.quota?.countEstimatedCost !== undefined
                ? { countEstimatedCost: o.quota.countEstimatedCost }
                : {}),
              ...(o.quota?.per !== undefined ? { per: o.quota.per } : {}),
            }),
      inject: [AGENT_OPTIONS, AGENT_STORE],
    },
    {
      provide: AGENT_MODEL_CATALOG,
      useFactory: (o: AgentModuleOptions, model: ModelProvider | undefined) =>
        resolveCatalog(o, model),
      inject: [AGENT_OPTIONS, AGENT_MODEL],
    },
    AgentOwnGenui,
    AgentDepsFactory,
    { provide: AGENT_DEPS_FACTORY, useExisting: AgentDepsFactory },
    // Seeds a configured model's missing price row from models.dev and warns about one that would
    // record no cost (`priceCatalog`), once the app has bootstrapped.
    PricingBootService,
    // Populates the registry + contributors (onModuleInit) BEFORE AiToolDiscoveryService synthesizes
    // handoff tools (onApplicationBootstrap) reads the registry.
    AgentDiscoveryService,
    AiToolDiscoveryService,
    SkillDiscoveryService,
    // The thread message queue — every surface, since both runners and the durable workflow settle
    // into it, and the chat routes enqueue into it.
    ChatQueueService,
    { provide: AGENT_CHAT_QUEUE, useExisting: ChatQueueService },
    InlineAgentRunner,
    AgentService,
    { provide: AGENT_SERVICE, useExisting: AgentService },
    ActionProposalService,
    ActionProposalWorkerService,
    // Bound ALWAYS (durable or inline) — the console's cross-thread approvals inbox routes decisions
    // through AgentService.signalToolCall, which reaches whichever AGENT_RUNNER is bound above.
    AgentApprovalPortAdapter,
    { provide: AGENT_APPROVAL_PORT, useExisting: AgentApprovalPortAdapter },
  ];
  providers.push({
    provide: AGENT_STORE,
    useFactory: (o: AgentModuleOptions, modules: ModulesContainer) => resolveStore(o, modules),
    inject: [AGENT_OPTIONS, ModulesContainer],
  });
  if (engine !== undefined) {
    // The engine runs the turns; its providers bring the runner AGENT_RUNNER points at.
    providers.push(...engine.providers, { provide: AGENT_RUNNER, useExisting: engine.runner });
  } else if (durableEngine === 'aviary') {
    // Bind AGENT_RUNNER to the durable runner AgentDurableModule provides. Optional injection turns
    // a forgotten `AgentDurableModule` import into a clear error instead of an unresolved-dep crash.
    providers.push({
      provide: AGENT_RUNNER,
      useFactory: (durableRunner: AgentRunner | undefined) => {
        if (durableRunner === undefined) {
          throw new Error(
            "AgentModule.forRoot({ durable: { engine: 'aviary' } }) requires importing AgentDurableModule from " +
              "'@dudousxd/nestjs-agent/durable' (alongside a configured DurableModule). It was not found.",
          );
        }
        return durableRunner;
      },
      inject: [{ token: AGENT_DURABLE_RUNNER, optional: true }],
    });
  } else if (durableEngine === 'workflows') {
    // The runner AgentWorkflowsModule provides, on NestJS's `@nestjs/workflows`.
    providers.push({
      provide: AGENT_RUNNER,
      useFactory: (workflowsRunner: AgentRunner | undefined) => {
        if (workflowsRunner === undefined) {
          throw new Error(
            'AgentModule.forRoot({ durable: true }) runs turns on @nestjs/workflows: import ' +
              "WorkflowsModule.forRoot() from '@nestjs/workflows' and AgentWorkflowsModule from " +
              "'@dudousxd/nestjs-agent/workflows'. AgentWorkflowsModule was not found. (For the " +
              "@dudousxd/nestjs-durable engine, set durable: { engine: 'aviary' }.)",
          );
        }
        return workflowsRunner;
      },
      inject: [{ token: AGENT_WORKFLOWS_RUNNER, optional: true }],
    });
  } else {
    providers.push({ provide: AGENT_RUNNER, useExisting: InlineAgentRunner });
  }
  return providers;
}

/** The module's public tokens. */
function exportsFor(engine?: AgentEngine): NonNullable<DynamicModule['exports']> {
  return [
    ...(engine?.exports ?? []),
    AGENT_OPTIONS,
    AGENT_TOOL_REGISTRY,
    AGENT_REGISTRY,
    AGENT_SINK,
    AGENT_ROLES_POLICY,
    AGENT_ACTOR_RESOLVER,
    AGENT_MODEL,
    AGENT_STORE,
    AGENT_MODEL_CATALOG,
    AGENT_QUOTA_PROVIDER,
    AGENT_PROMPT_CONTRIBUTORS,
    AGENT_SKILLS,
    AGENT_MEMORY,
    AGENT_DEPS_FACTORY,
    AgentDepsFactory,
    AgentService,
    AGENT_SERVICE,
    ActionProposalService,
    ActionProposalWorkerService,
    ChatQueueService,
    AGENT_CHAT_QUEUE,
    InlineAgentRunner,
    AGENT_APPROVAL_PORT,
  ];
}

const BASE_CONTROLLERS = [
  ActionProposalController,
  ChatController,
  QueueController,
  ThreadsController,
  ToolCallController,
  QuotaController,
  AgentsController,
  SkillsController,
  MemoriesController,
  ToolsController,
  MessagesController,
  ModelsController,
  ConfigController,
  AttachmentsController,
];

/** The controllers the configured protocol adapters contribute. */
function adapterControllers(adapters: AgentProtocolAdapter[] | undefined): Type<object>[] {
  return (adapters ?? []).flatMap((adapter) => adapter.controllers);
}

/** The providers the configured protocol adapters contribute. */
function adapterProviders(adapters: AgentProtocolAdapter[] | undefined): Provider[] {
  return (adapters ?? []).flatMap((adapter) => adapter.providers ?? []);
}

/**
 * `surface: 'engine'` mounts NO controllers — a worker pod never receives HTTP traffic. Otherwise
 * the native ones, whatever the protocol adapters contribute, and the engine's own.
 */
function controllersForSurface(
  surface: AgentSurface | undefined,
  adapters: AgentProtocolAdapter[] | undefined,
  engine?: AgentEngine,
  decorators?: ClassDecorator[],
  routes?: boolean,
): Type<object>[] {
  if (surface === 'engine' || routes === false) return [];
  // An engine's own controllers (OpenCode's tools endpoint) answer the engine's sessions, not the
  // app's users, so the app's `decorators` are not theirs.
  return [
    ...withControllerDecorators([...BASE_CONTROLLERS, ...adapterControllers(adapters)], decorators),
    ...(engine?.controllers ?? []),
  ];
}

/** Mount the controllers under `path` (Nest applies the prefix to their relative routes). */
function routerFor(path: string): DynamicModule {
  return RouterModule.register([{ path, module: AgentModule }]);
}

/**
 * Refuse a wiring that cannot run a turn, at boot rather than on the first message: `durable` names
 * the loop's own durable runner, which an engine replaces (an engine that wants durability brings
 * it). No `model` is not refused here: the turns then run on `AiModule`'s models, and
 * `NestAiModelsBinding` refuses the boot when there is no `AiModule` either.
 */
function assertRunnable(options: Pick<AgentModuleOptions, 'engine' | 'durable'>): void {
  if (options.engine !== undefined && durableEngineOf(options.durable) !== undefined) {
    throw new Error(
      `AgentModule: \`durable\` runs turns on the library's loop, but the \`${options.engine.name}\` engine runs them instead. Drop \`durable\` (the engine decides how its turns survive a restart).`,
    );
  }
}

@Global()
@Module({})
export class AgentModule {
  static forRoot(options: AgentModuleOptions): DynamicModule {
    const path = options.path ?? DEFAULT_PATH;
    assertRunnable(options);
    return {
      module: AgentModule,
      global: true,
      imports: [DiscoveryModule, routerFor(path)],
      controllers: controllersForSurface(
        options.surface,
        options.adapters,
        options.engine,
        options.decorators,
        options.routes,
      ),
      providers: [
        { provide: AGENT_OPTIONS, useValue: options },
        ...sharedProviders(options.durable, options.engine),
        ...adapterProviders(options.adapters),
      ],
      exports: exportsFor(options.engine),
    };
  }

  static forRootAsync(options: AgentModuleAsyncOptions): DynamicModule {
    const path = options.path ?? DEFAULT_PATH;
    if (options.engine !== undefined) {
      assertRunnable({ engine: options.engine, durable: options.durable ?? false });
    }
    return {
      module: AgentModule,
      global: true,
      imports: [DiscoveryModule, routerFor(path), ...(options.imports ?? [])],
      controllers: controllersForSurface(
        options.surface,
        options.adapters,
        options.engine,
        options.decorators,
        options.routes,
      ),
      providers: [
        {
          provide: AGENT_OPTIONS,
          // Stamp the STATIC wiring flags onto the factory result: `durable`/`surface` are
          // authoritative on the async config object (they decided the actual wiring above), and
          // the durable module reads `durable` back off AGENT_OPTIONS. `surface` isn't read back by
          // anything today (AgentDurableModule takes its own mirror option — see its doc for why),
          // but it's stamped here too so the EFFECTIVE value is always observable off
          // AGENT_OPTIONS, sync or async alike.
          useFactory: async (...args: never[]) => {
            const resolved: AgentModuleOptions = {
              ...(await options.useFactory(...args)),
              durable: options.durable ?? false,
              surface: options.surface ?? 'both',
              ...(options.engine !== undefined ? { engine: options.engine } : {}),
            };
            assertRunnable(resolved);
            return resolved;
          },
          inject: options.inject ?? [],
        },
        ...sharedProviders(options.durable, options.engine),
        ...adapterProviders(options.adapters),
      ],
      exports: exportsFor(options.engine),
    };
  }
}
