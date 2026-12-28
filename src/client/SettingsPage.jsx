import { useEffect, useState } from 'react';
import { BookOpen, Rss, Info, Download, Upload, Sparkles } from 'lucide-react';
import packageInfo from '../../package.json';
import { Icon } from './icons.jsx';
import { ReadingControls } from './ReadingAppearance.jsx';
import { OpmlImport } from './OpmlImport.jsx';
import { SubscriptionManager } from './SubscriptionManager.jsx';
import { PromptManager } from './PromptManager.jsx';
import { FEED_PROXY_MODES } from '../reading-settings.js';

const TABS = [['reading', '阅读体验', BookOpen], ['sources', '订阅管理', Rss], ['prompts', '快捷提示词', Sparkles], ['about', '关于', Info]];

export function SettingsPage({ api, onClose, notify, initialTab = 'reading', startAddingPrompt = false }) {
  const [tab, setTab] = useState(initialTab);
  const [settings, setSettings] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([api.getSettings(), api.listSubscriptions()]).then(([preferences, feeds]) => {
      if (!cancelled) { setSettings(preferences.settings); setSubscriptions(feeds.subscriptions); }
    }).catch(error => { if (!cancelled) setMessage(`读取设置失败：${error?.message ?? String(error)}`); });
    return () => { cancelled = true; };
  }, [api]);
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const change = patch => setSettings(previous => ({ ...previous, ...patch }));
  const reloadSubscriptions = async () => {
    const list = await api.listSubscriptions();
    setSubscriptions(list.subscriptions);
  };
  const save = async () => {
    setSaving(true);
    try {
      const result = await api.saveSettings(settings);
      setSettings(result.settings);
      window.dispatchEvent(new Event('qrs-settings-changed'));
      setMessage('设置已保存');
    } catch (error) { setMessage(`保存失败：${error?.message ?? String(error)}`); }
    finally { setSaving(false); }
  };
  const exportOpml = async () => {
    try {
      const result = await api.opmlExport();
      const url = URL.createObjectURL(new Blob([result.xml], { type: 'text/xml' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'dsh-rss-reader-subscriptions.opml';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setMessage(`导出失败：${error?.message ?? String(error)}`); }
  };
  return <div className="qrs-settings-backdrop" onClick={onClose}>
    <section className="qrs-settings-page" role="dialog" aria-modal="true" aria-label="DSH RSS Reader 设置" onClick={event => event.stopPropagation()}>
      <header className="qrs-settings-head">
        <div><span>DSH RSS READER</span><strong>插件设置</strong></div>
        <button type="button" className="qrs-icon" title="关闭设置" aria-label="关闭设置" onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="qrs-settings-body">
        <nav className="qrs-settings-tabs" aria-label="设置分类">
          <span className="qrs-settings-nav-caption">设置</span>
          {[...TABS.slice(0, -1), TABS.at(-1)].map(([key, label, TabIcon]) => <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}><TabIcon size={17} strokeWidth={1.8} />{label}</button>)}
        </nav>
        <main className="qrs-settings-content">
          {!settings && <p role="status">{message || '正在加载设置…'}</p>}
          {settings && tab === 'reading' && <section aria-label="阅读设置">
            <div className="qrs-settings-intro"><h2>阅读体验</h2><p>让文章以你喜欢的节奏和样式呈现。</p></div>
            <div className="qrs-settings-card qrs-settings-reading-card">
              <div className="qrs-settings-card-head"><h3>文章外观</h3><p>字体、版心与颜色只影响阅读视图；列表密度控制订阅源栏和文章列表。</p></div>
              <ReadingControls settings={settings} onChange={change} variant="page" />
            </div>
            <div className="qrs-settings-card qrs-settings-toggle-row">
              <div><h3>AI 补全阅读版本</h3><p>文章缺少译文或 AI 解读时，用 Harness 当前模型补全；解读版会把原文重新讲成更通俗易懂的中文，帮助读者真正读懂。</p></div>
              <label className="qrs-switch"><input type="checkbox" aria-label="AI 补全阅读版本" checked={settings.aiAssist !== false} onChange={event => change({ aiAssist: event.target.checked })} /><span aria-hidden="true" /></label>
            </div>
            <p className="qrs-settings-hint">AI 伴读使用 Harness 的原生对话与默认工作区。模型可在右侧对话框中切换。</p>
          </section>}
          {settings && tab === 'sources' && <section aria-label="订阅设置">
            <div className="qrs-settings-intro"><h2>订阅管理</h2><p>整理个人订阅源，或迁移现有 OPML 清单。</p></div>
            <div className="qrs-settings-card qrs-settings-sources-card">
              <div className="qrs-settings-card-head qrs-settings-source-head"><div><h3>我的订阅</h3><p>{subscriptions.length} 个订阅源</p></div><div className="qrs-settings-source-actions">
                <button type="button" onClick={() => setShowImport(current => !current)} aria-expanded={showImport}><Upload size={15} />导入 OPML</button>
                <button type="button" onClick={() => void exportOpml()}><Download size={15} />导出</button>
              </div></div>
              {showImport && <div className="qrs-settings-import"><OpmlImport api={api} onDone={async () => { await reloadSubscriptions(); setShowImport(false); }} /></div>}
              <SubscriptionManager api={api} subscriptions={subscriptions} onChange={setSubscriptions} notify={(text, isError) => { setMessage(text); if (isError) notify(text, true); }} />
            </div>
            {settings && <div className="qrs-settings-card qrs-feed-network-card">
              <div className="qrs-settings-card-head"><h3>订阅更新网络</h3><p>只控制 RSS 订阅新增、刷新和远程 OPML 获取，不改变 AI 或其他插件的网络。</p></div>
              <div className="qrs-feed-proxy-fields">
                <label htmlFor="qrs-feed-proxy-mode">订阅拉取代理</label>
                <select id="qrs-feed-proxy-mode" aria-label="订阅拉取代理" value={settings.feedProxyMode ?? 'inherit'}
                  onChange={(event) => change({ feedProxyMode: event.target.value })}>
                  {[
                    ['inherit', '跟随 DSH（默认）'],
                    ['direct', '不使用代理（直连）'],
                    ['custom', '自定义 HTTP 代理'],
                    ['system', '使用系统代理（Windows）'],
                  ].filter(([value]) => FEED_PROXY_MODES.includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {settings.feedProxyMode === 'custom' && <div className="qrs-feed-proxy-url">
                  <label htmlFor="qrs-feed-proxy-url">代理地址</label>
                  <input id="qrs-feed-proxy-url" type="url" aria-label="订阅代理地址" placeholder="http://127.0.0.1:7897"
                    value={settings.feedProxyUrl ?? ''} onChange={(event) => change({ feedProxyUrl: event.target.value })} spellCheck="false" />
                </div>}
                <p className="qrs-settings-hint qrs-feed-proxy-hint">
                  {settings.feedProxyMode === 'custom'
                    ? '仅支持 HTTP/HTTPS 代理地址，不接受用户名或密码。需要走本机代理工具时，填写它提供的 HTTP 端口。'
                    : settings.feedProxyMode === 'direct'
                      ? 'RSS 后台请求将直接连接，即使 DSH 启动了环境代理也不使用。'
                      : settings.feedProxyMode === 'system'
                        ? '读取 Windows 当前用户的手动系统代理，并按系统代理绕过列表转发 RSS 拉取。系统代理关闭时直连；PAC 自动配置或 SOCKS 暂不支持，会明确提示。'
                      : '沿用 DSH 的启动环境或 ~/.dsh/.env 中的代理设置；没有配置时直连。DSH 不会自动读取系统或浏览器代理。'}
                  正文图片和图标仍由浏览器网络加载。
                </p>
              </div>
            </div>}
          </section>}
          {tab === 'prompts' && <section aria-label="快捷提示词设置"><div className="qrs-settings-intro"><h2>快捷提示词</h2><p>把常用的阅读提问放在手边。</p></div><div className="qrs-settings-card"><PromptManager notify={setMessage} startAdding={startAddingPrompt} /></div></section>}
          {tab === 'about' && <section aria-label="关于 DSH RSS Reader">
            <div className="qrs-settings-intro"><h2>关于 DSH RSS Reader</h2><p>为 DeepSeek Harness 打造的安静阅读空间。</p></div>
            <div className="qrs-settings-card qrs-settings-about-card"><div className="qrs-settings-about-brand"><span>R</span><div><h3>DSH RSS Reader</h3><p>版本 {packageInfo.version} · GPL-3.0-only</p></div></div><p>阅读自己的 RSS / Atom 订阅，并用 Harness 原生 AI 对话伴读。阅读数据保存在本机 Harness 目录。</p></div>
            <div className="qrs-settings-card"><div className="qrs-settings-card-head"><h3>开源许可</h3></div><p>DSH RSS Reader 以 GPL-3.0-only 发布，基于上游开源项目修改。完整的许可文本与修改声明见项目仓库中的 LICENSE 与 NOTICE。</p></div>
          </section>}
        </main>
      </div>
      <footer className="qrs-settings-footer"><span role="status">{message}</span>{tab === 'reading' || tab === 'sources' ? <button type="button" disabled={!settings || saving} onClick={() => void save()}>{saving ? '保存中…' : '保存设置'}</button> : null}</footer>
    </section>
  </div>;
}
