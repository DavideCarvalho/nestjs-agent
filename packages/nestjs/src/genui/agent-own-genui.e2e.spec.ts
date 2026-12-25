import {
  AGENT_TOOL_REGISTRY,
  type ModelProvider,
  type ModelTurnArgs,
  type ToolRegistry,
  type TurnComponentsChoice,
  type TurnScope,
} from '@dudousxd/nestjs-agent-core';
import { defineCatalog, defineComponent } from '@dudousxd/nestjs-agent-core/genui';
import { InMemoryAgentStore, InMemoryTokenStreamSink } from '@dudousxd/nestjs-agent-testing';
import { Injectable, type Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { AgentModule } from '../agent.module.js';
import { AgentService } from '../agent.service.js';
import { Agent } from '../decorator/agent.decorator.js';
import { TurnComponents } from '../decorator/turn-components.decorator.js';
import { HeaderActorResolver } from '../resolver/header-actor-resolver.js';
import { AgentGenuiModule } from './agent-genui.module.js';
import { AgentOwnGenui } from './agent-own-genui.js';

const ACTOR = { id: 'u1', roles: ['ADMIN'], tenantRef: 'acme' };
const note = (name: string) =>
  defineComponent({
    name,
    title: name,
    description: `A ${name}.`,
    props: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
  });
const SANDBOX = { type: 'Sandbox', props: { html: '<p>hi</p>' } };

@Injectable()
class Sections {
  section = 'people';
}

@Agent({
  name: 'setup',
  tools: [],
  genui: {
    tool: 'show_screen',
    catalog: defineCatalog([note('Question'), note('Review')]),
    instructions: 'Show the next screen.',
    sandbox: { theme: false, instructions: 'Use for tables.' },
    terminal: true,
  },
})
@Injectable()
class SetupAgent {
  readonly turns: TurnScope[] = [];
  constructor(private readonly sections: Sections) {}

  @TurnComponents()
  components(turn: TurnScope): TurnComponentsChoice {
    this.turns.push(turn);
    if (this.sections.section === 'connections') return { except: ['Sandbox'] };
    if (this.sections.section === 'typo') return { except: ['Sandbx'] };
    return 'all';
  }
}

@Agent({ name: 'chat' })
@Injectable()
class ChatAgent {}

class CallingModel implements ModelProvider {
  tools: ModelTurnArgs['tools'] = [];
  private turns = 0;
  constructor(
    private readonly name: string,
    private readonly input: unknown,
  ) {}
  async runTurn(args: ModelTurnArgs) {
    this.turns += 1;
    this.tools = args.tools;
    const first = this.turns === 1;
    return {
      text: first ? '' : 'done',
      toolCalls: first ? [{ id: 'c1', name: this.name, input: this.input }] : [],
      usage: { inputTokens: 1, outputTokens: 1 },
    };
  }
}

let app: NestExpressApplication | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function boot(model: ModelProvider, providers: Type[] = [SetupAgent, ChatAgent, Sections]) {
  const store = new InMemoryAgentStore();
  const sink = new InMemoryTokenStreamSink();
  const moduleRef = await Test.createTestingModule({
    imports: [
      AgentModule.forRoot({
        model,
        store,
        sink,
        actorResolver: new HeaderActorResolver(),
        defaultAgent: 'chat',
      }),
      AgentGenuiModule.forRoot({ catalog: defineCatalog([note('Callout')]) }),
    ],
    providers,
  }).compile();
  app = moduleRef.createNestApplication<NestExpressApplication>();
  await app.init();
  return { app, store, sink };
}

async function turn(agentName: string, tool: string, input: unknown, section = 'people') {
  const model = new CallingModel(tool, input);
  const booted = await boot(model);
  booted.app.get(Sections).section = section;
  const { runId, threadId } = await booted.app
    .get(AgentService)
    .chat({ actor: ACTOR, message: 'next', agentName });
  for await (const _chunk of booted.sink.subscribe(runId)) {
    /* drain: the run has settled and persisted by then */
  }
  const messages = (await booted.store.getThread(threadId))?.messages ?? [];
  return { ...booted, model, answer: messages.find((each) => each.role === 'assistant') };
}

describe('@Agent({ genui })', () => {
  it("offers the agent its own tool, components and sandbox, and not the module's", async () => {
    const { model, answer, app: running } = await turn('setup', 'show_screen', SANDBOX);
    expect(model.tools.map((tool) => tool.name)).toEqual(['show_screen']);
    const description = model.tools[0]?.description ?? '';
    for (const words of ['Show the next screen.', 'Question', 'Review', 'Use for tables.']) {
      expect(description).toContain(words);
    }
    expect(description).not.toContain('Callout');
    expect(answer?.ui).toMatchObject([{ component: 'Sandbox', props: SANDBOX.props }]);
    expect(running.get(SetupAgent).turns).toMatchObject([
      { actor: { id: 'u1' }, tenant: 'acme', agentName: 'setup', channel: 'web' },
    ]);
  });

  it('refuses what the turn may not draw, and still draws the rest', async () => {
    const refused = await turn('setup', 'show_screen', SANDBOX, 'connections');
    expect(refused.model.tools[0]?.description).not.toContain('Sandbox');
    expect(refused.answer?.ui).toBeUndefined();
    expect(refused.answer?.toolResults?.[0]?.error).toMatch(/Sandbox/);
    await refused.app.close();
    const fixed = { type: 'Question', props: { text: 'Who?' } };
    const drawn = await turn('setup', 'show_screen', fixed, 'connections');
    expect(drawn.answer?.ui).toMatchObject([{ component: 'Question', props: { text: 'Who?' } }]);
  });

  it('fails the turn on a component the agent does not declare', async () => {
    await expect(turn('setup', 'show_screen', SANDBOX, 'typo')).rejects.toThrow(
      '"Sandbx", which the agent does not declare (declared: Question, Review, Sandbox)',
    );
  });

  it("neither offers nor runs an agent's tool for another agent", async () => {
    const { model, answer } = await turn('chat', 'show_screen', SANDBOX);
    expect(model.tools.map((tool) => tool.name)).toEqual(['ui__render']);
    expect(answer?.ui).toBeUndefined();
    expect(answer?.toolResults?.[0]?.error).toBeDefined();
  });

  it('describes the tool with everything declared when no agent is named', async () => {
    const booted = await boot(new CallingModel('none', {}));
    const registry = booted.app.get<ToolRegistry>(AGENT_TOOL_REGISTRY);
    expect(registry.spec('show_screen')?.description).toContain('Sandbox');
  });

  it("tells the page of an agent's sandbox", async () => {
    const booted = await boot(new CallingModel('none', {}));
    const response = await request(booted.app.getHttpServer())
      .get('/agent/config')
      .set('x-actor-id', 'u1');
    expect(response.body).toHaveProperty('genui');
    expect(response.body.genui.sandbox).toMatchObject({ theme: false });
  });

  it("serves a run recorded under a name the agent's persona took over", async () => {
    @Agent({
      name: 'setup',
      tools: [],
      personas: [{ id: 'guide', label: 'Guide', aliases: ['wizard'] }],
      genui: { tool: 'show_screen', catalog: defineCatalog([note('Question')]) },
    })
    class RenamedAgent {}
    const booted = await boot(new CallingModel('none', {}), [RenamedAgent, ChatAgent]);
    expect(booted.app.get(AgentOwnGenui).get('wizard')?.agentName).toBe('setup');
    const registry = booted.app.get<ToolRegistry>(AGENT_TOOL_REGISTRY);
    const offered = async (agentName: string) =>
      (
        await registry.definitionsFor(ACTOR, { can: () => true }, ['show_screen'], { agentName })
      ).map((tool) => tool.name);
    expect(await offered('wizard')).toEqual(['show_screen']);
    expect(await offered('chat')).toEqual([]);
  });

  it('refuses to boot without a tool list, or with a tool name already taken', async () => {
    const genui = { tool: 'ui__render', catalog: defineCatalog([note('Question')]) };
    @Agent({ name: 'open', genui })
    class OpenAgent {}
    @Agent({ name: 'clash', tools: [], genui })
    class ClashAgent {}
    const model = new CallingModel('none', {});
    await expect(boot(model, [OpenAgent])).rejects.toThrow('declares genui but no tools');
    await expect(boot(model, [ClashAgent])).rejects.toThrow('"ui__render", which is already');
  });
});
