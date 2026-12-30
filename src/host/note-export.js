/** Pure rendering rules shared by the clipboard, folder and flomo note targets. */
import { createHash } from 'node:crypto';

export const FLOMO_MAX_BYTES = 64_000;
export const FLOMO_EXCERPT_CHARS = 300;

const RESERVED_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function oneLine(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function yamlString(value) {
  return JSON.stringify(String(value ?? ''));
}

/** A readable, cross-platform file-name fragment that cannot escape its folder. */
export function sanitizeFilenamePart(value, maxChars = 60) {
  let text = String(value ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '');
  text = [...text].slice(0, maxChars).join('').replace(/[. ]+$/g, '');
  if (text === '') text = '未命名';
  if (RESERVED_NAME.test(text)) text = `_${text}`;
  return text;
}

function noteDate(publishedAt) {
  const time = Date.parse(publishedAt ?? '');
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : '无日期';
}

function noteHash(article) {
  const source = String(article?.key || article?.url || article?.title || 'untitled');
  return createHash('sha256').update(source).digest('hex').slice(0, 8);
}

/** Stable for the same article and title, so a repeated save can detect its file. */
export function articleNoteFilename(article, title = article?.title) {
  return `${noteDate(article?.publishedAt)}-${sanitizeFilenamePart(title)}-${noteHash(article)}.md`;
}

export function noteSourceLine(article) {
  const parts = [];
  if (article?.channelName) parts.push(`来源：${oneLine(article.channelName)}`);
  if (article?.author) parts.push(`作者：${oneLine(article.author)}`);
  if (article?.url) parts.push(`原文：<${String(article.url).trim()}>`);
  return parts.length ? `> ${parts.join(' · ')}` : '';
}

function bodyFor(article, markdown, bodyAvailable) {
  const body = String(markdown ?? '').trim();
  if (body && bodyAvailable !== false) return body;
  const summary = String(markdown ?? '').trim() || oneLine(article?.summary);
  const notice = '> 正文未缓存，以下为摘要。';
  return summary ? `${notice}\n\n${summary}` : `${notice}\n\n请打开原文查看。`;
}

/** Markdown for the clipboard: no front matter, useful in any Markdown editor. */
export function buildClipboardNote({ article, title, markdown, bodyAvailable }) {
  const parts = [`# ${oneLine(title) || '未命名'}`];
  const source = noteSourceLine(article);
  if (source) parts.push(source);
  parts.push(bodyFor(article, markdown, bodyAvailable));
  return `${parts.join('\n\n')}\n`;
}

/** A complete Markdown file with YAML front matter for Obsidian-style vaults. */
export function buildNoteFile({ article, title, markdown, bodyAvailable, version = 'original', savedAt = Date.now() }) {
  const noteTitle = oneLine(title) || '未命名';
  const frontMatter = [
    '---',
    `title: ${yamlString(noteTitle)}`,
    `source: ${yamlString(article?.channelName ?? '')}`,
    `author: ${yamlString(article?.author ?? '')}`,
    `url: ${yamlString(article?.url ?? '')}`,
    `published: ${yamlString(article?.publishedAt ?? '')}`,
    `saved: ${yamlString(new Date(savedAt).toISOString())}`,
    `rss_key: ${yamlString(article?.key ?? '')}`,
    `reading_version: ${yamlString(version)}`,
    '---',
  ];
  const parts = [frontMatter.join('\n'), `# ${noteTitle}`];
  const source = noteSourceLine(article);
  if (source) parts.push(source);
  parts.push(bodyFor(article, markdown, bodyAvailable));
  return `${parts.join('\n\n')}\n`;
}

/** Cut a string on a code-point boundary so UTF-8 output stays under a byte cap. */
export function truncateUtf8(text, maxBytes) {
  const encoder = new TextEncoder();
  const value = String(text ?? '');
  if (encoder.encode(value).length <= maxBytes) return value;
  const ellipsis = '…';
  const reserve = encoder.encode(ellipsis).length;
  let out = '';
  let used = 0;
  for (const char of value) {
    const size = encoder.encode(char).length;
    if (used + size + reserve > maxBytes) break;
    out += char;
    used += size;
  }
  return `${out}${ellipsis}`;
}

/** Short Markdown memo for flomo: title, provenance, link and a version excerpt. */
export function buildFlomoContent({ article, title, text }) {
  const excerpt = [...oneLine(text)].slice(0, FLOMO_EXCERPT_CHARS).join('');
  const parts = [`**${oneLine(title) || '未命名'}**`];
  const provenance = [];
  if (article?.channelName) provenance.push(`来源：${oneLine(article.channelName)}`);
  if (article?.author) provenance.push(`作者：${oneLine(article.author)}`);
  if (provenance.length) parts.push(provenance.join(' · '));
  if (article?.url) parts.push(`[原文](${String(article.url).trim()})`);
  if (excerpt) parts.push(`${excerpt}${[...oneLine(text)].length > FLOMO_EXCERPT_CHARS ? '…' : ''}`);
  return truncateUtf8(parts.join('\n\n'), FLOMO_MAX_BYTES);
}
