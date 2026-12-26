/**
 * Feed normalization: RSS 2.x, RSS 1.0 (RDF), and Atom 1.0 documents become a
 * common entry shape. IDs are stable within one feed URL: GUID / Atom id,
 * falling back to the link, then the title+date hash.
 */
import { createHash } from 'node:crypto';
import { attrOf, childrenOf, find, findAll, localName, parseXml, textOf } from './xml.js';
import { decodeHtmlEntities, firstImageUrl, htmlToText, sanitizeHtml } from './sanitize.js';

const MAX_BODY_CHARS = 100_000;
const MAX_ENTRIES_INSPECTED = 200;
const MAX_ENTRIES_KEPT = 50;
const MAX_BODY_BYTES_TOTAL = 1_000_000;
const MAX_TITLE_CHARS = 80;
const MAX_SUMMARY_CHARS = 180;
const EXTENSION_PREFIXES = new Set(['media', 'itunes']);
const FEED_LINK_TYPES = new Set([
  'application/rss+xml',
  'application/atom+xml',
  'application/rdf+xml',
]);

/**
 * Distinguish a normal web page from an XML feed. Content-Type alone is not
 * reliable: some publishers serve RSS as text/plain, while HTML can arrive as
 * application/xhtml+xml. Sniff the first tag, using the header as a fallback.
 */
export function isHtmlDocument(text, contentType = '') {
  const head = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .replace(/^(?:\s|<!--[\s\S]*?-->)*/, '')
    .slice(0, 512);
  if (/^<(?:!doctype\s+html|html|head|body)\b/i.test(head)) return true;
  if (!/\b(?:text\/html|application\/xhtml\+xml)\b/i.test(String(contentType ?? ''))) return false;
  return !/^(?:<\?xml\b|<!doctype\s+(?:rss|rdf|feed)\b|<(?:rss|feed|rdf:RDF)\b)/i.test(head);
}

/** Read quoted, single-quoted, or unquoted HTML attributes from one tag. */
function htmlAttributes(tag) {
  const attrs = {};
  for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
    attrs[match[1].toLowerCase()] = decodeHtmlEntities(match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/**
 * Follow the standard <link rel="alternate" type="application/rss+xml">
 * convention used by RSS/Atom auto-discovery. Returns the first safe HTTP(S)
 * feed URL resolved against the page, or undefined when the page declares
 * none. JSON Feed is intentionally unsupported because parseFeed cannot read it.
 */
export function discoverFeedUrl(html, pageUrl) {
  const page = safeHttpUrl(pageUrl, pageUrl);
  if (!page) return undefined;
  for (const match of String(html ?? '').matchAll(/<link\b[^>]*>/gi)) {
    const attrs = htmlAttributes(match[0]);
    const rels = (attrs.rel ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const type = (attrs.type ?? '').toLowerCase().split(';')[0].trim();
    if (!rels.includes('alternate') || !FEED_LINK_TYPES.has(type)) continue;
    const href = safeHttpUrl(attrs.href, page);
    if (!href) continue;
    const resolved = new URL(href);
    const current = new URL(page);
    resolved.hash = '';
    current.hash = '';
    if (resolved.href === current.href) continue;
    return resolved.href;
  }
  return undefined;
}

export function hashKey(...parts) {
  return createHash('sha256').update(parts.join('\u0000'), 'utf8').digest('hex').slice(0, 32);
}

function tagPrefix(tag) {
  const colon = tag.indexOf(':');
  return colon === -1 ? '' : tag.slice(0, colon).toLowerCase();
}

function serializeHtmlNode(node) {
  if (typeof node === 'string') return escapeHtml(node);
  const attrs = Object.entries(node.attrs ?? {})
    .map(([name, value]) => ` ${name}="${escapeHtml(value).replace(/"/g, '&quot;')}"`)
    .join('');
  return `<${node.tag}${attrs}>${node.children.map(serializeHtmlNode).join('')}</${node.tag}>`;
}

/**
 * Atom HTML sometimes embeds real XML child elements instead of escaping
 * them. textOf would flatten that subtree, so serialize it back for the
 * sanitizer. CDATA / escaped markup remain plain strings and keep their path.
 */
function markupOf(node) {
  return node.children.some((child) => typeof child !== 'string')
    ? node.children.map(serializeHtmlNode).join('')
    : textOf(node);
}

/** A core entry field must be a direct child, not a media/extension field or nested HTML. */
function coreChild(node, wanted) {
  return childrenOf(node, wanted).find((child) => !EXTENSION_PREFIXES.has(tagPrefix(child.tag)));
}

/** Pick the article URL from a normalized entry node. */
function linkOf(node, isAtom) {
  const links = childrenOf(node, 'link').filter((child) => !EXTENSION_PREFIXES.has(tagPrefix(child.tag)));
  if (isAtom) {
    for (const link of links) {
      const rel = attrOf(link, 'rel');
      const href = attrOf(link, 'href');
      if (href && (rel === undefined || rel === 'alternate')) return href;
    }
    return attrOf(links[0], 'href');
  }
  const link = links[0];
  const text = textOf(link).trim();
  if (text !== '') return text;
  return attrOf(link, 'href');
}

function contentOf(node, isAtom) {
  const encoded = coreChild(node, 'encoded'); // content:encoded
  if (encoded) return markupOf(encoded);
  const content = coreChild(node, 'content');
  if (content) {
    if (isAtom) {
      const type = attrOf(content, 'type') ?? 'text';
      const body = textOf(content);
      return type.includes('html') || type.includes('xhtml') ? markupOf(content) : `<p>${escapeHtml(body)}</p>`;
    }
    return markupOf(content);
  }
  const description = coreChild(node, 'description') ?? coreChild(node, 'summary');
  return description ? textOf(description) : '';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Plain-text list excerpt: strip tags, collapse whitespace, cap the length. */
export function excerptOf(html, limit = 180) {
  const text = String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text;
}

function normalizedText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function cappedText(text, limit = MAX_SUMMARY_CHARS) {
  const chars = Array.from(text);
  if (chars.length <= limit) return text;
  return `${chars.slice(0, limit).join('').trimEnd()}…`;
}

function splitTitleLine(line) {
  const chars = Array.from(line);
  if (chars.length <= MAX_TITLE_CHARS) return { title: line, rest: '' };
  const head = chars.slice(0, MAX_TITLE_CHARS).join('');
  const lastSpace = head.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(MAX_TITLE_CHARS * 0.6) ? lastSpace : MAX_TITLE_CHARS;
  return {
    title: `${chars.slice(0, cut).join('').trimEnd()}…`,
    rest: chars.slice(cut).join('').trim(),
  };
}

function imageAltOf(html) {
  for (const match of html.matchAll(/<img\b[^>]*\balt="([^"]*)"/gi)) {
    const alt = normalizedText(decodeHtmlEntities(match[1]));
    if (alt) return alt;
  }
  return '';
}

/**
 * Some feeds (Mastodon account feeds, for example) publish body text without
 * an item title. Derive a readable one without changing the stored body.
 */
function titleFromContent(html, mediaTitle, hasImage) {
  const lines = htmlToText(html, 10_000)
    .split('\n')
    .map(normalizedText)
    .filter(Boolean);
  if (lines.length > 0) {
    const first = splitTitleLine(lines[0]);
    const rest = normalizedText([first.rest, ...lines.slice(1)].filter(Boolean).join(' '));
    return { title: first.title, summary: rest ? cappedText(rest) : '' };
  }
  const fallback = normalizedText(mediaTitle) || imageAltOf(html);
  if (fallback) return { title: splitTitleLine(fallback).title, summary: '' };
  return { title: hasImage ? '图片动态' : '无标题动态', summary: '' };
}

/** Backfill entries cached before untitled posts gained a generated title. */
export function ensureEntryTitle(entry) {
  if (entry.title && entry.title !== '(untitled)') return entry;
  const generated = titleFromContent(entry.html ?? '', '', Boolean(entry.image || /<img\b/i.test(entry.html ?? '')));
  return { ...entry, title: generated.title, summary: generated.summary };
}

function mediaAssetOf(node) {
  const asset = {};
  for (const name of ['thumbnail', 'content']) {
    for (const media of findAll(node, name)) {
      const url = attrOf(media, 'url');
      const medium = attrOf(media, 'medium');
      const type = attrOf(media, 'type') ?? '';
      if (url && !asset.image && (medium === 'image' || type.startsWith('image/') || name === 'thumbnail')) asset.image = url;
      if (url && !asset.audio && (medium === 'audio' || type.startsWith('audio/'))) asset.audio = url;
    }
  }
  for (const enclosure of childrenOf(node, 'enclosure')) {
    const url = attrOf(enclosure, 'url');
    const type = attrOf(enclosure, 'type') ?? '';
    if (url && !asset.audio && type.startsWith('audio/')) asset.audio = url;
    if (url && !asset.image && type.startsWith('image/')) asset.image = url;
  }
  return asset;
}

function dateOf(node, isAtom) {
  const raw = textOf(isAtom ? find(node, 'updated') ?? find(node, 'published') : find(node, 'pubdate') ?? find(node, 'date'));
  const parsed = raw ? new Date(raw) : undefined;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : undefined;
}

function authorOf(node) {
  const atom = find(node, 'author');
  if (atom) {
    const name = find(atom, 'name');
    if (name) return textOf(name).trim();
  }
  return textOf(find(node, 'creator')).trim() || undefined; // dc:creator
}

function normalizeItem(node, isAtom, feedUrl) {
  const explicitTitle = textOf(coreChild(node, 'title')).trim();
  const link = linkOf(node, isAtom);
  const rawHtml = contentOf(node, isAtom);
  const asset = mediaAssetOf(node);
  const html = sanitizeHtml(rawHtml, { baseUrl: link, maxLength: MAX_BODY_CHARS });
  const mediaTitle = textOf(findAll(node, 'title').find((child) => tagPrefix(child.tag) === 'media'));
  const generated = explicitTitle ? undefined : titleFromContent(html, mediaTitle, Boolean(asset.image || /<img\b/i.test(html)));
  const title = explicitTitle || generated?.title || '';
  if (title === '' && !link) return undefined;
  const id = textOf(isAtom ? find(node, 'id') : find(node, 'guid')).trim() || link || `${title}|${dateOf(node, isAtom) ?? ''}`;
  const key = `feed:${hashKey(feedUrl, id)}`;
  return {
    key,
    id,
    title: title || '无标题动态',
    titleZh: undefined,
    author: authorOf(node),
    publishedAt: dateOf(node, isAtom),
    url: link,
    image: asset.image ?? firstImageUrl(html, link),
    audio: asset.audio,
    summary: generated ? generated.summary : excerptOf(html),
    html,
    truncated: rawHtml.length > MAX_BODY_CHARS,
  };
}

/**
 * Parse one feed document into entries plus the feed's own metadata.
 * @param {string} xmlText - raw feed XML (≤ 5 MB, DTD-free).
 * @param {string} feedUrl - subscription URL, part of the stable entry id.
 * @returns {{title: string, link?: string, siteUrl?: string, iconUrl?: string, description?: string, entries: object[]}}
 */
export function parseFeed(xmlText, feedUrl) {
  const root = parseXml(xmlText);
  const rss = find(root, 'rss') ?? root;
  const channel = find(rss, 'channel') ?? find(root, 'channel');
  const atomFeed = find(root, 'feed');
  const rdf = find(root, 'rdf');

  let title = '';
  let link;
  let description;
  let items;

  if (channel) {
    title = textOf(find(channel, 'title')).trim();
    link = linkOf(channel, false);
    description = textOf(find(channel, 'description')).trim() || undefined;
    items = findAll(channel, 'item');
    // RSS 1.0 RDF keeps <item> as a sibling of <channel>.
    if (items.length === 0 && rdf) items = findAll(rdf, 'item');
  } else if (atomFeed) {
    title = textOf(find(atomFeed, 'title')).trim();
    link = linkOf(atomFeed, true);
    const subtitle = find(atomFeed, 'subtitle');
    description = subtitle ? textOf(subtitle).trim() || undefined : undefined;
    items = findAll(atomFeed, 'entry');
  } else {
    throw new Error('dsh-rss-reader: feed contains no channel/entry records');
  }

  const entries = [];
  let totalBytes = 0;
  for (const item of items.slice(0, MAX_ENTRIES_INSPECTED)) {
    const entry = normalizeItem(item, Boolean(atomFeed), feedUrl);
    if (!entry) continue;
    totalBytes += entry.html.length;
    if (totalBytes > MAX_BODY_BYTES_TOTAL) break;
    entries.push(entry);
    if (entries.length >= MAX_ENTRIES_KEPT) break;
  }
  const siteUrl = safeHttpUrl(link, feedUrl);
  // Prefer an icon the publisher declares. Do not probe the site or a
  // third-party favicon service: missing icons use the reader's own fallback.
  let declaredIcon;
  if (atomFeed) {
    const icon = find(atomFeed, 'icon') ?? find(atomFeed, 'logo');
    if (icon) declaredIcon = textOf(icon).trim();
  } else if (channel) {
    const image = find(channel, 'image');
    if (image) {
      const urlNode = find(image, 'url');
      declaredIcon = (urlNode ? textOf(urlNode) : attrOf(image, 'href') ?? '').trim();
    }
  }
  const iconUrl = declaredIcon ? safeHttpUrl(declaredIcon, siteUrl ?? feedUrl) : undefined;
  return {
    title: title || feedUrl,
    link,
    ...(siteUrl ? { siteUrl } : {}),
    ...(iconUrl ? { iconUrl } : {}),
    description,
    entries,
  };
}

/** Resolve an optional publisher URL without allowing credentials or non-HTTP schemes. */
function safeHttpUrl(value, base) {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  try {
    const url = new URL(value.trim(), base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined;
    url.hash = '';
    return url.href;
  } catch {
    return undefined;
  }
}

/**
 * Parse an OPML 2.0 outline into subscription stubs.
 * Nested group outlines become path names (`Tech / AI`).
 * @param {string} xmlText - OPML document.
 * @returns {{name?: string, group?: string, url: string}[]}
 */
export function parseOpml(xmlText) {
  const root = parseXml(xmlText);
  const body = find(root, 'body');
  const out = [];
  const visit = (node, group) => {
    for (const child of childrenOf(node, 'outline')) {
      const url = attrOf(child, 'xmlurl');
      const text = attrOf(child, 'text') ?? attrOf(child, 'title');
      if (url) {
        out.push({ url, name: text?.trim() || undefined, group: group?.trim() || undefined });
      } else if (text) {
        visit(child, group ? `${group} / ${text.trim()}` : text.trim());
      }
    }
  };
  visit(body ?? root, undefined);
  const seen = new Set();
  return out.filter((item) => {
    const normalized = item.url.replace(/\/+$/, '');
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return /^https?:\/\//i.test(item.url);
  });
}

/** Render current subscriptions into an OPML 2.0 document. */
export function buildOpml(subscriptions) {
  const escape = (value) => value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head><title>dsh-rss-reader subscriptions</title></head>',
    '  <body>',
  ];
  const groups = new Map();
  for (const sub of subscriptions) {
    const key = sub.group ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(sub);
  }
  for (const [group, subs] of groups) {
    if (group !== '') lines.push(`    <outline text="${escape(group)}">`);
    for (const sub of subs) {
      const indent = group !== '' ? '      ' : '    ';
      const name = sub.name ?? sub.url;
      lines.push(`${indent}<outline type="rss" text="${escape(name)}" title="${escape(name)}" xmlUrl="${escape(sub.url)}"/>`);
    }
    if (group !== '') lines.push('    </outline>');
  }
  lines.push('  </body>', '</opml>');
  return lines.join('\n');
}

export const FEED_LIMITS = {
  maxSubscriptions: 100,
  maxEntriesKept: MAX_ENTRIES_KEPT,
  maxBodyChars: MAX_BODY_CHARS,
  localName,
};
