import { useEffect, useMemo, useState } from 'react';
import blogCatalog from '../data/independent-blogs.json';
import { Icon } from './icons.jsx';

const catalog = blogCatalog.items.map((entry) => ({ ...entry, category: '独立博客' }));
const topics = [...new Set(blogCatalog.items.flatMap((entry) => entry.tags ?? []))].sort();

function feedHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); }
  catch { return url; }
}

export function Discover({ api, onClose, onAdded, onRead }) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [limit, setLimit] = useState(40);
  const [subscribed, setSubscribed] = useState([]);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [url, setUrl] = useState('');
  useEffect(() => setLimit(40), [query, topic]);
  useEffect(() => { void api.listSubscriptions().then((result) => setSubscribed(result.subscriptions)).catch((error) => setMessage(error.message)); }, [api]);
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return catalog.filter((entry) => (!topic || entry.tags?.includes(topic)) && `${entry.name} ${entry.url} ${(entry.tags ?? []).join(' ')}`.toLocaleLowerCase().includes(needle));
  }, [query, topic]);
  const add = async (entry) => {
    setBusy(entry.url); setMessage('');
    try {
      const result = await api.addSubscription({ name: entry.name, url: entry.url, group: entry.category });
      setSubscribed((current) => [...current, result]);
      setMessage(result.lastError ? `已添加，首次获取失败：${result.lastError}` : `已订阅 ${entry.name}`);
      await onAdded();
    } catch (error) { setMessage(error?.message ?? String(error)); }
    finally { setBusy(''); }
  };
  const addUrl = async (event) => {
    event.preventDefault();
    const value = url.trim();
    if (!/^https?:\/\//i.test(value)) { setMessage('请输入 http(s) 开头的 RSS / Atom 地址'); return; }
    setBusy(value); setMessage('');
    try {
      const result = await api.addSubscription({ url: value });
      setSubscribed((current) => [...current, result]);
      setUrl('');
      setMessage(result.lastError ? `已添加，首次获取失败：${result.lastError}` : `已订阅 ${result.name}`);
      await onAdded();
    } catch (error) { setMessage(error?.message ?? String(error)); }
    finally { setBusy(''); }
  };
  return <div className="qmrss-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="qmrss-dialog qrs-discover" role="dialog" aria-modal="true" aria-label="探索订阅">
      <header className="qrs-discover-head">
        <div><h3>探索订阅</h3><p>从独立博客清单找到感兴趣的内容，或直接输入 RSS 地址。</p></div>
        <button type="button" className="qrs-icon" aria-label="关闭探索" title="关闭" onClick={onClose}><Icon name="x" /></button>
      </header>
      <div className="qrs-discover-filters">
        <form onSubmit={addUrl} style={{ display: 'flex', gap: 8, paddingBottom: 8 }}>
          <label className="qrs-discover-search" style={{ flex: 1 }}><Icon name="rss" /><input aria-label="RSS 地址" placeholder="直接输入 RSS / Atom 地址…" value={url} onChange={(event) => setUrl(event.target.value)} /></label>
          <button type="submit" className="qrs-discover-add" disabled={Boolean(busy) || !url.trim()}>{busy === url.trim() ? '添加中…' : '添加'}</button>
        </form>
        <label className="qrs-discover-search"><Icon name="search" /><input autoFocus aria-label="搜索独立博客" placeholder="搜索博客、标签或地址" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <div className="qrs-discover-filter-line"><span>{visible.length} 个结果</span><select aria-label="主题标签" value={topic} onChange={(event) => setTopic(event.target.value)}><option value="">全部主题</option>{topics.map((tag) => <option key={tag}>{tag}</option>)}</select></div>
      </div>
      <div className="qrs-discover-results">
        {visible.slice(0, limit).map((entry, index) => {
          const subscription = subscribed.find((sub) => sub.url === entry.url);
          return <div key={`${entry.url}:${index}`} className="qrs-discover-row">
            <span className="qrs-discover-avatar" aria-hidden="true">{entry.name.slice(0, 1)}</span>
            <div className="qrs-discover-info"><strong>{entry.name}</strong><span title={entry.url}>{feedHost(entry.url)}<span className="qrs-discover-dot"> · </span>{entry.category}</span></div>
            {subscription ? <div className="qrs-discover-actions"><button type="button" className="qrs-discover-read" aria-label={`阅读 ${entry.name}`} onClick={() => onRead(`feed:${subscription.id}`)}>阅读</button><span className="qrs-discover-subscribed">已订阅</span></div>
              : <button type="button" className="qrs-discover-add" disabled={Boolean(busy)} aria-label={`订阅 ${entry.name}`} onClick={() => void add(entry)}>{busy === entry.url ? '添加中…' : <><Icon name="plus" />订阅</>}</button>}
          </div>;
        })}
        {visible.length > limit && <button type="button" className="qrs-discover-more" onClick={() => setLimit((current) => current + 40)}>显示更多</button>}
        {!visible.length && <div className="qrs-discover-empty">没有找到匹配的独立博客</div>}
      </div>
      <footer className="qrs-discover-foot">
        {message && <div className="qrs-discover-message" role="status">{message}</div>}
        <span>独立博客来自 <a href={blogCatalog.source} target="_blank" rel="noreferrer">Tim Qian 目录</a> · MIT</span>
      </footer>
    </div>
  </div>;
}
