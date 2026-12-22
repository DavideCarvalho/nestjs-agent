import {
  type Actor,
  DefaultRolesPolicy,
  defineConfirmedTool,
  InMemoryConfirmTokenStore,
  type RolesPolicy,
  type ToolHandler,
  ToolRegistry,
  type ToolSpec,
} from '@dudousxd/nestjs-agent-core';
import { defineCatalog, genuiTools } from '@dudousxd/nestjs-agent-core/genui';
import { BUILTIN_COMPONENTS, LAYOUT_COMPONENTS } from '@dudousxd/nestjs-agent-core/genui/builtins';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport, McpServer } from '@modelcontextprotocol/server';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { z } from 'zod';
import { type RegisterAgentToolsOptions, registerAgentTools } from './agent-mcp-server.js';

/** What a spec builds a server from: everything but the actor, which each connection brings. */
type ServerSpec = Omit<RegisterAgentToolsOptions, 'actor'>;

/** A server spec, as the specs describe one (`name` / `version` are the SDK server's, below). */
function createAgentMcpServer(
  options: ServerSpec & { name?: string; version?: string },
): ServerSpec {
  const { name: _name, version: _version, ...spec } = options;
  return spec;
}

const ANALYST: Actor = { id: 'u-analyst', roles: ['ANALYST'] };

const searchInput = z.object({ q: z.string() });
const purgeInput = z.object({ key: z.string() });

/** Every tool's handler, so a spec can assert that a refused call never reached one. */
type HandlerSpy = Mock<(input?: unknown) => unknown>;

interface Handlers {
  search: HandlerSpy;
  purge: HandlerSpy;
  delegate: HandlerSpy;
  retired: HandlerSpy;
}

function toolsFor(handlers: Handlers): Array<{ spec: ToolSpec; handler: ToolHandler }> {
  return [
    {
      spec: {
        name: 'search_docs',
        kind: 'read',
        description: 'Search the handbook.',
        inputSchema: searchInput,
        roles: ['ANALYST'],
      },
      handler: {
        execute: async (input) => {
          handlers.search(input);
          return `found ${searchInput.parse(input).q}`;
        },
      },
    },
    {
      spec: {
        name: 'purge_cache',
        kind: 'action',
        description: 'Drop a cache key.',
        inputSchema: purgeInput,
        roles: ['ANALYST'],
      },
      handler: {
        execute: async (input) => {
          handlers.purge(input);
          return { purged: purgeInput.parse(input).key };
        },
      },
    },
    {
      spec: {
        name: 'delegate_to_billing',
        kind: 'agent',
        targetAgent: 'billing',
        description: 'Delegate a task to the billing agent.',
        inputSchema: z.object({ task: z.string() }),
        roles: ['ANALYST'],
      },
      // What `AiToolDiscoveryService` registers for a handoff edge: a stub, because the LOOP runs
      // the delegation. Reaching it through the registry answers nothing and delegates to nobody.
      handler: { execute: async () => handlers.delegate() ?? {} },
    },
    {
      spec: {
        name: 'retired_report',
        kind: 'read',
        description: 'A tool this deployment turned off.',
        inputSchema: z.object({}),
        roles: ['ANALYST'],
        enabled: false,
      },
      handler: { execute: async () => handlers.retired() },
    },
    {
      spec: {
        name: 'admin_audit',
        kind: 'read',
        description: 'Read the audit log.',
        inputSchema: z.object({}),
        roles: ['ADMIN'],
      },
      handler: { execute: async () => 'audit' },
    },
  ];
}

function freshHandlers(): Handlers {
  const spy = (): HandlerSpy => vi.fn<(input?: unknown) => unknown>();
  return { search: spy(), purge: spy(), delegate: spy(), retired: spy() };
}

/** An MCP client talking to a server `@nestjs/mcp` would build for `actor`, with the agent's tools on it. */
async function connect(input: { server: ServerSpec; actor: Actor }): Promise<Client> {
  const server = new McpServer({ name: 'spec-server', version: '1.0.0' });
  await registerAgentTools(server, { ...input.server, actor: input.actor });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'spec-client', version: '1.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

function textOf(content: unknown): string {
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((part: unknown) =>
      typeof part === 'object' && part !== null && 'text' in part ? String(part.text) : '',
    )
    .join('');
}

describe('registerAgentTools', () => {
  let handlers: Handlers;
  let registry: ToolRegistry;

  beforeEach(() => {
    handlers = freshHandlers();
    registry = new ToolRegistry();
    for (const { spec, handler } of toolsFor(handlers)) {
      registry.register(spec, handler);
    }
  });

  function serverWith(options: Partial<ServerSpec> = {}): ServerSpec {
    return createAgentMcpServer({
      registry,
      policy: new DefaultRolesPolicy(),
      ...options,
    });
  }

  it('lists only the read tools this actor may use', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    const { tools } = await client.listTools();
    // `purge_cache` is an action, `delegate_to_billing` is loop-served, `retired_report` is off,
    // and `admin_audit` belongs to a role this actor does not hold.
    expect(tools.map((tool) => tool.name)).toEqual(['search_docs']);
    expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
    expect(tools[0]?.inputSchema.properties).toMatchObject({ q: { type: 'string' } });
  });

  it('never lists or runs a generative-UI tool — over MCP its component reaches nobody', async () => {
    // `ui__show_*`, `ui__show` and the tree tool are `read` tools whose result is shown elsewhere:
    // all they do is push a component, and an MCP client has no screen to push it to.
    const catalog = defineCatalog([...BUILTIN_COMPONENTS, ...LAYOUT_COMPONENTS]);
    const ui = [
      ...genuiTools(catalog),
      ...genuiTools(catalog, { mode: 'per-component', showTool: true }),
    ];
    expect(ui.length).toBeGreaterThan(2);
    for (const tool of ui) registry.register(tool.spec, tool.handler);
    const client = await connect({ server: serverWith(), actor: ANALYST });

    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(['search_docs']);
    for (const tool of ui) {
      // Never registered over MCP: there is nothing to call.
      await expect(client.callTool({ name: tool.spec.name, arguments: {} })).rejects.toThrow(
        /not found/,
      );
    }
  });

  it('runs a read tool and returns its output', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    const result = await client.callTool({ name: 'search_docs', arguments: { q: 'leave policy' } });
    expect(result.isError).toBeFalsy();
    expect(textOf(result.content)).toBe('found leave policy');
  });

  it('serializes a non-string result', async () => {
    const client = await connect({ server: serverWith({ actions: 'execute' }), actor: ANALYST });
    const result = await client.callTool({ name: 'purge_cache', arguments: { key: 'k1' } });
    expect(textOf(result.content)).toBe('{"purged":"k1"}');
  });

  it('never runs an action tool for a caller with no human to approve it', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    await expect(
      client.callTool({ name: 'purge_cache', arguments: { key: 'k1' } }),
    ).rejects.toThrow(/not found/);
    expect(handlers.purge).not.toHaveBeenCalled();
  });

  it('runs an action tool only where the deployment opted in', async () => {
    const client = await connect({ server: serverWith({ actions: 'execute' }), actor: ANALYST });
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(['search_docs', 'purge_cache']);
    await client.callTool({ name: 'purge_cache', arguments: { key: 'k1' } });
    expect(handlers.purge).toHaveBeenCalledWith({ key: 'k1' });
  });

  it('never runs a loop-served tool, even under the action opt-in', async () => {
    const client = await connect({ server: serverWith({ actions: 'execute' }), actor: ANALYST });
    await expect(
      client.callTool({ name: 'delegate_to_billing', arguments: { task: 'refund' } }),
    ).rejects.toThrow(/not found/);
    expect(handlers.delegate).not.toHaveBeenCalled();
  });

  it('refuses a tool left off the allow-list, not merely leaves it unadvertised', async () => {
    // `ToolRegistry.invoke` knows nothing about the allow-list — it is applied where the LIST is
    // built. A caller who guesses the name reaches the tool unless the call is gated too.
    const client = await connect({
      server: serverWith({ allowedTools: ['retired_report'] }),
      actor: ANALYST,
    });
    expect((await client.listTools()).tools).toEqual([]);
    await expect(client.callTool({ name: 'search_docs', arguments: { q: 'x' } })).rejects.toThrow();
    expect(handlers.search).not.toHaveBeenCalled();
  });

  it('refuses a tool this deployment has turned off', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    await expect(client.callTool({ name: 'retired_report', arguments: {} })).rejects.toThrow(
      /not found/,
    );
    expect(handlers.retired).not.toHaveBeenCalled();
  });

  it('gates on the host policy that is passed in, not on a rule of its own', async () => {
    const asked: string[] = [];
    const policy: RolesPolicy = {
      can: (_actor, tool) => {
        asked.push(tool.name);
        return false;
      },
    };
    const client = await connect({ server: serverWith({ policy }), actor: ANALYST });
    expect((await client.listTools()).tools).toEqual([]);
    expect(asked).toContain('search_docs');
    await expect(client.callTool({ name: 'search_docs', arguments: { q: 'x' } })).rejects.toThrow();
    expect(handlers.search).not.toHaveBeenCalled();
  });

  it('re-checks the role on call, so a list taken before a demotion buys nothing', async () => {
    let allowed = true;
    const policy: RolesPolicy = { can: () => allowed };
    const client = await connect({ server: serverWith({ policy }), actor: ANALYST });
    expect((await client.listTools()).tools.map((tool) => tool.name)).toContain('search_docs');
    allowed = false;
    const result = await client.callTool({ name: 'search_docs', arguments: { q: 'x' } });
    expect(result.isError).toBe(true);
    expect(handlers.search).not.toHaveBeenCalled();
  });

  it('re-validates the input against the tool schema', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    const result = await client.callTool({ name: 'search_docs', arguments: { q: 42 } });
    expect(result.isError).toBe(true);
    expect(handlers.search).not.toHaveBeenCalled();
  });

  it('answers a tool nobody registered without pretending it exists', async () => {
    const client = await connect({ server: serverWith(), actor: ANALYST });
    await expect(client.callTool({ name: 'no_such_tool', arguments: {} })).rejects.toThrow(
      /not found/,
    );
  });
});

describe('a confirmed write over MCP', () => {
  async function connectWithRefund() {
    const written: unknown[] = [];
    const registry = new ToolRegistry();
    const tool = defineConfirmedTool<{ orderId: string }, { orderId: string }>(
      {
        name: 'refund_order',
        description: 'Refund an order.',
        input: z.object({ orderId: z.string() }).strict(),
        secret: 'a-secret',
        store: new InMemoryConfirmTokenStore(),
      },
      {
        prepare: (args) => args,
        preview: (args) => ({ summary: `Refund ${args.orderId}?` }),
        commit: (args) => {
          written.push(args);
          return { summary: 'Refunded.' };
        },
      },
    );
    registry.register(tool.spec, tool.handler);
    const server = createAgentMcpServer({
      name: 'spec-server',
      version: '1.0.0',
      registry,
      policy: new DefaultRolesPolicy(),
    });
    const client = await connect({ server, actor: ANALYST });
    const call = async (args: Record<string, unknown>) => {
      const result = await client.callTool({ name: 'refund_order', arguments: args });
      const text = (result.content as { text: string }[])[0]?.text ?? '';
      return { isError: result.isError === true, text };
    };
    return { client, call, written };
  }

  it('is listed — with the two confirmation fields in its schema — though it writes', async () => {
    const { client } = await connectWithRefund();
    const [tool] = (await client.listTools()).tools;
    expect(tool?.name).toBe('refund_order');
    expect(Object.keys(tool?.inputSchema.properties ?? {})).toEqual([
      'orderId',
      'confirm',
      'confirmToken',
    ]);
    expect(tool?.inputSchema.required).toEqual(['orderId']);
  });

  it('previews, commits on the confirmation, and refuses the token a second time', async () => {
    const { call, written } = await connectWithRefund();
    const preview = JSON.parse((await call({ orderId: 'o-1' })).text);
    expect(preview).toMatchObject({ status: 'preview', summary: 'Refund o-1?' });
    expect(written).toEqual([]);

    const confirm = { orderId: 'o-1', confirm: true, confirmToken: preview.confirmToken };
    const tampered = await call({ ...confirm, orderId: 'o-2' });
    expect(tampered.isError).toBe(true);
    expect(written).toEqual([]);

    expect(JSON.parse((await call(confirm)).text)).toEqual({
      status: 'done',
      summary: 'Refunded.',
    });
    const again = await call(confirm);
    expect(again.isError).toBe(true);
    expect(again.text).toContain('already confirmed');
    expect(written).toEqual([{ orderId: 'o-1' }]);
  });
});

describe('registerAgentTools context', () => {
  it("hands the host the call's _meta, and the tool the context it returns", async () => {
    const registry = new ToolRegistry();
    const pushed: unknown[] = [];
    registry.register(
      {
        name: 'whoami',
        kind: 'read',
        description: 'Which conversation is this?',
        inputSchema: z.object({}),
        roles: ['ANALYST'],
      },
      {
        execute: async (_input, ctx) => {
          await ctx.emitUi('Card', { title: 'hi' });
          return `${ctx.threadId} ${ctx.runId}`;
        },
      },
    );
    const seen: unknown[] = [];
    const requestIds: string[] = [];
    const server = createAgentMcpServer({
      name: 'spec-server',
      version: '1.0.0',
      registry,
      policy: new DefaultRolesPolicy(),
      context: ({ meta, toolName, actor, requestId }) => {
        seen.push({ meta, toolName, actor: actor.id });
        requestIds.push(requestId);
        return meta?.['ai.opencode/sessionID'] === 'ses_1'
          ? {
              threadId: 'thread-1',
              runId: 'run-1',
              emitUi: async (component, props) => {
                pushed.push({ component, props });
                return { id: 'ui-1' };
              },
            }
          : undefined;
      },
    });
    const client = await connect({ server, actor: ANALYST });

    const result = await client.callTool({
      name: 'whoami',
      arguments: {},
      _meta: { 'ai.opencode/sessionID': 'ses_1' },
    });
    expect(textOf(result.content)).toBe('thread-1 run-1');
    expect(pushed).toEqual([{ component: 'Card', props: { title: 'hi' } }]);
    expect(seen).toEqual([
      { meta: { 'ai.opencode/sessionID': 'ses_1' }, toolName: 'whoami', actor: 'u-analyst' },
    ]);
    expect(requestIds[0]).toMatch(/^mcp:/);

    // Nothing the host recognises: the call stands on its own, as before.
    const alone = await client.callTool({ name: 'whoami', arguments: {} });
    expect(textOf(alone.content)).toMatch(/^mcp:/);
  });
});

describe('registerAgentTools — tool schemas across requests', () => {
  it('converts a schema once for every request, and a per-caller schema for each caller', async () => {
    const converted = vi.fn(() => ({ type: 'object', properties: { q: { type: 'string' } } }));
    const shared = {
      '~standard': {
        version: 1,
        vendor: 'spec',
        validate: (value: unknown) => ({ value }),
        jsonSchema: { input: converted },
      },
    } as unknown as ToolSpec['inputSchema'];
    const registry = new ToolRegistry();
    registry.register(
      { name: 'shared', kind: 'read', description: 'shared', inputSchema: shared },
      { execute: async () => 'ok' },
    );
    registry.register(
      { name: 'mine', kind: 'read', description: 'mine', inputSchema: z.object({}) },
      {
        execute: async () => 'ok',
        describe: ({ actor }) => ({ inputSchema: z.object({ who: z.literal(actor.id) }) }),
      },
    );
    const listFor = async (actor: Actor) => {
      const server = new McpServer({ name: 'spec', version: '1' });
      await registerAgentTools(server, { actor, registry, policy: new DefaultRolesPolicy() });
      const client = new Client({ name: 'client', version: '1' });
      const [left, right] = InMemoryTransport.createLinkedPair();
      await Promise.all([server.connect(right), client.connect(left)]);
      const { tools } = await client.listTools();
      await client.close();
      return tools;
    };

    const [first, second] = [await listFor({ id: 'ana' }), await listFor({ id: 'bob' })];

    expect(converted).toHaveBeenCalledTimes(1);
    expect(second[0]).toEqual(first[0]);
    expect(JSON.stringify(first[1]?.inputSchema)).toContain('ana');
    expect(JSON.stringify(second[1]?.inputSchema)).toContain('bob');
    expect(JSON.stringify(second[1]?.inputSchema)).not.toContain('ana');
  });
});
