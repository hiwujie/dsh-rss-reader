/** Note targets are personal settings separate from reading appearance. */
import { isAbsolute } from 'node:path';

export const NOTE_SETTINGS_DEFAULTS = Object.freeze({
  markdownFolder: '',
  flomoUrl: '',
});

export function currentNoteSettings(data) {
  const saved = data?.noteSettings;
  return { ...NOTE_SETTINGS_DEFAULTS, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) };
}

/** The flomo webhook URL is a credential: expose only whether it is configured. */
export function publicNoteSettings(settings) {
  return {
    markdownFolder: settings.markdownFolder || '',
    flomo: { configured: Boolean(settings.flomoUrl) },
  };
}

/** Validate the official flomo incoming webhook URL without returning it in errors. */
export function normalizeFlomoUrl(value) {
  if (value === null || value === '') return '';
  if (typeof value !== 'string') throw new Error('flomo 写入地址格式无效');
  const trimmed = value.trim();
  if (trimmed === '') return '';
  let url;
  try { url = new URL(trimmed); } catch { throw new Error('flomo 写入地址格式无效'); }
  if (url.protocol !== 'https:' || url.hostname !== 'flomoapp.com' || url.port || url.username || url.password || url.search || url.hash) {
    throw new Error('flomo 写入地址必须来自 flomo 官方 HTTPS 地址');
  }
  const match = /^\/iwh\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname);
  if (!match) throw new Error('flomo 写入地址格式无效');
  return `https://flomoapp.com/iwh/${match[1]}/${match[2]}/`;
}

/** Validate a settings patch. Directory existence/writability is checked by the host. */
export function validateNoteSettingsPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new Error('笔记设置必须是对象');
  const result = {};
  if (Object.hasOwn(patch, 'markdownFolder')) {
    if (typeof patch.markdownFolder !== 'string') throw new Error('Markdown 笔记目录必须是文本');
    const folder = patch.markdownFolder.trim();
    if (folder.length > 2048) throw new Error('Markdown 笔记目录过长');
    if (folder !== '' && !isAbsolute(folder)) throw new Error('请填写 DSH 主机上的绝对目录路径');
    result.markdownFolder = folder;
  }
  if (Object.hasOwn(patch, 'flomoUrl')) {
    result.flomoUrl = normalizeFlomoUrl(patch.flomoUrl);
  }
  return result;
}
