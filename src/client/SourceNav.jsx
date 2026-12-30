import { useEffect, useState } from 'react';
import { Icon } from './icons.jsx';
import { ChannelMark } from './ChannelPicker.jsx';

const COLLAPSED_KEY = 'qrs.navCollapsed';
const UNREAD_ONLY_KEY = 'qrs.navOnlyUnread';

function storedCollapsed() {
  try {
    const value = JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function storedUnreadOnly() {
  try {
    return localStorage.getItem(UNREAD_ONLY_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * The persistent subscription tree. Selecting a channel and expanding a group
 * are separate buttons, so a group can be inspected without replacing the
 * current reading list. Narrow layouts hide this tree and use ChannelPicker.
 */
export function SourceNav({ channels, current, onSelect, onAdd, onDiscover, onManage, onFeedContextMenu }) {
  const [collapsed, setCollapsed] = useState(storedCollapsed);
  const [onlyUnread, setOnlyUnread] = useState(storedUnreadOnly);
  const all = channels.find((item) => item.key === 'all');
  const favorites = channels.find((item) => item.key === 'favorites');
  const groups = channels.filter((item) => item.kind === 'aggregate' && item.key.startsWith('group:'));
  const feeds = channels.filter((item) => item.kind === 'feed' && item.key !== 'feeds:all');
  const unread = (item) => (Number(item.unread) || 0) > 0;
  const visibleGroups = groups.map((group) => {
    const name = group.key.slice('group:'.length);
    const children = feeds.filter((item) => item.group === name && (!onlyUnread || unread(item)));
    return { group, name, children };
  }).filter(({ group, children }) => !onlyUnread || unread(group) || children.length > 0);
  const ungrouped = feeds.filter((item) => !item.group && (!onlyUnread || unread(item)));
  const noUpdates = onlyUnread && visibleGroups.length === 0 && ungrouped.length === 0;

  useEffect(() => {
    const group = channels.find((item) => item.key === current)?.group;
    if (!group) return;
    setCollapsed((previous) => {
      if (!previous.includes(group)) return previous;
      const next = previous.filter((name) => name !== group);
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      return next;
    });
  }, [channels, current]);

  const toggleGroup = (name) => {
    setCollapsed((previous) => {
      const next = previous.includes(name) ? previous.filter((item) => item !== name) : [...previous, name];
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleUnreadOnly = () => {
    setOnlyUnread((previous) => {
      const next = !previous;
      try { localStorage.setItem(UNREAD_ONLY_KEY, String(next)); } catch {}
      return next;
    });
  };

  const row = (channel, { nested = false } = {}) => {
    const count = Number(channel.unread) || 0;
    const active = channel.key === current;
    return <button key={channel.key} type="button" className={`qrs-source-row${nested ? ' is-feed' : ''}${active ? ' is-active' : ''}`}
      aria-current={active ? 'true' : undefined} title={`${channel.name} · ${count} 篇未读`}
      onContextMenu={channel.kind === 'feed' && onFeedContextMenu ? (event) => onFeedContextMenu(channel, event) : undefined}
      onClick={() => onSelect(channel.key)}>
      <ChannelMark channel={channel} size={22} />
      <span className="qrs-source-name">{channel.name}</span>
      {channel.lastError && <span className="qrs-source-error" title={`获取失败：${channel.lastError}`} aria-label="获取失败"><Icon name="circle-alert" size={14} /></span>}
      <span className={`qrs-source-count${count > 0 ? ' has-unread' : ''}`} aria-label={`${count} 篇未读`}>{count}</span>
    </button>;
  };

  return <nav className="qrs-sources" aria-label="订阅源">
    <header className="qrs-sources-head">
      <span className="qrs-sources-title">订阅源</span>
      <div className="qrs-sources-actions">
        <button type="button" className="qrs-icon" title="添加订阅" aria-label="添加订阅" onClick={onAdd}><Icon name="plus" size={16} /></button>
        <button type="button" className="qrs-icon" title="探索订阅" aria-label="探索订阅" onClick={onDiscover}><Icon name="newspaper" size={16} /></button>
        <button type="button" className={`qrs-icon qrs-source-filter${onlyUnread ? ' is-on' : ''}`} title={onlyUnread ? '显示所有订阅源' : '只显示有未读文章的订阅源'}
          aria-label="只看有更新的 RSS 源" aria-pressed={onlyUnread} onClick={toggleUnreadOnly}><Icon name="list-filter" size={16} /></button>
        <button type="button" className="qrs-icon" title="管理订阅" aria-label="管理订阅" onClick={onManage}><Icon name="settings" size={16} /></button>
      </div>
    </header>
    <div className="qrs-sources-scroll">
      {all && row(all)}
      {favorites && row(favorites)}
      {visibleGroups.map(({ group, name, children }) => {
        const open = !collapsed.includes(name);
        return <div className="qrs-source-group" key={group.key}>
          <div className="qrs-source-group-row">
            <button type="button" className="qrs-source-disclosure" aria-label={`${open ? '折叠' : '展开'}分组 ${name}`} aria-expanded={open}
              onClick={() => toggleGroup(name)}><Icon name="chevron-down" size={14} /></button>
            {row(group)}
          </div>
          {open && children.length > 0 && <div className="qrs-source-children">{children.map((feed) => row(feed, { nested: true }))}</div>}
        </div>;
      })}
      {ungrouped.length > 0 && <div className="qrs-source-ungrouped">
        {visibleGroups.length > 0 && <div className="qrs-source-caption">未分组</div>}
        {ungrouped.map((feed) => row(feed))}
      </div>}
      {noUpdates && <div className="qrs-sources-empty"><Icon name="check-check" size={18} /><br />暂时没有带未读文章的订阅源。<br />关闭筛选可查看全部。</div>}
      {channels.length === 0 && <div className="qrs-sources-empty">还没有订阅源。<br />点击上方按钮开始添加。</div>}
    </div>
  </nav>;
}
