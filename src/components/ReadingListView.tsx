import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Trash2, Plus } from 'lucide-react';
import { FaviconImage } from './FaviconImage';
import { ConfirmDialog } from './ConfirmDialog';
import { ReadingEntry } from '../hooks/useReadingList';

interface ReadingListViewProps {
  entries: ReadingEntry[];
  searchQuery: string;
  isSupported: boolean;
  loaded: boolean;
  error: string;
  addDisabledReason: string;
  adding: boolean;
  onClearSearch: () => void;
  onAddCurrentTab: () => void;
  onToggleRead: (entry: ReadingEntry) => void;
  onRemove: (url: string) => Promise<void>;
  onOpen: (entry: ReadingEntry) => void;
}

export const ReadingListView: React.FC<ReadingListViewProps> = ({
  entries, searchQuery, isSupported, loaded, error, addDisabledReason, adding, onClearSearch, onAddCurrentTab, onToggleRead, onRemove, onOpen,
}) => {
  const [pendingDelete, setPendingDelete] = useState<ReadingEntry | null>(null);
  const query = searchQuery.trim().toLowerCase();
  const matches = entries.filter(entry => `${entry.title} ${entry.url}`.toLowerCase().includes(query));
  const unread = matches.filter(entry => !entry.hasBeenRead);
  const read = matches.filter(entry => entry.hasBeenRead);
  if (!isSupported) return <p className="p-6 text-center text-[13px] text-[var(--text-medium)]">此浏览器暂不支持稍后读，请更新 Chrome 后重试。</p>;

  const renderEntry = (entry: ReadingEntry) => <div key={entry.url}
    className="group flex items-center gap-1 px-2 py-1 rounded-md hover:bg-[var(--surface)] border-hairline border-transparent hover:border-[var(--border-subtle)]">
    <button type="button" onClick={() => onOpen(entry)} aria-label={`打开稍后读：${entry.title || entry.url}`} title={entry.url}
      className="flex items-center gap-2 min-w-0 flex-1 py-1 rounded text-left text-[13px] text-[var(--text-high)]">
      <FaviconImage url={entry.url} size={15} />
      <span className="min-w-0 flex-1"><span className="block truncate">{entry.title || entry.url}</span>
        <span className="block text-[12px] text-[var(--text-medium)] truncate">{new URL(entry.url).hostname}</span>
      </span>
    </button>
    <button type="button" onClick={() => onToggleRead(entry)} title={entry.hasBeenRead ? '标记未读' : '标记已读'}
      aria-label={`${entry.hasBeenRead ? '标记未读' : '标记已读'}：${entry.title || entry.url}`} className="icon-button">
      {entry.hasBeenRead ? <CheckCircle2 size={15} className="text-[var(--success-text)]" /> : <Circle size={15} />}
    </button>
    <button type="button" onClick={() => setPendingDelete(entry)} title="移除稍后读" aria-label={`移除稍后读：${entry.title || entry.url}`}
      className="icon-button row-action hover:!text-[var(--danger-text)]"><Trash2 size={14} /></button>
  </div>;

  return <div className="px-1 py-2 space-y-3">
    <div>
      <button type="button" onClick={onAddCurrentTab} disabled={Boolean(addDisabledReason) || adding || !loaded}
        aria-describedby={addDisabledReason ? 'reading-add-reason' : undefined} aria-busy={adding}
        className="w-full min-h-9 flex items-center justify-center gap-1.5 px-2.5 rounded-md bg-[var(--surface)] hover:bg-[var(--surface-hover)] border-hairline border-[var(--border-subtle)] text-[var(--accent-text)] text-[12px] font-medium disabled:opacity-60">
        <Plus size={14} /><span>{adding ? '正在添加…' : '添加当前标签页至稍后读'}</span>
      </button>
      {addDisabledReason && <p id="reading-add-reason" className="mt-1.5 px-1 text-[12px] text-[var(--text-medium)]">{addDisabledReason}</p>}
    </div>
    {error ? <p role="alert" className="text-[12px] text-[var(--danger-text)]">{error}</p> : !loaded ? <p role="status" className="p-6 text-center text-[13px] text-[var(--text-medium)]">正在加载稍后读…</p> : <>
      {query && <p role="status" className="px-1 text-[12px] text-[var(--text-medium)]">找到 {matches.length} 条内容</p>}
      {!matches.length ? <div className="py-8 text-center text-[13px] text-[var(--text-medium)]"><BookOpen size={24} className="mx-auto mb-3" />
        <p>{query ? '未找到匹配的稍后读内容' : '留住想读的网页，稍后继续'}</p>
        {query && <button type="button" onClick={onClearSearch} className="mt-2 px-2 text-[var(--accent-text)]">清空搜索</button>}
      </div> : <>
        {unread.length > 0 && <section aria-label="未读"><h2 className="px-1 mb-1 text-[12px] font-medium text-[var(--text-medium)]">未读 ({unread.length})</h2>{unread.map(renderEntry)}</section>}
        {read.length > 0 && <section aria-label="已读"><h2 className="px-1 mb-1 text-[12px] font-medium text-[var(--text-medium)]">已读 ({read.length})</h2>{read.map(renderEntry)}</section>}
      </>}
    </>}
    {pendingDelete && <ConfirmDialog title="移除稍后读？" description={`“${pendingDelete.title || pendingDelete.url}”将从 Chrome 稍后读中移除。已打开的网页会保留。`}
      confirmLabel="移除内容" onConfirm={() => onRemove(pendingDelete.url)} onClose={() => setPendingDelete(null)} />}
  </div>;
};
