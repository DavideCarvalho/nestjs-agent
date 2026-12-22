// A whole turn through AgentModule on Postgres with a FAKE model: send, one tool call, the answer.
//   node bench/turn.mjs drizzle|mikro <database seeded by sql.mjs>     (BENCH_ROOT, BENCH_PG_URL)
import { countPg, load, measure, PG_URL, sqlCount } from './lib.mjs';

const [store, database] = process.argv.slice(2);
const pkg = store === 'mikro' ? 'store-mikro-orm' : 'store-drizzle';
const pg = await load(pkg, 'pg');
countPg(pg);
await load('nestjs', 'reflect-metadata').catch(() => import('reflect-metadata'));
const url = new URL(PG_URL);
url.pathname = `/${database}`;
const adapter = await load(pkg);
let db;
if (store === 'mikro') {
  const { MikroORM } = await load(pkg, '@mikro-orm/postgresql');
  db = (
    await MikroORM.init({
      clientUrl: url.toString(),
      entities: adapter.agentEntities(),
      allowGlobalContext: true,
    })
  ).em;
} else {
  const { drizzle } = await load(pkg, 'drizzle-orm/node-postgres');
  db = drizzle(new (pg.default ?? pg).Pool({ connectionString: url.toString(), max: 5 }));
}
// The fake model numbers its calls from zero in every process: forget the last process's.
const cleanup = new (pg.default ?? pg).Client({ connectionString: url.toString() });
await cleanup.connect();
await cleanup.query("delete from agent_tool_call where tool_name = 'lookup'");
await cleanup.end();
const agentStore = new adapter[store === 'mikro' ? 'MikroOrmAgentStore' : 'DrizzleAgentStore'](db);
const { AgentModule, AgentService, createFunctionalTool, defineTool, provideAgentTool } =
  await load('nestjs');
const { FakeModelProvider } = await load('nestjs', '@dudousxd/nestjs-agent-testing');
const { AGENT_STORE } = await load('core');
const { Test } = await load('nestjs', '@nestjs/testing');
const { z } = await load('nestjs', 'zod');

const lookup = (defineTool ?? createFunctionalTool)({
  name: 'lookup',
  kind: 'read',
  description: 'look up',
  input: z.object({ q: z.string() }),
  execute: async () => ({ found: true }),
});
class StoreModule {}
const app = await Test.createTestingModule({
  imports: [
    {
      module: StoreModule,
      global: true,
      providers: [{ provide: AGENT_STORE, useValue: agentStore }],
      exports: [AGENT_STORE],
    },
    AgentModule.forRoot({
      // One tool call, then an answer: decided by whether the last message is the tool's result.
      model: new FakeModelProvider((args) =>
        args.messages.at(-1).role === 'user'
          ? { text: 'checking', toolCall: { name: 'lookup', input: { q: 'x' } } }
          : { text: 'done' },
      ),
      historyPolicy: {
        maxMessages: 50,
        select: (messages) => ({ keep: messages.slice(-50), drop: messages.slice(0, -50) }),
      },
    }),
  ],
  providers: [provideAgentTool(lookup)],
}).compile();
await app.init();
const service = app.get(AgentService, { strict: false });
const actor = { id: 'a0', roles: [] };

async function turn(threadId) {
  const { runId } = await service.chat({ actor, message: 'hi', threadId });
  const decoder = new TextDecoder();
  let text = '';
  for await (const chunk of service.subscribe(runId)) text += decoder.decode(chunk);
  if (!text.includes('done')) throw new Error(`the turn did not finish: ${text.slice(0, 500)}`);
  // The run row settles after the stream ends.
  for (let quiet = 0, seen = -1; quiet < 3; ) {
    await new Promise((resolve) => setTimeout(resolve, 5));
    quiet = sqlCount.statements === seen ? quiet + 1 : 0;
    seen = sqlCount.statements;
  }
}
const times = Number(process.env.BENCH_TIMES ?? 7);
const results = {
  'turn: one tool call, 20-message thread': await measure(() => turn('t10'), times),
  'turn: one tool call, 5,000-message thread': await measure(() => turn('t0'), times),
};
console.log(JSON.stringify(results));
process.exit(0);
