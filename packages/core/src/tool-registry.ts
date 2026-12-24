import type { StandardSchemaV1 } from '@standard-schema/spec';
import {
  canonicalActionProposalJson,
  snapshotActionProposal,
} from './action-proposal-transitions.js';
import { turnChannel } from './genui/channels.js';
import type { RolesPolicy } from './spi/roles-policy.js';
import type {
  AiToolCtx,
  ToolDescribeScope,
  ToolHandler,
  ToolInputPreview,
  ToolInputPreviewScope,
  ToolPreflightResult,
} from './spi/tool.js';
import {
  canActorUseTool,
  filterToolsByAllowList,
  filterToolsByCanUse,
  filterToolsByEnabled,
  filterToolsByRole,
  isToolEnabled,
} from './tool-filters.js';
import { emitToolPresentations } from './tool-presentations.js';
import { createNoopEmitUi } from './tool-ui.js';
import type { Actor, ToolDefinition, ToolSpec } from './types.js';

/** Thrown when an actor invokes a tool their role is not allowed. */
export class ToolForbiddenError extends Error {
  constructor(public readonly toolName: string) {
    super(`Tool "${toolName}" is not allowed for this role`);
    this.name = 'ToolForbiddenError';
  }
}

/**
 * Thrown when a registered tool is invoked while this deployment has it turned off (`enabled` /
 * `isEnabled()`). Distinct from {@link ToolForbiddenError}, which is about the actor, and from
 * {@link ToolNotFoundError}, which is about a name nobody registered — an operator reading a log
 * needs to tell "you flipped the flag" apart from "that tool does not exist in this build".
 *
 * Reachable in normal operation, not just from a forged call: a HITL `action` approved before the
 * flag was turned off runs its tool afterwards.
 */
export class ToolDisabledError extends Error {
  constructor(public readonly toolName: string) {
    super(`Tool "${toolName}" is disabled in this deployment`);
    this.name = 'ToolDisabledError';
  }
}

/** Thrown when a tool is invoked that was never registered. */
export class ToolNotFoundError extends Error {
  constructor(public readonly toolName: string) {
    super(`Tool "${toolName}" is not registered`);
    this.name = 'ToolNotFoundError';
  }
}

/** Thrown when a tool's input fails its Standard Schema validation. */
export class ToolInputInvalidError extends Error {
  constructor(
    public readonly toolName: string,
    public readonly issues: readonly StandardSchemaV1.Issue[],
  ) {
    super(
      `Invalid input for tool "${toolName}": ${issues.map((issue) => issue.message).join('; ')}`,
    );
    this.name = 'ToolInputInvalidError';
  }
}

/** An action refused by its current domain state, rather than by a person. */
export class ToolPreflightDeniedError extends Error {
  constructor(
    public readonly toolName: string,
    public readonly reason: string,
  ) {
    super(reason);
    this.name = 'ToolPreflightDeniedError';
  }
}

/** Trusted preparation or a fresh schema parse changed the approved JSON input. */
export class ToolInputDriftError extends Error {
  constructor(public readonly toolName: string) {
    super(`Tool "${toolName}" input differs from its trusted snapshot`);
    this.name = 'ToolInputDriftError';
  }
}

function assertTrustedInput(name: string, value: unknown, approved: unknown): void {
  try {
    if (canonicalActionProposalJson(value) === canonicalActionProposalJson(approved)) return;
  } catch {
    // A non-JSON value cannot match a trusted JSON snapshot, including an explicitly undefined
    // approvedInput. Ordinary invocations never serialize the schema's parsed value.
  }
  throw new ToolInputDriftError(name);
}

interface Entry {
  spec: ToolSpec;
  handler: ToolHandler;
}

/**
 * Holds every registered tool and gates invocation.
 *
 * Note: `definitionsFor` returns NEUTRAL definitions (no `execute`). The agent loop runs
 * each tool itself as a (durable) step — so even read tools are not auto-executed by the
 * model. `action` tools additionally require HITL approval before the loop runs them.
 */
export class ToolRegistry {
  private readonly entries = new Map<string, Entry>();

  register(spec: ToolSpec, handler: ToolHandler): void {
    this.entries.set(spec.name, { spec, handler });
  }

  /** Whether a successful preflight shortcut has UI to journal. */
  hasPresentation(name: string): boolean {
    return typeof this.entries.get(name)?.handler.present === 'function';
  }

  /** Present an already authorized successful domain result without executing its action again. */
  async presentOutput(name: string, output: unknown, ctx: AiToolCtx): Promise<void> {
    const entry = this.entries.get(name);
    if (entry !== undefined) await emitToolPresentations(entry.handler, output, ctx, name);
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  /**
   * Give a name back, and report whether it was held. For an importer that registered tools on
   * someone else's behalf — the MCP client is the one in this repo — and has to hand back the ones
   * its source stopped offering.
   *
   * The registry cannot tell whether a caller owns a name, so it does not try: whoever registered a
   * name is responsible for tracking that it did. Unregistering a name it does not own would
   * silently take a tool away from whoever does.
   */
  unregister(name: string): boolean {
    return this.entries.delete(name);
  }

  /**
   * How a streamed call of `name` is previewed while its input arrives (`ToolHandler.previewInput`),
   * or `undefined`. A preview that fails to build is no preview: it never fails the turn.
   */
  async previewInput(
    name: string,
    scope: ToolInputPreviewScope,
  ): Promise<ToolInputPreview | undefined> {
    const handler = this.entries.get(name)?.handler;
    if (handler?.previewInput === undefined) return undefined;
    try {
      return (await handler.previewInput(scope)) ?? undefined;
    } catch {
      return undefined;
    }
  }

  spec(name: string): ToolSpec | undefined {
    return this.entries.get(name)?.spec;
  }

  allSpecs(): ToolSpec[] {
    return [...this.entries.values()].map((entry) => entry.spec);
  }

  /**
   * The tools to offer the model for this actor+agent, after the four filter layers: what this
   * agent pinned, what this deployment has enabled, what this actor's role allows, and what each
   * tool's own `canUse` allows this actor.
   *
   * Every layer only ever removes tools, so no arrangement of them can widen what a turn reaches.
   * The agent's allow-list therefore goes FIRST, even though it is the narrowest statement: it is a
   * pure name-set match, while each of the three below it may be a round trip — an authz service, a
   * feature-flag store, an MCP server — and this runs once per model step. Asking those about a
   * tool the allow-list has already excluded is a call whose answer nothing reads.
   */
  async definitionsFor(
    actor: Actor,
    policy: RolesPolicy,
    allowedTools?: string[],
    scope: Omit<ToolDescribeScope, 'actor'> = {},
  ): Promise<ToolDefinition[]> {
    const visible = await this.visibleEntries(actor, policy, allowedTools);
    const definitions = await Promise.all(
      visible.map(async ({ spec, handler }) => {
        // After every gate: a tool this actor cannot reach is never asked to describe itself.
        const override =
          handler.describe === undefined ? undefined : await handler.describe({ actor, ...scope });
        if (override?.available === false) return null;
        return {
          name: spec.name,
          kind: spec.kind,
          description: override?.description ?? spec.description,
          inputSchema: override?.inputSchema ?? spec.inputSchema,
        };
      }),
    );
    return definitions.filter((definition): definition is ToolDefinition => definition !== null);
  }

  /**
   * The specs {@link definitionsFor} offers the model, whole — the same four gates (allow-list,
   * enabled, role, `canUse`) in the same order. For a surface that lists what an actor can reach
   * (`GET <base>/tools`), which must never disagree with what the model is actually shown.
   */
  async visibleSpecs(
    actor: Actor,
    policy: RolesPolicy,
    allowedTools?: string[],
  ): Promise<ToolSpec[]> {
    return (await this.visibleEntries(actor, policy, allowedTools)).map(({ spec }) => spec);
  }

  private async visibleEntries(
    actor: Actor,
    policy: RolesPolicy,
    allowedTools?: string[],
  ): Promise<Entry[]> {
    const pinnedNames = new Set(
      filterToolsByAllowList(this.allSpecs(), allowedTools).map((spec) => spec.name),
    );
    const pinned = [...this.entries.values()].filter((entry) => pinnedNames.has(entry.spec.name));
    const live = await filterToolsByEnabled(pinned);
    const allowedByRole = new Set(
      (
        await filterToolsByRole(
          live.map((entry) => entry.spec),
          actor,
          policy,
        )
      ).map((spec) => spec.name),
    );
    const roleScoped = live.filter((entry) => allowedByRole.has(entry.spec.name));
    return filterToolsByCanUse(roleScoped, actor);
  }

  /**
   * Run a tool. Re-checks that the tool is enabled and that the role allows it (defense-in-depth —
   * a call can reach here from a replayed durable step or an approval granted before the flag
   * moved, neither of which went through `definitionsFor` again) and re-parses the input via Zod.
   * A tool whose `describe()` answers `available: false` for the call's scope (actor, thread, agent,
   * `uiCapabilities`) is refused with {@link ToolNotFoundError}, as the unknown tool it was to the
   * model.
   */
  async invoke(
    name: string,
    input: unknown,
    ctx: AiToolCtx,
    policy: RolesPolicy,
    options: InvokeOptions = {},
  ): Promise<unknown> {
    const { entry, value, ctx: withEmit } = await this.validated(name, input, ctx, policy, options);
    const trusted = Object.hasOwn(options, 'approvedInput');
    if (trusted) assertTrustedInput(name, value, options.approvedInput);
    const executionInput = trusted ? snapshotActionProposal(value) : value;
    const hookInput = trusted ? snapshotActionProposal(executionInput) : value;
    const result =
      entry.spec.kind === 'action'
        ? await entry.handler.preflight?.(hookInput, withEmit, { phase: 'execute' })
        : undefined;
    // The hook receives its own snapshot, so retained references cannot alter later execution.
    if (trusted) assertTrustedInput(name, hookInput, executionInput);
    if (result?.status === 'denied') throw new ToolPreflightDeniedError(name, result.reason);
    const output =
      result?.status === 'completed'
        ? result.output
        : await entry.handler.execute(executionInput, withEmit);
    await emitToolPresentations(entry.handler, output, withEmit, name);
    return output;
  }

  /** Authorize and validate without executing. The caller journals this result before approval. */
  async prepare(
    name: string,
    input: unknown,
    ctx: AiToolCtx,
    policy: RolesPolicy,
    options: PrepareOptions = {},
  ): Promise<ToolPreflightResult> {
    return (await this.prepareValidated(name, input, ctx, policy, options)).preflight;
  }

  /** Expose the single schema parse; snapshotInput opts proposal callers into immutable JSON. */
  async prepareValidated(
    name: string,
    input: unknown,
    ctx: AiToolCtx,
    policy: RolesPolicy,
    options: PrepareOptions = {},
  ): Promise<ToolPreparationResult> {
    const { entry, value, ctx: withEmit } = await this.validated(name, input, ctx, policy, options);
    const normalized = options.snapshotInput === true ? snapshotActionProposal(value) : value;
    const hookInput = options.snapshotInput === true ? snapshotActionProposal(normalized) : value;
    const preflight: ToolPreflightResult = (entry.spec.kind === 'action'
      ? await entry.handler.preflight?.(hookInput, withEmit, { phase: 'prepare' })
      : undefined) ?? { status: 'ready' };
    // A hook can retain its input or mutate nested values after an await. Only the isolated
    // normalized snapshot can be approved; reject mutation before exposing its confirmation.
    if (options.snapshotInput === true) assertTrustedInput(name, hookInput, normalized);
    return { input: normalized, preflight };
  }

  private async validated(
    name: string,
    input: unknown,
    ctx: AiToolCtx,
    policy: RolesPolicy,
    options: InvokeOptions,
  ): Promise<{ entry: Entry; value: unknown; ctx: AiToolCtx }> {
    const entry = this.entries.get(name);
    if (entry === undefined) {
      throw new ToolNotFoundError(name);
    }
    if (!(await isToolEnabled(entry.spec, entry.handler))) {
      throw new ToolDisabledError(name);
    }
    if (!(await policy.can(ctx.actor, entry.spec))) {
      throw new ToolForbiddenError(name);
    }
    if (!(await canActorUseTool(ctx.actor, entry.handler))) {
      throw new ToolForbiddenError(name);
    }
    // Last, like the persona filter on the offer: the same layers in the same order, so a call the
    // model was never offered under this persona cannot run because the model named it anyway.
    if (options.allowedTools !== undefined && !options.allowedTools.includes(name)) {
      throw new ToolForbiddenError(name);
    }
    // The offer also drops a tool whose `describe()` answers `available: false` for this scope (a
    // genui tool the renderer cannot draw). A call to it is refused as the unknown tool it was to
    // the model, so naming a tool it was not shown cannot run it.
    if (entry.handler.describe !== undefined) {
      const described = await entry.handler.describe(describeScopeOf(ctx));
      if (described?.available === false) throw new ToolNotFoundError(name);
    }
    const validation = await entry.spec.inputSchema['~standard'].validate(input);
    if (validation.issues !== undefined) {
      throw new ToolInputInvalidError(name, validation.issues);
    }
    // `emitUi` is part of the context's contract; a caller without a conversation (a test, a script,
    // a JavaScript host) gets the no-op rather than a tool that crashes calling it.
    const withEmit: AiToolCtx =
      typeof ctx.emitUi === 'function' ? ctx : { ...ctx, emitUi: createNoopEmitUi(ctx.requestId) };
    return { entry, value: validation.value, ctx: withEmit };
  }
}

/** The {@link ToolDescribeScope} a call's context stands for: what the offer was built for. */
function describeScopeOf(ctx: AiToolCtx): ToolDescribeScope {
  return {
    actor: ctx.actor,
    ...(ctx.threadId ? { threadId: ctx.threadId } : {}),
    ...(ctx.agentName !== undefined ? { agentName: ctx.agentName } : {}),
    ...(ctx.uiCapabilities !== undefined ? { uiCapabilities: ctx.uiCapabilities } : {}),
    ...(ctx.uiComponents !== undefined ? { uiComponents: ctx.uiComponents } : {}),
    channel: ctx.channel ?? turnChannel(ctx.pageContext),
  };
}

/** Per-call narrowing for {@link ToolRegistry.invoke}. */
export interface InvokeOptions {
  /**
   * Only these tool names may run — the turn's persona allow-list. Checked after `enabled`, the
   * roles policy and `canUse`. Undefined → no such check (every caller predating personas).
   */
  allowedTools?: readonly string[];
  /** Trusted normalized JSON input. Own-property presence requires comparison even if undefined. */
  approvedInput?: unknown;
}

export interface PrepareOptions extends InvokeOptions {
  /** Preserve a detached normalized JSON snapshot and refuse mutation by the prepare hook. */
  snapshotInput?: boolean;
}

export interface ToolPreparationResult {
  input: unknown;
  preflight: ToolPreflightResult;
}

/**
 * Default gate: a tool that names `roles` is callable by an actor holding one of them; a tool that
 * names none falls back to `defaultRoles`, and an empty list — the default — restricts nobody. So
 * out of the box every tool is callable by whoever the `ActorResolver` resolved (an anonymous
 * visitor included, when no resolver is configured); restrict with `@AiTool({ roles })` per tool,
 * `AgentModule.forRoot({ defaultRoles })` module-wide, or a `rolesPolicy` of your own. `action`
 * tools still park on approval either way.
 *
 * A tool that requires a `can` ability and names no `roles` is refused: this policy cannot evaluate
 * an ability, and falling through to the open default would hand the tool to everyone. In a Nest
 * app, `AgentModule` evaluates `can` with `@nestjs/authorization` around this policy — or give the
 * tool `roles` as well.
 */
/** Whether the tool requires an authorization ability (`ToolSpec.can`). */
export function requiresAbility(tool: ToolSpec): boolean {
  return (tool.can?.length ?? 0) > 0;
}

export class DefaultRolesPolicy implements RolesPolicy {
  /** What an empty roles list means here — see {@link EmptyRoles}. */
  readonly emptyRoles: EmptyRoles;

  constructor(
    readonly defaultRoles: string[] = [],
    options: RolesPolicyOptions = {},
  ) {
    this.emptyRoles = options.emptyRoles ?? 'allow';
  }

  can(actor: Actor, tool: ToolSpec): boolean {
    if (requiresAbility(tool) && tool.roles === undefined) return false;
    const allowed = tool.roles ?? this.defaultRoles;
    if (allowed.length === 0) return this.emptyRoles === 'allow';
    return (actor.roles ?? []).some((role) => allowed.includes(role));
  }
}

/**
 * What an empty roles list means to {@link DefaultRolesPolicy}: `'allow'` (the default) — no
 * restriction; `'deny'` — nobody.
 *
 * The open default is what makes a one-line `AgentModule.forRoot({ model })` a working chat. It is
 * also why an app that used `[]` to DENY — a `roles` computed from permissions that can come out
 * empty, `defaultRoles: []` on a multi-tenant MCP surface — reaches everyone instead, silently.
 * `'deny'` keeps such an app closed.
 */
export type EmptyRoles = 'allow' | 'deny';

export interface RolesPolicyOptions {
  /** What an empty roles list means. Default `'allow'`. */
  emptyRoles?: EmptyRoles;
}

/**
 * The closed gate — {@link DefaultRolesPolicy} with `emptyRoles: 'deny'`: the actor needs a role the
 * tool declares (else one of the default roles). A tool with no `roles` and no default roles, or with
 * an explicitly empty list, reaches nobody. What `AgentModule.forRoot({ emptyRoles: 'deny' })` binds.
 */
export class ClosedRolesPolicy extends DefaultRolesPolicy {
  constructor(defaultRoles: string[] = []) {
    super(defaultRoles, { emptyRoles: 'deny' });
  }
}

/**
 * Where a wrapper (`personalAgentGate`) carries the default roles of the {@link DefaultRolesPolicy}
 * it wraps, so wrapping does not make {@link closeEmptyRoles} read every undeclared list as empty.
 */
export const DEFAULT_ROLES_OF = Symbol.for('@dudousxd/nestjs-agent:default-roles');

/** The default roles a policy falls back on, when it is (or wraps) a {@link DefaultRolesPolicy}. */
export function defaultRolesOf(policy: RolesPolicy): string[] | undefined {
  if (policy instanceof DefaultRolesPolicy) return policy.defaultRoles;
  const carried = (policy as { [DEFAULT_ROLES_OF]?: unknown })[DEFAULT_ROLES_OF];
  return Array.isArray(carried) ? (carried as string[]) : undefined;
}

/**
 * Close a policy you did not build: a tool whose roles come out empty — declared `[]`, or undeclared
 * with no default roles to fall back on — reaches nobody; anything else is the inner policy's call.
 *
 * The default roles are read off a {@link DefaultRolesPolicy}; any other inner policy keeps its own
 * defaults to itself, so for it an undeclared list counts as empty. A tool that requires a `can`
 * ability has nothing to do with roles and is always left to the inner policy. What the MCP server's
 * `emptyRoles: 'deny'` wraps the agent's shared policy in.
 */
export function closeEmptyRoles(inner: RolesPolicy): RolesPolicy {
  const defaults = defaultRolesOf(inner) ?? [];
  const closed = (tool: ToolSpec) =>
    !requiresAbility(tool) && (tool.roles ?? defaults).length === 0;
  return {
    can(actor: Actor, tool: ToolSpec): boolean | Promise<boolean> {
      if (closed(tool)) {
        return false;
      }
      return inner.can(actor, tool);
    },
    ...(inner.canOffer !== undefined
      ? {
          canOffer(actor: Actor, tool: ToolSpec): boolean | Promise<boolean> {
            if (closed(tool)) return false;
            return (inner.canOffer as NonNullable<RolesPolicy['canOffer']>)(actor, tool);
          },
        }
      : {}),
  };
}
