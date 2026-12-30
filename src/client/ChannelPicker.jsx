import { useMemo, useState } from 'react';
import { Layers3, Rss, Folder, BookOpen } from 'lucide-react';
import { Icon } from './icons.jsx';

/** Split host channels into aggregate, groups and personal feeds. */
export function groupChannels(channels) {
  const sections = { 聚合: [], 订阅分组: [], 我的订阅源: [] };
  for (const channel of channels) {
    if (channel.key === 'all') {
      sections.聚合.push({ ...channel, subtitle: `${channel.unread} 篇未读` });
    } else if (channel.key === 'favorites') {
      sections.聚合.push({ ...channel, subtitle: `${channel.articleCount ?? 0} 篇收藏` });
    } else if (channel.key.startsWith('group:')) {
      sections.订阅分组.push({ ...channel, subtitle: `${channels.filter((item) => item.group === channel.name).length} 个订阅源` });
    } else {
      sections.我的订阅源.push({ ...channel, subtitle: channel.lastError ? `获取失败：${channel.lastError}` : channel.url, error: Boolean(channel.lastError) });
    }
  }
  return sections;
}

export function ChannelMark({ channel, size = 22 }) {
  const [failed, setFailed] = useState(false);
  const key = channel.key ?? '';
  if (key.startsWith('feed:') && channel.iconUrl && !failed) {
    return <span className="qrs-channel-mark qrs-source-image" style={{ width:size, height:size, flex:`0 0 ${size}px` }} aria-hidden="true">
      <img src={channel.iconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </span>;
  }
  if (key.startsWith('feed:')) {
    let hash = 0;
    for (const char of channel.name || key) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
    return <span className="qrs-channel-mark qrs-source-letter" style={{ width:size, height:size, flex:`0 0 ${size}px`, '--qrs-source-hue': hash % 360 }} aria-hidden="true">
      {[...(channel.name || 'R').trim()][0]?.toUpperCase() || 'R'}
    </span>;
  }
  const IconType = key === 'all' || key === 'feeds:all' ? Layers3 : key.startsWith('feed:') ? Rss : key.startsWith('group:') ? Folder : BookOpen;
  const variant = key === 'all' ? ' all' : key === 'favorites' ? ' favorites' : '';
  return <span className={`qrs-channel-mark${variant}`} style={{ width:size, height:size, flex:`0 0 ${size}px` }} aria-hidden="true">
    {key === 'favorites' ? <Icon name="bookmark" size={Math.max(16, Math.round(size*.72))} strokeWidth={1.8} /> : <IconType size={Math.max(16, Math.round(size*.72))} strokeWidth={1.8} />}
  </span>;
}

export function ChannelPicker({ channels, current, anchor, onSelect, onManage, onClose }) {
  const [query, setQuery] = useState('');
  const sections = useMemo(() => groupChannels(channels), [channels]);
  const searching = query.trim() !== '';
  const matches = (channel) => `${channel.name} ${channel.subtitle ?? ''}`.toLowerCase().includes(query.trim().toLowerCase());
  const visible = searching
    ? channels.map((channel) => {
      const all = Object.values(sections).flat();
      return all.find((item) => item.key === channel.key) ?? channel;
    }).filter(matches)
    : [];
  const row = (channel) => (
    <div className="qrs-channel-option-wrap" key={channel.key}>
      <button type="button" className="qrs-channel-option" aria-current={channel.key === current}
        onClick={() => { onSelect(channel.key); onClose(); }}>
        <ChannelMark channel={channel} size={26} />
        <span className="qrs-channel-copy">
          <span className="qrs-channel-name">{channel.name}</span>
          {channel.subtitle && <span className="qrs-channel-subtitle">{channel.subtitle}</span>}
        </span>
        {channel.key === current && <span className="qrs-channel-check"><Icon name="circle-check" size={16} /></span>}
      </button>
    </div>
  );
  return (
    <div className="qrs-channel-backdrop" onClick={onClose}>
      <div className="qrs-channel-picker" style={anchor ? { left:anchor.left, top:anchor.top } : undefined} role="dialog" aria-label="选择频道" onClick={(event) => event.stopPropagation()}>
        <div className="qrs-channel-heading"><div><strong>切换频道</strong><small>选择想读的内容</small></div><button type="button" className="qrs-icon" aria-label="关闭频道列表" onClick={onClose}><Icon name="x" /></button></div>
        <div className="qrs-channel-top"><Icon name="search" size={16} /><input type="search" aria-label="搜索频道" placeholder="搜索频道、分组或订阅源…" value={query}
            onChange={(event) => setQuery(event.target.value)} autoFocus /></div>
        <div className="qrs-channel-options">
          {searching
            ? (visible.length ? visible.map(row) : <div className="qrs-channel-empty">没有匹配的频道</div>)
            : Object.entries(sections).map(([title, items]) => items.length === 0 ? null : (
              <div key={title}>
                <div className="qrs-channel-section">{title}</div>
                {items.map((channel) => row(channel))}
              </div>
            ))}
        </div>
        <div className="qrs-channel-footer"><button type="button" className="qrs-channel-manage" onClick={onManage}>
            <Icon name="settings" size={16} />管理订阅<Icon name="chevron-down" size={13} />
          </button><button type="button" className="qrs-channel-close" onClick={onClose}>完成</button></div>
      </div>
    </div>
  );
}
