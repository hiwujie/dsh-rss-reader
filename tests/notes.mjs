/** Note rendering, configuration, file writing and flomo delivery. No real network calls. */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { NOTE_SETTINGS_DEFAULTS, normalizeFlomoUrl, publicNoteSettings, validateNoteSettingsPatch } from '../src/host/note-settings.js';
import { articleNoteFilename, buildClipboardNote, buildFlomoContent, buildNoteFile, sanitizeFilenamePart, truncateUtf8 } from '../src/host/note-export.js';

// ---- pure configuration rules ---------------------------------------------
assert.deepEqual(publicNoteSettings({ ...NOTE_SETTINGS_DEFAULTS, flomoUrl: 'https://flomoapp.com/iwh/u/secret/' }), { markdownFolder: '', flomo: { configured: true } }, 'the webhook URL is never returned');
assert.equal(normalizeFlomoUrl('https://flomoapp.com/iwh/a/b'), 'https://flomoapp.com/iwh/a/b/');
for (const bad of ['http://flomoapp.com/iwh/a/b/', 'https://evil.example/iwh/a/b/', 'https://flomoapp.com/other/a/b/', 'https://flomoapp.com/iwh/a/b/?next=x', 'https://user:pass@flomoapp.com/iwh/a/b/']) {
  assert.throws(() => normalizeFlomoUrl(bad), /flomo/, `invalid webhook rejected: ${bad}`);
}
assert.equal(validateNoteSettingsPatch({ flomoUrl: null }).flomoUrl, '', 'null clears the webhook');
assert.throws(() => validateNoteSettingsPatch({ markdownFolder: 'relative/folder' }), /绝对目录/);

// ---- pure rendering rules -------------------------------------------------
assert.equal(sanitizeFilenamePart('a/b\\c:d*e?f"g<h>i|j'), 'a b c d e f g h i j');
assert.equal(sanitizeFilenamePart('CON'), '_CON');
assert.equal(sanitizeFilenamePart('...'), '未命名');
const named = { key: 'feed:abc', title: '标题', publishedAt: '2026-09-07T10:00:00Z' };
assert.equal(articleNoteFilename(named), `2026-09-07-标题-${articleNoteFilename(named).split('-').at(-1)}`);
assert.match(articleNoteFilename(named), /^2026-09-07-标题-[0-9a-f]{8}\.md$/);
assert.equal(articleNoteFilename({ ...named, publishedAt: undefined }), articleNoteFilename({ ...named, publishedAt: undefined }).replace(/^[^-]+/, '无日期'));
const note = {
  key: 'feed:abc', titleZh: '标题', title: 'Title', channelName: '测试源', author: 'Ada', url: 'https://example.test/a', publishedAt: '2026-09-07T10:00:00Z', summary: '摘要',
};
const file = buildNoteFile({ article: note, title: '带"引号"的标题', markdown: '## 小标题\n\n正文', bodyAvailable: true, version: 'translation', savedAt: Date.UTC(2026, 8, 7, 12) });
assert.match(file, /^---\n/);
assert.match(file, /title: "带\\"引号\\"的标题"/);
assert.match(file, /source: "测试源"/);
assert.match(file, /url: "https:\/\/example\.test\/a"/);
assert.match(file, /reading_version: "translation"/);
assert.match(file, /saved: "2026-09-07T12:00:00\.000Z"/);
assert.match(file, /## 小标题/);
const missing = buildClipboardNote({ article: { ...note, summary: '仅摘要' }, title: '标题', markdown: '', bodyAvailable: false });
assert.match(missing, /正文未缓存/);
assert.match(missing, /仅摘要/);
assert.ok(!missing.includes('---'), 'the clipboard variant has no front matter');
const memo = buildFlomoContent({ article: note, title: '标题', text: '短摘录'.repeat(200) });
assert.match(memo, /\*\*标题\*\*/);
assert.match(memo, /\[原文\]\(https:\/\/example\.test\/a\)/);
assert.ok(Buffer.byteLength(memo, 'utf8') <= 64000, 'flomo content stays under the API byte cap');
const huge = buildFlomoContent({ article: note, title: '标题', text: '长'.repeat(200000) });
assert.ok(Buffer.byteLength(huge, 'utf8') <= 64000);
const clipped = truncateUtf8('a😀'.repeat(100), 20);
assert.ok(Buffer.byteLength(clipped, 'utf8') <= 20);
assert.ok(clipped.endsWith('…'));

const home = mkdtempSync(join(tmpdir(), 'dsh-rss-notes-'));
const notesDir = mkdtempSync(join(tmpdir(), 'dsh-rss-note-folder-'));
const fileAsFolder = join(notesDir, 'not-a-dir.txt');
writeFileSync(fileAsFolder, 'x');
globalThis.__rssNotesTestHome = home;
const built = await build({
  stdin: { contents: "export { RssService } from './src/host/service.js'; export { RssStore } from './src/host/store.js';", resolveDir: process.cwd(), sourcefile: 'notes-test.js', loader: 'js' },
  bundle: true, write: false, platform: 'node', format: 'esm',
  plugins: [{ name: 'framework-only', setup(builder) {
    builder.onResolve({ filter: /^@deepseek-ai\// }, (args) => ({ path: args.path, namespace: 'framework' }));
    builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
      export const Remote = () => () => {};
      export const resolveDshHome = () => globalThis.__rssNotesTestHome;
      export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;
      export async function createRouteDispatcher(env, options) { return { kind: 'test-route', options, async close() {} }; }` }));
  } }],
});
const { RssService, RssStore } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
const store = new RssStore();
await store.load();
const service = Object.create(RssService.prototype);
service.store = store;
service.ready = Promise.resolve();
const originalFetch = globalThis.fetch;
const calls = [];
let fetchOutcome = { ok: true, status: 200 };
let fetchFailure;
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), init });
  if (fetchFailure) throw fetchFailure;
  return fetchOutcome;
};

const article = {
  key: 'feed:n1', id: 'n1', title: 'Test Article', titleZh: '中文标题', url: 'https://example.test/post', author: 'Ada', publishedAt: '2026-09-01T10:00:00Z',
  summary: '摘要内容', channelName: '测试源', html: '<h2>小标题</h2><p>正文 <strong>加粗</strong> <a href="/more">链接</a></p><p><img src="/img.png" alt="图"></p>',
};
const summaryOnly = { key: 'feed:n2', id: 'n2', title: 'Only Summary', url: 'https://example.test/summary', summary: '只有摘要', channelName: '测试源' };
store.data.subscriptions = [{ id: 's', name: '测试源', url: 'https://example.test/rss', entries: [article, summaryOnly] }];
store.data.articles = {};

try {
  // Initial configuration and validation.
  assert.deepEqual((await service.getNoteSettings()).settings, { markdownFolder: '', flomo: { configured: false } });
  const flomoUrl = 'https://flomoapp.com/iwh/user/secret-token/';
  await assert.rejects(() => service.updateNoteSettings({ patch: { markdownFolder: join(notesDir, 'missing') } }), /不存在/);
  await assert.rejects(() => service.updateNoteSettings({ patch: { markdownFolder: fileAsFolder } }), /不是目录/);
  await assert.rejects(() => service.updateNoteSettings({ patch: { markdownFolder: 'relative/folder' } }), /绝对目录/);
  const savedSettings = await service.updateNoteSettings({ patch: { markdownFolder: notesDir, flomoUrl } });
  assert.equal(savedSettings.settings.markdownFolder, resolve(notesDir));
  assert.equal(savedSettings.settings.flomo.configured, true);
  assert.ok(!JSON.stringify(savedSettings).includes('secret-token') && !JSON.stringify(savedSettings).includes('/iwh/'), 'settings responses never carry the webhook URL');
  assert.equal(store.data.noteSettings.flomoUrl, flomoUrl);
  await assert.rejects(() => service.updateNoteSettings({ patch: { flomoUrl: 'https://evil.example/iwh/u/t/' } }), /flomo/);
  assert.equal(store.data.noteSettings.flomoUrl, flomoUrl, 'a rejected webhook leaves the old one intact');
  assert.deepEqual(await service.checkNoteFolder({ path: notesDir }), { ok: true, path: resolve(notesDir) });
  assert.equal((await service.checkNoteFolder({ path: join(notesDir, 'missing') })).ok, false);
  assert.equal((await service.checkNoteFolder({ path: fileAsFolder })).ok, false);
  assert.equal((await service.checkNoteFolder({ path: 'relative' })).ok, false);

  // Markdown from the original version, including links, emphasis and images.
  const original = await service.renderArticleNote({ key: 'feed:n1', version: 'original' });
  assert.match(original.markdown, /# 中文标题/);
  assert.match(original.markdown, /来源：测试源 · 作者：Ada/);
  assert.match(original.markdown, /## 小标题/);
  assert.match(original.markdown, /\*\*加粗\*\*/);
  assert.match(original.markdown, /\[链接\]\(https:\/\/example\.test\/more\)/);
  assert.match(original.markdown, /!\[image\]\(https:\/\/example\.test\/img\.png\)/);
  const summaryNote = await service.renderArticleNote({ key: 'feed:n2', version: 'original' });
  assert.match(summaryNote.markdown, /正文未缓存/);
  assert.match(summaryNote.markdown, /只有摘要/);
  await assert.rejects(() => service.renderArticleNote({ key: 'feed:n1', version: 'translation' }), /尚未生成/);
  store.putAiVersion('feed:n1', 'translation', { available: true, title: '译文标题', markdown: '# 译文标题\n\n这是译文正文，用来生成摘录。' });
  const translated = await service.renderArticleNote({ key: 'feed:n1', version: 'translation' });
  assert.match(translated.markdown, /# 译文标题/);
  assert.match(translated.markdown, /这是译文正文/);
  assert.ok(!translated.markdown.includes('## 小标题'), 'the selected version is the only body saved');

  // Folder delivery: exclusive create, stable filename, never overwrite.
  const first = await service.saveArticleNote({ key: 'feed:n1', target: 'markdown-folder', version: 'original' });
  assert.equal(first.ok, true);
  assert.equal(first.alreadyExists, false);
  assert.equal(first.path, resolve(notesDir, articleNoteFilename(article, '中文标题')));
  assert.ok(statSync(first.path).isFile());
  const written = readFileSync(first.path, 'utf8');
  assert.match(written, /rss_key: "feed:n1"/);
  assert.match(written, /reading_version: "original"/);
  assert.match(written, /## 小标题/);
  writeFileSync(first.path, `${written}\nUSER EDIT`, 'utf8');
  const second = await service.saveArticleNote({ key: 'feed:n1', target: 'markdown-folder', version: 'original' });
  assert.equal(second.alreadyExists, true, 'saving the same article/version again must not overwrite the note');
  assert.match(readFileSync(first.path, 'utf8'), /USER EDIT/, 'existing user content stays untouched');
  const translatedFile = await service.saveArticleNote({ key: 'feed:n1', target: 'markdown-folder', version: 'translation' });
  assert.equal(translatedFile.alreadyExists, false, 'a different version title gets a separate note');
  assert.match(readFileSync(translatedFile.path, 'utf8'), /reading_version: "translation"/);

  // flomo delivery: exact endpoint, JSON shape, markdown excerpt, no retries.
  const sent = await service.saveArticleNote({ key: 'feed:n1', target: 'flomo', version: 'translation' });
  assert.equal(sent.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, flomoUrl);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.redirect, 'error');
  assert.equal(new Headers(calls[0].init.headers).get('content-type'), 'application/json');
  const payload = JSON.parse(calls[0].init.body);
  assert.equal(payload.content_type, 'markdown');
  assert.match(payload.content, /\*\*译文标题\*\*/);
  assert.match(payload.content, /来源：测试源 · 作者：Ada/);
  assert.match(payload.content, /\[原文\]\(https:\/\/example\.test\/post\)/);
  assert.match(payload.content, /这是译文正文/);
  assert.ok(Buffer.byteLength(payload.content, 'utf8') <= 64000);

  fetchOutcome = { ok: false, status: 429 };
  calls.length = 0;
  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'flomo', version: 'original' }), (error) => /HTTP 429/.test(error.message) && !error.message.includes('/iwh/'));
  assert.equal(calls.length, 1, 'a failed POST is not retried automatically');
  fetchFailure = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
  calls.length = 0;
  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'flomo', version: 'original' }), /超时.*确认/);
  assert.equal(calls.length, 1, 'a timed-out POST is not retried automatically');
  fetchFailure = new Error('socket closed');
  calls.length = 0;
  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'flomo', version: 'original' }), /无法连接 flomo/);
  assert.ok(!String(calls[0]?.url ?? '').includes('undefined'));
  fetchFailure = undefined;

  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'unknown', version: 'original' }), /不支持/);
  await service.updateNoteSettings({ patch: { markdownFolder: '', flomoUrl: null } });
  const cleared = await service.getNoteSettings();
  assert.deepEqual(cleared.settings, { markdownFolder: '', flomo: { configured: false } });
  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'markdown-folder', version: 'original' }), /还没有配置/);
  await assert.rejects(() => service.saveArticleNote({ key: 'feed:n1', target: 'flomo', version: 'original' }), /还没有配置/);
} finally {
  globalThis.fetch = originalFetch;
  await store.dispose();
  rmSync(home, { recursive: true, force: true });
  rmSync(notesDir, { recursive: true, force: true });
  delete globalThis.__rssNotesTestHome;
}
console.log('Notes: settings privacy, Markdown conversion, version choice, exclusive file write, flomo payload and failure handling passed');
