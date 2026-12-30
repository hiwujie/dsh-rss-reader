import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { ensureEntryTitle, parseFeed } from '../src/host/feeds.js';

const feed = (items) => `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel><title>Fixture</title><link>https://example.test/</link><description>Fixture feed</description>${items}</channel>
</rss>`;
const item = (inner) => `<item><guid>fixture-${Math.random()}</guid><link>https://example.test/post</link>${inner}</item>`;

// A full RSS body must win over a sibling media:content caption (the Engadget case).
{
  const parsed = parseFeed(feed(item(`<title>Real title</title>
    <description><![CDATA[<p>First paragraph of the actual article.</p><p>Second paragraph.</p><img src="https://example.test/photo.png" alt="Article photo">]]></description>
    <media:content url="https://example.test/thumb.jpg" medium="image"><media:title>1 A media caption</media:title></media:content>`)), 'https://example.test/feed');
  const entry = parsed.entries[0];
  assert.match(entry.html, /First paragraph of the actual article/);
  assert.match(entry.html, /Second paragraph/);
  assert.doesNotMatch(entry.html, /1 A media caption/);
  assert.match(entry.summary, /^First paragraph/);
  assert.equal(entry.title, 'Real title');
}

// content:encoded keeps priority, and media:title never becomes the entry title.
{
  const encoded = parseFeed(feed(item(`<title>Explicit title</title><description>Description text</description>
    <content:encoded><![CDATA[<p>Encoded full body.</p>]]></content:encoded>
    <media:content url="https://example.test/thumb.jpg" medium="image"><media:title>Caption title</media:title></media:content>`)), 'https://example.test/feed').entries[0];
  assert.match(encoded.html, /Encoded full body/);
  assert.equal(encoded.title, 'Explicit title');
  assert.equal(encoded.summary, 'Encoded full body.');
}

// Atom HTML can embed real XML child elements instead of escaped markup. The
// parsed subtree must be serialized back before sanitation (the jesor.me case).
{
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom fixture</title><entry>
    <title>Article title</title><id>tag:example.test,2026:atom-html</id><link href="https://example.test/atom" rel="alternate"/>
    <content type="html">
      <p>First <strong>bold</strong> paragraph with a <a href="https://example.test/more">link</a> and 2 &lt; 3 &amp; 4.</p>
      <blockquote><p>A quoted line.</p></blockquote>
      <p>Second paragraph<br/>with a break <img src="https://example.test/chart.png" alt="A chart"/></p>
      <script>alert('must be removed')</script>
    </content></entry></feed>`;
  const entry = parseFeed(atom, 'https://example.test/feed.xml').entries[0];
  assert.match(entry.html, /<p>First <strong>bold<\/strong> paragraph with a <a href="https:\/\/example\.test\/more">link<\/a> and 2 &lt; 3 &amp; 4\.<\/p>/);
  assert.match(entry.html, /<blockquote><p>A quoted line\.<\/p><\/blockquote>/);
  assert.match(entry.html, /<p>Second paragraph<br>with a break <img src="https:\/\/example\.test\/chart\.png" alt="A chart" loading="lazy"><\/p>/);
  assert.doesNotMatch(entry.html, /script|alert\(/);
  assert.match(entry.summary, /^First bold paragraph/);
}

// CDATA and text-mode Atom content must not be double escaped.
{
  const cdata = `<feed xmlns="http://www.w3.org/2005/Atom"><title>CDATA fixture</title><entry><title>CDATA title</title><id>tag:example.test,cdata</id>
    <content type="html"><![CDATA[<p>A &amp; B &lt;b&gt; stays text.</p>]]></content></entry></feed>`;
  assert.equal(parseFeed(cdata, 'https://example.test/feed.xml').entries[0].html, '<p>A &amp; B &lt;b&gt; stays text.</p>');
  const text = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Text fixture</title><entry><title>Text title</title><id>tag:example.test,text</id>
    <content type="text">2 &lt; 3 &amp; 4</content></entry></feed>`;
  assert.equal(parseFeed(text, 'https://example.test/feed.xml').entries[0].html, '<p>2 &lt; 3 &amp; 4</p>');
}

// 1Link.Fun-style items have no title at all. Use the first text block and
// leave the remainder as a non-duplicated summary.
{
  const untitled = parseFeed(feed(item(`<description><![CDATA[<p>A first line from the post.</p><p>A second line with more detail.</p>]]></description>`)), 'https://example.test/feed').entries[0];
  assert.equal(untitled.title, 'A first line from the post.');
  assert.equal(untitled.summary, 'A second line with more detail.');
  assert.match(untitled.html, /<p>A first line from the post\.<\/p>/);
  assert.match(untitled.html, /A second line with more detail/);
}

// Long untitled posts are bounded, finish with an ellipsis, and keep the
// remaining words in the summary rather than losing them.
{
  const long = 'word '.repeat(30).trim();
  const entry = parseFeed(feed(item(`<description>${long}</description>`)), 'https://example.test/feed').entries[0];
  assert.ok(Array.from(entry.title).length <= 81);
  assert.ok(entry.title.endsWith('…'));
  assert.ok(entry.summary.length > 0);
  assert.ok(entry.title.startsWith('word '));
}

// Pure media items use alt text, then the media title, then a localized label.
{
  const byAlt = parseFeed(feed(item('<description><![CDATA[<img src="https://example.test/a.jpg" alt="A described photo">]]></description>')), 'https://example.test/feed').entries[0];
  assert.equal(byAlt.title, 'A described photo');
  assert.equal(byAlt.summary, '');
  const byMedia = parseFeed(feed(item('<description></description><media:content url="https://example.test/b.jpg" medium="image"><media:title>A media photo</media:title></media:content>')), 'https://example.test/feed').entries[0];
  assert.equal(byMedia.title, 'A media photo');
  const labelled = parseFeed(feed(item('<description></description><media:content url="https://example.test/c.jpg" medium="image"/>')), 'https://example.test/feed').entries[0];
  assert.equal(labelled.title, '图片动态');
}

// Explicit titles are never generated over.
{
  const entry = parseFeed(feed(item('<title>Keep this</title><description>Another body</description>')), 'https://example.test/feed').entries[0];
  assert.equal(entry.title, 'Keep this');
  assert.equal(entry.summary, 'Another body');
}
{
  const legacy = ensureEntryTitle({ title: '(untitled)', html: '<p>Recovered from an older cached post.</p><p>More detail.</p>', summary: 'Recovered from an older cached post. More detail.' });
  assert.equal(legacy.title, 'Recovered from an older cached post.');
  assert.equal(legacy.summary, 'More detail.');
}

// Exercise refresh reconciliation against the real service and store, with
// only the Harness framework imports stubbed.
const home = mkdtempSync(join(tmpdir(), 'qrs-feed-content-'));
globalThis.__qrsTestHome = home;
const built = await build({
  stdin: { contents: "export { RssService } from './src/host/service.js'; export { RssStore } from './src/host/store.js';", resolveDir: process.cwd(), sourcefile: 'feed-content-test.js', loader: 'js' },
  bundle: true, write: false, platform: 'node', format: 'esm',
  plugins: [{
    name: 'framework-only', setup(builder) {
      builder.onResolve({ filter: /^node:child_process$/ }, (args) => ({ path: args.path, namespace: 'child-stub' }));
      builder.onLoad({ filter: /.*/, namespace: 'child-stub' }, () => ({ contents: 'export function execFile(file, args, options, callback) {}' }));
      builder.onResolve({ filter: /^@deepseek-ai\// }, (args) => ({ path: args.path, namespace: 'framework' }));
      builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
        export const Remote = () => () => {}; export const resolveDshHome = () => globalThis.__qrsTestHome;
        export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;` }));
    },
  }],
});
const { RssService, RssStore } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
try {
  const store = new RssStore();
  await store.load();
  const refreshedXml = feed(item('<title>Correct title</title><description><![CDATA[<p>Full refreshed body.</p>]]></description><media:content url="https://example.test/thumb.jpg" medium="image"/>'));
  const key = parseFeed(refreshedXml, 'https://example.test/feed').entries[0].key;
  const olderKey = 'feed:older-untitled';
  store.data.subscriptions = [{ id: 'feed:fixture', name: 'OneLink', url: 'https://example.test/feed', entries: [{ key, title: '(untitled)', html: '<p>A first line.</p><p>Old summary.</p>', summary: 'A first line. Old summary.' }, { key: olderKey, title: '(untitled)', html: '<p>Still in the local cache only.</p>', summary: 'Still in the local cache only.' }], status: 'ok' }];
  store.data.articles = { [key]: { key, title: '(untitled)', summary: 'A first line. Old summary.', channelName: 'OneLink', fetchedAt: 1234 }, [olderKey]: { key: olderKey, title: '(untitled)', summary: 'Still in the local cache only.', channelName: 'OneLink', fetchedAt: 4321 } };
  await store.bodies.load();
  store.bodies.set(key, '<p>A first line.</p><p>Old summary.</p>');
  store.bodies.set(olderKey, '<p>Still in the local cache only.</p>');
  store.data.recent = ['older', key, olderKey];
  store.data.read = { [key]: 100, [olderKey]: 150 };
  store.data.favorites = { [key]: 200, [olderKey]: 250 };

  const service = Object.create(RssService.prototype);
  service.store = store;
  service.ready = Promise.resolve();
  service.fetchFeedDocument = async () => ({ text: refreshedXml, contentType: 'application/rss+xml', url: 'https://example.test/feed' });
  await service.refreshSubscription(store.data.subscriptions[0]);
  const refreshed = await store.getArticle(key);
  assert.equal(store.data.subscriptions[0].entries[0].title, 'Correct title', store.data.subscriptions[0].lastError);
  assert.equal(refreshed.title, 'Correct title');
  assert.match(refreshed.html, /Full refreshed body/);
  assert.deepEqual(store.data.recent, ['older', key, olderKey], 'refresh must not count as opening the article');
  assert.deepEqual(store.data.read, { [key]: 100, [olderKey]: 150 });
  assert.deepEqual(store.data.favorites, { [key]: 200, [olderKey]: 250 });
  assert.equal(refreshed.fetchedAt, 1234, 'refresh preserves the original article-cache timestamp');
  const older = await store.getArticle(olderKey);
  assert.equal(store.data.subscriptions[0].entries.find((entry) => entry.key === olderKey).title, 'Still in the local cache only.');
  assert.equal(older.title, 'Still in the local cache only.');
  assert.equal(older.fetchedAt, 4321, 'backfilling an older cached title preserves its timestamp');

  await store.bodies.flush();
  await store.flush();
  const reread = new RssStore();
  await reread.load();
  const persisted = await reread.getArticle(key);
  assert.equal(persisted.title, 'Correct title');
  assert.match(persisted.html, /Full refreshed body/);
} finally {
  rmSync(home, { recursive: true, force: true });
  delete globalThis.__qrsTestHome;
}

console.log('Feed content: Engadget media siblings, 1Link.Fun titles, and refresh cache reconciliation passed');
