import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';

const MENU_ITEMS = [
  ['properties', '订阅源属性'],
  ['unfollow', '取消关注'],
  ['rename', '重命名订阅源'],
  ['manage', '管理订阅源'],
];

/** Fixed-position source menu, kept outside the scroll container so it is never clipped. */
export function SourceContextMenu({ menuRef, channel, x, y, onProperties, onUnfollow, onRename, onManage }) {
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect?.width || 210;
    const height = rect?.height || 160;
    const margin = 8;
    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
    });
  }, [menuRef, x, y]);

  const handlers = { properties: onProperties, unfollow: onUnfollow, rename: onRename, manage: onManage };
  return <div ref={menuRef} className="qrs-menu qrs-context-menu" role="menu" aria-label={`${channel.name} 的操作`}
    style={{ left: position.left, top: position.top }}>
    {MENU_ITEMS.map(([kind, label]) => <button key={kind} type="button" role="menuitem" onClick={handlers[kind]}>{label}</button>)}
  </div>;
}

function Modal({ label, onClose, onSubmit, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const first = ref.current?.querySelector('input, textarea, select, button');
    first?.focus?.();
    return () => { if (previous?.isConnected) previous.focus?.(); };
  }, []);
  const Tag = onSubmit ? 'form' : 'div';
  return <div className="qrs-subscription-editor-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <Tag ref={ref} className="qrs-subscription-editor" role="dialog" aria-modal="true" aria-label={label}
      onSubmit={onSubmit} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
      {children}
    </Tag>
  </div>;
}

function timestamp(value) {
  if (!value) return '未记录';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '未记录';
  return date.toLocaleString('zh-CN', { hour12: false });
}

export function SourcePropertiesDialog({ subscription, channel, onClose }) {
  const status = subscription.lastError ? `获取失败：${subscription.lastError}` : subscription.lastFetchedAt ? '正常' : '尚未抓取';
  const count = Number.isFinite(subscription.entryCount) ? subscription.entryCount : undefined;
  return <Modal label="订阅源属性" onClose={onClose}>
    <div><strong>订阅源属性</strong><button type="button" aria-label="关闭订阅源属性" onClick={onClose}><Icon name="x" size={16} /></button></div>
    <dl className="qrs-source-properties">
      <dt>名称</dt><dd>{subscription.name}</dd>
      <dt>订阅地址</dt><dd>{subscription.url}</dd>
      <dt>分组</dt><dd>{subscription.group || '未分组'}</dd>
      <dt>添加时间</dt><dd>{timestamp(subscription.addedAt)}</dd>
      <dt>最近抓取</dt><dd>{timestamp(subscription.lastFetchedAt)}</dd>
      <dt>抓取状态</dt><dd className={subscription.lastError ? 'is-error' : undefined}>{status}</dd>
      <dt>文章数量</dt><dd>{count === undefined ? '未记录' : `${count} 篇${Number.isFinite(channel?.unread) ? `（${channel.unread} 篇未读）` : ''}`}</dd>
    </dl>
    <div className="qrs-subscription-editor-actions"><button type="button" onClick={onClose}>关闭</button></div>
  </Modal>;
}

export function RenameSubscriptionDialog({ subscription, onClose, onSubmit }) {
  const [name, setName] = useState(subscription.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const trimmed = name.trim();
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !trimmed) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(trimmed);
    } catch (cause) {
      setError(`重命名失败：${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return <Modal label="重命名订阅源" onClose={onClose} onSubmit={submit}>
    <div><strong>重命名订阅源</strong><button type="button" aria-label="关闭重命名" onClick={onClose}><Icon name="x" size={16} /></button></div>
    <p>只修改显示名称，订阅地址和分组保持不变。</p>
    <label>订阅源名称<input autoFocus aria-label="订阅源名称" value={name} disabled={busy} onChange={(event) => setName(event.target.value)} /></label>
    {error && <p role="alert" className="qrs-source-dialog-error">{error}</p>}
    <div className="qrs-subscription-editor-actions">
      <button type="button" onClick={onClose} disabled={busy}>取消</button>
      <button type="submit" disabled={busy || !trimmed || trimmed === subscription.name}>{busy ? '保存中…' : '保存名称'}</button>
    </div>
  </Modal>;
}

export function UnfollowSubscriptionDialog({ subscription, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (cause) {
      setError(`取消关注失败：${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return <Modal label="取消关注" onClose={onClose}>
    <div><strong>取消关注</strong><button type="button" aria-label="关闭取消关注" onClick={onClose}><Icon name="x" size={16} /></button></div>
    <p>确定取消关注“{subscription.name}”？该订阅源会从订阅列表中移除。</p>
    {error && <p role="alert" className="qrs-source-dialog-error">{error}</p>}
    <div className="qrs-subscription-editor-actions">
      <button type="button" onClick={onClose} disabled={busy}>取消</button>
      <button type="button" className="danger qrs-source-danger" onClick={() => void confirm()} disabled={busy}>{busy ? '正在取消…' : '确认取消关注'}</button>
    </div>
  </Modal>;
}
