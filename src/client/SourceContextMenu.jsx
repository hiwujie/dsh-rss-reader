import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons.jsx';

const MENU_ITEMS = [
  ['properties', '订阅源属性'],
  ['unfollow', '取消关注'],
  ['rename', '重命名订阅源'],
  ['move', '移动到文件夹'],
  ['manage', '管理订阅源'],
];

/** Fixed-position source menu, kept outside the scroll container so it is never clipped. */
export function SourceContextMenu({ menuRef, channel, x, y, onProperties, onUnfollow, onRename, onMove, onManage }) {
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect?.width || 210;
    const height = rect?.height || 196;
    const margin = 8;
    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - height - margin)),
    });
  }, [menuRef, x, y]);

  const handlers = { properties: onProperties, unfollow: onUnfollow, rename: onRename, move: onMove, manage: onManage };
  return <div ref={menuRef} className="qrs-menu qrs-context-menu" role="menu" aria-label={`${channel.name} 的操作`}
    style={{ left: position.left, top: position.top }}>
    {MENU_ITEMS.map(([kind, label]) => <button key={kind} type="button" role="menuitem" onClick={handlers[kind]}>{label}</button>)}
  </div>;
}

function Modal({ label, onClose, onSubmit, children }) {
  const ref = useRef(null);
  const pressedBackdrop = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const first = ref.current?.querySelector('input:not([disabled]), textarea:not([disabled]), select:not([disabled])')
      ?? ref.current?.querySelector('button');
    first?.focus?.();
    return () => { if (previous?.isConnected) previous.focus?.(); };
  }, []);
  const Tag = onSubmit ? 'form' : 'div';
  return <div className="qrs-subscription-editor-backdrop"
    onMouseDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const fromBackdrop = pressedBackdrop.current;
      pressedBackdrop.current = null;
      // A drag-selection that starts inside the dialog and ends on the
      // backdrop reports the backdrop as the click target; it must not close.
      if (fromBackdrop === false) return;
      onClose();
    }}>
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

export function SourcePropertiesDialog({ subscription, channel, onClose, onSubmit }) {
  const currentUrl = subscription.url ?? '';
  const [url, setUrl] = useState(currentUrl);
  const [headers, setHeaders] = useState(subscription.requestHeaders ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const trimmed = url.trim();
  const headersChanged = headers.trim() !== (subscription.requestHeaders ?? '').trim();
  const canSubmit = !busy && trimmed !== '' && (trimmed !== currentUrl || headersChanged) && typeof onSubmit === 'function';
  const status = subscription.lastError ? `获取失败：${subscription.lastError}` : subscription.lastFetchedAt ? '正常' : '尚未抓取';
  const count = Number.isFinite(subscription.entryCount) ? subscription.entryCount : undefined;
  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(trimmed, headers.trim());
    } catch (cause) {
      setError(`修改订阅地址失败：${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return <Modal label="订阅源属性" onClose={onClose} onSubmit={submit}>
    <div><strong>订阅源属性</strong><button type="button" aria-label="关闭订阅源属性" onClick={onClose}><Icon name="x" size={16} /></button></div>
    <label>订阅地址
      <input autoFocus aria-label="订阅地址" inputMode="url" spellCheck={false} autoComplete="off" placeholder="https://…"
        value={url} disabled={busy} onChange={(event) => { setUrl(event.target.value); if (error) setError(''); }} />
    </label>
    <p>保存后会立即从新地址重新抓取，原地址的条目列表将被替换。</p>
    <details className="qrs-source-advanced">
      <summary>高级：自定义请求头（可选）</summary>
      <p>用于需要浏览器验证的源（如 WSJ 中文网）。每行一个 <code>Name: value</code>，例如 <code>Cookie: datadome=...</code>。Cookie 仅保存在本机，过期后需要更新。</p>
      <textarea aria-label="自定义请求头" rows={3} spellCheck={false} placeholder="Cookie: datadome=..." value={headers} disabled={busy}
        onChange={(event) => { setHeaders(event.target.value); if (error) setError(''); }} />
    </details>
    {error && <p role="alert" className="qrs-source-dialog-error">{error}</p>}
    <dl className="qrs-source-properties">
      <dt>名称</dt><dd>{subscription.name}</dd>
      <dt>分组</dt><dd>{subscription.group || '未分组'}</dd>
      <dt>添加时间</dt><dd>{timestamp(subscription.addedAt)}</dd>
      <dt>最近抓取</dt><dd>{timestamp(subscription.lastFetchedAt)}</dd>
      <dt>抓取状态</dt><dd className={subscription.lastError ? 'is-error' : undefined}>{status}</dd>
      <dt>文章数量</dt><dd>{count === undefined ? '未记录' : `${count} 篇${Number.isFinite(channel?.unread) ? `（${channel.unread} 篇未读）` : ''}`}</dd>
    </dl>
    <div className="qrs-subscription-editor-actions">
      <button type="button" onClick={onClose} disabled={busy}>取消</button>
      <button type="submit" disabled={!canSubmit}>{busy ? '保存中…' : '保存更改'}</button>
    </div>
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

export function MoveSubscriptionDialog({ subscription, folders, onClose, onSubmit }) {
  const groups = [...new Set((folders ?? []).filter(Boolean))];
  let newFolderValue = '__qrs_new_folder__';
  while (groups.includes(newFolderValue)) newFolderValue += '_';
  const current = subscription.group ?? '';
  const [target, setTarget] = useState(current);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const creating = target === newFolderValue;
  const resolved = creating ? newName.trim() : target;
  const duplicate = creating && resolved !== '' && groups.includes(resolved);
  const unchanged = !creating && resolved === current;
  const canSubmit = !busy && !unchanged && (creating ? resolved !== '' && !duplicate : true);
  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(resolved);
    } catch (cause) {
      setError(`移动失败：${cause?.message ?? String(cause)}`);
      setBusy(false);
    }
  };
  return <Modal label="移动到文件夹" onClose={onClose} onSubmit={submit}>
    <div><strong>移动到文件夹</strong><button type="button" aria-label="关闭移动" onClick={onClose}><Icon name="x" size={16} /></button></div>
    <p>将“{subscription.name}”移动到：</p>
    <label>目标文件夹
      <select autoFocus aria-label="目标文件夹" value={target} disabled={busy} onChange={(event) => { setTarget(event.target.value); setError(''); }}>
        <option value="">未分组</option>
        {groups.map((group) => <option key={group} value={group}>{group}</option>)}
        <option value={newFolderValue}>新建文件夹…</option>
      </select>
    </label>
    {creating && <label>新文件夹名称<input autoFocus aria-label="新文件夹名称" value={newName} disabled={busy} onChange={(event) => { setNewName(event.target.value); setError(''); }} /></label>}
    {duplicate && <p role="alert" className="qrs-source-dialog-error">该文件夹已存在，请直接选择它。</p>}
    {error && <p role="alert" className="qrs-source-dialog-error">{error}</p>}
    <div className="qrs-subscription-editor-actions">
      <button type="button" onClick={onClose} disabled={busy}>取消</button>
      <button type="submit" disabled={!canSubmit}>{busy ? '正在移动…' : '移动到此处'}</button>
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
