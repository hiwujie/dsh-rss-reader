/**
 * Durable plugin data: a metadata document plus a lazily loaded body file
 * under the harness home's storages directory, both written atomically with a
 * short debounce. Read state, favorites, AI-generated versions, and the
 * recent-article cache live in the metadata document; article bodies live in
 * `bodies.json` and are only read once an article is actually opened.
 */
import { access, copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths';
import { BodyStore } from './body-store.js';

const MAX_ARTICLE_BODIES = 300;
const MAX_READ_IDS = 5_000;

export const STORAGE_NAME = 'dsh-rss-reader';
const LEGACY_STORAGE_NAME = 'qiaomu-rss';

export function dataDir() {
  return join(resolveDshHome(), 'storages', STORAGE_NAME);
}

export function dataFilePath() {
  return join(dataDir(), 'data.json');
}

function defaults() {
  return {
    version: 2,
    settings: {
      aiAssist: true,
      showImages: true,
    },
    subscriptions: [],
    articles: {},
    favorites: {},
    read: {},
    ai: {},
    recent: [],
    annotations: [],
    companionContexts: {},
    noteSettings: { markdownFolder: '', flomoUrl: '' },
  };
}

/**
 * Drop settings, cached entries and versions that belonged to the removed
 * upstream services. Personal subscriptions, read state, favorites and
 * locally generated versions are kept.
 */
export function pruneLegacyServiceData(data) {
  if (data.settings) delete data.settings.origin;
  for (const field of ['qiaomuSources', 'qiaomuStream', 'qiaomuChannels', 'podcastEntries', 'collection']) delete data[field];
  const removedKey = (key) => typeof key === 'string' && (key.startsWith('qiaomu:') || key.startsWith('podscribe:') || key.startsWith('collection:'));
  for (const field of ['articles', 'favorites', 'read', 'ai']) {
    if (data[field] && typeof data[field] === 'object') {
      for (const key of Object.keys(data[field])) if (removedKey(key)) delete data[field][key];
    }
  }
  if (Array.isArray(data.recent)) data.recent = data.recent.filter((key) => !removedKey(key));
  if (Array.isArray(data.annotations)) data.annotations = data.annotations.filter((item) => !removedKey(item?.key));
  return data;
}

export class RssStore {
  constructor(logger) {
    this.logger = logger;
    this.path = dataFilePath();
    this.bodies = new BodyStore(join(dirname(this.path), 'bodies.json'), MAX_ARTICLE_BODIES);
    this.inlineBodies = [];
    this.data = defaults();
    this.saveTimer = undefined;
    this.saving = Promise.resolve();
  }

  /** Copy a legacy storage directory once; the old files are never removed. */
  async migrateLegacyStorage() {
    try {
      await access(this.path);
      return;
    } catch (error) {
      if (error?.code !== 'ENOENT') return;
    }
    const legacyDir = join(dirname(dirname(this.path)), LEGACY_STORAGE_NAME);
    const legacyDataPath = join(legacyDir, 'data.json');
    try {
      await access(legacyDataPath);
    } catch {
      return;
    }
    try {
      await mkdir(dirname(this.path), { recursive: true });
      await copyFile(legacyDataPath, this.path);
      try {
        await copyFile(join(legacyDir, 'bodies.json'), join(dirname(this.path), 'bodies.json'));
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error;
      }
      this.logger?.info?.('dsh-rss-reader: copied legacy reader data into the new storage directory');
    } catch (error) {
      this.logger?.warn?.('dsh-rss-reader: legacy data migration failed: %s', String(error));
    }
  }

  async load() {
    await this.migrateLegacyStorage();
    try {
      const raw = await readFile(this.path, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = { ...defaults(), ...parsed };
      this.data.settings = { ...defaults().settings, ...(parsed.settings ?? {}) };
      pruneLegacyServiceData(this.data);
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        throw new Error('dsh-rss-reader: cannot read saved data; refusing to overwrite it', { cause: error });
      }
      this.data = defaults();
    }
    // A pre-body-store document carries inline bodies; migrate them on the
    // first body read, keeping `data.json` as the rollback copy.
    this.inlineBodies = Object.entries(this.data.articles)
      .filter(([, article]) => typeof article?.html === 'string' && article.html !== '')
      .map(([key, article]) => [key, article.html]);
  }

  /** Load bodies (migrating a legacy document on first use). and return the map. */
  async loadBodies() {
    if (this.inlineBodies.length > 0) {
      const pending = this.inlineBodies;
      this.inlineBodies = [];
      await this.bodies.load();
      this.bodies.adopt(pending);
      const rollback = `${this.path}.bak`;
      await mkdir(dirname(this.path), { recursive: true });
      await writeFile(rollback, JSON.stringify(this.data), { encoding: 'utf8', mode: 0o600 });
      for (const [key] of pending) {
        if (this.data.articles[key]) delete this.data.articles[key].html;
      }
      this.touch();
      this.bodies.touch();
      return this.bodies.bodies;
    }
    return this.bodies.load();
  }

  /** Schedule a debounced atomic save (500 ms). */
  touch() {
    if (this.saveTimer !== undefined) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      void this.flush().catch(() => {});
    }, 500);
  }

  /** Write the document through a temp file + rename, serialized. */
  async flush() {
    this.saving = this.saving.catch(() => {}).then(async () => {
      try {
        await mkdir(dirname(this.path), { recursive: true });
        const temp = `${this.path}.${process.pid}.tmp`;
        await writeFile(temp, JSON.stringify(this.data), { encoding: 'utf8', mode: 0o600 });
        await rename(temp, this.path);
      } catch (error) {
        this.logger?.warn?.('dsh-rss-reader: failed to save data: %s', String(error));
        throw error;
      }
    });
    return this.saving;
  }

  async dispose() {
    if (this.saveTimer !== undefined) {
      clearTimeout(this.saveTimer);
      this.saveTimer = undefined;
    }
    await this.flush();
    await this.bodies.dispose();
  }

  // ---- read / favorites -------------------------------------------------

  markRead(keys, read) {
    for (const key of keys) {
      if (read) this.data.read[key] = Date.now();
      else delete this.data.read[key];
    }
    this.trimRead();
    this.touch();
  }

  trimRead() {
    const keys = Object.keys(this.data.read);
    if (keys.length <= MAX_READ_IDS) return;
    keys.sort((a, b) => this.data.read[a] - this.data.read[b]);
    for (const key of keys.slice(0, keys.length - MAX_READ_IDS)) delete this.data.read[key];
  }

  setFavorite(key, favorite, article) {
    if (favorite) {
      const existing = this.data.favorites[key];
      const savedAt = typeof existing?.savedAt === 'number' ? existing.savedAt : Date.now();
      this.data.favorites[key] = { savedAt };
      if (article?.key === key) this.rememberFavorite(article);
    } else delete this.data.favorites[key];
    this.touch();
  }

  /**
   * Keep the article snapshot a favorite needs to outlive its subscription,
   * reusing the pinned article cache and body store. This is deliberately not
   * putArticle: favoriting must not look like opening the article in recent.
   */
  rememberFavorite(article) {
    if (!article || typeof article.key !== 'string' || !this.data.favorites[article.key]) return;
    const { html, ...metadata } = article;
    const existing = this.data.articles[article.key];
    this.data.articles[article.key] = { ...(existing ?? {}), ...metadata, fetchedAt: existing?.fetchedAt ?? Date.now() };
    if (typeof html === 'string' && html !== '') this.bodies.set(article.key, html);
    this.trimArticles();
    this.touch();
    this.bodies.touch();
  }

  isFavorite(key) {
    return this.data.favorites[key] !== undefined;
  }

  // ---- article cache ----------------------------------------------------

  putArticle(article) {
    const existing = this.data.articles[article.key];
    const { html, ...metadata } = article;
    this.data.articles[article.key] = { ...metadata, fetchedAt: Date.now() };
    if (html !== undefined) this.bodies.set(article.key, html);
    const recentIndex = this.data.recent.indexOf(article.key);
    if (recentIndex !== -1) this.data.recent.splice(recentIndex, 1);
    this.data.recent.push(article.key);
    this.trimArticles();
    this.touch();
    this.bodies.touch();
    return existing;
  }

  /** One article with its body merged back in; bodies load on first use. */
  async getArticle(key) {
    const metadata = this.data.articles[key];
    if (!metadata) return undefined;
    const body = (await this.loadBodies()).get(key);
    return body === undefined ? { ...metadata } : { ...metadata, html: body };
  }

  /**
   * Keep an already-opened article in step with a refreshed feed entry.
   * Read/favorite state and the recent-reading order live elsewhere and stay
   * untouched, so a refresh never looks like a new open.
   */
  async refreshCachedArticle(entry) {
    const existing = this.data.articles[entry.key];
    if (!existing) return false;
    let changed = false;
    let bodyChanged = false;
    if ('channelKey' in existing && existing.channelKey === existing.channelName && entry.channelName !== undefined) {
      existing.channelKey = entry.channelName;
    }
    for (const field of ['id', 'title', 'author', 'publishedAt', 'url', 'image', 'audio', 'videoUrl', 'summary', 'truncated', 'channelName']) {
      const value = entry[field];
      if (value === undefined) {
        if (field in existing) {
          delete existing[field];
          changed = true;
        }
      } else if (existing[field] !== value) {
        existing[field] = value;
        changed = true;
      }
    }
    if (typeof entry.html === 'string') {
      await this.bodies.load();
      if (this.bodies.bodies.get(entry.key) !== entry.html) {
        this.bodies.set(entry.key, entry.html);
        changed = true;
        bodyChanged = true;
      }
    }
    if (changed) this.touch();
    if (bodyChanged) this.bodies.touch();
    return changed;
  }

  trimArticles() {
    const pinned = new Set([...Object.keys(this.data.favorites), ...this.data.recent.slice(-40), ...(this.data.annotations ?? []).filter(n => !n.deletedAt).map(n => n.key)]);
    const keys = Object.keys(this.data.articles);
    if (keys.length <= MAX_ARTICLE_BODIES) return;
    const byFetch = keys.sort((a, b) => (this.data.articles[b].fetchedAt ?? 0) - (this.data.articles[a].fetchedAt ?? 0));
    for (const key of byFetch.slice(MAX_ARTICLE_BODIES)) {
      if (pinned.has(key)) continue;
      delete this.data.articles[key];
    }
    this.data.recent = this.data.recent.filter((key) => this.data.articles[key] !== undefined || pinned.has(key));
    this.bodies.prune(new Set(Object.keys(this.data.articles)), pinned);
    this.touch();
  }

  // ---- AI versions ------------------------------------------------------

  putAiVersion(key, kind, version) {
    const record = this.data.ai[key] ?? {};
    record[kind] = version;
    this.data.ai[key] = record;
    this.touch();
  }

  getAiVersion(key, kind) {
    return this.data.ai[key]?.[kind];
  }

  // ---- subscription entry migration ------------------------------------

  /**
   * Carry per-entry user state from an old set of feed entries to a freshly
   * parsed set, matching by entry id first and link second. State for entries
   * that do not match is dropped, along with their cached article metadata
   * and bodies. The new entries keep their canonical keys (derived from the
   * new feed URL), so later refreshes recognize the same entries.
   */
  async migrateSubscriptionEntries(oldEntries, newEntries) {
    await this.loadBodies();

    const byId = new Map();
    const byUrl = new Map();
    for (const entry of newEntries ?? []) {
      if (entry.id && !byId.has(entry.id)) byId.set(entry.id, entry.key);
      if (entry.url && !byUrl.has(entry.url)) byUrl.set(entry.url, entry.key);
    }
    const oldKeys = new Set();
    const mapping = new Map();
    const usedNew = new Set();
    for (const entry of oldEntries ?? []) {
      if (!entry?.key) continue;
      oldKeys.add(entry.key);
      const target = (entry.id ? byId.get(entry.id) : undefined) ?? (entry.url ? byUrl.get(entry.url) : undefined);
      if (target && target !== entry.key && !usedNew.has(target)) {
        mapping.set(entry.key, target);
        usedNew.add(target);
      }
    }
    if (oldKeys.size === 0) return 0;

    // Carry read timestamps, favorites and AI-generated versions. If the
    // target key already has a record, keep it instead of overwriting.
    for (const field of ['read', 'favorites', 'ai']) {
      const bucket = this.data[field] ??= {};
      for (const [oldKey, newKey] of mapping) {
        if (!(oldKey in bucket)) continue;
        if (!(newKey in bucket)) bucket[newKey] = bucket[oldKey];
        delete bucket[oldKey];
      }
      for (const oldKey of oldKeys) {
        if (!mapping.has(oldKey)) delete bucket[oldKey];
      }
    }

    if (Array.isArray(this.data.annotations)) {
      const next = [];
      for (const item of this.data.annotations) {
        if (item && typeof item.key === 'string' && oldKeys.has(item.key)) {
          const newKey = mapping.get(item.key);
          if (newKey) next.push(item.key === newKey ? item : { ...item, key: newKey });
        } else {
          next.push(item);
        }
      }
      this.data.annotations = next;
    }

    if (Array.isArray(this.data.recent)) {
      const seen = new Set();
      const next = [];
      for (const key of this.data.recent) {
        const mapped = mapping.get(key) ?? (oldKeys.has(key) ? undefined : key);
        if (!mapped || seen.has(mapped)) continue;
        seen.add(mapped);
        next.push(mapped);
      }
      this.data.recent = next;
    }

    if (this.data.companionContexts && typeof this.data.companionContexts === 'object') {
      for (const [sessionId, context] of Object.entries(this.data.companionContexts)) {
        if (!context || typeof context !== 'object' || typeof context.key !== 'string' || !oldKeys.has(context.key)) continue;
        const newKey = mapping.get(context.key);
        if (newKey) context.key = newKey;
        else delete this.data.companionContexts[sessionId];
      }
    }

    // Cached article metadata/bodies are rebuilt from the new entries on the
    // next open; the old copies would otherwise be unreachable. Favorites are
    // the exception: pin the replacement entry now so the saved article keeps
    // a snapshot even if the subscription is removed before it is opened.
    for (const oldKey of oldKeys) delete this.data.articles[oldKey];
    this.bodies.delete([...oldKeys]);
    const newByKey = new Map((newEntries ?? []).map((entry) => [entry?.key, entry]));
    for (const [oldKey, newKey] of mapping) {
      if (!this.data.favorites[newKey]) continue;
      const replacement = newByKey.get(newKey);
      if (replacement) this.rememberFavorite(replacement);
    }
    this.touch();
    this.bodies.touch();
    return mapping.size;
  }

  // ---- subscriptions ----------------------------------------------------

  addSubscription(sub) {
    this.data.subscriptions.push(sub);
    this.touch();
  }

  removeSubscription(id) {
    const before = this.data.subscriptions.length;
    this.data.subscriptions = this.data.subscriptions.filter((sub) => sub.id !== id);
    this.touch();
    return this.data.subscriptions.length !== before;
  }

  findSubscriptionByUrl(url) {
    const normalized = url.replace(/\/+$/, '');
    return this.data.subscriptions.find((sub) => sub.url.replace(/\/+$/, '') === normalized);
  }

  subscriptionById(id) {
    return this.data.subscriptions.find((sub) => sub.id === id);
  }

  /** Find a personal-feed entry by its article key across all subscriptions. */
  findFeedEntry(key) {
    for (const sub of this.data.subscriptions) {
      const hit = (sub.entries ?? []).find((entry) => entry.key === key);
      if (hit) return hit;
    }
    return undefined;
  }

  async reset() {
    this.data = defaults();
    this.inlineBodies = [];
    await this.bodies.destroy();
    await this.flush();
  }
}

/** Remove the data files entirely (used by the reset-to-factory tool path). */
export async function deleteDataFile() {
  await rm(dataFilePath(), { force: true });
  await rm(join(dirname(dataFilePath()), 'bodies.json'), { force: true });
}

export { defaults as defaultData, MAX_ARTICLE_BODIES };
