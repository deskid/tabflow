import React, { useRef, useState } from 'react';
import { Pin, MoreHorizontal } from 'lucide-react';
import { FaviconImage } from './FaviconImage';
import { ActionPopover } from './ActionPopover';

interface PinnedTabsSectionProps {
  pinnedTabs: chrome.tabs.Tab[];
  activeTabId: number | null;
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  onUnpin: (tabId: number) => void;
}

export const PinnedTabsSection: React.FC<PinnedTabsSectionProps> = ({ pinnedTabs, activeTabId, onActivate, onClose, onUnpin }) => {
  const [menuTab, setMenuTab] = useState<number | null>(null);
  const anchors = useRef(new Map<number, HTMLButtonElement>());
  if (!pinnedTabs.length) return null;
  const activeMenu = pinnedTabs.find(tab => tab.id === menuTab);
  const anchor = menuTab === null ? null : anchors.current.get(menuTab);
  return <section aria-label="固定标签" className="px-1 py-2 border-b-hairline border-[var(--border-subtle)]">
    <h2 className="flex items-center gap-1.5 px-1 mb-1.5 text-[12px] font-medium text-[var(--text-medium)]"><Pin size={12} /><span>已固定 ({pinnedTabs.length})</span></h2>
    <div className={`grid ${pinnedTabs.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5`}>
      {pinnedTabs.map(tab => <div key={tab.id} className={`group flex items-center gap-1 min-w-0 pl-2 pr-0.5 rounded-md border-hairline ${tab.id === activeTabId ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)]' : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)]'}`}
        onAuxClick={event => { if (event.button === 1) { event.preventDefault(); onClose(tab.id!); } }}
        onContextMenu={event => { event.preventDefault(); setMenuTab(tab.id!); }}>
        <button type="button" aria-label={`切换到固定标签：${tab.title || '新标签页'}`} aria-current={tab.id === activeTabId ? 'page' : undefined}
          title={`${tab.title || ''}\n${tab.url || ''}`} onClick={() => onActivate(tab.id!)}
          className="flex flex-1 min-w-0 items-center gap-2 min-h-8 text-[12px] text-left rounded">
          <FaviconImage url={tab.url} favIconUrl={tab.favIconUrl} size={15} /><span className="truncate">{tab.title || '新标签页'}</span>
        </button>
        <button type="button" ref={element => { if (element) anchors.current.set(tab.id!, element); else anchors.current.delete(tab.id!); }}
          aria-label={`固定标签选项：${tab.title || '新标签页'}`} aria-expanded={menuTab === tab.id} className="icon-button row-action"
          onClick={() => setMenuTab(menuTab === tab.id ? null : tab.id!)}><MoreHorizontal size={13} /></button>
      </div>)}
    </div>
    {activeMenu && anchor && <ActionPopover anchor={anchor} label="固定标签选项" onClose={() => setMenuTab(null)}>
      <button type="button" className="action-item" onClick={() => { setMenuTab(null); onUnpin(activeMenu.id!); }}>取消固定</button>
      <hr />
      <button type="button" className="action-item text-[var(--danger-text)]" onClick={() => { setMenuTab(null); onClose(activeMenu.id!); }}>关闭标签</button>
    </ActionPopover>}
  </section>;
};
