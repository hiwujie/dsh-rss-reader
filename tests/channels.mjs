import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Exercise the real Host implementation with only its framework imports stubbed.
const built = await build({ entryPoints: ['src/host/service.js'], bundle: true, write: false, platform: 'node', format: 'esm', plugins: [{
  name: 'framework-only', setup(builder) {
    builder.onResolve({ filter: /^node:child_process$/ }, args => ({ path: args.path, namespace: 'child-stub' }));
    builder.onLoad({ filter: /.*/, namespace: 'child-stub' }, () => ({ contents: `export function execFile(file, args, options, callback) {
      if (typeof options === 'function') { callback = options; options = {}; }
      if (!globalThis.__winProxySnapshot) { callback(new Error('Windows 代理读取未配置')); return; }
      queueMicrotask(() => callback(null, { stdout: JSON.stringify(globalThis.__winProxySnapshot), stderr: '' }));
    }` }));
    builder.onResolve({ filter: /^@deepseek-ai\// }, args => ({ path: args.path, namespace: 'framework' }));
    builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
      export const Remote = () => () => {}; export const resolveDshHome = () => '/tmp/unused-qrs-test';
      export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;
      export async function createRouteDispatcher(env, options) {
        const names = ['http_proxy', 'https_proxy', 'no_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY'];
        const route = { kind: 'test-route', values: Object.fromEntries(names.map(name => [name, env.get(name)?.value])), options, closed: 0 };
        route.close = async () => { route.closed += 1; };
        (globalThis.__serviceRoutes ??= []).push(route);
        return route;
      }` }));
  },
}] });
const { RssService } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));

const entriesA = [{ key: 'a1' }, { key: 'a2' }, { key: 'a3' }];
const entriesB = [{ key: 'b1' }, { key: 'b2' }];
const subs = [
  { id: 'a', name: 'Alpha', url: 'https://a.example/rss', group: 'Tech', entries: entriesA, iconUrl: 'https://a.example/icon.png' },
  { id: 'b', name: 'Beta', url: 'https://b.example/rss', entries: entriesB },
  { id: 'c', name: 'Empty', url: 'https://c.example/rss', group: 'Tech', entries: [] },
];
const service = Object.create(RssService.prototype);
service.ready = Promise.resolve();
// Explicit proxy routes use the plugin's own undici runtime; inherit keeps
// DSH global fetch. Both are stubbed here to assert routing and cleanup.
service.createFeedRuntime = () => ({
  async fetch(url, options) {
    seenFetchOptions = options;
    return { ok: true, headers: new Headers({ 'content-type': 'application/rss+xml' }), arrayBuffer: async () => new TextEncoder().encode(`<rss version="2.0"><channel><title>Beta</title><link>https://b.example/</link><image><url>https://b.example/icon.png</url></image><item><title>New</title><link>https://b.example/new</link><guid>n1</guid></item></channel></rss>`).buffer };
  },
});
service.store = {
  data: { settings: {}, subscriptions: subs, read: { a1: true, b2: true }, favorites: { a2: true, a3: true, b1: true } },
  subscriptionById: id => subs.find(sub => sub.id === id),
  touch() {},
  markRead(keys, read) {
    for (const key of keys) {
      if (read) this.data.read[key] = Date.now();
      else delete this.data.read[key];
    }
    this.touched = true;
  },
  async flush() { this.flushed = true; },
};

const { channels } = await service.listChannels();
const byKey = key => channels.find(channel => channel.key === key);
assert.deepEqual({ ...byKey('all'), name: undefined, key: undefined, kind: undefined }, {
  unread: 3, favoriteCount: 3, articleCount: 5, total: 0, name: undefined, key: undefined, kind: undefined,
});
assert.deepEqual({ unread: byKey('group:Tech').unread, articleCount: byKey('group:Tech').articleCount, favoriteCount: byKey('group:Tech').favoriteCount, total: byKey('group:Tech').total }, { unread: 2, articleCount: 3, favoriteCount: 2, total: 0 });
assert.equal(byKey('feed:a').unread, 2);
assert.equal(byKey('feed:a').articleCount, 3);
assert.equal(byKey('feed:a').favoriteCount, 2);
assert.equal(byKey('feed:a').total, 3, 'legacy total keeps its meaning');
assert.equal(byKey('feed:a').iconUrl, 'https://a.example/icon.png');
assert.equal(byKey('feed:b').group, undefined);
assert.equal(byKey('feed:b').iconUrl, undefined);
assert.equal(byKey('feed:c').articleCount, 0);
console.log('Channels: counts are additive, legacy total is unchanged, missing and publisher icons stay optional');

// Mark all read is scoped to one channel and only touches entries that are unread.
await assert.rejects(() => service.markAllRead({}), /无效频道/);
const readResult = await service.markAllRead({ channel: 'group:Tech' });
assert.deepEqual(readResult, { ok: true, count: 2 });
assert.equal(service.store.data.read.a1, true, 'already-read entries keep their original timestamp');
assert.equal(service.store.data.read.b2, true, 'other channels remain read');
assert.equal(service.store.data.read.b1, undefined, 'other channels remain unread');
assert.equal(service.store.flushed, true);
const afterRead = await service.listChannels();
assert.equal(afterRead.channels.find(channel => channel.key === 'group:Tech').unread, 0);
assert.equal(afterRead.channels.find(channel => channel.key === 'feed:a').unread, 0);
assert.equal(afterRead.channels.find(channel => channel.key === 'feed:a').articleCount, 3, 'marking read does not delete cached articles');
assert.equal(afterRead.channels.find(channel => channel.key === 'feed:b').unread, 1);
assert.equal(afterRead.channels.find(channel => channel.key === 'all').favoriteCount, 3, 'favorites are unchanged');
console.log('Channels: mark-all-read updates only unread entries of the chosen channel');

// A later refresh fills metadata without changing stored entries or read state.
const rss = `<rss version="2.0"><channel><title>Beta</title><link>https://b.example/</link><image><url>https://b.example/icon.png</url></image><item><title>New</title><link>https://b.example/new</link><guid>n1</guid></item></channel></rss>`;
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => ({ ok: true, headers: new Headers({ 'content-type': 'application/rss+xml' }), arrayBuffer: async () => new TextEncoder().encode(rss).buffer });
try {
  const beta = subs[1];
  const count = await service.refreshSubscription(beta);
  assert.equal(count, 1);
  assert.equal(beta.siteUrl, 'https://b.example/');
  assert.equal(beta.iconUrl, 'https://b.example/icon.png');
  assert.equal(beta.lastError, undefined);
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Channels: refresh stores optional site/icon metadata');

// A proxy choice is applied only to feed traffic, is reused while unchanged,
// and old dispatchers are closed when settings change or the service unloads.
globalThis.__serviceRoutes = [];
const originalFetchAgain = globalThis.fetch;
let seenFetchOptions;
globalThis.fetch = async (url, options) => {
  seenFetchOptions = options;
  return { ok: true, headers: new Headers({ 'content-type': 'application/rss+xml' }), arrayBuffer: async () => new TextEncoder().encode(rss).buffer };
};
try {
  const beta = subs[1];
  assert.equal(await service.getFeedDispatcher(), null, 'default follows DSH without a private dispatcher');
  await service.saveSettings({ patch: { feedProxyMode: 'direct' } });
  const direct = await service.getFeedDispatcher();
  assert.equal(direct.kind, 'test-route');
  assert.equal(direct.values.http_proxy, undefined);
  assert.equal(direct.values.https_proxy, undefined);
  assert.equal(await service.getFeedDispatcher(), direct, 'unchanged settings reuse the dispatcher');
  await service.refreshSubscription(beta);
  assert.equal(seenFetchOptions.dispatcher.kind, 'test-route', 'feed fetch receives a compatible direct dispatcher');
  assert.equal(seenFetchOptions.dispatcher.values.https_proxy, undefined);
  assert.equal(seenFetchOptions.dispatcher.closed, 1, 'per-request dispatcher is closed after reading the response');

  await service.saveSettings({ patch: { feedProxyMode: 'custom', feedProxyUrl: 'http://127.0.0.1:7897/' } });
  assert.equal(service.store.data.settings.feedProxyUrl, 'http://127.0.0.1:7897');
  assert.equal(direct.closed, 1, 'replacing the proxy closes the old dispatcher');
  const custom = await service.getFeedDispatcher();
  assert.equal(custom.values.http_proxy, 'http://127.0.0.1:7897');
  assert.equal(custom.values.https_proxy, 'http://127.0.0.1:7897');
  assert.deepEqual(custom.options, { allowH2: false });
  await service.refreshSubscription(beta);
  assert.equal(seenFetchOptions.dispatcher.values.https_proxy, 'http://127.0.0.1:7897', 'custom proxy is attached to feed requests');
  assert.equal(seenFetchOptions.dispatcher.closed, 1);

  await assert.rejects(() => service.saveSettings({ patch: { feedProxyMode: 'custom', feedProxyUrl: '' } }), /需要填写代理地址/);
  assert.equal(service.store.data.settings.feedProxyMode, 'custom', 'a rejected save keeps the previous settings');
  assert.equal(service.store.data.settings.feedProxyUrl, 'http://127.0.0.1:7897');
  await service.saveSettings({ patch: { feedProxyMode: 'inherit' } });
  assert.equal(custom.closed, 1);
  assert.equal(await service.getFeedDispatcher(), null);
  await service.refreshSubscription(beta);
  assert.equal(Object.hasOwn(seenFetchOptions, 'dispatcher'), false, 'inherit uses DSH global fetch without overriding it');

  // The system branch checks process.platform before reading the registry.
  // The stubbed child_process above supplies the snapshot, so simulate win32
  // for this section only — Linux CI then exercises the same code path.
  const realPlatform = process.platform;
  Object.defineProperty(process, 'platform', { value: 'win32' });
  try {
    globalThis.__winProxySnapshot = { ProxyEnable: 1, ProxyServer: '127.0.0.1:7897', ProxyOverride: 'localhost;*.local;192.168.*' };
    await service.saveSettings({ patch: { feedProxyMode: 'system' } });
    const system = await service.getFeedDispatcher();
    assert.equal(system.values.http_proxy, 'http://127.0.0.1:7897');
    assert.equal(system.values.https_proxy, 'http://127.0.0.1:7897');
    assert.equal(system.values.no_proxy, 'localhost,*.local');
    await service.refreshSubscription(beta);
    assert.equal(seenFetchOptions.dispatcher.values.no_proxy, 'localhost,*.local', 'system route carries Windows bypass rules');
    assert.equal(seenFetchOptions.dispatcher.values.https_proxy, 'http://127.0.0.1:7897');
    assert.equal(seenFetchOptions.dispatcher.closed, 1, 'system dispatcher is scoped to its request');
    assert.equal(await service.getFeedDispatcher(), system, 'unchanged system settings reuse the route');

    await service.saveSettings({ patch: { feedProxyMode: 'inherit' } });
    assert.equal(system.closed, 1, 'switching away from system proxy closes its dispatcher');
    assert.equal(await service.getFeedDispatcher(), null);
    await service.refreshSubscription(beta);
    assert.equal(Object.hasOwn(seenFetchOptions, 'dispatcher'), false, 'inherit uses global fetch without a per-request dispatcher');
  } finally {
    Object.defineProperty(process, 'platform', { value: realPlatform });
  }
} finally {
  await service.closeFeedDispatchers();
  globalThis.fetch = originalFetchAgain;
  delete globalThis.__winProxySnapshot;
}
console.log('Feed proxy: default inherits, direct/custom/system attach scoped dispatchers, stale routes close cleanly');
