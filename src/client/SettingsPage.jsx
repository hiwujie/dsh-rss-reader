import { useEffect, useState } from 'react';
import { BookOpen, Rss, Info, Download, Upload, Sparkles, NotebookPen } from 'lucide-react';
import packageInfo from '../../package.json';
import { Icon } from './icons.jsx';
import { ReadingControls } from './ReadingAppearance.jsx';
import { OpmlImport } from './OpmlImport.jsx';
import { SubscriptionManager } from './SubscriptionManager.jsx';
import { PromptManager } from './PromptManager.jsx';
import { FEED_PROXY_MODES, REFRESH_INTERVAL_OPTIONS } from '../reading-settings.js';

const TABS = [['reading', '阅读体验', BookOpen], ['sources', '订阅管理', Rss], ['notes', '笔记', NotebookPen], ['prompts', '快捷提示词', Sparkles], ['about', '关于', Info]];
const EMPTY_NOTE_SETTINGS = { markdownFolder: '', flomo: { configured: false } };

export function SettingsPage({ api, onClose, notify, initialTab = 'reading', startAddingPrompt = false }) {
  const [tab, setTab] = useState(initialTab);
  const [settings, setSettings] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [noteSettings, setNoteSettings] = useState(EMPTY_NOTE_SETTINGS);
  const [noteDraft, setNoteDraft] = useState({ markdownFolder: '', flomoUrl: '' });
  const [noteSaving, setNoteSaving] = useState(false);
  const [checkingFolder, setCheckingFolder] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const noteRequest = typeof api.getNoteSettings === 'function' ? api.getNoteSettings().catch(() => ({ settings: EMPTY_NOTE_SETTINGS })) : Promise.resolve({ settings: EMPTY_NOTE_SETTINGS });
    void Promise.all([api.getSettings(), api.listSubscriptions(), noteRequest]).then(([preferences, feeds, notes]) => {
      if (cancelled) return;
      setSettings(preferences.settings);
      setSubscriptions(feeds.subscriptions);
      setNoteSettings(notes.settings ?? EMPTY_NOTE_SETTINGS);
      setNoteDraft({ markdownFolder: notes.settings?.markdownFolder ?? '', flomoUrl: '' });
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
  const applyNoteSettings = (next) => {
    setNoteSettings(next);
    setNoteDraft({ markdownFolder: next.markdownFolder ?? '', flomoUrl: '' });
    window.dispatchEvent(new window.Event('qrs-note-settings-changed'));
  };
  const saveNotes = async () => {
    const patch = {};
    const folder = noteDraft.markdownFolder.trim();
    if (folder !== (noteSettings.markdownFolder ?? '')) patch.markdownFolder = folder;
    const flomo = noteDraft.flomoUrl.trim();
    if (flomo !== '') patch.flomoUrl = flomo;
    if (Object.keys(patch).length === 0) { setMessage('笔记设置没有变化'); return; }
    setNoteSaving(true);
    try {
      const result = await api.updateNoteSettings(patch);
      applyNoteSettings(result.settings);
      setMessage('笔记设置已保存');
    } catch (error) { setMessage(`保存笔记设置失败：${error?.message ?? String(error)}`); }
    finally { setNoteSaving(false); }
  };
  const clearNoteSetting = async (patch, text) => {
    setNoteSaving(true);
    try {
      const result = await api.updateNoteSettings(patch);
      applyNoteSettings(result.settings);
      setMessage(text);
    } catch (error) { setMessage(`清除笔记设置失败：${error?.message ?? String(error)}`); }
    finally { setNoteSaving(false); }
  };
  const checkNoteFolder = async () => {
    const folder = noteDraft.markdownFolder.trim();
    if (folder === '') { setMessage('请先填写 Markdown 笔记目录'); return; }
    setCheckingFolder(true);
    try {
      const result = await api.checkNoteFolder(folder);
      setMessage(result.ok ? `目录可用：${result.path}` : `目录不可用：${result.message}`);
    } catch (error) { setMessage(`检查目录失败：${error?.message ?? String(error)}`); }
    finally { setCheckingFolder(false); }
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
            {settings && <div className="qrs-settings-card qrs-refresh-card">
              <div className="qrs-settings-card-head qrs-settings-toggle-row">
                <div><h3>后台自动刷新</h3><p>DSH 运行期间由 Host 定时检查订阅源并拉取新文章；关闭后只在手动刷新或打开阅读器时更新。</p></div>
                <label className="qrs-switch"><input type="checkbox" aria-label="后台自动刷新" checked={settings.backgroundRefresh !== false} onChange={event => change({ backgroundRefresh: event.target.checked })} /><span aria-hidden="true" /></label>
              </div>
              <div className="qrs-feed-proxy-fields qrs-refresh-fields">
                <label htmlFor="qrs-refresh-interval">检查间隔</label>
                <select id="qrs-refresh-interval" aria-label="后台刷新间隔" disabled={settings.backgroundRefresh === false} value={settings.refreshIntervalMinutes ?? 30}
                  onChange={(event) => change({ refreshIntervalMinutes: Number(event.target.value) })}>
                  {REFRESH_INTERVAL_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <p className="qrs-settings-hint qrs-feed-proxy-hint">
                  每个订阅源按此间隔到期后才会被拉取；失败的源会自动退避（间隔逐次翻倍，最多 8 倍），支持 ETag / Last-Modified 的源命中 304 时不重新解析。
                  {settings.backgroundRefresh === false ? ' 后台自动刷新已关闭。' : ''}
                </p>
              </div>
            </div>}
          </section>}
          {settings && tab === 'notes' && <section aria-label="笔记设置">
            <div className="qrs-settings-intro"><h2>保存到笔记</h2><p>在文章页主动点一次，保存到本机 Markdown 目录或 flomo；收藏不会自动发送。</p></div>
            <div className="qrs-settings-card qrs-note-card">
              <div className="qrs-note-head">
                <div className="qrs-settings-card-head"><h3>Markdown 笔记（Obsidian 等）</h3><p>把完整文章写成 Markdown 文件，可直接保存进 Obsidian 库。</p></div>
                <span className={`qrs-note-state${noteSettings.markdownFolder ? ' is-set' : ''}`}>{noteSettings.markdownFolder ? '已配置' : '未配置'}</span>
              </div>
              <div className="qrs-note-field">
                <label htmlFor="qrs-note-folder">库内目录（DSH 主机绝对路径）</label>
                <div className="qrs-note-row">
                  <input id="qrs-note-folder" type="text" aria-label="Markdown 笔记目录" placeholder="D:\Notes\我的库\RSS" value={noteDraft.markdownFolder} spellCheck="false"
                    onChange={(event) => setNoteDraft(previous => ({ ...previous, markdownFolder: event.target.value }))} />
                  <button type="button" disabled={checkingFolder || noteSaving} onClick={() => void checkNoteFolder()}>{checkingFolder ? '检查中…' : '检查目录'}</button>
                  {noteSettings.markdownFolder && <button type="button" className="qrs-note-clear" disabled={noteSaving} onClick={() => void clearNoteSetting({ markdownFolder: '' }, '已清除 Markdown 笔记目录')}>清除</button>}
                </div>
              </div>
              <p className="qrs-settings-hint">目录必须已经存在，不会自动创建。首版不会弹出文件夹选择器，请填写 Obsidian 库内的绝对路径；DSH 主机需要能访问它。</p>
            </div>
            <div className="qrs-settings-card qrs-note-card">
              <div className="qrs-note-head">
                <div className="qrs-settings-card-head"><h3>flomo</h3><p>向 flomo 发送标题、来源、原文链接和当前阅读版本的短摘录。</p></div>
                <span className={`qrs-note-state${noteSettings.flomo?.configured ? ' is-set' : ''}`}>{noteSettings.flomo?.configured ? '已配置' : '未配置'}</span>
              </div>
              <div className="qrs-note-field">
                <label htmlFor="qrs-note-flomo">Incoming Webhook 写入地址</label>
                <div className="qrs-note-row">
                  <input id="qrs-note-flomo" type="password" aria-label="flomo 写入地址" autoComplete="off" spellCheck="false"
                    placeholder={noteSettings.flomo?.configured ? '已配置；粘贴新地址可替换' : 'https://flomoapp.com/iwh/…'} value={noteDraft.flomoUrl}
                    onChange={(event) => setNoteDraft(previous => ({ ...previous, flomoUrl: event.target.value }))} />
                  {noteSettings.flomo?.configured && <button type="button" className="qrs-note-clear" disabled={noteSaving} onClick={() => void clearNoteSetting({ flomoUrl: null }, '已清除 flomo 配置')}>清除配置</button>}
                </div>
              </div>
              <p className="qrs-settings-hint">写入地址是凭据，保存后不再显示。仅 Pro / Max 会员可用，单条最多 64,000 字节、每日最多 100 条；发送时内容会交给 flomo。 <a href="https://help.flomoapp.com/advance/api.html" target="_blank" rel="noopener noreferrer">如何获取写入地址</a></p>
            </div>
            <p className="qrs-settings-hint">“复制 Markdown”始终可用，不需要配置，适合粘贴到其他笔记应用。所有目标只在文章页手动触发，保存不会调用 AI 生成版本。</p>
          </section>}
          {tab === 'prompts' && <section aria-label="快捷提示词设置"><div className="qrs-settings-intro"><h2>快捷提示词</h2><p>把常用的阅读提问放在手边。</p></div><div className="qrs-settings-card"><PromptManager notify={setMessage} startAdding={startAddingPrompt} /></div></section>}
          {tab === 'about' && <section aria-label="关于 DSH RSS Reader">
            <div className="qrs-settings-intro"><h2>关于 DSH RSS Reader</h2><p>为 DeepSeek Harness 打造的安静阅读空间。</p></div>
            <div className="qrs-settings-card qrs-settings-about-card"><div className="qrs-settings-about-brand"><span>R</span><div><h3>DSH RSS Reader</h3><p>版本 {packageInfo.version} · GPL-3.0-only</p></div></div><p>阅读自己的 RSS / Atom 订阅，并用 Harness 原生 AI 对话伴读。阅读数据保存在本机 Harness 目录。</p></div>
            <div className="qrs-settings-card"><div className="qrs-settings-card-head"><h3>开源许可</h3></div><p>DSH RSS Reader 以 GPL-3.0-only 发布，基于上游开源项目修改。完整的许可文本与修改声明见项目仓库中的 LICENSE 与 NOTICE。</p></div>
          </section>}
        </main>
      </div>
      <footer className="qrs-settings-footer"><span role="status">{message}</span>{tab === 'notes' ? <button type="button" disabled={noteSaving || !settings} onClick={() => void saveNotes()}>{noteSaving ? '保存中…' : '保存设置'}</button> : (tab === 'reading' || tab === 'sources') ? <button type="button" disabled={!settings || saving} onClick={() => void save()}>{saving ? '保存中…' : '保存设置'}</button> : null}</footer>
    </section>
  </div>;
}
