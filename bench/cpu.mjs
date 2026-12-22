// CPU paths with no database: MCP's per-request tool registration, a turn's tool list, an SSE replay.
//   node bench/cpu.mjs     (BENCH_ROOT)
import { load, median } from './lib.mjs';

const { registerAgentTools } = await load('mcp-server');
const { McpServer } = await load('mcp-server', '@modelcontextprotocol/server');
const core = await load('core');
const { z } = await load('nestjs', 'zod');
const { ChatController, InProcessTokenStreamSink } = await load('nestjs');

const registry = new core.ToolRegistry();
for (let i = 0; i < 50; i += 1)
  registry.register(
    {
      name: `tool_${i}`,
      kind: 'read',
      description: `tool ${i}`,
      inputSchema: z.object({
        id: z.string().describe('the id'),
        limit: z.number().int().min(1).max(100).optional(),
        filter: z
          .object({ status: z.enum(['open', 'closed']), tags: z.array(z.string()) })
          .optional(),
      }),
    },
    { execute: async () => ({}) },
  );
const policy = { canUse: () => true, allows: () => true, isAllowed: () => true, can: () => true };
const actor = { id: 'a', roles: [] };

/** Median CPU milliseconds of one call, over 7 rounds after a warm-up. */
async function cpu(op, calls) {
  for (let i = 0; i < calls; i += 1) await op();
  const rounds = [];
  for (let round = 0; round < 7; round += 1) {
    const before = process.cpuUsage();
    for (let i = 0; i < calls; i += 1) await op();
    const used = process.cpuUsage(before);
    rounds.push((used.user + used.system) / 1000 / calls);
  }
  return { statements: 0, rows: 0, bytes: 0, ms: median(rounds) };
}
const results = {};
results['mcp: register 50 tools for one request (CPU ms)'] = await cpu(async () => {
  const server = new McpServer({ name: 'bench', version: '1' });
  const names = await registerAgentTools(server, { actor, registry, policy });
  if (names.length !== 50) throw new Error(`registered ${names.length}`);
}, 20);
results['tools: one turn’s list of 50 tools (CPU ms)'] = await cpu(
  () => registry.definitionsFor(actor, policy),
  200,
);
// One model call's worth of the AI SDK adapter: a mock language model, never a provider.
const { aiSdkModel } = await load('ai-sdk');
const { MockLanguageModelV4, MockLanguageModelV3, simulateReadableStream } = await load(
  'ai-sdk',
  'ai/test',
);
const Mock = MockLanguageModelV4 ?? MockLanguageModelV3;
const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } };
const model = aiSdkModel(
  new Mock({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: 'text-start', id: '1' },
          { type: 'text-delta', id: '1', delta: 'hi' },
          { type: 'text-end', id: '1' },
          { type: 'finish', finishReason: { unified: 'stop', raw: 'stop' }, usage },
        ],
        initialDelayInMs: null,
        chunkDelayInMs: null,
      }),
    }),
  }),
);
const tools = await registry.definitionsFor(actor, policy);
results['ai-sdk: one model call offering 50 tools (CPU ms)'] = await cpu(async () => {
  const turn = await model.runTurn({
    system: '',
    messages: [{ role: 'user', content: 'hi' }],
    tools,
    sink: { write() {}, end() {}, fail() {} },
  });
  if (turn.text !== 'hi') throw new Error(`answered ${JSON.stringify(turn)}`);
}, 20);
if (ChatController) {
  const sink = new InProcessTokenStreamSink();
  const writer = await sink.open('r');
  for (let i = 0; i < 20_000; i += 1)
    await writer.write(core.encodeStreamEvent({ kind: 'text', text: `token ${i}` }));
  await writer.end();
  const controller = new ChatController(
    { subscribeAs: async () => sink.subscribe('r') },
    { resolve: async () => actor },
    {},
  );
  const res = {
    setHeader() {},
    write() {
      return true;
    },
    end() {},
    on() {},
    once() {},
    off() {},
    writableEnded: false,
  };
  results['sse: replay 20,000 frames (CPU ms)'] = await cpu(
    () => controller.stream({ headers: {}, on() {} }, 'r', res),
    3,
  );
}
console.log(JSON.stringify(results));
process.exit(0);
