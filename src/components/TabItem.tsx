import React, { useRef, useState } from 'react';
import { Volume2, VolumeX, Moon, X, MoreHorizontal } from 'lucide-react';
import { FaviconImage } from './FaviconImage';
import { ActionPopover } from './ActionPopover';

interface TabItemProps {
  tab: chrome.tabs.Tab;
  isActive: boolean;
  isSelected: boolean;
  density: 'comfortable' | 'compact';
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  onToggleSelect: (tabId: number) => void;
  onToggleMute: (tabId: number, currentMuted?: boolean) => void;
  onTogglePin: (tabId: number, currentPinned?: boolean) => void;
  onDiscard: (tabId: number) => void;
  onDuplicate: (tabId: number) => void;
  onDragStart: (e: React.DragEvent, tabId: number) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent, tabId: number) => void;
  onDrop: (e: React.DragEvent, tabId: number) => void;
  cleanupProtected?: boolean;
  onToggleCleanupProtection?: (tabId: number, protect: boolean) => void;
  onProtectSite?: (url: string) => void;
}

export const TabItem: React.FC<TabItemProps> = ({
  tab, isActive, isSelected, density, onActivate, onClose, onToggleSelect, onToggleMute, onTogglePin,
  onDiscard, onDuplicate, onDragStart, onDragEnd, onDragOver, onDrop, cleanupProtected, onToggleCleanupProtection, onProtectSite,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const tabId = tab.id!;
  const title = tab.title || '新标签页';
  const isMuted = tab.mutedInfo?.muted;
  const act = (action: () => void) => { setShowMenu(false); action(); };

  return <div className="relative">
    <div draggable onDragStart={event => onDragStart(event, tabId)} onDragEnd={onDragEnd}
      onDragOver={event => onDragOver(event, tabId)} onDrop={event => onDrop(event, tabId)}
      onAuxClick={event => { if (event.button === 1) { event.preventDefault(); onClose(tabId); } }}
      onContextMenu={event => { event.preventDefault(); setShowMenu(true); }}
      className={`group flex items-center gap-1 px-1 rounded-md border-hairline transition-colors duration-150 ease-out ${
        density === 'compact' ? 'min-h-8 text-[12px]' : 'min-h-10 text-[13px]'
      } ${isActive ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-[var(--accent-text)]' : isSelected
        ? 'bg-[var(--surface-active)] border-[var(--border-interactive)] text-[var(--text-high)]'
        : 'hover:bg-[var(--surface)] border-transparent text-[var(--text-high)]'}`}>
      <label className={`flex items-center justify-center shrink-0 w-6 min-h-7 rounded cursor-pointer ${isSelected ? '' : 'row-action'}`}>
        <input type="checkbox" checked={isSelected} onChange={() => onToggleSelect(tabId)}
          aria-label={`选择标签：${title}`} className="w-3.5 h-3.5" />
      </label>
      <button type="button" aria-label={`切换到：${title}`} aria-current={isActive ? 'page' : undefined}
        title={`${title}\n${tab.url || ''}`}
        className={`flex items-center gap-2 min-w-0 flex-1 self-stretch text-left rounded ${isActive ? 'font-medium' : ''}`}
        onClick={event => { if (event.ctrlKey || event.metaKey) onToggleSelect(tabId); else onActivate(tabId); }}>
        <FaviconImage url={tab.url} favIconUrl={tab.favIconUrl} size={15} />
        <span className="truncate flex-1">{title}</span>
      </button>
      {(tab.audible || isMuted) && <button type="button" onClick={() => onToggleMute(tabId, isMuted)}
        title={isMuted ? '取消静音' : '静音'} aria-label={`${isMuted ? '取消静音' : '静音'}：${title}`} className="icon-button">
        {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} className="text-[var(--success-text)]" />}
      </button>}
      {tab.discarded && <span title="已休眠" aria-label="已休眠" className="text-[var(--text-medium)] shrink-0"><Moon size={13} /></span>}
      <button ref={menuButton} type="button" title="标签选项" aria-label={`标签选项：${title}`} aria-expanded={showMenu}
        onClick={() => setShowMenu(value => !value)} className="icon-button row-action"><MoreHorizontal size={14} /></button>
      <button type="button" onClick={() => onClose(tabId)} title="关闭标签页" aria-label={`关闭标签：${title}`}
        className="icon-button row-action hover:!text-[var(--danger-text)]"><X size={14} /></button>
    </div>
    {showMenu && menuButton.current && <ActionPopover anchor={menuButton.current} label={`${title}的标签选项`} onClose={() => setShowMenu(false)}>
      {onToggleCleanupProtection && <button type="button" className="action-item"
        onClick={() => act(() => onToggleCleanupProtection(tabId, !cleanupProtected))}>{cleanupProtected ? '允许自动清理此标签' : '本次会话保留此标签'}</button>}
      {onProtectSite && /^https?:\/\//.test(tab.url ?? '') && <button type="button" className="action-item"
        onClick={() => act(() => onProtectSite(tab.url!))}>保护此网站</button>}
      <hr />
      <button type="button" className="action-item" onClick={() => act(() => onTogglePin(tabId, tab.pinned))}>{tab.pinned ? '取消固定' : '固定标签'}</button>
      <button type="button" className="action-item" onClick={() => act(() => onToggleMute(tabId, isMuted))}>{isMuted ? '恢复声音' : '静音'}</button>
      <button type="button" className="action-item" onClick={() => act(() => onDuplicate(tabId))}>复制标签</button>
      <button type="button" disabled={isActive || tab.discarded} className="action-item disabled:opacity-50" onClick={() => act(() => onDiscard(tabId))}>{isActive ? '当前标签无法休眠' : tab.discarded ? '已休眠' : '挂起休眠'}</button>
      <hr />
      <button type="button" className="action-item text-[var(--danger-text)]" onClick={() => act(() => onClose(tabId))}>关闭标签<X size={14} /></button>
    </ActionPopover>}
  </div>;
};
