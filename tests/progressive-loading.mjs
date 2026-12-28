import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mergeReadingVersion } from '../src/client/reading-version.js';

// Exercise the real Host operations with only the framework registration stubbed.
const framework = [{
  name: 'framework-only', setup(builder) {
    builder.onResolve({ filter: /^@deepseek-ai\// }, args => ({ path: args.path, namespace: 'framework' }));
    builder.onLoad({ filter: /.*/, namespace: 'framework' }, () => ({ contents: `export class TypertRemoteService {};
      export const Remote = () => () => {}; export const resolveDshHome = () => '/tmp/unused-qrs-test';
      export const defineTool = x => x; export const createSystemMessage = x => x; export const createUserMessage = x => x;` }));
  },
}];
const built = await build({ entryPoints: ['src/host/service.js'], bundle: true, write: false, platform: 'node', format: 'esm', plugins: framework });
const { RssService } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
const aiBuilt = await build({ entryPoints: ['src/host/ai.js'], bundle: true, write: false, platform: 'node', format: 'esm', plugins: framework });
const { REWRITE_PROMPT_VERSION } = await import('data:text/javascript;base64,' + Buffer.from(aiBuilt.outputFiles[0].text).toString('base64'));

const article = { key: 'feed:test', title: 'Test', html: '<p>Readable original</p>' };
const service = Object.create(RssService.prototype);
service.ready = Promise.resolve();
service.store = {
  data: { settings: {}, ai: { 'feed:test': { translation: { source: 'local', title: '译文标题', paragraphs: ['第一段译文', '第二段译文'] } } } },
  putArticle() {},
  putAiVersion(key, kind, value) { (this.data.ai[key] ??= {})[kind] = value; },
  getAiVersion(key, kind) { return this.data.ai[key]?.[kind]; },
};
service.ensureArticle = async (key) => (key === article.key ? article : undefined);
service.entrySummary = value => value;
service.videoPlayer = { url: async () => undefined };

let fetches = 0;
globalThis.fetch = async () => { fetches += 1; throw new Error('removed upstream services must not be contacted'); };

// getArticle returns the original plus only the versions generated with the host model.
const loaded = await service.getArticle({ key: article.key });
assert.equal(fetches, 0, 'opening an article must not contact any upstream content service');
assert.equal(loaded.html, article.html);
assert.equal(loaded.versions.original.available, true);
assert.equal(loaded.versions.translation.available, true);
assert.equal(loaded.versions.translation.source, 'local');
assert.equal(loaded.versions.translation.markdown, '第一段译文\n\n第二段译文');
assert.equal(loaded.versions.rewrite.available, false);
assert.equal(loaded.versions.rewrite.status, 'missing');

// A rewrite generated with an older prompt is stale: it is reported missing so
// the current accessible-explanation prompt regenerates it on demand.
service.store.data.ai['feed:test'].rewrite = { source: 'local', title: '旧版改写', markdown: '旧版正文', promptVersion: REWRITE_PROMPT_VERSION - 1 };
const stale = await service.getArticle({ key: article.key });
assert.equal(stale.versions.rewrite.available, false, 'older-prompt rewrite must be stale');
assert.equal(stale.versions.rewrite.status, 'missing');
service.store.data.ai['feed:test'].rewrite = { source: 'local', title: '通俗解读', markdown: '新版通俗解读正文', promptVersion: REWRITE_PROMPT_VERSION };
const fresh = await service.getArticle({ key: article.key });
assert.equal(fresh.versions.rewrite.available, true);
assert.equal(fresh.versions.rewrite.markdown, '新版通俗解读正文');

// Unknown article keys resolve to nothing instead of throwing unhandled errors.
assert.equal(await service.ensureArticle('feed:missing'), undefined);

// The pure client helper keeps its stale-response / generation-race guards.
const rewrite = { available: true, markdown: 'Readable rewrite' };
const state = { ...loaded, active: 'original', requestedVersion: 'rewrite' };
assert.equal(mergeReadingVersion(state, article.key, 'rewrite', rewrite).active, 'rewrite');
assert.equal(mergeReadingVersion({ ...state, requestedVersion: 'original' }, article.key, 'rewrite', rewrite).active, 'original');
assert.equal(mergeReadingVersion(state, 'feed:other', 'rewrite', rewrite), state, 'stale article response is ignored');
const generated = { ...state, versions: { rewrite: { available: true, markdown: 'New generated version' } } };
assert.equal(mergeReadingVersion(generated, article.key, 'rewrite', rewrite), generated, 'late reads cannot replace newly generated text');
console.log('reading versions: local-only versions, no upstream fetch, missing status, stale/generation guards passed');
