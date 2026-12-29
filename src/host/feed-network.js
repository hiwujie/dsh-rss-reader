/**
 * Per-plugin outbound routing for subscription traffic. DSH installs a
 * process-wide dispatcher from its launch environment; these helpers let RSS
 * choose that policy, direct connections, one explicit HTTP proxy, or the
 * current user's Windows Internet proxy settings without mutating process.env
 * or the global dispatcher used by the rest of DSH.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SYSTEM_PROXY_TTL_MS = 15_000;
let systemProxyCache;

const NO_PROXY_UNSUPPORTED = 'Windows 自动代理脚本（PAC）暂不支持，请在系统中关闭自动配置，或选择自定义 HTTP 代理';

const FEED_BASELINE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  'sec-ch-ua': '"Chromium";v="143", "Google Chrome";v="143", "Not A(Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
};
const FORBIDDEN_FEED_HEADERS = new Set(['host', 'content-length', 'connection', 'transfer-encoding', 'upgrade']);

/**
 * Validate optional per-subscription headers ("Name: value" per line) and
 * return a normalized text form for storage. Empty input clears the headers.
 */
export function normalizeRequestHeaders(input) {
  if (input === undefined || input === null) return '';
  if (typeof input !== 'string') throw new Error('自定义请求头必须是文本');
  const text = input.replace(/\r\n?/g, '\n').trim();
  if (text.length > 16 * 1024) throw new Error('自定义请求头过长');
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon <= 0) throw new Error('请求头格式应为每行一个 Name: value');
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) throw new Error(`无效的请求头名称：${name}`);
    if (value === '' || /[\r\n]/.test(value)) throw new Error(`无效的请求头值：${name}`);
    if (FORBIDDEN_FEED_HEADERS.has(name.toLowerCase())) throw new Error(`不允许设置请求头：${name}`);
  }
  return lines.join('\n');
}

/**
 * Build the outgoing header object. Without custom headers the caller keeps
 * its existing behavior; once a source needs custom headers (a Cookie for a
 * DataDome-protected feed, for example) start from a browser navigation
 * baseline and let the custom lines override it case-insensitively.
 */
export function feedRequestHeaders(custom) {
  const text = normalizeRequestHeaders(custom);
  if (text === '') return undefined;
  const headers = { ...FEED_BASELINE_HEADERS };
  for (const line of text.split('\n')) {
    const colon = line.indexOf(':');
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === name.toLowerCase()) delete headers[key];
    }
    headers[name] = value;
  }
  return headers;
}

/** Normalize one Windows proxy value. Returns undefined for a deliberately unsupported SOCKS value. */
function normalizeWindowsProxy(value) {
  let text = String(value ?? '').trim();
  if (!text) return undefined;
  if (/^socks/i.test(text)) return undefined;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `http://${text}`;
  let url;
  try { url = new URL(text); } catch { throw new Error('Windows 系统代理地址格式无效'); }
  if (!['http:', 'https:'].includes(url.protocol)) {
    if (url.protocol.startsWith('socks')) return undefined;
    throw new Error(`Windows 系统代理协议 ${url.protocol} 暂不支持`);
  }
  if (url.username || url.password) throw new Error('Windows 系统代理地址包含凭据，请改用自定义代理或系统凭据配置');
  if (url.pathname !== '/' || url.search || url.hash) throw new Error('Windows 系统代理地址格式无效');
  return url.href.replace(/\/$/, '');
}

/** Convert WinINET ProxyOverride entries into the host/domain patterns understood by DSH. */
export function windowsNoProxy(override) {
  const out = [];
  for (const raw of String(override ?? '').split(';')) {
    const entry = raw.trim().toLowerCase();
    if (!entry || entry === '<local>') continue; // `<local>` is plain hostnames; loopback is always bypassed by DSH.
    if (entry === '*') return '*';
    if (entry.includes('/')) continue; // CIDR is not supported by the DSH bypass matcher.
    if (entry.includes('*') && !/^\*\.[a-z0-9.-]+(:\d+)?$/.test(entry)) continue; // IP wildcards such as 192.168.* cannot be expressed as suffixes.
    if (entry.startsWith('http://') || entry.startsWith('https://')) continue;
    out.push(entry);
  }
  return [...new Set(out)].join(',');
}

/**
 * Interpret a snapshot of HKCU Internet Settings. Pure so tests can cover every
 * Windows configuration without changing the real registry.
 */
export function parseWindowsProxySettings(snapshot = {}) {
  const enabled = Number(snapshot.ProxyEnable) === 1;
  const server = String(snapshot.ProxyServer ?? '').trim();
  const pac = String(snapshot.AutoConfigURL ?? '').trim();
  if (pac) return { state: 'unsupported', reason: NO_PROXY_UNSUPPORTED };
  if (!enabled || !server) return { state: 'direct' };
  const parts = server.split(';').map((item) => item.trim()).filter(Boolean);
  const entries = new Map();
  for (const part of parts) {
    const equal = part.indexOf('=');
    if (equal < 0) {
      if (parts.length === 1) entries.set('http', part);
      else entries.set('http', part); // bare value in a mixed list is the fallback for both protocols
    } else {
      const protocol = part.slice(0, equal).trim().toLowerCase();
      entries.set(protocol, part.slice(equal + 1).trim());
    }
  }
  const rawHttp = entries.get('http');
  const rawHttps = entries.get('https');
  const onlySocks = [...entries.keys()].length > 0 && [...entries.keys()].every((key) => key.startsWith('socks'));
  if (onlySocks) return { state: 'unsupported', reason: 'Windows 系统代理是 SOCKS，暂不支持；请改用本机代理的 HTTP 端口并选择自定义 HTTP 代理' };
  let httpProxy = rawHttp ? normalizeWindowsProxy(rawHttp) : undefined;
  let httpsProxy = rawHttps ? normalizeWindowsProxy(rawHttps) : undefined;
  if (httpsProxy === undefined && httpProxy !== undefined) httpsProxy = httpProxy;
  if (httpProxy === undefined && httpsProxy === undefined) {
    return { state: 'unsupported', reason: 'Windows 系统代理未配置可用的 HTTP/HTTPS 代理，或只配置了 SOCKS；请改用自定义 HTTP 代理' };
  }
  return {
    state: 'proxy',
    httpProxy,
    httpsProxy,
    noProxy: windowsNoProxy(snapshot.ProxyOverride),
  };
}

/** Read the current user's Windows Internet Settings without modifying the registry. */
export async function readWindowsSystemProxy(options = {}) {
  const platform = options.platform ?? process.platform;
  if (platform !== 'win32') {
    return { state: 'unsupported', reason: '使用系统代理仅支持 Windows；请选择跟随 DSH 或自定义 HTTP 代理' };
  }
  if (options.snapshot) return parseWindowsProxySettings(options.snapshot);
  const now = Date.now();
  if (!options.fresh && systemProxyCache && now - systemProxyCache.at < SYSTEM_PROXY_TTL_MS) return systemProxyCache.value;
  const powershell = options.powershell
    ?? `${process.env.SystemRoot || process.env.windir || 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
  const script = "$ErrorActionPreference='Stop';[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);$p=Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';[pscustomobject]@{ProxyEnable=$p.ProxyEnable;ProxyServer=$p.ProxyServer;ProxyOverride=$p.ProxyOverride;AutoConfigURL=$p.AutoConfigURL}|ConvertTo-Json -Compress";
  let value;
  try {
    const { stdout } = await execFileAsync(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      encoding: 'utf8', timeout: 6000, windowsHide: true, maxBuffer: 64 * 1024,
    });
    const snapshot = JSON.parse(String(stdout).replace(/^\uFEFF/, '').trim());
    value = parseWindowsProxySettings(snapshot);
  } catch (error) {
    value = { state: 'unsupported', reason: `读取 Windows 系统代理失败：${error?.message ?? String(error)}` };
  }
  systemProxyCache = { at: now, value };
  return value;
}

export function clearSystemProxyCache() {
  systemProxyCache = undefined;
}

function envLookup(values) {
  return { get: (name) => (values.has(name) ? { value: values.get(name) } : undefined) };
}

/**
 * Resolve the transport choice for one settings snapshot without creating a
 * dispatcher. The returned key identifies a route; when it changes, callers
 * can swap to a new dispatcher.
 * @returns {Promise<{kind: 'inherit'|'direct'|'proxy', key: string, env?: Map<string,string>}>}
 */
export async function resolveFeedRoute(settings = {}, options = {}) {
  const mode = settings.feedProxyMode ?? 'inherit';
  if (mode === 'inherit') return { kind: 'inherit', key: 'inherit' };
  if (mode === 'direct') return { kind: 'direct', key: 'direct' };
  if (mode === 'custom') {
    const proxy = typeof settings.feedProxyUrl === 'string' ? settings.feedProxyUrl.trim() : '';
    if (proxy === '') throw new Error('自定义订阅代理需要填写代理地址');
    const values = new Map([['http_proxy', proxy], ['https_proxy', proxy]]);
    return { kind: 'proxy', key: `custom\n${proxy}`, env: values };
  }
  if (mode === 'system') {
    const state = await readWindowsSystemProxy(options);
    if (state.state === 'unsupported') throw new Error(state.reason);
    if (state.state === 'direct') return { kind: 'direct', key: 'system:direct' };
    const values = new Map();
    if (state.httpProxy) values.set('http_proxy', state.httpProxy);
    if (state.httpsProxy) values.set('https_proxy', state.httpsProxy);
    if (state.noProxy) values.set('no_proxy', state.noProxy);
    return {
      kind: 'proxy',
      key: `system\n${state.httpProxy ?? ''}\n${state.httpsProxy ?? ''}\n${state.noProxy ?? ''}`,
      env: values,
    };
  }
  throw new Error('无效订阅代理模式');
}

/** Create the dispatcher for a route resolved above; direct still gets its own dispatcher, isolated from DSH's environment proxy. */
export async function createFeedDispatcherFromRoute(route) {
  if (!route || route.kind === 'inherit') return null;
  let helpers;
  try {
    helpers = await import('@deepseek-ai/dsh-http-proxy');
  } catch (cause) {
    throw new Error('当前 DSH 版本不支持单独设置 RSS 拉取代理，请使用「跟随 DSH」', { cause });
  }
  const values = route.env ?? new Map();
  return helpers.createRouteDispatcher(envLookup(values), { allowH2: false });
}

/**
 * Electron's bundled fetch (and the DSH global proxy installed on it) can be
 * a different undici build from the one resolved inside an installed plugin.
 * A handler made by that other build is rejected by built-in fetch with
 * UND_ERR_INVALID_ARG. Use the installed runtime's own undici for requests
 * that explicitly select a plugin route; keep global fetch for inherit.
 */
export async function fetchFeedText(url, timeoutMs, route, runtimeOverride, dispatcherOverride, headers) {
  if (!route || route.kind === 'inherit') throw new Error('inherit route uses DSH global fetch');
  const dispatcher = dispatcherOverride ?? await createFeedDispatcherFromRoute(route);
  // Only explicit routes reach this function; the caller supplies the
  // dispatcher's matching runtime so it always resolves to the same undici
  // build as the handler (global fetch is reserved for inherit).
  const runtime = runtimeOverride;
  if (!runtime) throw new Error('缺少匹配代理 dispatcher 的 undici 运行时');
  const signal = AbortSignal.timeout(timeoutMs);
  // Use the dispatcher's own runtime fetch. Electron's bundled global fetch
  // can be another undici build that rejects this handler as INVALID_ARG.
  // The caller owns the dispatcher and closes it after the body settles.
  return {
    response: await runtime.fetch(url, { dispatcher, redirect: 'follow', signal, ...(headers ? { headers } : {}) }),
    close: () => dispatcher?.close(),
  };
}

/** Convenience wrapper used by tests and callers that only need a dispatcher. */
export async function createFeedDispatcher(settings = {}, options = {}) {
  return createFeedDispatcherFromRoute(await resolveFeedRoute(settings, options));
}
