/**
 * Client panel render tests: load lib/client.js in a fake __ModuleLoader__,
 * run apply() against a fake ctx, then drive the reader UI with jsdom + React
 * and assert the original layout structure. Needs dev deps; point
 * QMR_TEST_DEPENDENCIES at a package.json that resolves react/react-dom/jsdom.
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const dependencyRequire = createRequire(process.env.QMR_TEST_DEPENDENCIES || import.meta.url);
const { JSDOM } = dependencyRequire('jsdom');

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/', pretendToBeVisual: true,
});
const define = (name, value) => { try { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); } catch {} };
globalThis.window = dom.window;
define('document', dom.window.document);
define('navigator', dom.window.navigator);
define('localStorage', dom.window.localStorage);
define('HTMLElement', dom.window.HTMLElement);
define('Element', dom.window.Element);
define('Node', dom.window.Node);
define('getComputedStyle', dom.window.getComputedStyle);
define('requestAnimationFrame', (cb) => setTimeout(cb, 0));
define('cancelAnimationFrame', (id) => clearTimeout(id));
let clipboardText = '';
Object.defineProperty(dom.window.navigator, 'clipboard', { configurable: true, value: { writeText: async (value) => { clipboardText = String(value); } } });

const req = dependencyRequire;
const React = req('react');
const ReactDOMClient = req('react-dom/client');

let pluginExports;
globalThis.window.__ModuleLoader__ = {
  load({ factory }) {
    pluginExports = factory((name) => {
      if (name === 'react') return React;
      if (name === 'react/jsx-runtime') return req('react/jsx-runtime');
      if (name === 'react-dom') return req('react-dom');
      if (name === 'react-dom/client') return ReactDOMClient;
      throw new Error(`unexpected client require: ${name}`);
    });
  },
};

await req(fileURLToPath(new URL('../lib/client.js', import.meta.url)));
if (!pluginExports?.apply) throw new Error('client bundle did not expose apply');

const registrations = {};
const mounted = [];
const fakeCtx = {
  logger: { info() {}, warn() {}, error(...args) { console.error('LOGGER.ERROR', ...args); } },
  remote: {
    async $mount(descriptor) { mounted.push(descriptor); },
    get rss() { throw new Error('cannot get property "remote.rss" without inject'); },
  },
  inject(dependencies, callback) {
    if (dependencies.includes('sessions')) return;
    if (!dependencies.includes('remote:rss')) throw new Error('missing rss namespace dependency');
    return callback({ ...this, remote: { rss: new Proxy({}, {
      get(_target, name) {
        return async (...args) => ({ ok: true, value: await api[name](...args) });
      },
    }) } });
  },
  slots: {
    inject(_name, registrar) { return registrar(); },
    register(props, component) { registrations[props.name] = { props, component }; return props; },
  },
  effect(fn) { return fn(); },
};
await pluginExports.apply(fakeCtx);
if (mounted[0].descriptors.length < 20) throw new Error('remote descriptors missing');
if (registrations['sidebar.panellist']?.props?.id !== 'dsh-rss-reader') throw new Error('sidebar registration wrong');
if (registrations['sidebar.panellist']?.props?.label !== 'RSS Reader') throw new Error('sidebar label wrong');
console.log('bundle: descriptors', mounted[0].descriptors.length, '| sidebar id', registrations['sidebar.panellist'].props.id, '| label', registrations['sidebar.panellist'].props.label, '| order', registrations['sidebar.panellist'].props.order);

const ARTICLES = [
  { key: 'feed:1', channelKey: 'feed:abc', channelName: "Simon Willison's Weblog", title: 'The Strangest Idea in the World', titleZh: '研究加速：OpenAI 内部视角', publishedAt: '2026-09-07T10:00:00.000Z', read: false, favorite: false, summary: 'OpenAI 今天发布了《Research acceleration》…', image: undefined },
  { key: 'feed:2', channelKey: 'feed:abc', channelName: 'Gary Marcus', title: 'Typewriter interview', publishedAt: '2026-09-06T10:00:00.000Z', read: true, favorite: true, summary: '几个钟头前，黄仁勋公开宣布…', image: 'https://example.org/x.png' },
];

const apiCalls = [];
const apiArgs = [];
const readState = new Map(ARTICLES.map((article) => [article.key, article.read]));
const favoriteState = new Map(ARTICLES.map((article) => [article.key, article.favorite]));
let generatedOnce = false;
let rewriteMissing = false;
let delayNextArticle = false;
let unblockArticle;
let renamedChannelName = '测试源';
let renamedSubscriptionName = '透明创业实验';
let currentSourceGroup = 'AI 与技术';
let currentSourceUrl = 'https://sspai.com/feed';
let currentSourceHeaders = '';
const knownGroups = new Set([currentSourceGroup]);
let feedRemoved = false;
let failUpdate = false;
let failRemove = false;
let addSubscriptionMode = 'success';
let noteSettingsState = { markdownFolder: '', flomo: { configured: false } };
const savedNoteCalls = [];
let noteAlreadyExists = false;
let noteSaveShouldFail = false;
const api = new Proxy({}, {
  get(_target, name) {
    return (...args) => {
      apiCalls.push(name); apiArgs.push({ name, args });
      if (name === 'setRead') {
        for (const key of args[0]?.keys ?? []) readState.set(key, args[0]?.read !== false);
      }
      if (name === 'setFavorite') favoriteState.set(args[0]?.key, args[0]?.favorite !== false);
      if (name === 'markAllRead') {
        const keys = [...readState.keys()].filter((key) => !readState.get(key));
        for (const key of keys) readState.set(key, true);
        return Promise.resolve({ ok: true, count: keys.length });
      }
      if (name === 'updateSubscription') {
        if (failUpdate) return Promise.reject(new Error('测试写入失败'));
        if (args[0]?.id === 'abc') {
          if (typeof args[0].name === 'string') { renamedChannelName = args[0].name; renamedSubscriptionName = args[0].name; }
          if (typeof args[0].group === 'string') {
            currentSourceGroup = args[0].group;
            if (currentSourceGroup) knownGroups.add(currentSourceGroup);
          }
          if (typeof args[0].url === 'string') currentSourceUrl = args[0].url;
          if (typeof args[0].requestHeaders === 'string') currentSourceHeaders = args[0].requestHeaders;
        }
        return Promise.resolve({ id: args[0]?.id, name: args[0]?.name, url: currentSourceUrl, requestHeaders: currentSourceHeaders });
      }
      if (name === 'removeSubscription') {
        if (failRemove) return Promise.reject(new Error('测试退订失败'));
        if ((args[0]?.id ?? args[0]) === 'abc') feedRemoved = true;
        return Promise.resolve(true);
      }
      if (name === 'addSubscription') {
        if (addSubscriptionMode === 'reject') return Promise.reject(new Error('这个地址是普通网页，不是 RSS/Atom 订阅源。'));
        if (addSubscriptionMode === 'warn') return Promise.resolve({ id: 'new', name: '新订阅', url: args[0]?.url, status: 'error', lastError: 'The operation was aborted due to timeout', entryCount: 0 });
        return Promise.resolve({ id: 'new', name: '新订阅', url: args[0]?.url, status: 'ok', entryCount: 1 });
      }
      if (name === 'listChannels') {
        const favoriteArticles = ARTICLES.filter((article) => favoriteState.get(article.key));
        return Promise.resolve({ channels: [
        { key: 'all', kind: 'aggregate', name: '全部订阅', articleCount: ARTICLES.length, unread: [...readState.values()].filter((read) => !read).length, favoriteCount: [...favoriteState.values()].filter(Boolean).length, total: 0 },
        { key: 'favorites', kind: 'smart', name: '我的收藏', articleCount: favoriteArticles.length, unread: favoriteArticles.filter((article) => !readState.get(article.key)).length, favoriteCount: favoriteArticles.length, total: 0 },
        ...[...knownGroups].map((name) => ({ key: `group:${name}`, kind: 'aggregate', name, articleCount: !feedRemoved && currentSourceGroup === name ? ARTICLES.length : 0, unread: !feedRemoved && currentSourceGroup === name ? [...readState.values()].filter((read) => !read).length : 0, favoriteCount: !feedRemoved && currentSourceGroup === name ? [...favoriteState.values()].filter(Boolean).length : 0, total: 0 })),
        ...(feedRemoved ? [] : [{ key: 'feed:abc', kind: 'feed', name: renamedChannelName, group: currentSourceGroup || undefined, url: currentSourceUrl, unread: [...readState.values()].filter((read) => !read).length, favoriteCount: [...favoriteState.values()].filter(Boolean).length, articleCount: ARTICLES.length, total: ARTICLES.length }]),
        { key: 'feed:featured', kind: 'feed', name: '潮流周刊 · Tw93', url: 'https://weekly.tw93.fun/rss.xml', iconUrl: 'https://example.org/cover.png', unread: 0, favoriteCount: 0, articleCount: 0, total: 0 },
      ] });
      }
      if (name === 'getNoteSettings') return Promise.resolve({ settings: noteSettingsState });
      if (name === 'updateNoteSettings') {
        const patch = args[0]?.patch ?? args[0] ?? {};
        noteSettingsState = {
          markdownFolder: patch.markdownFolder !== undefined ? patch.markdownFolder : noteSettingsState.markdownFolder,
          flomo: { configured: patch.flomoUrl !== undefined ? Boolean(patch.flomoUrl) : noteSettingsState.flomo.configured },
        };
        return Promise.resolve({ settings: noteSettingsState });
      }
      if (name === 'checkNoteFolder') return Promise.resolve({ ok: true, path: args[0]?.path ?? '' });
      if (name === 'renderArticleNote') return Promise.resolve({ markdown: '# 笔记标题\n\n当前版本正文', title: '笔记标题', version: args[0]?.version ?? 'original' });
      if (name === 'saveArticleNote') {
        if (noteSaveShouldFail) return Promise.reject(new Error('flomo 返回 HTTP 429'));
        savedNoteCalls.push(args[0]);
        return Promise.resolve(args[0]?.target === 'markdown-folder'
          ? { ok: true, target: 'markdown-folder', fileName: '2026-09-07-笔记标题-a1b2c3d4.md', path: 'D:\\Notes\\RSS\\2026-09-07-笔记标题-a1b2c3d4.md', alreadyExists: noteAlreadyExists }
          : { ok: true, target: 'flomo' });
      }
      if (name === 'getSettings') return Promise.resolve({ settings: { defaultVersion: 'original', fontSize: 19, lineHeight: 1.9, textWidth: 36, readingFont: 'serif', readingTheme: 'auto', showImages: true, aiAssist: true, feedProxyMode: 'inherit', feedProxyUrl: '' } });
      if (name === 'listSubscriptions') return Promise.resolve({ subscriptions: [
        ...(feedRemoved ? [] : [{ id: 'abc', name: renamedSubscriptionName, url: currentSourceUrl, group: currentSourceGroup, requestHeaders: currentSourceHeaders, addedAt: Date.parse('2026-09-01T00:00:00Z'), lastFetchedAt: Date.parse('2026-09-07T00:00:00Z'), lastError: '', entryCount: 2 }]),
        { id:'featured', name:'潮流周刊 · Tw93', url:'https://weekly.tw93.fun/rss.xml', group: '', addedAt: Date.parse('2026-09-01T00:00:00Z'), lastFetchedAt: Date.parse('2026-09-07T00:00:00Z'), lastError: '', entryCount: 0 },
      ] });
      if (name === 'listEntries') {
        const hydrate = (entry) => ({ ...entry, read: readState.get(entry.key) ?? entry.read, favorite: Boolean(favoriteState.get(entry.key)) });
        if (args[0]?.channel === 'favorites') return Promise.resolve({ entries: ARTICLES.filter((article) => favoriteState.get(article.key)).map(hydrate), hasMore: false });
        return Promise.resolve(args[0]?.cursor
          ? { entries: [{ key: 'feed:3', channelName: '测试源', title: 'Earlier article', publishedAt: '2026-09-01T10:00:00.000Z', read: true }], hasMore: false }
          : { entries: ARTICLES.map(hydrate), hasMore: true, nextCursor: 'older' });
      }
      if (name === 'getArticle') { const result = {
        article: name === 'getArticle' && args[0]?.key === 'feed:2'
          ? { key: 'feed:2', title: ARTICLES[1].title, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', read: readState.get('feed:2') ?? true, favorite: Boolean(favoriteState.get('feed:2')) }
          : { key: 'feed:1', title: ARTICLES[0].title, titleZh: ARTICLES[0].titleZh, channelName: '测试源', url: 'https://example.org/a', audio: 'https://example.org/episode.mp3', author: 'Adam', publishedAt: '2026-09-07T10:00:00.000Z', read: readState.get('feed:1') ?? false, favorite: Boolean(favoriteState.get('feed:1')) },
        html: '<p>Full <strong>body</strong> text</p>',
        versions: {
          translation: generatedOnce ? { available: true, source: 'local', markdown: '# 本地译文标题\n\n本地生成的译文正文' } : { available: false, status: 'missing' },
          rewrite: rewriteMissing ? { available: false, status: 'missing' } : { available: true, source: 'local', markdown: '# AI 解读标题\n\n解读正文段落' },
        },
      }; return delayNextArticle ? new Promise(resolve => { unblockArticle = () => { delayNextArticle = false; resolve(result); }; }) : Promise.resolve(result); }
      if (name === 'generateVersion') {
        if (args[0]?.kind === 'rewrite') return Promise.resolve({ title: '本地通俗解读标题', markdown: '# 本地通俗解读标题\n\n本地生成的通俗解读正文', source: 'local' });
        generatedOnce = true;
        return Promise.resolve({ title: '本地译文标题', markdown: '# 本地译文标题\n\n本地生成的译文正文', source: 'local' });
      }
      if (name === 'saveSettings') return Promise.resolve({ settings: args[0] });
      if (name === 'opmlPreview') return Promise.resolve({ xml: '<opml/>', entries: [{ name: 'New feed', url: 'https://new.example/rss' }, { name: 'Dup', url: 'https://example.org/rss', duplicate: true }] });
      if (name === 'opmlImport') return Promise.resolve({ added: 1, skipped: 0 });
      return Promise.resolve({});
    };
  },
});

const container = document.getElementById('root');
ReactDOMClient.createRoot(container).render(React.createElement(registrations.main.component, registrations.main.props.inject()));
const tick = () => new Promise((resolve) => setTimeout(resolve, 30));
for (let i = 0; i < 8; i += 1) await tick();
const text = () => container.textContent;
const button = (label, root = container) => [...root.querySelectorAll('button')].find((element) => element.textContent.trim() === label);
const buttonHas = (label, root = container) => [...root.querySelectorAll('button')].find((element) => element.textContent.includes(label));

// ---- layout ---------------------------------------------------------------
for (const selector of ['.qrs-root', '.qrs-workarea', '.qrs-sources', '.qrs-main', '.qrs-topbar', '.qrs-layout', '.qrs-sidebar', '.qrs-channel', '.qrs-filter-tabs', '.qrs-list', '.qrs-resize', '.qrs-reader']) {
  if (!container.querySelector(selector)) throw new Error(`missing layout element ${selector}`);
}
if (!container.querySelector('.qrs-welcome')) throw new Error('welcome empty state missing');
const channelLabel = container.querySelector('.qrs-channel-label')?.textContent;
if (channelLabel !== '全部订阅') throw new Error(`channel button label wrong: ${channelLabel}`);
for (const [value, label] of [['all', '全部'], ['unread', '未读'], ['favorites', '收藏']]) {
  const tab = container.querySelector(`.qrs-filter-tabs button[data-filter="${value}"]`);
  if (!tab?.textContent.includes(label) || !tab.querySelector('.qrs-filter-count')) throw new Error(`filter tab missing: ${label}`);
}
if (container.querySelector('.qrs-filter-tabs [data-filter="all"] .qrs-filter-count').textContent !== '2') throw new Error('all count wrong');
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"] .qrs-filter-count').textContent !== '1') throw new Error('unread count wrong');
for (const label of ['添加订阅', '探索订阅', '管理订阅']) if (!container.querySelector(`.qrs-sources-actions button[aria-label="${label}"]`)) throw new Error(`${label} action missing`);
if (!container.querySelector('.qrs-sources .qrs-source-row.is-active')?.textContent.includes('全部订阅')) throw new Error('all subscription not marked active');
if (!container.querySelector('.qrs-sources .qrs-source-row .qrs-source-letter')) throw new Error('letter fallback for feed icon missing');
if (container.querySelector('.qrs-sources .qrs-source-image img')?.getAttribute('src') !== 'https://example.org/cover.png') throw new Error('feed icon missing');
console.log('LAYOUT OK — persistent sources, topbar counts, resize handle, reader card, welcome state');

// ---- persistent source tree ------------------------------------------------
const groupDisclosure = container.querySelector('.qrs-source-disclosure');
if (!groupDisclosure || groupDisclosure.getAttribute('aria-expanded') !== 'true') throw new Error('group should start expanded');
if (!container.querySelector('.qrs-source-children .qrs-source-row')) throw new Error('grouped feeds missing');
groupDisclosure.click();
await tick();
if (container.querySelector('.qrs-source-disclosure')?.getAttribute('aria-expanded') !== 'false') throw new Error('group did not collapse');
if (container.querySelector('.qrs-source-children')) throw new Error('collapsed group children still rendered');
container.querySelector('.qrs-source-disclosure').click();
await tick();
if (!container.querySelector('.qrs-source-children')) throw new Error('group did not expand again');
console.log('SOURCE TREE OK — group disclosure, grouped feeds, active channel, safe icon fallback');

// ---- unread-only source filter --------------------------------------------
const unreadFilter = container.querySelector('.qrs-sources-actions button[aria-label="只看有更新的 RSS 源"]');
if (!unreadFilter || unreadFilter.getAttribute('aria-pressed') !== 'false') throw new Error('unread-only source filter missing');
unreadFilter.click();
await tick();
if (unreadFilter.getAttribute('aria-pressed') !== 'true') throw new Error('unread-only source filter did not turn on');
if (container.querySelectorAll('.qrs-source-row').length !== 4) throw new Error('unread-only filter should keep all, favorites, one group and its unread feed');
if ([...container.querySelectorAll('.qrs-source-row')].some((row) => row.textContent.includes('潮流周刊'))) throw new Error('zero-unread feed visible with filter on');
unreadFilter.click();
await tick();
if (container.querySelector('.qrs-sources').textContent.includes('暂时没有') || container.querySelectorAll('.qrs-source-row').length !== 5) throw new Error('source filter did not restore all feeds');
console.log('SOURCE FILTER OK — only groups and feeds with unread articles, restorable');

// ---- filter persists when switching sources -------------------------------
const sourceRow = (label) => [...container.querySelectorAll('.qrs-source-row')].find((row) => row.textContent.includes(label));
sourceRow('测试源').click();
await tick(); await tick();
const beforeUnread = apiArgs.length;
container.querySelector('.qrs-filter-tabs [data-filter="unread"]').click();
await tick(); await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"]').getAttribute('aria-pressed') !== 'true') throw new Error('unread filter did not activate on the source');
if (!apiArgs.slice(beforeUnread).some((call) => call.name === 'listEntries' && call.args[0]?.channel === 'feed:abc' && call.args[0]?.filter === 'unread')) throw new Error('unread filter did not load entries for the source');
const beforeSwitch = apiArgs.length;
sourceRow('全部订阅').click();
await tick(); await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"]').getAttribute('aria-pressed') !== 'true') throw new Error('switching source reset the active filter');
if (container.querySelector('.qrs-filter-tabs [data-filter="all"]').getAttribute('aria-pressed') !== 'false') throw new Error('all filter should not be active after switching source');
if (!apiArgs.slice(beforeSwitch).some((call) => call.name === 'listEntries' && call.args[0]?.channel === 'all' && call.args[0]?.filter === 'unread')) throw new Error('switching source did not load the new channel with the active filter');
container.querySelector('.qrs-filter-tabs [data-filter="all"]').click();
await tick(); await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="all"]').getAttribute('aria-pressed') !== 'true') throw new Error('could not restore the all filter');
console.log('FILTER PERSISTENCE OK — unread/favorites filter survives source switches');

// ---- two or three column preference ---------------------------------------
const root = container.querySelector('.qrs-root');
if (root.dataset.columns !== '3' || container.querySelector('.qrs-layout-toggle')?.getAttribute('aria-label') !== '切换为两栏显示') throw new Error('default layout should be three columns');
container.querySelector('.qrs-layout-toggle').click();
await tick();
if (root.dataset.columns !== '2' || !root.classList.contains('qrs-columns-2') || !root.classList.contains('qrs-two-col-list') || !container.querySelector('.qrs-sources') || localStorage.getItem('qrs.columns') !== '2') throw new Error('two-column layout should keep the source tree and start with the article list');
let sourceResize = container.querySelector('.qrs-source-resize');
if (root.style.getPropertyValue('--qrs-source-width') !== '288px' || !sourceResize || sourceResize.getAttribute('aria-valuenow') !== '288') throw new Error('two-column source width should default to 288px and have a resize handle');
if (sourceResize.getAttribute('aria-valuemin') !== '240' || sourceResize.getAttribute('aria-valuemax') !== '400') throw new Error('source resize range wrong');
sourceResize.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, clientX: 288, pointerId: 1 }));
sourceResize.dispatchEvent(new dom.window.MouseEvent('pointermove', { bubbles: true, clientX: 340, pointerId: 1 }));
await tick();
if (sourceResize.getAttribute('aria-valuenow') !== '340' || root.style.getPropertyValue('--qrs-source-width') !== '340px') throw new Error('dragging source divider did not resize in real time');
sourceResize.dispatchEvent(new dom.window.MouseEvent('pointerup', { bubbles: true, clientX: 340, pointerId: 1 }));
await tick();
if (localStorage.getItem('qrs.sourceWidth') !== '340') throw new Error('source width was not persisted after drag');
sourceResize.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }));
await tick();
if (sourceResize.getAttribute('aria-valuenow') !== '288' || localStorage.getItem('qrs.sourceWidth') !== '288') throw new Error('double click did not reset source width');
sourceResize.dispatchEvent(new dom.window.KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }));
await tick();
if (sourceResize.getAttribute('aria-valuenow') !== '296') throw new Error('keyboard source resize wrong');
sourceResize.dispatchEvent(new dom.window.KeyboardEvent('keydown', { bubbles: true, key: 'End' }));
await tick();
if (sourceResize.getAttribute('aria-valuenow') !== '400') throw new Error('source width max not enforced');
sourceResize.dispatchEvent(new dom.window.KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }));
await tick();
if (sourceResize.getAttribute('aria-valuenow') !== '400') throw new Error('source width exceeded max');
container.querySelector('.qrs-layout-toggle').click();
await tick();
if (root.dataset.columns !== '3' || root.classList.contains('qrs-columns-2') || root.style.getPropertyValue('--qrs-source-width') !== '224px' || container.querySelector('.qrs-source-resize')) throw new Error('three-column layout did not restore or kept two-column resize width');
container.querySelector('.qrs-layout-toggle').click();
await tick();
if (root.style.getPropertyValue('--qrs-source-width') !== '400px') throw new Error('two-column width did not survive switching layouts');
container.querySelector('.qrs-layout-toggle').click();
await tick();
localStorage.setItem('qrs.sourceWidth', '288');
console.log('COLUMN PREFERENCE OK — two columns keep sources at resizable 288px, three columns stay at 224px');

// ---- list rows ------------------------------------------------------------
const rows = [...container.querySelectorAll('.qrs-entry')];
if (rows.length !== 2) throw new Error(`expected 2 entries, got ${rows.length}`);
if (rows[0].querySelector('.qrs-source-name')?.textContent !== ARTICLES[0].channelName || rows[1].querySelector('.qrs-source-name')?.textContent !== ARTICLES[1].channelName) throw new Error('different sources sharing a channel key must remain visible');
const firstDate = new Date(ARTICLES[0].publishedAt);
const expectedDate = `${firstDate.getFullYear()}/${firstDate.getMonth() + 1}/${firstDate.getDate()}`;
if (rows[0].querySelector('.qrs-entry-meta .qrs-date')?.textContent !== expectedDate) throw new Error(`date missing year in entry meta: expected ${expectedDate}`);
if (!rows[0].querySelector('h3')?.textContent.includes('研究加速')) throw new Error('localized title missing');
if (!rows[0].querySelector('.qrs-summary')?.textContent.includes('Research acceleration')) throw new Error('summary excerpt missing');
if (!rows[0].querySelector('.qrs-unread-dot')) throw new Error('unread dot missing');
if (!rows[1].querySelector('.qrs-read-dot')) throw new Error('read dot missing');
if (!rows[1].querySelector('.qrs-bookmarked')) throw new Error('bookmark marker missing');
if (!rows[1].querySelector('.qrs-entry-thumb img')) throw new Error('thumbnail missing');
console.log('LIST ROWS OK — meta/date, unread+read dots, bookmark, summary, thumbnail');

// ---- open article + reader toolbar ----------------------------------------
delayNextArticle = true;
rows[0].click();
await tick();
if (!container.querySelector('.qrs-article-loading[aria-label="正在加载文章"]') || container.querySelector('.qrs-welcome')) throw new Error('article skeleton did not replace welcome while loading');
unblockArticle();
for (let i = 0; i < 6; i += 1) await tick();
if (!container.querySelector('.qrs-article h1')?.textContent.includes('研究加速')) throw new Error('article title missing');
if (!container.querySelector('.qrs-prose')?.textContent.includes('Full')) throw new Error('article body missing');
if (!container.querySelector('.qrs-article-head .qrs-mode-chip')) throw new Error('version chip missing');
const mode = container.querySelector('.qrs-mode-select');
if (!mode || mode.options.length !== 3) throw new Error('reading-version select missing');
const modeLabels = [...mode.options].map((option) => option.textContent);
if (modeLabels[0] !== '原文' || !modeLabels[1].startsWith('译文') || modeLabels[2] !== 'AI 解读' || modeLabels.some((label) => label.includes('改写'))) throw new Error(`reading-version labels wrong: ${modeLabels.join('|')}`);
for (const selector of ['.qrs-reader-toolbar', '.qrs-reader-nav', '.qrs-actions']) if (!container.querySelector(selector)) throw new Error(`missing ${selector}`);
if (container.querySelector('.qrs-reader-toolbar .qrs-back-list')) throw new Error('wide three-column reading should not show a return button while the list is visible');
if (!container.querySelector('.qrs-reader-toolbar button[aria-label="专注阅读"]')) throw new Error('wide reading lost its focus-mode control');
if (container.querySelectorAll('.qrs-actions-primary .qrs-icon').length !== 5) throw new Error('primary article actions missing');
if (!container.querySelector('.qrs-actions-primary .qrs-note-split button[aria-label="保存到笔记"]') || !container.querySelector('.qrs-actions-primary .qrs-note-split button[aria-label="选择笔记目标和其他操作"]')) throw new Error('note split button missing');
if (!container.querySelector('.qrs-actions-secondary button[aria-label="打开原文"]') || container.querySelector('.qrs-actions-secondary button[aria-label="更多操作"]')) throw new Error('secondary article actions missing or old menu kept');
if (!container.querySelector('.qrs-article-card h1') || !container.querySelector('.qrs-article-card .qrs-article-source img, .qrs-article-card .qrs-article-source .qrs-source-letter')) throw new Error('article card hierarchy missing');
if (container.querySelector('.qrs-article-source .qrs-source-letter')?.textContent !== '测') throw new Error('article source should match the feed by name when channelKey is absent');
if (!apiCalls.includes('setRead')) throw new Error('opening an unread article did not mark it read');
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"] .qrs-filter-count')?.textContent !== '0') throw new Error('unread count did not update after opening an article');
if (container.querySelector('.qrs-article .qrs-article-audio audio')?.getAttribute('src') !== 'https://example.org/episode.mp3') throw new Error('podcast player did not open with article');
console.log('READER OK — card hierarchy, version chip, prose, split actions, live unread count');

container.querySelector('.qrs-actions-primary button[aria-label="收藏"]').click();
for (let i = 0; i < 3; i += 1) await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="favorites"] .qrs-filter-count')?.textContent !== '2') throw new Error('favorite count did not update');

// ---- mark every unread entry in the current channel ------------------------
const markAll = container.querySelector('.qrs-mark-all-read');
if (!markAll || !markAll.disabled) throw new Error('mark-all-read should be disabled when the channel has no unread articles');
container.querySelector('.qrs-actions-primary button[aria-label="标记已读状态"]').click();
for (let i = 0; i < 3; i += 1) await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"] .qrs-filter-count')?.textContent !== '1') throw new Error('marking the article unread did not enable the action');
if (container.querySelector('.qrs-mark-all-read').disabled) throw new Error('mark-all-read should enable when unread articles exist');
container.querySelector('.qrs-mark-all-read').click();
for (let i = 0; i < 4; i += 1) await tick();
if (!apiArgs.some((call) => call.name === 'markAllRead' && call.args[0]?.channel === 'all')) throw new Error('mark-all-read did not target the current channel');
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"] .qrs-filter-count')?.textContent !== '0') throw new Error('mark-all-read count did not refresh');
if ([...container.querySelectorAll('.qrs-entry')].some((row) => !row.classList.contains('qrs-read'))) throw new Error('visible entries were not marked read');
if (container.querySelector('.qrs-actions-primary button[aria-label="标记已读状态"]')?.getAttribute('aria-pressed') !== 'true') throw new Error('open article was not marked read by mark-all-read');
if (!text().includes('已将 1 篇文章标记为已读')) throw new Error('mark-all-read confirmation missing');
console.log('MARK ALL READ OK — one channel request, refreshed counts, open article and list updated');

// ---- version switching ----------------------------------------------------
mode.value = 'rewrite';
mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick();
if (!container.querySelector('.qrs-prose')?.textContent.includes('解读正文段落')) throw new Error('rewrite version not rendered');
if (container.querySelector('.qrs-article-head .qrs-mode-chip')?.textContent !== 'AI 解读') throw new Error('rewrite version chip should read AI 解读');
mode.value = 'translation';
mode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick();
if (!text().includes('Harness 默认模型生成')) throw new Error('missing-version prompt not shown');
buttonHas('Harness 默认模型生成').click();
for (let i = 0; i < 10; i += 1) await tick();
if (!container.querySelector('.qrs-prose')?.textContent.includes('本地生成的译文正文')) throw new Error('generated translation not rendered');
console.log('VERSIONS OK — AI 解读 labels, local rewrite content, missing prompt, local generation');

// ---- missing rewrite version uses the accessible explanation wording ------
rewriteMissing = true;
container.querySelector('.qrs-actions button[aria-label="选择笔记目标和其他操作"]').click();
await tick();
button('重新加载文章').click();
for (let i = 0; i < 6; i += 1) await tick();
const reloadedMode = container.querySelector('#qrs-mode');
reloadedMode.value = 'rewrite';
reloadedMode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick();
if (!text().includes('这个版本还没有内容。用 Harness 默认模型生成一篇更通俗易懂的文章')) throw new Error('rewrite missing prompt wording not shown');
const rewriteButton = buttonHas('用 Harness 默认模型生成一篇更通俗易懂的文章');
if (!rewriteButton) throw new Error('rewrite generation button missing');
rewriteButton.click();
for (let i = 0; i < 10; i += 1) await tick();
if (!apiArgs.some((call) => call.name === 'generateVersion' && call.args[0]?.kind === 'rewrite')) throw new Error('rewrite generation was not requested');
if (!container.querySelector('.qrs-prose')?.textContent.includes('本地生成的通俗解读正文')) throw new Error('generated rewrite not rendered');
rewriteMissing = false;
console.log('REWRITE PROMPT OK — accessible wording, rewrite generation, rendered result');

// ---- two columns: sources + one reading flow ------------------------------
container.querySelector('.qrs-layout-toggle').click();
await tick();
if (!root.classList.contains('qrs-two-col-reader') || !container.querySelector('.qrs-sources')) throw new Error('two-column reading should keep sources and show the open article');
const showArticleList = container.querySelector('.qrs-reader-toolbar button[aria-label="返回列表"]');
if (!showArticleList || !showArticleList.classList.contains('qrs-back-list') || !showArticleList.textContent.includes('返回列表')) throw new Error('two-column reader lacks an explicit return-to-list control');
showArticleList.click();
await tick();
if (!root.classList.contains('qrs-two-col-list') || root.classList.contains('qrs-two-col-reader')) throw new Error('two-column reader did not switch to the article list');
if (document.activeElement !== container.querySelector('.qrs-entry.qrs-selected')) throw new Error('returning to the list did not focus the open article row');
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
if (!root.classList.contains('qrs-two-col-reader')) throw new Error('opening an article in two-column list did not return to the reader');
container.querySelector('.qrs-sources .qrs-source-row.is-active').click();
await tick();
if (!root.classList.contains('qrs-two-col-list')) throw new Error('clicking the active source did not return to its article list');
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
container.querySelector('.qrs-channel').click();
await tick();
container.querySelector('.qrs-channel-option[aria-current="true"]').click();
await tick();
if (!root.classList.contains('qrs-two-col-list') || container.querySelector('.qrs-channel-picker')) throw new Error('choosing the current channel picker item did not return to the article list');
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
container.querySelector('.qrs-filter-tabs [data-filter="unread"]').click();
await tick();
if (!root.classList.contains('qrs-two-col-list')) throw new Error('changing the filter in two-column reading should show the article list');
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"]').getAttribute('aria-pressed') !== 'true') throw new Error('returning to the list lost the active filter');
container.querySelector('.qrs-filter-tabs [data-filter="all"]').click();
for (let i = 0; i < 3; i += 1) await tick();
container.querySelector('.qrs-filter-tabs [data-filter="unread"]').click();
await tick();
const retainedList = container.querySelector('.qrs-list');
retainedList.scrollTop = 73;
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
container.querySelector('.qrs-reader-toolbar button[aria-label="返回列表"]').click();
await tick();
if (container.querySelector('.qrs-filter-tabs [data-filter="unread"]').getAttribute('aria-pressed') !== 'true' || retainedList.scrollTop !== 73) throw new Error('returning to the list did not retain its filter and scroll position');
container.querySelector('.qrs-filter-tabs [data-filter="all"]').click();
await tick();
container.querySelector('.qrs-layout-toggle').click();
await tick();
if (root.dataset.columns !== '3' || root.classList.contains('qrs-two-col-list')) throw new Error('three-column layout did not restore from two-column reading');
console.log('TWO-COLUMN READING OK — sources stay, list and article alternate, filters return to list');

// ---- more menu / reading settings ----------------------------------------
container.querySelector('.qrs-actions button[aria-label="选择笔记目标和其他操作"]').click();
await tick();
for (const item of ['Markdown 文件夹', 'flomo', '复制 Markdown', '笔记设置…']) if (!buttonHas(item)) throw new Error(`note-menu item missing: ${item}`);
for (const item of ['阅读设置', '问 AI', '打印 / 存为 PDF', '打开原文']) if (!button(item)) throw new Error(`more-menu item missing: ${item}`);
if (!text().includes('需配置')) throw new Error('unconfigured note targets should say they need configuration');
button('阅读设置').click();
await tick();
const appearance = container.querySelector('.qrs-reading-settings');
if (!appearance) throw new Error('reading settings popover missing');
for (const label of ['字体', '字号', '行距', '版心宽度']) if (!appearance.textContent.includes(label)) throw new Error(`appearance field missing: ${label}`);
if (!appearance.querySelector('input[type=range]')) throw new Error('appearance range control missing');
button('完成', appearance).click();
await tick();
console.log('MENU + APPEARANCE OK — more menu items and 阅读设置 popover fields');

// ---- channel picker -------------------------------------------------------
container.querySelector('.qrs-channel').click();
await tick();
const picker = container.querySelector('.qrs-channel-picker');
if (!picker) throw new Error('channel picker missing');
for (const section of ['聚合', '订阅分组', '我的订阅源']) if (!picker.textContent.includes(section)) throw new Error(`picker section missing: ${section}`);
if (!picker.querySelector('[aria-current="true"]')) throw new Error('current channel not marked in picker');
const search = picker.querySelector('input[type=search]');
Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(search, '测试源');
search.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
await tick();
if (container.querySelectorAll('.qrs-channel-option').length !== 1) throw new Error('picker search did not filter');
container.querySelectorAll('.qrs-channel-option')[0].click();
for (let i = 0; i < 3; i += 1) await tick();
if (localStorage.getItem('qrs.channel') !== 'feed:abc') throw new Error('picker selection did not switch channel');
if (!apiArgs.some((call) => call.name === 'refresh' && call.args[0]?.channel === 'feed:abc')) throw new Error('empty channel did not refresh automatically');
console.log('CHANNEL PICKER OK — sections, current marker, search, selection');

// ---- pagination + focus ---------------------------------------------------
button('加载更早文章').click();
await tick(); await tick();
if (!text().includes('Earlier article')) throw new Error('pagination did not append');
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
container.querySelector('.qrs-reader-toolbar button[aria-label="专注阅读"]').click();
await tick();
if (!container.querySelector('.qrs-root').className.includes('qrs-focus')) throw new Error('focus mode not applied');
const returnFromFocus = container.querySelector('.qrs-reader-toolbar button[aria-label="返回列表"]');
if (!returnFromFocus?.textContent.includes('返回列表')) throw new Error('focus mode should present the explicit return-to-list button');
returnFromFocus.click();
await tick();
if (container.querySelector('.qrs-root').classList.contains('qrs-focus') || !container.querySelector('.qrs-sidebar')) throw new Error('returning from focus mode did not restore the list');
console.log('PAGINATION + FOCUS OK');

// Selecting article text opens the companion directly; the old floating bar is gone.
const prose = container.querySelector('.qrs-prose');
const firstText = prose?.querySelector('p')?.firstChild;
if (!firstText?.textContent) throw new Error('article selection fixture missing');
const range = document.createRange();
range.setStart(firstText, 0);
range.setEnd(firstText, Math.min(8, firstText.textContent.length));
window.getSelection().removeAllRanges();
window.getSelection().addRange(range);
prose.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true }));
await tick();
if (!container.querySelector('.qrs-companion')) throw new Error('selection did not open companion');
if (!container.querySelector('.qrs-workarea.has-companion .qrs-sidebar')) throw new Error('article list unmounted when companion opened');
if (container.querySelector('.qrs-selection-bar')) throw new Error('legacy selection toolbar still visible');
if (!container.querySelector('.qrs-actions .lucide-wand-sparkles')) throw new Error('Lucide wand icon missing');
container.querySelector('.qrs-channel').click();
await tick();
if (!container.querySelector('.qrs-channel-picker')) throw new Error('reader top-left did not open channels in companion mode');
container.querySelector('.qrs-channel-close').click();
container.querySelector('.qrs-reader-toolbar button[aria-label="返回列表"]').click();
await tick();
if (container.querySelector('.qrs-companion') || container.querySelector('.qrs-workarea').classList.contains('has-companion')) throw new Error('returning to the list did not close the companion');
if (!container.querySelector('.qrs-sidebar')) throw new Error('returning from the companion did not restore the article list');
console.log('COMPANION OK — text selection, Lucide wand, channel entry, no floating toolbar');

// Legacy note labels stay gone; the Harness edition uses the new note split button.
for (const label of ['存为 Markdown','阅读笔记','摘录选中文字到工作区日记','导出文章到工作区日记']) {
  if (container.querySelector(`[aria-label="${label}"]`) || button(label)) throw new Error(`legacy note action still visible: ${label}`);
}
if (!container.querySelector('.qrs-note-split')) throw new Error('note split button missing after the legacy note check');
console.log('NOTE ACTIONS OK — legacy labels stay gone, split button is present');

// ---- settings dialog (subscriptions + OPML) -------------------------------
container.querySelector('.qrs-topbar button[aria-label="订阅与设置"]').click();
await tick();
button('插件设置', container.querySelector('.qrs-library-menu')).click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-settings-page[aria-label="DSH RSS Reader 设置"]')) throw new Error('settings dialog missing');
if (!text().includes('文章外观')) throw new Error('reading settings missing');
const tabs = container.querySelectorAll('.qrs-settings-tabs button');
if (tabs.length !== 5) throw new Error('settings navigation incomplete');
button('订阅管理', container.querySelector('.qrs-settings-tabs')).click();
await tick();
if (!container.querySelector('.qrs-subscriptions[aria-label="管理订阅"]')) throw new Error('subscription manager missing from settings');
if (container.querySelector('.qrs-subscriptions-toolbar').textContent.includes('获取失败')) throw new Error('failed-fetch filter should not appear without failed subscriptions');
if (!text().includes('导入 OPML')) throw new Error('OPML import missing from settings');
const proxyMode = container.querySelector('select[aria-label="订阅拉取代理"]');
if (!proxyMode || proxyMode.value !== 'inherit' || proxyMode.options.length !== 4 || ![...proxyMode.options].some(option => option.value === 'system')) throw new Error('subscription proxy setting missing, lacks system mode or does not default to DSH');
Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(proxyMode, 'system');
proxyMode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick(); await tick();
if (!container.querySelector('.qrs-feed-proxy-hint')?.textContent.includes('Windows 当前用户的手动系统代理') || container.querySelector('input[aria-label="订阅代理地址"]')) throw new Error('system proxy guidance missing or shows custom input');
Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(proxyMode, 'custom');
proxyMode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick(); await tick();
const proxyUrl = container.querySelector('input[aria-label="订阅代理地址"]');
if (!proxyUrl || !container.querySelector('.qrs-feed-proxy-hint')?.textContent.includes('HTTP 端口')) throw new Error('custom proxy input or guidance missing');
Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(proxyUrl, 'http://127.0.0.1:7897');
proxyUrl.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(proxyMode, 'direct');
proxyMode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick(); await tick();
if (container.querySelector('input[aria-label="订阅代理地址"]') || !container.querySelector('.qrs-feed-proxy-hint')?.textContent.includes('直接连接')) throw new Error('direct proxy guidance missing');
Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(proxyMode, 'inherit');
proxyMode.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick(); await tick();
if (!container.querySelector('.qrs-feed-proxy-hint')?.textContent.includes('DSH 不会自动读取系统或浏览器代理')) throw new Error('proxy setting should state DSH environment behavior');
// Background refresh settings: enabled by default, interval select, disabling the toggle disables the select.
const refreshToggle = container.querySelector('input[aria-label="后台自动刷新"]');
const refreshInterval = container.querySelector('select[aria-label="后台刷新间隔"]');
if (!refreshToggle || refreshToggle.checked !== true) throw new Error('background refresh toggle missing or not enabled by default');
if (!refreshInterval || refreshInterval.value !== '30' || refreshInterval.options.length !== 7 || refreshInterval.disabled) throw new Error('background refresh interval select missing or has wrong options');
Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'checked').set.call(refreshToggle, false);
refreshToggle.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
await tick(); await tick();
if (!container.querySelector('select[aria-label="后台刷新间隔"]')?.disabled) throw new Error('disabling background refresh should disable the interval select');
if (!container.querySelector('.qrs-refresh-card .qrs-feed-proxy-hint')?.textContent.includes('后台自动刷新已关闭')) throw new Error('disabled background refresh guidance missing');
Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'checked').set.call(refreshToggle, true);
refreshToggle.dispatchEvent(new dom.window.Event('click', { bubbles: true }));
await tick(); await tick();
const refreshSelect = container.querySelector('select[aria-label="后台刷新间隔"]');
Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(refreshSelect, '60');
refreshSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
await tick(); await tick();
if (container.querySelector('select[aria-label="后台刷新间隔"]')?.value !== '60') throw new Error('background refresh interval selection did not update');
container.querySelector('button[aria-label="编辑 透明创业实验"]').click();
await tick();
if (!container.querySelector('.qrs-subscription-editor[aria-modal="true"] input[aria-label="订阅名称"]')) throw new Error('subscription editor must open as a modal');
container.querySelector('button[aria-label="关闭编辑"]').click();
await tick();
container.querySelector('button[aria-label="编辑分组 AI 与技术"]').click();
await tick();
if (!container.querySelector('.qrs-subscription-editor[aria-label="编辑订阅分组"]')) throw new Error('group editor missing');
container.querySelector('button[aria-label="关闭分组编辑"]').click();
await tick();
button('快捷提示词', container.querySelector('.qrs-settings-tabs')).click();
await tick();
if (!text().includes('概括要点') || !container.querySelector('.qrs-prompt-manager')) throw new Error('quick prompt management missing');
container.querySelector('button[aria-label="编辑 概括要点"]').click();
await tick();
if (!container.querySelector('.qrs-subscription-editor[aria-label="编辑提示词"] textarea')) throw new Error('prompt editor missing');
container.querySelector('.qrs-subscription-editor button[aria-label="关闭"]').click();
await tick();
button('关于', container.querySelector('.qrs-settings-tabs')).click();
await tick();
if (!text().includes('开源许可') || !text().includes('GPL-3.0-only')) throw new Error('about/license settings missing');
console.log('SETTINGS OK — reading, subscriptions/OPML, quick prompts, about/license');

// Discovery keeps filtering and the add action within a compact, scrollable list.
container.querySelector('.qrs-settings-head button[aria-label="关闭设置"]').click();
await tick();
container.querySelector('.qrs-channel').click();
await tick();
container.querySelector('button[aria-label="探索订阅"]').click();
await tick();
const discover = container.querySelector('.qrs-discover');
if (!discover?.querySelector('.qrs-discover-results')) throw new Error('discovery list missing');
if (container.querySelector('.qrs-channel-picker')) throw new Error('channel picker overlaps discovery');
if (discover.querySelectorAll('.qrs-discover-row').length !== 40) throw new Error('curated feed list should contain 40 entries');
if (!discover.querySelector('.qrs-discover-row .qrs-discover-add')) throw new Error('feed action is outside its row');
if (!discover.textContent.includes('官方 RSS') || !discover.textContent.includes('2026-12-29')) throw new Error('curated feed attribution missing');
const readSubscribed = discover.querySelector('button[aria-label="阅读 少数派"]');
if (!readSubscribed || !readSubscribed.nextElementSibling?.textContent.includes('已订阅')) throw new Error('subscribed feed lacks a reading action');
readSubscribed.click();
await tick();
if (container.querySelector('.qrs-discover') || localStorage.getItem('qrs.channel') !== 'feed:abc') throw new Error('reading a subscribed feed did not switch channels');
container.querySelector('button[aria-label="探索订阅"]').click();
await tick();
const reopened = container.querySelector('.qrs-discover');
const setValue = (input, value) => { Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
const urlInput = reopened.querySelector('input[aria-label="RSS 地址"]');
setValue(urlInput, 'https://custom.example/feed.xml');
await tick();
const addUrlButton = [...reopened.querySelectorAll('button')].find((node) => node.textContent.trim() === '添加');
if (!addUrlButton) throw new Error('direct RSS URL add button missing');
addUrlButton.click();
for (let i = 0; i < 2; i += 1) await tick();
if (!apiArgs.some((call) => call.name === 'addSubscription' && call.args[0]?.url === 'https://custom.example/feed.xml')) throw new Error('direct RSS URL was not subscribed');
reopened.querySelector('button[aria-label="关闭探索"]').click();
await tick();
console.log('DISCOVERY OK — curated feed list, subscribed read action, direct RSS URL add');

container.querySelectorAll('.qrs-entry')[1].click();
for (let i = 0; i < 4; i += 1) await tick();
if (container.querySelector('.qrs-video-frame')?.getAttribute('src') !== 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ') throw new Error('YouTube article link did not render video player');
if (container.querySelector('audio')) throw new Error('previous article audio must be removed when switching articles');
if (!container.querySelector('.qrs-article .qrs-video-frame')) throw new Error('video player must be inside article details');

// ---- menu dismissal, keyboard handling and source context menu -------------
const pointerDownOn = (element) => element.dispatchEvent(new dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
const pressEscape = async () => {
  document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  await tick();
};
const libraryButton = container.querySelector('.qrs-topbar button[aria-label="订阅与设置"]');
const moreButton = container.querySelector('.qrs-actions button[aria-label="选择笔记目标和其他操作"]');

libraryButton.click();
await tick();
if (!container.querySelector('.qrs-library-menu') || libraryButton.getAttribute('aria-expanded') !== 'true') throw new Error('library menu did not open');
pointerDownOn(container.querySelector('.qrs-article-head'));
await tick();
if (container.querySelector('.qrs-library-menu') || libraryButton.getAttribute('aria-expanded') !== 'false') throw new Error('outside pointerdown did not dismiss the library menu');

libraryButton.click();
await tick();
const unreadTab = container.querySelector('.qrs-filter-tabs [data-filter="unread"]');
pointerDownOn(unreadTab);
unreadTab.click();
await tick(); await tick();
if (container.querySelector('.qrs-library-menu')) throw new Error('click-through target did not dismiss the library menu');
if (unreadTab.getAttribute('aria-pressed') !== 'true') throw new Error('outside click was swallowed by the open menu');
container.querySelector('.qrs-filter-tabs [data-filter="all"]').click();
await tick(); await tick();

libraryButton.click();
await tick();
pointerDownOn(libraryButton);
libraryButton.click();
await tick();
if (container.querySelector('.qrs-library-menu') || libraryButton.getAttribute('aria-expanded') !== 'false') throw new Error('trigger did not toggle the library menu closed');

libraryButton.click();
await tick();
const libraryMenu = container.querySelector('.qrs-library-menu');
const librarySettings = button('插件设置', libraryMenu);
pointerDownOn(librarySettings);
await tick();
if (!container.querySelector('.qrs-library-menu')) throw new Error('pointerdown inside the menu dismissed it before its action');
librarySettings.click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-settings-page')) throw new Error('inside menu action did not open settings');
container.querySelector('.qrs-settings-head button[aria-label="关闭设置"]').click();
await tick();

moreButton.click();
await tick();
if (!container.querySelector('.qrs-actions .qrs-menu')) throw new Error('article menu did not open');
pointerDownOn(container.querySelector('.qrs-article-head'));
await tick();
if (container.querySelector('.qrs-actions .qrs-menu')) throw new Error('outside pointerdown did not dismiss the article menu');

moreButton.click();
await tick();
await pressEscape();
if (container.querySelector('.qrs-actions .qrs-menu')) throw new Error('Escape did not dismiss the article menu');
if (document.activeElement !== moreButton) throw new Error('Escape did not restore focus to the article menu trigger');

libraryButton.click();
await tick();
pointerDownOn(moreButton);
moreButton.click();
await tick();
if (container.querySelector('.qrs-library-menu') || !container.querySelector('.qrs-actions .qrs-menu')) throw new Error('switching menus should leave only the newly opened one');
window.dispatchEvent(new dom.window.Event('blur'));
await tick();
if (container.querySelector('.qrs-actions .qrs-menu')) throw new Error('window blur did not dismiss the menu');
console.log('MENU DISMISSAL OK — outside click-through, inside actions, trigger toggle, Escape focus, blur and single active menu');

const feedRow = () => [...container.querySelectorAll('.qrs-source-row')].find((row) => row.textContent.includes(renamedChannelName));
const openFeedMenu = async (x = 240, y = 180) => {
  const row = feedRow();
  const context = new dom.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y });
  row.dispatchEvent(context);
  await tick();
  return { row, context };
};
const contextItem = (label) => [...container.querySelector('.qrs-context-menu').querySelectorAll('button')].find((node) => node.textContent.trim() === label);
let opened = await openFeedMenu(1020, 760);
if (!opened.context.defaultPrevented) throw new Error('personal source context menu did not suppress the browser menu');
let contextMenu = container.querySelector('.qrs-context-menu');
const contextLabels = [...contextMenu.querySelectorAll('button')].map((node) => node.textContent.trim());
if (JSON.stringify(contextLabels) !== JSON.stringify(['订阅源属性', '取消关注', '重命名订阅源', '移动到文件夹', '管理订阅源'])) throw new Error(`source context menu must contain exactly five items in order: ${contextLabels.join(', ')}`);
if (parseFloat(contextMenu.style.left) > 1024 - 210 || parseFloat(contextMenu.style.top) > 768 - 196) throw new Error('source context menu was not clamped inside the viewport');
if (parseFloat(contextMenu.style.left) < 0 || parseFloat(contextMenu.style.top) < 0) throw new Error('source context menu moved outside the viewport');
await pressEscape();
if (container.querySelector('.qrs-context-menu')) throw new Error('Escape did not dismiss the source context menu');

const aggregateRow = container.querySelector('.qrs-source-group .qrs-source-row');
const aggregateContext = new dom.window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 160, clientY: 120 });
aggregateRow.dispatchEvent(aggregateContext);
await tick();
if (aggregateContext.defaultPrevented || container.querySelector('.qrs-context-menu')) throw new Error('aggregate rows must keep the browser context menu');

await openFeedMenu();
contextItem('管理订阅源').click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-settings-page') || !container.querySelector('.qrs-subscriptions')) throw new Error('source management did not open the existing subscriptions settings');
container.querySelector('.qrs-settings-head button[aria-label="关闭设置"]').click();
await tick();

container.querySelectorAll('.qrs-entry')[0].click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-article')) throw new Error('could not open an article from the source before editing its URL');
await openFeedMenu();
contextItem('订阅源属性').click();
await tick(); await tick();
let sourceDialog = container.querySelector('[role="dialog"][aria-label="订阅源属性"]');
if (!sourceDialog) throw new Error('source properties dialog did not open');
const sourceUrlInput = sourceDialog.querySelector('input[aria-label="订阅地址"]');
if (!sourceUrlInput || sourceUrlInput.value !== 'https://sspai.com/feed' || !sourceDialog.textContent.includes('AI 与技术') || !sourceDialog.textContent.includes('文章数量')) throw new Error('source properties are missing current subscription details');
// Selecting the address with the mouse can release outside the dialog; the
// browser then reports the backdrop as the click target. That must not close.
const propertiesBackdrop = sourceDialog.parentElement;
sourceUrlInput.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 }));
propertiesBackdrop.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true, button: 0 }));
propertiesBackdrop.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, button: 0 }));
await tick();
if (!container.querySelector('[role="dialog"][aria-label="订阅源属性"]')) throw new Error('drag-selecting the subscription URL out of the dialog must not dismiss the properties dialog');
const saveUrlButton = () => [...sourceDialog.querySelectorAll('button')].find((node) => ['保存更改', '保存中…'].includes(node.textContent.trim()));
if (!saveUrlButton()?.disabled) throw new Error('an unchanged subscription URL should not be saveable');
setValue(sourceUrlInput, ''); await tick();
if (!saveUrlButton()?.disabled) throw new Error('a blank subscription URL should not be saveable');
setValue(sourceUrlInput, 'https://mirror.example/feed.xml'); await tick();
if (saveUrlButton()?.disabled) throw new Error('a changed subscription URL should be saveable');
failUpdate = true;
saveUrlButton().click();
await tick(); await tick();
if (!sourceDialog.querySelector('[role="alert"]')?.textContent.includes('修改订阅地址失败') || sourceDialog.querySelector('input[aria-label="订阅地址"]')?.value !== 'https://mirror.example/feed.xml') throw new Error('failed URL update must report the error and keep the entered URL');
failUpdate = false;
saveUrlButton().click();
for (let i = 0; i < 6; i += 1) await tick();
if (container.querySelector('[role="dialog"][aria-label="订阅源属性"]')) throw new Error('successful URL update should close the properties dialog');
if (!apiArgs.some((call) => call.name === 'updateSubscription' && call.args[0]?.id === 'abc' && call.args[0]?.url === 'https://mirror.example/feed.xml' && call.args[0]?.requestHeaders === '' && call.args[0]?.name === undefined && call.args[0]?.group === undefined)) throw new Error('URL update should send only the canonical id, the new URL and its header setting');
if (container.querySelector('.qrs-article')) throw new Error('updating the URL should close the article opened from that source');
if (!feedRow()) throw new Error('updating the URL removed the source');

container.querySelectorAll('.qrs-entry')[0].click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-article')) throw new Error('could not open an article before editing only the custom headers');
await openFeedMenu();
contextItem('订阅源属性').click();
await tick(); await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="订阅源属性"]');
if (!sourceDialog) throw new Error('source properties dialog did not reopen');
const headersInput = sourceDialog.querySelector('textarea[aria-label="自定义请求头"]');
if (!headersInput) throw new Error('source properties dialog is missing the optional custom-headers field');
const saveHeadersButton = () => [...sourceDialog.querySelectorAll('button')].find((node) => ['保存更改', '保存中…'].includes(node.textContent.trim()));
if (!saveHeadersButton()?.disabled) throw new Error('unchanged URL and headers should not be saveable');
const setAreaValue = (area, value) => { Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(area, value); area.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
setAreaValue(headersInput, 'Cookie: datadome=test-cookie');
await tick();
if (saveHeadersButton()?.disabled) throw new Error('changing custom headers should be saveable without changing the URL');
saveHeadersButton().click();
for (let i = 0; i < 6; i += 1) await tick();
if (container.querySelector('[role="dialog"][aria-label="订阅源属性"]')) throw new Error('saving custom headers should close the properties dialog');
if (!apiArgs.some((call) => call.name === 'updateSubscription' && call.args[0]?.id === 'abc' && call.args[0]?.url === 'https://mirror.example/feed.xml' && call.args[0]?.requestHeaders === 'Cookie: datadome=test-cookie')) throw new Error('saving custom headers should send them with the subscription id and URL');
if (!container.querySelector('.qrs-article')) throw new Error('changing only custom headers should keep the open article');

await openFeedMenu();
contextItem('订阅源属性').click();
await tick(); await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="订阅源属性"]');
if (!sourceDialog) throw new Error('source properties dialog did not reopen for backdrop check');
const reopenedBackdrop = sourceDialog.parentElement;
reopenedBackdrop.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 }));
reopenedBackdrop.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, button: 0 }));
await tick();
if (container.querySelector('[role="dialog"][aria-label="订阅源属性"]')) throw new Error('clicking the backdrop itself should still close the properties dialog');

await openFeedMenu();
contextItem('重命名订阅源').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="重命名订阅源"]');
let nameInput = sourceDialog.querySelector('input[aria-label="订阅源名称"]');
if (nameInput.value !== '测试源') throw new Error('rename dialog was not prefilled with the current name');
setValue(nameInput, '   ');
await tick();
if (![...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '保存名称')?.disabled) throw new Error('blank rename should be disabled');
setValue(nameInput, '失败名称');
await tick();
failUpdate = true;
[...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '保存名称').click();
await tick(); await tick();
if (!sourceDialog.querySelector('[role="alert"]')?.textContent.includes('重命名失败') || !feedRow().textContent.includes('测试源')) throw new Error('failed rename must report the error and keep the old source name');
failUpdate = false;
nameInput = sourceDialog.querySelector('input[aria-label="订阅源名称"]');
setValue(nameInput, '我的测试源');
await tick();
[...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '保存名称').click();
for (let i = 0; i < 5; i += 1) await tick();
if (!feedRow()?.textContent.includes('我的测试源')) throw new Error('successful rename did not update the source tree');
if (!apiArgs.some((call) => call.name === 'updateSubscription' && call.args[0]?.id === 'abc' && call.args[0]?.name === '我的测试源')) throw new Error('rename did not send the canonical subscription id and new name');

const setSelect = (select, value) => {
  Object.getOwnPropertyDescriptor(dom.window.HTMLSelectElement.prototype, 'value').set.call(select, value);
  select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
};
const moveButton = () => [...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '移动到此处');
await openFeedMenu();
contextItem('移动到文件夹').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="移动到文件夹"]');
let folderSelect = sourceDialog.querySelector('select[aria-label="目标文件夹"]');
if (!sourceDialog || !folderSelect || folderSelect.value !== 'AI 与技术' || !folderSelect.textContent.includes('未分组') || !folderSelect.textContent.includes('新建文件夹…')) throw new Error('move dialog should show the current folder, ungrouped, existing and new-folder choices');
if (!moveButton().disabled) throw new Error('moving to the current folder should be disabled');
const newFolderOption = [...folderSelect.options].find((option) => option.textContent === '新建文件夹…').value;
setSelect(folderSelect, newFolderOption);
await tick();
const newFolderInput = sourceDialog.querySelector('input[aria-label="新文件夹名称"]');
if (!newFolderInput || !moveButton().disabled) throw new Error('choosing a new folder should require a nonblank name');
setValue(newFolderInput, 'reference');
await tick();
failUpdate = true;
moveButton().click();
await tick(); await tick();
if (!sourceDialog.querySelector('[role="alert"]')?.textContent.includes('移动失败') || !feedRow().closest('.qrs-source-group')?.textContent.includes('AI 与技术') || feedRow().closest('.qrs-source-group')?.textContent.includes('reference')) throw new Error('failed folder move must report the error and keep the old folder');
failUpdate = false;
moveButton().click();
for (let i = 0; i < 6; i += 1) await tick();
if (!feedRow()?.closest('.qrs-source-group')?.textContent.includes('reference')) throw new Error('moving to a new folder did not re-group the source');
if (!apiArgs.some((call) => call.name === 'updateSubscription' && call.args[0]?.id === 'abc' && call.args[0]?.group === 'reference' && call.args[0]?.name === undefined)) throw new Error('new-folder move should update only the target group');

await openFeedMenu();
contextItem('移动到文件夹').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="移动到文件夹"]');
folderSelect = sourceDialog.querySelector('select[aria-label="目标文件夹"]');
if (![...folderSelect.options].some((option) => option.value === 'AI 与技术') || ![...folderSelect.options].some((option) => option.value === 'reference')) throw new Error('move dialog does not list both existing folders after regrouping');
setSelect(folderSelect, 'AI 与技术');
await tick();
moveButton().click();
for (let i = 0; i < 6; i += 1) await tick();
if (!feedRow()?.closest('.qrs-source-group')?.textContent.includes('AI 与技术')) throw new Error('moving to an existing folder did not update the source tree');

await openFeedMenu();
contextItem('移动到文件夹').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="移动到文件夹"]');
folderSelect = sourceDialog.querySelector('select[aria-label="目标文件夹"]');
setSelect(folderSelect, [...folderSelect.options].find((option) => option.textContent === '新建文件夹…').value);
await tick();
setValue(sourceDialog.querySelector('input[aria-label="新文件夹名称"]'), 'AI 与技术');
await tick();
if (!sourceDialog.querySelector('[role="alert"]')?.textContent.includes('已存在') || !moveButton().disabled) throw new Error('duplicate new-folder name should be rejected inline');
setSelect(folderSelect, '');
await tick();
moveButton().click();
for (let i = 0; i < 6; i += 1) await tick();
if (!feedRow()?.closest('.qrs-source-ungrouped') || feedRow().closest('.qrs-source-group')) throw new Error('moving to ungrouped did not place the source in the ungrouped section');

await openFeedMenu();
contextItem('取消关注').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="取消关注"]');
button('取消', sourceDialog).click();
await tick();
if (!feedRow()) throw new Error('cancelled unfollow removed the source');
await openFeedMenu();
contextItem('取消关注').click();
await tick();
sourceDialog = container.querySelector('[role="dialog"][aria-label="取消关注"]');
failRemove = true;
[...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '确认取消关注').click();
await tick(); await tick();
if (!sourceDialog.querySelector('[role="alert"]')?.textContent.includes('取消关注失败') || !feedRow()) throw new Error('failed unfollow must report the error and keep the source');
failRemove = false;
[...sourceDialog.querySelectorAll('button')].find((node) => node.textContent.trim() === '确认取消关注').click();
for (let i = 0; i < 6; i += 1) await tick();
if (feedRow()) throw new Error('confirmed unfollow did not remove the source');
if (localStorage.getItem('qrs.channel') !== 'all') throw new Error('removing the active source did not return to all subscriptions');
if (container.querySelector('.qrs-article')) throw new Error('removing the active source left its article on screen');
console.log('SOURCE MENU OK — five actions, properties, rename, folder move validation/errors/regrouping, unfollow confirm/error and context dismissal');

// The add dialog keeps invalid input visible and reports a failed first fetch
// after the subscription has been stored for later retries.
const openAddDialog = async () => {
  container.querySelector('.qrs-sources-actions button[aria-label="添加订阅"]').click();
  await tick();
  return container.querySelector('[role="dialog"][aria-label="添加订阅"]');
};
let addDialog = await openAddDialog();
if (!addDialog) throw new Error('add subscription dialog did not open');
let addUrlInput = addDialog.querySelector('input[aria-label="订阅地址"]');
setValue(addUrlInput, 'https://asia.nikkei.com/location/east-asia/china');
await tick();
addSubscriptionMode = 'reject';
button('订阅', addDialog).click();
for (let i = 0; i < 3; i += 1) await tick();
if (container.querySelector('[role="dialog"][aria-label="添加订阅"]') !== addDialog) throw new Error('failed add must keep the dialog open');
const addAlert = addDialog.querySelector('[role="alert"]');
if (!addAlert?.textContent.includes('添加失败') || !addAlert.textContent.includes('不是 RSS/Atom 订阅源')) throw new Error('failed add must show an inline error');
if (button('订阅', addDialog)?.disabled) throw new Error('failed add must re-enable the submit button');
setValue(addUrlInput, 'https://retry.example/feed.xml');
await tick();
if (addDialog.querySelector('[role="alert"]')) throw new Error('editing the address should clear the previous error');
addSubscriptionMode = 'warn';
button('订阅', addDialog).click();
for (let i = 0; i < 5; i += 1) await tick();
if (container.querySelector('[role="dialog"][aria-label="添加订阅"]')) throw new Error('added subscription with a fetch error should close the dialog');
const addToast = container.querySelector('.qrs-toast');
if (!addToast?.classList.contains('is-error') || !addToast.textContent.includes('已添加，但首次获取失败')) throw new Error('added subscription with a fetch error must show an error toast');
addSubscriptionMode = 'success';
console.log('ADD DIALOG OK — invalid page error stays inline, failed first fetch is reported after saving');


// ---- My Favorites view and note split button -------------------------------
if (!sourceRow('我的收藏')) throw new Error('My Favorites row missing from the source tree');
const refreshCallsBeforeFavorites = apiArgs.filter((call) => call.name === 'refresh').length;
container.querySelector('.qrs-channel').click();
await tick();
if (!container.querySelector('.qrs-channel-picker')?.textContent.includes('我的收藏')) throw new Error('channel picker is missing My Favorites');
container.querySelector('.qrs-channel-close').click();
await tick();
sourceRow('我的收藏').click();
await tick(); await tick();
if (container.querySelector('.qrs-channel-label')?.textContent !== '我的收藏') throw new Error('selecting My Favorites did not update the channel title');
if (!apiArgs.some((call) => call.name === 'listEntries' && call.args[0]?.channel === 'favorites')) throw new Error('My Favorites did not request the smart channel');
if (container.querySelector('.qrs-filter-tabs') || container.querySelector('.qrs-topbar button[aria-label="刷新"]')) throw new Error('the favorites collection should hide tabs and refresh');
if (apiArgs.filter((call) => call.name === 'refresh').length !== refreshCallsBeforeFavorites) throw new Error('opening My Favorites must not trigger a refresh');
if (container.querySelectorAll('.qrs-entry').length !== 2) throw new Error('My Favorites should show favorites across sources after unsubscribe');
container.querySelector('.qrs-entry').click();
for (let i = 0; i < 4; i += 1) await tick();
if (!container.querySelector('.qrs-article')) throw new Error('could not open an article from My Favorites');
container.querySelector('.qrs-actions-primary button[aria-label="收藏"]').click();
for (let i = 0; i < 4; i += 1) await tick();
if (container.querySelectorAll('.qrs-entry').length !== 1) throw new Error('unfavoriting did not remove the row from My Favorites');
if (!container.querySelector('.qrs-article')) throw new Error('unfavoriting should not close the open article');
container.querySelector('.qrs-actions-primary button[aria-label="收藏"]').click();
for (let i = 0; i < 4; i += 1) await tick();
if (container.querySelectorAll('.qrs-entry').length !== 2) throw new Error('refavoriting did not restore the row');
console.log('FAVORITES UI OK — picker, source tree, smart channel, no tabs/refresh, unfavorite/refavorite list sync');

// Unconfigured targets open the notes settings instead of guessing a writer.
const mainNoteButton = () => container.querySelector('.qrs-actions-primary .qrs-note-main');
if (mainNoteButton()?.getAttribute('aria-label') !== '保存到笔记') throw new Error('note quick-save should ask for a target on first use');
mainNoteButton().click();
await tick();
const firstNoteMenu = container.querySelector('.qrs-note-menu');
if (!firstNoteMenu || !firstNoteMenu.textContent.includes('需配置')) throw new Error('first note-menu should mark unconfigured targets');
buttonHas('Markdown 文件夹', firstNoteMenu).click();
for (let i = 0; i < 5; i += 1) await tick();
const notesSettings = container.querySelector('.qrs-settings-page');
if (!notesSettings || !notesSettings.querySelector('section[aria-label="笔记设置"]')) throw new Error('choosing an unconfigured target did not open notes settings');
if (!notesSettings.querySelector('#qrs-note-folder') || !notesSettings.querySelector('#qrs-note-flomo')) throw new Error('note configuration inputs missing');
const folderInput = notesSettings.querySelector('input[aria-label="Markdown 笔记目录"]');
const flomoInput = notesSettings.querySelector('input[aria-label="flomo 写入地址"]');
setValue(folderInput, 'D:\\Notes\\RSS');
await tick();
button('检查目录', notesSettings).click();
await tick(); await tick();
if (!notesSettings.querySelector('.qrs-settings-footer [role="status"]')?.textContent.includes('目录可用')) throw new Error('folder check did not report the checked directory');
if (!apiArgs.some((call) => call.name === 'checkNoteFolder' && call.args[0]?.path === 'D:\\Notes\\RSS')) throw new Error('folder check did not use the configured absolute path');
setValue(flomoInput, 'https://flomoapp.com/iwh/user/token/');
await tick();
button('保存设置', notesSettings).click();
for (let i = 0; i < 4; i += 1) await tick();
if (!apiArgs.some((call) => call.name === 'updateNoteSettings' && call.args[0]?.patch?.markdownFolder === 'D:\\Notes\\RSS' && call.args[0]?.patch?.flomoUrl === 'https://flomoapp.com/iwh/user/token/')) throw new Error('notes settings were not saved together');
if (flomoInput.value !== '' || !flomoInput.placeholder.includes('已配置')) throw new Error('the saved webhook should become write-only in the form');
if (notesSettings.textContent.includes('token')) throw new Error('the webhook token must not remain visible after saving');
const configuredStates = [...notesSettings.querySelectorAll('.qrs-note-state')].map((node) => node.textContent.trim());
if (configuredStates.filter((state) => state === '已配置').length !== 2) throw new Error(`note statuses did not update: ${configuredStates.join('|')}`);
console.log('NOTE SETTINGS OK — guided setup, read-only folder check, write-only webhook, save');
notesSettings.querySelector('button[aria-label="关闭设置"]').click();
await tick(); await tick();

mainNoteButton().click();
await tick();
const configuredNoteMenu = container.querySelector('.qrs-note-menu');
if (!configuredNoteMenu || configuredNoteMenu.textContent.includes('需配置')) throw new Error('configured targets should not be marked as needing setup');
button('Markdown 文件夹', configuredNoteMenu).click();
for (let i = 0; i < 4; i += 1) await tick();
if (savedNoteCalls.length !== 1 || savedNoteCalls[0]?.target !== 'markdown-folder') throw new Error('choosing the folder target did not save immediately');
if (mainNoteButton().getAttribute('aria-label') !== '保存到 Markdown 文件夹' || localStorage.getItem('qrs.noteTarget.last') !== 'markdown-folder') throw new Error('the folder target was not remembered after saving');
if (!container.querySelector('.qrs-toast')?.textContent.includes('已保存到 Markdown 文件夹')) throw new Error('folder save confirmation missing');
if (container.querySelector('.qrs-note-menu')) throw new Error('choosing a target should close the menu');
noteAlreadyExists = true;
mainNoteButton().click();
for (let i = 0; i < 3; i += 1) await tick();
if (savedNoteCalls.length !== 2) throw new Error('the main note button did not use the remembered target');
if (!container.querySelector('.qrs-toast')?.textContent.includes('文件已存在，未覆盖')) throw new Error('existing note warning missing');
noteAlreadyExists = false;
container.querySelector('.qrs-note-arrow').click();
await tick();
const checkMenu = container.querySelector('.qrs-note-menu');
if (!checkMenu?.querySelector('.qrs-menu-check')) throw new Error('the remembered target is not marked in the menu');
button('flomo', checkMenu).click();
for (let i = 0; i < 4; i += 1) await tick();
if (savedNoteCalls.length !== 3 || savedNoteCalls[2]?.target !== 'flomo') throw new Error('choosing flomo did not save immediately');
if (mainNoteButton().getAttribute('aria-label') !== '发送到 flomo' || localStorage.getItem('qrs.noteTarget.last') !== 'flomo') throw new Error('the flomo target was not remembered after saving');
if (!container.querySelector('.qrs-toast')?.textContent.includes('已发送到 flomo')) throw new Error('flomo confirmation missing');
noteSaveShouldFail = true;
mainNoteButton().click();
for (let i = 0; i < 3; i += 1) await tick();
const failedNoteToast = container.querySelector('.qrs-toast');
if (!failedNoteToast?.classList.contains('is-error') || !failedNoteToast.textContent.includes('flomo 返回 HTTP 429')) throw new Error('failed note delivery was not reported');
if (savedNoteCalls.length !== 3 || mainNoteButton().getAttribute('aria-label') !== '发送到 flomo') throw new Error('a failed save must keep the previous target');
noteSaveShouldFail = false;
container.querySelector('.qrs-note-arrow').click();
await tick();
button('复制 Markdown', container.querySelector('.qrs-note-menu')).click();
for (let i = 0; i < 3; i += 1) await tick();
if (clipboardText !== '# 笔记标题\n\n当前版本正文') throw new Error(`clipboard Markdown wrong: ${clipboardText}`);
if (!apiArgs.some((call) => call.name === 'renderArticleNote' && call.args[0]?.key === 'feed:1' && call.args[0]?.version)) throw new Error('clipboard export did not render the article on the host');
if (savedNoteCalls.length !== 3 || mainNoteButton().getAttribute('aria-label') !== '发送到 flomo') throw new Error('copying must not change the remembered note target');
console.log('NOTE SPLIT BUTTON OK — first use, target memory, existing-file warning, direct save, failure, copy');

// Clearing a configured target invalidates the remembered choice and makes the main button ask again.
container.querySelector('.qrs-note-arrow').click();
await tick();
button('笔记设置…', container.querySelector('.qrs-note-menu')).click();
for (let i = 0; i < 5; i += 1) await tick();
const reopenedNotes = container.querySelector('.qrs-settings-page');
button('清除配置', reopenedNotes).click();
for (let i = 0; i < 3; i += 1) await tick();
if (noteSettingsState.flomo.configured) throw new Error('clearing flomo did not update the configuration');
if (!apiArgs.some((call) => call.name === 'updateNoteSettings' && call.args[0]?.patch?.flomoUrl === null)) throw new Error('clearing flomo did not send a null webhook');
reopenedNotes.querySelector('button[aria-label="关闭设置"]').click();
for (let i = 0; i < 4; i += 1) await tick();
if (mainNoteButton().getAttribute('aria-label') !== '保存到笔记') throw new Error('a cleared target should stop being the quick-save default');
const savesBeforeFallback = savedNoteCalls.length;
mainNoteButton().click();
await tick();
const fallbackMenu = container.querySelector('.qrs-note-menu');
if (!fallbackMenu || !fallbackMenu.textContent.includes('需配置')) throw new Error('main note button did not fall back to the target menu');
if (savedNoteCalls.length !== savesBeforeFallback) throw new Error('falling back to the menu must not save automatically');
await pressEscape();
if (container.querySelector('.qrs-note-menu')) throw new Error('Escape did not close the note menu');
console.log('NOTE TARGET FALLBACK OK — cleared target stops automatic quick-save and asks again');

// ---- silent background polling: visible panel picks up host-refreshed entries ----
{
  const originalSetInterval = globalThis.setInterval;
  let pollCallback = null;
  globalThis.setInterval = (fn, ms) => {
    if (ms === 5 * 60_000) { pollCallback = fn; return 999999; }
    return originalSetInterval(fn, ms);
  };
  const freshRoot = document.createElement('div');
  freshRoot.id = 'poll-root';
  document.body.appendChild(freshRoot);
  const clientRoot = ReactDOMClient.createRoot(freshRoot);
  try {
    clientRoot.render(React.createElement(registrations.main.component, registrations.main.props.inject()));
    for (let i = 0; i < 8; i += 1) await tick();
    if (typeof pollCallback !== 'function') throw new Error('background polling interval (5 minutes) was not registered');
    // A hidden tab must not trigger the reload.
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    const hiddenBefore = apiArgs.length;
    pollCallback();
    for (let i = 0; i < 4; i += 1) await tick();
    if (apiArgs.length !== hiddenBefore) throw new Error('background poll must stay idle while the panel is hidden');
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    const before = apiArgs.length;
    pollCallback();
    for (let i = 0; i < 6; i += 1) await tick();
    const after = apiArgs.slice(before).map((call) => call.name);
    if (!after.includes('listChannels') || !after.includes('listEntries')) throw new Error('background poll did not reload channels and entries');
    if (after.includes('refresh')) throw new Error('background poll must not call the manual refresh RPC');
  } finally {
    clientRoot.unmount();
    freshRoot.remove();
    globalThis.setInterval = originalSetInterval;
    delete document.visibilityState;
  }
}
console.log('CLIENT RENDER TESTS PASSED');
process.exit(0);
