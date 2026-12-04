import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronRight, MoreHorizontal, Plus, Trash2, BookmarkPlus } from 'lucide-react';
import { ChromeGroupColor, CHROME_GROUP_COLORS } from '../services/aiGrouper';
import { TabGroupData } from '../hooks/useTabsManager';
import { ActionPopover } from './ActionPopover';

interface TabGroupHeaderProps {
  group: TabGroupData;
  tabCount: number;
  totalCount: number;
  searching: boolean;
  onToggleCollapse: (groupId: number, currentCollapsed: boolean) => void;
  onUpdateGroup: (groupId: number, updates: { title?: string; color?: ChromeGroupColor }) => void;
  onCloseGroup: (groupId: number) => void;
  onUngroup: (groupId: number) => void;
  onAddTabInGroup: (groupId: number) => void;
  onSaveAsBookmarkFolder: (groupTitle: string, groupId: number) => void;
  cleanupProtected?: boolean;
  onToggleCleanupProtection?: (groupId: number, protect: boolean) => void;
}

const RADIX_COLOR_MAP: Record<ChromeGroupColor, { bg: string; border: string; text: string; badge: string }> = {
  grey: { bg: 'bg-[var(--slate-3)]', border: 'border-[var(--slate-6)]', text: 'text-[var(--slate-12)]', badge: 'bg-[var(--slate-9)]' },
  blue: { bg: 'bg-[var(--blue-3)]', border: 'border-[var(--blue-6)]', text: 'text-[var(--blue-11)]', badge: 'bg-[var(--blue-9)]' },
  red: { bg: 'bg-[var(--red-3)]', border: 'border-[var(--red-6)]', text: 'text-[var(--red-11)]', badge: 'bg-[var(--red-9)]' },
  yellow: { bg: 'bg-[var(--amber-3)]', border: 'border-[var(--amber-6)]', text: 'text-[var(--amber-11)]', badge: 'bg-[var(--amber-9)]' },
  green: { bg: 'bg-[var(--green-3)]', border: 'border-[var(--green-6)]', text: 'text-[var(--green-11)]', badge: 'bg-[var(--green-9)]' },
  pink: { bg: 'bg-[var(--pink-3)]', border: 'border-[var(--pink-6)]', text: 'text-[var(--pink-11)]', badge: 'bg-[var(--pink-9)]' },
  purple: { bg: 'bg-[var(--purple-3)]', border: 'border-[var(--purple-6)]', text: 'text-[var(--purple-11)]', badge: 'bg-[var(--purple-9)]' },
  cyan: { bg: 'bg-[var(--cyan-3)]', border: 'border-[var(--cyan-6)]', text: 'text-[var(--cyan-11)]', badge: 'bg-[var(--cyan-9)]' },
};

const COLOR_LABELS: Record<ChromeGroupColor, string> = { grey: '灰色', blue: '蓝色', red: '红色', yellow: '黄色', green: '绿色', pink: '粉色', purple: '紫色', cyan: '青色' };

export const TabGroupHeader: React.FC<TabGroupHeaderProps> = ({
  group, tabCount, totalCount, searching, onToggleCollapse, onUpdateGroup, onCloseGroup, onUngroup,
  onAddTabInGroup, onSaveAsBookmarkFolder, cleanupProtected, onToggleCleanupProtection,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempTitle, setTempTitle] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);
  const title = group.title || '未命名分组';
  const colors = RADIX_COLOR_MAP[group.color] || RADIX_COLOR_MAP.grey;
  const expanded = searching || !group.collapsed;
  const edit = () => { cancelled.current = false; setTempTitle(group.title || ''); setIsEditing(true); };
  const submit = () => {
    if (cancelled.current) return;
    cancelled.current = true;
    setIsEditing(false);
    if (tempTitle.trim() !== group.title) onUpdateGroup(group.id, { title: tempTitle.trim() || '未命名分组' });
    menuButton.current?.focus();
  };
  const act = (action: () => void) => { setShowMenu(false); action(); };

  return <div className="relative mt-2 mb-1">
    <div className={`group flex items-center gap-1 px-1 min-h-9 rounded-md border-hairline ${colors.bg} ${colors.border}`}>
      {isEditing ? <input type="text" autoFocus aria-label="分组名称" value={tempTitle}
        onFocus={event => event.currentTarget.select()} onChange={event => setTempTitle(event.target.value)} onBlur={submit}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') { event.preventDefault(); submit(); }
          if (event.key === 'Escape') { event.preventDefault(); cancelled.current = true; setIsEditing(false); menuButton.current?.focus(); }
        }} className="min-w-0 flex-1 mx-1 px-2 py-1 rounded bg-[var(--app-bg)] border-hairline border-[var(--accent-border)] text-[13px] text-[var(--text-high)]" /> :
        <button type="button" disabled={searching} aria-expanded={expanded} aria-controls={`group-tabs-${group.id}`}
          onClick={() => onToggleCollapse(group.id, group.collapsed)} onKeyDown={event => { if (event.key === 'F2') { event.preventDefault(); edit(); } }}
          title={searching ? '搜索期间展开匹配标签，清空搜索后恢复折叠状态' : title}
          className="flex items-center gap-1.5 min-w-0 flex-1 self-stretch rounded px-1 text-left">
          {expanded ? <ChevronDown size={14} className="text-[var(--text-medium)] shrink-0" /> : <ChevronRight size={14} className="text-[var(--text-medium)] shrink-0" />}
          <span className={`w-2 h-2 rounded-full shrink-0 ${colors.badge}`} />
          <span className={`text-[13px] font-medium truncate ${colors.text}`}>{title}</span>
          <span className="text-[12px] font-normal text-[var(--text-medium)] shrink-0 tabular-nums">{searching ? `${tabCount}/${totalCount}` : totalCount}</span>
        </button>}
      <button type="button" onClick={() => onAddTabInGroup(group.id)} title="在组内新建标签" aria-label={`在“${title}”内新建标签`}
        className="icon-button row-action"><Plus size={14} /></button>
      <button ref={menuButton} type="button" onClick={() => setShowMenu(value => !value)} title="分组选项" aria-label={`分组选项：${title}`} aria-expanded={showMenu}
        className="icon-button"><MoreHorizontal size={14} /></button>
    </div>
    {showMenu && menuButton.current && <ActionPopover anchor={menuButton.current} label={`${title}的分组选项`} onClose={() => setShowMenu(false)}>
      <div role="group" aria-label="分组颜色" className="flex items-center justify-between gap-0.5 py-1">
        {CHROME_GROUP_COLORS.map(color => <button key={color} type="button" aria-label={COLOR_LABELS[color]} aria-pressed={group.color === color}
          onClick={() => onUpdateGroup(group.id, { color })} className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--surface)]">
          <span className={`w-3.5 h-3.5 rounded-full ${RADIX_COLOR_MAP[color].badge} ${group.color === color ? 'ring-2 ring-offset-2 ring-offset-[var(--app-bg)] ring-[var(--text-medium)]' : ''}`} />
        </button>)}
      </div>
      <hr />
      <button type="button" className="action-item" onClick={() => act(edit)}>重命名</button>
      <button type="button" className="action-item" onClick={() => act(() => onSaveAsBookmarkFolder(title, group.id))}>存为书签文件夹<BookmarkPlus size={14} /></button>
      {onToggleCleanupProtection && <button type="button" className="action-item" onClick={() => act(() => onToggleCleanupProtection(group.id, !cleanupProtected))}>
        {cleanupProtected ? '允许自动清理此分组' : '本次会话保护此分组'}
      </button>}
      <button type="button" className="action-item" onClick={() => act(() => onUngroup(group.id))}>解散分组，保留标签</button>
      <hr />
      <button type="button" className="action-item text-[var(--danger-text)]" onClick={() => act(() => onCloseGroup(group.id))}>关闭整组 ({totalCount})<Trash2 size={14} /></button>
    </ActionPopover>}
  </div>;
};
