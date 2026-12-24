import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { FEED_NETWORK_DEFAULTS, FEED_PROXY_MODES, READING_DEFAULTS, validateSettings } from '../src/reading-settings.js';

assert.deepEqual(FEED_NETWORK_DEFAULTS, { feedProxyMode: 'inherit', feedProxyUrl: '' });
assert.deepEqual(FEED_PROXY_MODES, ['inherit', 'direct', 'custom', 'system']);
assert.equal(Object.hasOwn(READING_DEFAULTS, 'feedProxyMode'), false, 'resetting reading appearance must not clear the proxy choice');
assert.equal(Object.hasOwn(READING_DEFAULTS, 'feedProxyUrl'), false);
for (const mode of FEED_PROXY_MODES) assert.equal(validateSettings({ feedProxyMode: mode }).feedProxyMode, mode);
assert.throws(() => validateSettings({ feedProxyMode: 'socks' }), /无效订阅代理模式/);
assert.equal(validateSettings({ feedProxyUrl: ' http://127.0.0.1:7897/ ' }).feedProxyUrl, 'http://127.0.0.1:7897');
assert.equal(validateSettings({ feedProxyUrl: 'https://proxy.example:8443' }).feedProxyUrl, 'https://proxy.example:8443');
assert.equal(validateSettings({ feedProxyUrl: '   ' }).feedProxyUrl, '');
for (const bad of ['socks5://127.0.0.1:1080', 'ftp://proxy.example', 'not a url', 'http://user:secret@proxy.example:8080', 'http://proxy.example:8080/path', 'http://proxy.example:8080/?x=1']) {
  assert.throws(() => validateSettings({ feedProxyUrl: bad }), /代理地址|HTTP\/HTTPS/, bad);
}
console.log('Feed proxy settings: defaults, canonical URLs and rejected unsafe forms passed');

// Exercise the real selection helper with only the DSH-provided dispatcher factory stubbed.
const built = await build({ entryPoints: ['src/host/feed-network.js'], bundle: true, write: false, platform: 'node', format: 'esm', plugins: [{
  name: 'proxy-helper-stub', setup(builder) {
    builder.onResolve({ filter: /^@deepseek-ai\/dsh-http-proxy$/ }, args => ({ path: args.path, namespace: 'helper' }));
    builder.onLoad({ filter: /.*/, namespace: 'helper' }, () => ({ contents: `export async function createRouteDispatcher(env, options) {
      const names = ['http_proxy', 'https_proxy', 'no_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY'];
      const route = { kind: 'test-route', values: Object.fromEntries(names.map(name => [name, env.get(name)?.value])), options, closed: 0 };
      route.close = async () => { route.closed += 1; };
      globalThis.__feedRoutes.push(route);
      return route;
    };` }));
  },
}] });
const { createFeedDispatcher, parseWindowsProxySettings, windowsNoProxy } = await import('data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64'));
globalThis.__feedRoutes = [];

assert.equal(await createFeedDispatcher(FEED_NETWORK_DEFAULTS), null, 'inherit leaves routing to DSH global fetch');
assert.equal(await createFeedDispatcher({}), null);
assert.equal(globalThis.__feedRoutes.length, 0, 'inherit must not create or replace a dispatcher');
await assert.rejects(() => createFeedDispatcher({ feedProxyMode: 'socks' }), /无效订阅代理模式/);

const direct = await createFeedDispatcher({ feedProxyMode: 'direct' });
assert.equal(direct.kind, 'test-route');
assert.equal(direct.values.http_proxy, undefined);
assert.equal(direct.values.https_proxy, undefined);
assert.deepEqual(direct.options, { allowH2: false });
const custom = await createFeedDispatcher({ feedProxyMode: 'custom', feedProxyUrl: 'http://127.0.0.1:7897' });
assert.equal(custom.values.http_proxy, 'http://127.0.0.1:7897');
assert.equal(custom.values.https_proxy, 'http://127.0.0.1:7897');
assert.deepEqual(custom.options, { allowH2: false });
await assert.rejects(() => createFeedDispatcher({ feedProxyMode: 'custom', feedProxyUrl: '' }), /需要填写代理地址/);
for (const route of globalThis.__feedRoutes) await route.close();
assert.ok(globalThis.__feedRoutes.every(route => route.closed === 1));
console.log('Feed proxy routing: inherit omits a dispatcher; direct and custom choose isolated per-request transports');

// Windows Internet Settings: enabled manual proxy, protocol-specific values,
// bypass rules, disabled state, PAC-only and SOCKS-only failures.
assert.deepEqual(parseWindowsProxySettings({ ProxyEnable: 0 }), { state: 'direct' });
assert.deepEqual(parseWindowsProxySettings({ ProxyEnable: '0', AutoConfigURL: 'https://pac.example/proxy.pac' }), { state: 'unsupported', reason: 'Windows 自动代理脚本（PAC）暂不支持，请在系统中关闭自动配置，或选择自定义 HTTP 代理' });
const plain = parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: '127.0.0.1:7897', ProxyOverride: 'localhost;127.*;192.168.*;*.local;example.com;<local>' });
assert.deepEqual(plain, { state: 'proxy', httpProxy: 'http://127.0.0.1:7897', httpsProxy: 'http://127.0.0.1:7897', noProxy: 'localhost,*.local,example.com' });
assert.deepEqual(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'http=127.0.0.1:7897;https=127.0.0.1:7898' }), { state: 'proxy', httpProxy: 'http://127.0.0.1:7897', httpsProxy: 'http://127.0.0.1:7898', noProxy: '' });
assert.deepEqual(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'http=127.0.0.1:7897' }).httpsProxy, 'http://127.0.0.1:7897');
assert.equal(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'https=127.0.0.1:7898' }).httpProxy, undefined);
assert.equal(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'socks=127.0.0.1:1080' }).state, 'unsupported');
assert.match(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'socks5://127.0.0.1:1080' }).reason, /SOCKS/);
assert.match(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: '127.0.0.1:7897', AutoConfigURL: 'https://pac.example/proxy.pac' }).reason, /PAC/);
assert.equal(parseWindowsProxySettings({ ProxyEnable: 1, ProxyServer: 'ftp=127.0.0.1:21' }).state, 'unsupported');
assert.equal(windowsNoProxy('*;localhost'), '*');
assert.equal(windowsNoProxy('*.example.com:8080;.foo.example;bar.example'), '*.example.com:8080,.foo.example,bar.example');
console.log('Windows system proxy settings: disabled, manual, per-protocol, bypass and unsupported PAC/SOCKS forms passed');

const systemSnapshot = { ProxyEnable: 1, ProxyServer: 'http=127.0.0.1:7897;https=127.0.0.1:7898', ProxyOverride: 'localhost;*.local;192.168.*' };
const systemRoute = await createFeedDispatcher({ feedProxyMode: 'system' }, { platform: 'win32', snapshot: systemSnapshot });
assert.equal(systemRoute.values.http_proxy, 'http://127.0.0.1:7897');
assert.equal(systemRoute.values.https_proxy, 'http://127.0.0.1:7898');
assert.equal(systemRoute.values.no_proxy, 'localhost,*.local');
assert.deepEqual(systemRoute.options, { allowH2: false });
const systemOff = await createFeedDispatcher({ feedProxyMode: 'system' }, { platform: 'win32', snapshot: { ProxyEnable: 0 } });
assert.equal(systemOff.kind, 'test-route', 'system proxy off still gets an isolated direct dispatcher rather than inheriting DSH env');
assert.equal(systemOff.values.http_proxy, undefined);
assert.equal(systemOff.values.https_proxy, undefined);
await assert.rejects(() => createFeedDispatcher({ feedProxyMode: 'system' }, { platform: 'linux' }), /仅支持 Windows/);
await assert.rejects(() => createFeedDispatcher({ feedProxyMode: 'system' }, { platform: 'win32', snapshot: { ProxyEnable: 1, ProxyServer: 'socks=127.0.0.1:1080' } }), /SOCKS/);
for (const route of globalThis.__feedRoutes) await route.close();
console.log('System proxy routing: uses isolated dispatcher, respects bypass list and fails loudly for PAC/SOCKS or non-Windows');
