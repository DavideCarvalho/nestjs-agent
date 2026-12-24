import {
  type Actor,
  AGENT_OPTIONS,
  AGENT_REGISTRY,
  AGENT_TOOL_REGISTRY,
  type AgentRegistry,
  normalizeDelegation,
  readCanDeclarations,
  type ToolDescribeScope,
  type ToolHandler,
  type ToolRegistry,
} from '@dudousxd/nestjs-agent-core';
import { type AiToolEntry, AiTools } from '@nestjs/ai';
import { Inject, Injectable, Logger, type OnApplicationBootstrap, Optional } from '@nestjs/common';
import { DiscoveryService, ModuleRef } from '@nestjs/core';
import { z } from 'zod';
import type { AgentModuleOptions } from '../agent.options.js';
import { delegateToolName } from '../agent-deps.factory.js';
import { readAiToolMetadata } from '../decorator/ai-tool.decorator.js';
import { type FunctionalTool, isBrandedFunctionalTool } from '../functional-tool.js';
import { AgentOwnGenui } from '../genui/agent-own-genui.js';
import {
  type AgentFunctionCaller,
  defaultAgentFunctionCaller,
  registerAgentFunctions,
} from '../nest-ai/agent-functions.js';
import { callThroughAgentFunction } from '../nest-ai/ai-tool-function.js';

/** Walks every provider at boot and registers `@AiTool` classes into the shared registry. */
@Injectable()
export class AiToolDiscoveryService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AiToolDiscoveryService.name);

  constructor(
    private readonly discovery: DiscoveryService,
    @Inject(AGENT_TOOL_REGISTRY) private readonly registry: ToolRegistry,
    @Inject(AGENT_REGISTRY) private readonly agents: AgentRegistry,
    @Inject(AGENT_OPTIONS) private readonly options: AgentModuleOptions,
    private readonly moduleRef: ModuleRef,
    @Optional() private readonly ownGenui?: AgentOwnGenui,
  ) {}

  onApplicationBootstrap(): void {
    // `@nestjs/ai`'s agent functions, wherever the application imports `AiModule`. An `@AiTool`'s
    // `execute()` is one of them; the agent's calls of it go through `AiTools.call`, so the guards,
    // interceptors and pipes it declares run around it.
    const aiTools = this.findAiTools();
    const caller = this.options.agentFunctionCaller ?? defaultAgentFunctionCaller;
    const agentFunctionOf = (host: unknown): AiToolEntry | undefined => {
      if (aiTools === undefined) return undefined;
      for (const entry of aiTools.tools.values()) if (entry.host === host) return entry;
      return undefined;
    };
    let count = 0;
    let functional = 0;
    for (const wrapper of this.discovery.getProviders()) {
      const instance = wrapper.instance;
      if (instance === null || instance === undefined || typeof instance !== 'object') {
        continue;
      }
      // `provideAgentTools` resolves to a list; only an all-branded one is ours.
      if (
        Array.isArray(instance) &&
        instance.length > 0 &&
        instance.every(
          (each) => typeof each === 'object' && each !== null && isBrandedFunctionalTool(each),
        )
      ) {
        for (const tool of instance as FunctionalTool[]) {
          if (this.registerFunctionalTool(tool)) {
            functional += 1;
          }
        }
        continue;
      }
      // Functional tools registered via `provideAgentTool` resolve to a branded { spec, handler }.
      if (isBrandedFunctionalTool(instance)) {
        if (this.registerFunctionalTool(instance)) {
          functional += 1;
        }
        continue;
      }
      const meta = readAiToolMetadata(instance);
      if (meta === undefined) {
        continue;
      }
      const handler = instance as Partial<ToolHandler>;
      if (typeof handler.execute !== 'function') {
        this.logger.warn(`@AiTool "${meta.name}" has no execute() method — skipped`);
        continue;
      }
      const agentFunction = agentFunctionOf(instance.constructor);
      // `@nestjs/authorization`'s `@Can()` on the class or on execute(): what it requires of the
      // actor alone becomes the tool's `can`; what reads the call is the method's guard's, which
      // runs only when the call goes through `@nestjs/ai`.
      const declared = readCanDeclarations(
        instance.constructor,
        (instance.constructor as { prototype?: { execute?: unknown } }).prototype?.execute,
      );
      if (declared.withArgs > 0 && agentFunction === undefined) {
        throw new Error(
          `@AiTool "${meta.name}" has a @Can() with arguments, which only its guard can check, and its guard runs only through @nestjs/ai: import AiModule, or move what the arguments decide into the tool.`,
        );
      }
      this.registry.register(
        {
          name: meta.name,
          kind: meta.kind,
          description: meta.description,
          inputSchema: meta.input,
          // Leave roles unset when the tool didn't declare any — the RolesPolicy owns the default
          // (its `defaultRoles`). Baking it in here too would leak it into custom policies.
          ...(meta.roles !== undefined ? { roles: meta.roles } : {}),
          ...(declared.requirements.length > 0 ? { can: declared.requirements } : {}),
          ...(meta.enabled !== undefined ? { enabled: meta.enabled } : {}),
          ...(meta.presentation !== undefined ? { presentation: meta.presentation } : {}),
          ...(meta.terminal === true ? { terminal: true } : {}),
          ...(meta.replacementKey !== undefined ? { replacementKey: meta.replacementKey } : {}),
        },
        {
          execute: this.executorOf(instance as ToolHandler, agentFunction, aiTools, caller),
          ...(typeof handler.present === 'function'
            ? { present: (output, ctx) => (instance as Required<ToolHandler>).present(output, ctx) }
            : {}),
          ...(typeof handler.preflight === 'function'
            ? {
                preflight: (input, ctx, options) =>
                  (instance as Required<ToolHandler>).preflight(input, ctx, options),
              }
            : {}),
          // Forwarded, not copied: the registry holds this wrapper rather than the provider, so an
          // `isEnabled()`/`canUse()` left behind here would be a gate that silently never applies.
          // Called through `instance` so each keeps its `this` (and its injected deps).
          ...(typeof handler.isEnabled === 'function'
            ? { isEnabled: () => (instance as Required<ToolHandler>).isEnabled() }
            : {}),
          ...(typeof handler.canUse === 'function'
            ? { canUse: (actor: Actor) => (instance as Required<ToolHandler>).canUse(actor) }
            : {}),
          ...(typeof handler.describe === 'function'
            ? {
                describe: (scope: ToolDescribeScope) =>
                  (instance as Required<ToolHandler>).describe(scope),
              }
            : {}),
        },
      );
      count += 1;
    }

    // `@nestjs/ai`'s `@AgentFunction()` methods, under the agent's governance (the options of this
    // library's `@AgentFunction()`).
    const agentFunctions =
      aiTools === undefined || this.options.agentFunctions === false
        ? 0
        : registerAgentFunctions(this.registry, aiTools, caller, (message) =>
            this.logger.warn(message),
          );

    // Static functional tools passed straight to `forRoot({ tools })`.
    for (const tool of this.options.tools ?? []) {
      if (this.registerFunctionalTool(tool)) {
        functional += 1;
      }
    }

    // The tool each agent with a UI of its own (`@Agent({ genui })`) draws it with. A name already
    // taken is an error: skipped like the ones above, the agent would draw with someone else's tool.
    for (const { agentName, tools } of this.ownGenui?.list() ?? []) {
      for (const tool of tools) {
        if (this.registry.has(tool.spec.name)) {
          throw new Error(
            `Agent "${agentName}" names its UI tool "${tool.spec.name}", which is already registered.`,
          );
        }
        this.registry.register(tool.spec, tool.handler);
        functional += 1;
      }
    }

    // Synthesize an `agent`-kind delegate tool for each agent->agent edge declared via `delegatesTo`.
    let delegates = 0;
    for (const definition of this.agents.list()) {
      for (const edge of definition.delegatesTo ?? []) {
        const { agent: target, detached, roles, can } = normalizeDelegation(edge);
        const targetDefinition = this.agents.get(target);
        // A dangling handoff target (a `@Agent({ handoff })` class that isn't itself an `@Agent`)
        // would otherwise synthesize a delegate to a phantom agent that resolves to an UNRESTRICTED
        // default agent at runtime — a privilege-escalation footgun. Fail the boot instead.
        if (targetDefinition === undefined) {
          throw new Error(
            `Agent "${definition.name}" hands off to "${target}", which is not a registered @Agent. Declare it as an @Agent provider or fix the reference.`,
          );
        }
        const name = delegateToolName({ target, detached });
        if (this.registry.has(name)) {
          continue;
        }
        // Only a flat string prompt is worth surfacing in the tool description; a PromptBuilder is
        // per-request and would stringify to source, so skip it.
        const targetBlurb =
          typeof targetDefinition.systemPrompt === 'string'
            ? ` It is: ${targetDefinition.systemPrompt}`
            : '';
        // A detached edge's description is the model's only warning that this call hands back a
        // receipt: a tool advertised as returning an answer, which then returns something else, is
        // a model that reports an answer it was never given.
        const description = detached
          ? `Start the "${target}" agent working on a task in the BACKGROUND. Returns immediately with a receipt, NOT an answer — the answer is delivered to this conversation as a separate message later. Use it for work the user does not need to sit and wait for.${targetBlurb}`
          : `Delegate a task to the "${target}" agent and get its answer.${targetBlurb}`;
        this.registry.register(
          {
            name,
            kind: 'agent',
            targetAgent: target,
            ...(detached ? { detached: true } : {}),
            ...(roles !== undefined ? { roles } : {}),
            ...(can !== undefined ? { can } : {}),
            description,
            inputSchema: z.object({ task: z.string() }),
          },
          // Loop-handled (kind 'agent'); the handler is never called.
          { execute: async () => ({}) },
        );
        delegates += 1;
      }
    }
    this.logger.log(
      `registered ${count} AI tool(s), ${agentFunctions} agent function(s), ${functional} functional tool(s) and ${delegates} delegate tool(s)`,
    );
  }

  /**
   * How the agent runs an `@AiTool`: through `AiTools.call` when its `execute()` is an agent
   * function `AiModule` found (so its enhancers run), else by calling it.
   */
  private executorOf(
    instance: ToolHandler,
    entry: AiToolEntry | undefined,
    aiTools: AiTools | undefined,
    caller: AgentFunctionCaller,
  ): ToolHandler['execute'] {
    if (entry === undefined || aiTools === undefined) {
      return (input, ctx) => instance.execute(input, ctx);
    }
    return (input, ctx) =>
      callThroughAgentFunction(ctx, () =>
        aiTools.call(entry, input, caller(ctx.actor, ctx), {
          ...(ctx.toolCallId !== undefined ? { toolCallId: ctx.toolCallId } : {}),
          ...(ctx.abortSignal !== undefined ? { abortSignal: ctx.abortSignal } : {}),
          ...(ctx.idempotencyKey !== undefined ? { idempotencyKey: ctx.idempotencyKey } : {}),
        }),
      );
  }

  /** `@nestjs/ai`'s agent functions, wherever the application imports `AiModule`; none without it. */
  private findAiTools(): AiTools | undefined {
    try {
      return this.moduleRef.get(AiTools, { strict: false }) ?? undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Registers a functional tool's `{ spec, handler }`, skipping it if a tool of the same name is
   * already registered. Returns whether it was newly registered.
   */
  private registerFunctionalTool(tool: FunctionalTool): boolean {
    if (this.registry.has(tool.spec.name)) {
      this.logger.warn(
        `functional tool "${tool.spec.name}" duplicates a registered name — skipped`,
      );
      return false;
    }
    this.registry.register(tool.spec, tool.handler);
    return true;
  }
}
