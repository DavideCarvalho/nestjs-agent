// Redis commands, from `INFO commandstats` of a real Redis (connection setup and PINGs excluded).
//   node bench/redis.mjs     (BENCH_ROOT, BENCH_REDIS_URL). Uses the whole server: point it at a throwaway one.
import { load, REDIS_URL } from './lib.mjs';

const { default: Redis } = await load('transport-redis', 'ioredis');
const { RedisPoppyStore, RedisTokenStreamSink } = await load('transport-redis');
const { RedisTokenStreamSink: RedisStreamsSink } = await load(
  'nestjs',
  '@dudousxd/nestjs-agent/sink-redis',
);
const { PoppyConversations } = await load('poppy');
const core = await load('core');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const redis = new Redis(REDIS_URL, { db: 7 });
const admin = new Redis(REDIS_URL, { db: 7 });
const SETUP = new Set([
  'info',
  'config|resetstat',
  'select',
  'hello',
  'client|setinfo',
  'quit',
  'flushdb',
  'config',
  'client',
  'ping',
]);

/** Commands the server ran while `op` did. */
async function commands(op) {
  await admin.config('RESETSTAT');
  await op();
  const info = await admin.info('commandstats');
  const byName = {};
  for (const [, name, calls] of info.matchAll(/cmdstat_([^:]+):calls=(\d+)/g))
    if (!SETUP.has(name)) byName[name] = Number(calls);
  return {
    statements: Object.values(byName).reduce((a, b) => a + b, 0),
    rows: 0,
    bytes: 0,
    ms: 0,
    byName,
  };
}

await redis.flushdb();
const results = {};
const store = new RedisPoppyStore(redis);
const now = Date.now();
await store.createConversation({
  id: 'cnv_1',
  clientId: 'c',
  userId: 'u',
  accountRef: null,
  agentName: '',
  threadId: null,
  parentId: null,
  openDirectId: null,
  status: 'idle',
  responder: 'agent',
  context: {},
  activeRunId: null,
  turnSeq: 0,
  grant: null,
  prunedSeq: 0,
  createdAt: now,
  updatedAt: now,
});
const event = { type: 'message', message: { id: 'm', role: 'user', text: 'hello' } };
for (let i = 0; i < 300; i += 1) await store.appendEvent('cnv_1', event);

const conversations = new PoppyConversations({ store, service: {}, toolRoles: () => undefined });
results['poppy redis: an open stream, idle for 10.5 s'] = await commands(async () => {
  const stop = new AbortController();
  const cursor = (await store.listEvents('cnv_1', 299, 1))[0].event.id;
  setTimeout(() => stop.abort(), 10_500);
  const conversation = await store.getConversation('cnv_1');
  for await (const _ of conversations.stream(conversation, cursor, stop.signal));
});
results['poppy redis: read a page of 100 events'] = await commands(() =>
  store.listEvents('cnv_1', 0, 100),
);
results['poppy redis: append one event'] = await commands(() => store.appendEvent('cnv_1', event));
results['poppy redis: prune 300 events'] = await commands(() =>
  store.pruneEvents('cnv_1', Date.now() + 1000),
);

// The token sinks, as #443 left them: 200 tokens 10 ms apart, one subscriber.
async function stream(sink) {
  const reading = (async () => {
    for await (const _ of sink.subscribe('run'));
  })();
  await sleep(50);
  const writer = await sink.open('run');
  for (let i = 0; i < 200; i += 1) {
    await writer.write(core.encodeStreamEvent({ kind: 'text', text: `t${i} ` }));
    await sleep(10);
  }
  await writer.end();
  await reading;
  await sink.close('run');
}
const subscriber = new Redis(REDIS_URL, { db: 7 });
const client = {
  rpush: (key, value) => redis.rpush(key, value),
  lrange: (key, a, b) => redis.lrange(key, a, b),
  set: (key, value) => redis.set(key, value),
  get: (key) => redis.get(key),
  del: (...keys) => redis.del(...keys),
  expire: (key, seconds) => redis.expire(key, seconds),
  publish: (channel, message) => redis.publish(channel, message),
  subscribe: async (channel, handler) => {
    const on = (from, message) => {
      if (from === channel) handler(message);
    };
    subscriber.on('message', on);
    await subscriber.subscribe(channel);
    return async () => {
      subscriber.off('message', on);
      await subscriber.unsubscribe(channel);
    };
  },
};
results['stream redis pub/sub sink: 200 frames'] = await commands(() =>
  stream(new RedisTokenStreamSink(client)),
);
results['stream redis streams sink: 200 frames'] = await commands(() =>
  stream(new RedisStreamsSink(redis)),
);
await redis.flushdb();
console.log(JSON.stringify(results));
process.exit(0);
