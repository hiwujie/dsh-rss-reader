/**
 * Host-side background refresh: scheduling policy, conditional requests
 * (ETag / Last-Modified -> 304), failure backoff, single-flight and the
 * settings that drive them. Runs against the real Host service with only
 * the DSH framework imports stubbed.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { validateSettings, REFRESH_SETTINGS_DEFAULTS, REFRESH_INTERVAL_OPTIONS } from '../src/reading-settings.js';

// ---- settings validation -------------------------------------------------
assert.deepEqual(REFRESH_SETTINGS_DEFAULTS, { backgroundRefresh: true, refreshIntervalMinutes: 30 });
assert.equal(validateSettings({ backgroundRefresh: false }).backgroundRefresh, false);
assert.equal(validateSettings({ refreshIntervalMinutes: 5 }).refreshIntervalMinutes, 5);
assert.equal(validateSettings({ refreshIntervalMinutes: 240 }).refreshIntervalMinutes, 240);
assert.throws(() => validateSettings({ backgroundRefresh: 'yes' }), /布尔值/);
assert.throws(() => validateSettings({ refreshIntervalMinutes: 3 }), /5–240/);
assert.throws(() => validateSettings({ refreshIntervalMinutes: 300 }), /5–240/);
assert.throws(() => validateSettings({ refreshIntervalMinutes: 7 }), /5 分钟的倍数/);
assert.throws(() => validateSettings({ refreshIntervalMinutes: 30.5 }), /整数分钟/);
for (const [minutes] of REFRESH_INTERVAL_OPTIONS) assert.equal(validateSettings({ refreshIntervalMinutes: minutes }).refreshIntervalMinutes, minutes);

// ---- scheduling policy ---------------------------------------------------
const { dueSubscriptions, nextRefreshAt, isRefreshDue, backoffMultiplier, refreshIntervalMs, REFRESH_INTERVAL_DEFAULT } = await import('../src/host/refresh-schedule.js');
assert.equal(REFRESH_INTERVAL_DEFAULT, 30);
assert.equal(refreshIntervalMs({}), 30 * 60_000);
assert.equal(refreshIntervalMs({ refreshIntervalMinutes: 999 }), 240 * 60_000, 'out-of-range values are clamped');
assert.equal(refreshIntervalMs({ refreshIntervalMinutes: 1 }), 5 * 60_000);
assert.deepEqual([1, 2, 3, 4, 9].map(backoffMultiplier), [1, 2, 4, 8, 8], 'backoff doubles and caps at 8x');

const HOUR = 3_600_000;
const settings = { backgroundRefresh: true, refreshIntervalMinutes: 30 };
const now = 10 * HOUR;
const fresh = { id: 'a', lastFetchedAt: now - 10 * 60_000, lastAttemptAt: now - 10 * 60_000, failures: 0 };
const stale = { id: 'b', lastFetchedAt: now - 31 * 60_000, lastAttemptAt: now - 31 * 60_000, failures: 0 };
const neverFetched = { id: 'c', addedAt: now - HOUR };
const failing = { id: 'd', lastFetchedAt: now - 2 * HOUR, lastAttemptAt: now - 20 * 60_000, failures: 2 };
assert.equal(isRefreshDue(fresh, settings, now), false);
assert.equal(isRefreshDue(stale, settings, now), true);
assert.equal(isRefreshDue(neverFetched, settings, now), true, 'a source added long ago and never fetched is due');
assert.equal(nextRefreshAt(failing, settings), now - 20 * 60_000 + 30 * 60_000 * 2, 'failure backoff widens the next attempt');
assert.equal(isRefreshDue(failing, settings, now), false, 'a recently failed source waits out its backoff');
assert.deepEqual(dueSubscriptions([fresh, stale, neverFetched, failing], settings, now).map((s) => s.id), ['b', 'c']);
assert.deepEqual(dueSubscriptions([fresh, stale], { ...settings, backgroundRefresh: false }, now), [], 'turning background refresh off yields no work');

// ---- Host service integration -------------------------------------------
const home = mkdtempSync(join(tmpdir(), 'dsh-rss-refresh-'));
globalThis.__rssRefreshTestHome = home;
const built = await build({
  stdin: {
    contents: "export { RssService } from './src/host/service.js'; export { RssStore } from './src/host/store.js';",
    resolveDir: process.cwd(), sourcefile: 'refresh-test.js', loader: 'js',
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
  plugins: [{ name: 'framework-only', setup(builder) {
    builder.onResolve({ filter: /^@deepseek-ai\// }, (args) => ({ path: args.path, namespace: 'framework' }));
    builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
      export const Remote = () => () => {};
      export const resolveDshHome = () => globalThis.__rssRefreshTestHome;
      export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;` }));
  } }],
});
const { RssService, RssStore } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));

const rssBody = (title) => `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title><link>https://example.test/</link><item><title>${title} story</title><link>https://example.test/${encodeURIComponent(title)}</link><guid>${title}-1</guid></item></channel></rss>`;
const originalFetch = globalThis.fetch;
const requests = [];
let respond = () => { throw new Error('fetch failed'); };
globalThis.fetch = async (input, init) => {
  const url = String(input);
  const headers = init?.headers ? Object.fromEntries(new Headers(init.headers).entries()) : {};
  requests.push({ url, headers });
  return respond(url, headers);
};
const xmlResponse = (body, extraHeaders = {}) => ({
  ok: true, status: 200, url: 'https://example.test/feed',
  headers: new Headers({ 'content-type': 'application/rss+xml; charset=utf-8', ...extraHeaders }),
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
});

try {
  const store = new RssStore();
  await store.load();
  const service = Object.create(RssService.prototype);
  service.store = store;
  service.ready = Promise.resolve();
  service.store.data.subscriptions = [];

  // 1) First refresh stores validators and marks the source healthy.
  respond = () => xmlResponse(rssBody('Alpha'), { etag: '"v1"', 'last-modified': 'Wed, 30 Dec 2026 10:00:00 GMT' });
  const sub = { id: 'feed:alpha', url: 'https://example.test/feed', name: 'Alpha', addedAt: 1, entries: [] };
  store.data.subscriptions.push(sub);
  const before = Date.now();
  assert.equal(await service.refreshSubscription(sub), 1);
  assert.deepEqual(sub.validators, { etag: '"v1"', lastModified: 'Wed, 30 Dec 2026 10:00:00 GMT' });
  assert.equal(sub.status, 'ok');
  assert.equal(sub.failures, 0);
  assert.ok(sub.lastFetchedAt >= before && sub.lastAttemptAt >= before);
  assert.equal(requests.at(-1).headers['if-none-match'], undefined, 'the first request has no validators yet');

  // 2) A conditional request that the server answers 304 keeps cached entries.
  respond = (url, headers) => headers['if-none-match'] === '"v1"'
    ? { ok: false, status: 304, url: 'https://example.test/feed', headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0) }
    : xmlResponse(rssBody('Alpha'));
  const cachedEntries = sub.entries;
  const lastFetchedBefore304 = sub.lastFetchedAt;
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(await service.refreshSubscription(sub), 0, '304 adds no new entries');
  assert.equal(requests.at(-1).headers['if-none-match'], '"v1"');
  assert.equal(requests.at(-1).headers['if-modified-since'], 'Wed, 30 Dec 2026 10:00:00 GMT');
  assert.equal(sub.entries, cachedEntries, 'cached entries are kept intact');
  assert.equal(sub.status, 'ok');
  assert.ok(sub.lastFetchedAt > lastFetchedBefore304, '304 counts as a successful check');

  // 3) Failures increment the counter and do not look like a successful fetch.
  respond = () => { throw new Error('fetch failed'); };
  const fetchedBeforeFailure = sub.lastFetchedAt;
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(await service.refreshSubscription(sub), 0);
  assert.equal(sub.status, 'error');
  assert.equal(sub.failures, 1);
  assert.equal(sub.lastError, 'fetch failed');
  assert.equal(sub.lastFetchedAt, fetchedBeforeFailure, 'a failure must not advance lastFetchedAt');
  assert.ok(sub.lastAttemptAt >= sub.lastFetchedAt);
  assert.equal(sub.entries, cachedEntries, 'a failure keeps previously cached entries');
  await service.refreshSubscription(sub);
  assert.equal(sub.failures, 2, 'consecutive failures accumulate');

  // 4) Background pass only refreshes due subscriptions and respects the switch.
  const now = Date.now();
  const dueSub = { id: 'feed:due', url: 'https://example.test/due', name: 'Due', addedAt: now - HOUR, entries: [] };
  const freshSub = { id: 'feed:fresh', url: 'https://example.test/fresh', name: 'Fresh', addedAt: now - 2 * HOUR, lastFetchedAt: now - 60_000, lastAttemptAt: now - 60_000, entries: [] };
  store.data.subscriptions = [dueSub, freshSub];
  respond = () => xmlResponse(rssBody('Due'));
  requests.length = 0;
  const pass = await service.runBackgroundRefresh(now);
  assert.equal(pass.feeds, 1);
  assert.deepEqual(requests.map((r) => r.url), ['https://example.test/due']);
  assert.equal(dueSub.status, 'ok');
  assert.equal(freshSub.status, undefined, 'not-due subscriptions are untouched');

  // Backoff: a failing source is not retried before its widened interval elapses.
  store.data.subscriptions = [{ id: 'feed:bad', url: 'https://example.test/bad', name: 'Bad', addedAt: now - HOUR, lastAttemptAt: now - 20 * 60_000, failures: 2, entries: [] }];
  requests.length = 0;
  const backedOff = await service.runBackgroundRefresh(now);
  assert.equal(backedOff.feeds, 0, 'a source inside its backoff window is skipped');
  assert.equal(requests.length, 0);
  const later = await service.runBackgroundRefresh(now - 20 * 60_000 + 30 * 60_000 * 2);
  assert.equal(later.feeds, 1, 'the source is retried once the backoff elapses');

  // Disabled switch: nothing is fetched.
  store.data.settings = { ...store.data.settings, backgroundRefresh: false };
  store.data.subscriptions = [{ id: 'feed:x', url: 'https://example.test/x', name: 'X', addedAt: 1, entries: [] }];
  requests.length = 0;
  const skipped = await service.runBackgroundRefresh(now);
  assert.equal(skipped.skipped, true);
  assert.equal(requests.length, 0);
  store.data.settings = { ...store.data.settings, backgroundRefresh: true, refreshIntervalMinutes: 60 };
  assert.equal(refreshIntervalMs(store.data.settings), 60 * 60_000);

  // 5) Single flight: concurrent manual/background refreshes share one request.
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    await gate;
    return xmlResponse(rssBody('Once'));
  };
  const shared = { id: 'feed:once', url: 'https://example.test/once', name: 'Once', addedAt: 1, entries: [] };
  store.data.subscriptions = [shared];
  const p1 = service.refreshSubscription(shared);
  const p2 = service.refreshSubscription(shared);
  const p3 = service.runBackgroundRefresh(Date.now() + 2 * HOUR);
  release();
  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  assert.equal(r1, r2);
  assert.equal(r1, 1);
  assert.equal(r3.feeds, 1);
  assert.equal(calls, 1, 'concurrent refreshes of one subscription share a single fetch');

  // 6) Settings round-trip through the service.
  const saved = await service.saveSettings({ patch: { backgroundRefresh: false, refreshIntervalMinutes: 15 } });
  assert.equal(saved.settings.backgroundRefresh, false);
  assert.equal(saved.settings.refreshIntervalMinutes, 15);
  assert.equal((await service.getSettings()).settings.refreshIntervalMinutes, 15);
  assert.equal(store.data.settings.refreshIntervalMinutes, 15);
  await assert.rejects(() => service.saveSettings({ patch: { refreshIntervalMinutes: 7 } }), /5 分钟的倍数/);
  assert.equal(store.data.settings.refreshIntervalMinutes, 15, 'a rejected save keeps the previous value');

  await store.dispose();
} finally {
  globalThis.fetch = originalFetch;
  rmSync(home, { recursive: true, force: true });
  delete globalThis.__rssRefreshTestHome;
}
console.log('Background refresh: settings, due/backoff policy, ETag 304, single-flight and switch passed');
