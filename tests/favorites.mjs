/**
 * Favorites are one shared pool: the smart channel stays complete after a
 * subscription is removed, legacy favorites are backfilled, and per-feed
 * favorite filters keep their scoped meaning.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const home = mkdtempSync(join(tmpdir(), 'dsh-rss-favorites-'));
globalThis.__rssFavoritesTestHome = home;
const built = await build({
  stdin: {
    contents: "export { RssService } from './src/host/service.js'; export { RssStore } from './src/host/store.js';",
    resolveDir: process.cwd(), sourcefile: 'favorites-test.js', loader: 'js',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  plugins: [{ name: 'framework-only', setup(builder) {
    builder.onResolve({ filter: /^@deepseek-ai\// }, (args) => ({ path: args.path, namespace: 'framework' }));
    builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
      export const Remote = () => () => {};
      export const resolveDshHome = () => globalThis.__rssFavoritesTestHome;
      export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;
      export async function createRouteDispatcher(env, options) { return { kind: 'test-route', options, async close() {} }; }` }));
  } }],
});
const { RssService, RssStore } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));

const attach = (store) => {
  const service = Object.create(RssService.prototype);
  service.store = store;
  service.ready = Promise.resolve();
  return service;
};
const store = new RssStore();
await store.load();
const service = attach(store);
const entriesA = [
  { key: 'feed:a1', id: 'a1', title: 'Alpha One', url: 'https://a.example/1', publishedAt: '2026-09-01T10:00:00Z', summary: 'Alpha summary', html: '<p>Alpha body</p>', channelName: 'Alpha' },
  { key: 'feed:a2', id: 'a2', title: 'Alpha Two', url: 'https://a.example/2', publishedAt: '2026-09-02T10:00:00Z', summary: 'Second', html: '<p>Second body</p>', channelName: 'Alpha' },
];
const entriesB = [
  { key: 'feed:b1', id: 'b1', title: 'Beta One', url: 'https://b.example/1', publishedAt: '2026-09-03T10:00:00Z', summary: 'Beta summary', html: '<p>Beta body</p>', channelName: 'Beta' },
  { key: 'feed:b2', id: 'b2', title: 'Beta Two', url: 'https://b.example/2', publishedAt: '2026-09-04T10:00:00Z', summary: 'Beta two summary', channelName: 'Beta' },
];
store.data.subscriptions = [
  { id: 'a', name: 'Alpha', url: 'https://a.example/rss', group: 'Tech', entries: entriesA },
  { id: 'b', name: 'Beta', url: 'https://b.example/rss', entries: entriesB },
];
store.data.articles = {};
store.data.read = {};
store.data.recent = [];

const channel = async (key) => (await service.listChannels()).channels.find((item) => item.key === key);
let favorites = await channel('favorites');
assert.equal(favorites.kind, 'smart');
assert.equal(favorites.name, '我的收藏');
assert.equal(favorites.articleCount, 0, 'an empty favorites channel is still present');

await service.setFavorite({ key: 'feed:a1', favorite: true });
assert.equal(store.data.articles['feed:a1'].title, 'Alpha One', 'favoriting pins the article snapshot');
assert.equal(store.bodies.bodies.get('feed:a1'), '<p>Alpha body</p>', 'favoriting pins the cached body');
assert.deepEqual(store.data.recent, [], 'favoriting must not look like opening the article');
store.data.favorites['feed:a1'].savedAt = 100;
store.data.read['feed:a1'] = 50;
await service.setFavorite({ key: 'feed:b1', favorite: true });
store.data.favorites['feed:b1'].savedAt = 200;

favorites = await channel('favorites');
assert.deepEqual({ count: favorites.articleCount, unread: favorites.unread, favoriteCount: favorites.favoriteCount }, { count: 2, unread: 1, favoriteCount: 2 });
assert.equal((await channel('all')).favoriteCount, 2);
assert.equal((await channel('feed:a')).favoriteCount, 1, 'per-feed favorites stay scoped');

const favoritePage = await service.listEntries({ channel: 'favorites', limit: 10 });
assert.deepEqual(favoritePage.entries.map((entry) => entry.key), ['feed:b1', 'feed:a1'], 'favorites sort by save time, not publish time');
const filtered = await service.listEntries({ channel: 'favorites', filter: 'unread', limit: 10 });
assert.deepEqual(filtered.entries.map((entry) => entry.key), ['feed:b1', 'feed:a1'], 'the smart channel ignores a filter carried from another channel');
assert.deepEqual((await service.listEntries({ channel: 'favorites', search: 'alpha' })).entries.map((entry) => entry.key), ['feed:a1']);
assert.deepEqual((await service.listEntries({ channel: 'feed:a', filter: 'favorite' })).entries.map((entry) => entry.key), ['feed:a1'], 'the per-feed favorite filter is unchanged');
assert.deepEqual((await service.listEntries({ channel: 'group:Tech', filter: 'favorite' })).entries.map((entry) => entry.key), ['feed:a1'], 'group favorite filters still work');

// A favorite saved before snapshots existed is backfilled from its live entry.
store.data.favorites['feed:b2'] = true;
store.data.favorites['feed:ghost'] = { savedAt: 999 };
const favoritesAfterLegacy = await service.listChannels();
assert.equal(favoritesAfterLegacy.channels.find((item) => item.key === 'favorites').articleCount, 3, 'legacy live favorites are recoverable, ghost keys are not counted');
assert.equal(store.data.articles['feed:b2'].title, 'Beta Two');
const withLegacy = await service.listEntries({ channel: 'favorites' });
assert.deepEqual(withLegacy.entries.map((entry) => entry.key), ['feed:b1', 'feed:a1', 'feed:b2'], 'legacy favorites fall back to savedAt 0');

await service.removeSubscription({ id: 'a' });
favorites = await channel('favorites');
assert.equal(favorites.articleCount, 3, 'an unsubscribed source stays in My Favorites');
assert.equal(favorites.unread, 2, 'read state from the snapshot is still counted');
assert.equal(await channel('feed:a'), undefined, 'the removed feed disappears as a channel');
const afterUnsubscribe = await service.listEntries({ channel: 'favorites' });
assert.deepEqual(afterUnsubscribe.entries.map((entry) => entry.key), ['feed:b1', 'feed:a1', 'feed:b2']);
assert.equal(afterUnsubscribe.entries[1].channelName, 'Alpha', 'the saved source name survives unsubscribe');
assert.deepEqual((await service.listEntries({ channel: 'favorites', search: 'alpha' })).entries.map((entry) => entry.key), ['feed:a1'], 'search still reaches cached favorites');

assert.equal((await service.markAllRead({ channel: 'favorites' })).count, 2, 'mark all read works on the smart channel');
assert.ok(store.data.read['feed:b1'] && store.data.read['feed:b2']);
assert.deepEqual(await service.refresh({ channel: 'favorites' }), {}, 'favorites are a view, never a subscription refresh');

// Eviction pressure keeps every favorite metadata/body pinned.
for (let index = 0; index < 320; index += 1) {
  store.data.articles[`junk:${index}`] = { key: `junk:${index}`, title: `Junk ${index}`, fetchedAt: index };
}
store.trimArticles();
assert.equal(store.data.articles['feed:a1']?.title, 'Alpha One', 'pinned metadata survives eviction pressure');
assert.equal(store.bodies.bodies.get('feed:a1'), '<p>Alpha body</p>', 'pinned body survives eviction pressure');

await store.flush();
await store.bodies.flush();
await store.dispose();
const reloaded = new RssStore();
await reloaded.load();
const service2 = attach(reloaded);
const afterReload = await service2.listChannels();
assert.equal(afterReload.channels.find((item) => item.key === 'favorites').articleCount, 3, 'favorites and snapshots persist across a restart');
const orphan = await reloaded.getArticle('feed:a1');
assert.match(orphan.html, /Alpha body/, 'the pinned body can still be opened after unsubscribe and restart');
assert.equal(orphan.channelName, 'Alpha');

await service2.setFavorite({ key: 'feed:a1', favorite: false });
const afterUnfavorite = await service2.listChannels();
assert.equal(afterUnfavorite.channels.find((item) => item.key === 'favorites').articleCount, 2, 'unfavoriting removes only the favorite');
assert.ok(!(await service2.listEntries({ channel: 'favorites' })).entries.some((entry) => entry.key === 'feed:a1'));
assert.equal((await service2.listEntries({ channel: 'feed:b', filter: 'favorite' })).entries.length, 2, 'other favorites remain unaffected');
await reloaded.dispose();
rmSync(home, { recursive: true, force: true });
delete globalThis.__rssFavoritesTestHome;
console.log('Favorites: global view, scoped filters, pinned snapshots, legacy backfill, unsubscribe survival and restart persistence passed');
