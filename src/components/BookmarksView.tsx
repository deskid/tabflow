import React, { useState } from 'react';
import { Bookmark, Folder, FolderOpen, ChevronRight, ChevronDown, Trash2 } from 'lucide-react';
import { FaviconImage } from './FaviconImage';
import { ConfirmDialog } from './ConfirmDialog';

interface BookmarksViewProps {
  bookmarkTree: chrome.bookmarks.BookmarkTreeNode[];
  searchQuery: string;
  searchResults: chrome.bookmarks.BookmarkTreeNode[];
  expandedFolderIds: Set<string>;
  loaded: boolean;
  error: string;
  onClearSearch: () => void;
  onToggleFolder: (folderId: string) => void;
  onOpenBookmark: (url: string) => void;
  onDeleteBookmark: (id: string) => Promise<void>;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  bookmarkTree, searchQuery, searchResults, expandedFolderIds, loaded, error, onClearSearch, onToggleFolder, onOpenBookmark, onDeleteBookmark,
}) => {
  const [pendingDelete, setPendingDelete] = useState<chrome.bookmarks.BookmarkTreeNode | null>(null);
  const searching = Boolean(searchQuery.trim());
  const renderBookmark = (node: chrome.bookmarks.BookmarkTreeNode, depth = 0) => (
    <div key={node.id} className="group flex items-center gap-1 min-h-10 pr-1 rounded-md hover:bg-[var(--surface)]"
      style={{ paddingLeft: `${Math.min(depth, 6) * 10 + 8}px` }}>
      <button type="button" onClick={() => onOpenBookmark(node.url!)} aria-label={`打开书签：${node.title || node.url}`}
        title={`${node.title}\n${node.url}`} className="flex items-center gap-2 min-w-0 flex-1 py-2 rounded text-left text-[13px] text-[var(--text-high)]">
        <FaviconImage url={node.url} size={15} /><span className="truncate">{node.title || node.url}</span>
      </button>
      <button type="button" onClick={() => setPendingDelete(node)} title="删除书签" aria-label={`删除书签：${node.title || node.url}`}
        className="icon-button row-action hover:!text-[var(--danger-text)]"><Trash2 size={14} /></button>
    </div>
  );
  const renderNodes = (nodes: chrome.bookmarks.BookmarkTreeNode[], depth = 0): React.ReactNode => nodes.map(node => {
    if (node.url) return renderBookmark(node, depth);
    if (node.id === '0') return node.children ? renderNodes(node.children, depth) : null;
    const expanded = expandedFolderIds.has(node.id);
    return <div key={node.id}>
      <button type="button" onClick={() => onToggleFolder(node.id)} aria-expanded={expanded} aria-controls={`folder-${node.id}`}
        style={{ paddingLeft: `${Math.min(depth, 6) * 10 + 6}px` }}
        className="w-full flex items-center gap-1.5 min-h-9 pr-2 rounded-md hover:bg-[var(--surface)] text-[13px] font-medium text-[var(--text-high)] text-left">
        {expanded ? <ChevronDown size={14} className="shrink-0 text-[var(--text-medium)]" /> : <ChevronRight size={14} className="shrink-0 text-[var(--text-medium)]" />}
        {expanded ? <FolderOpen size={15} className="shrink-0 text-[var(--warning-text)]" /> : <Folder size={15} className="shrink-0 text-[var(--warning-text)]" />}
        <span className="truncate flex-1">{node.title || '书签文件夹'}</span><span className="text-[12px] font-normal text-[var(--text-medium)]">{node.children?.length ?? 0}</span>
      </button>
      <div id={`folder-${node.id}`} hidden={!expanded}>
        {expanded && (node.children?.length ? renderNodes(node.children, depth + 1) : <p className="pl-9 py-2 text-[12px] text-[var(--text-medium)]">此文件夹为空</p>)}
      </div>
    </div>;
  });

  return <div className="py-1">
    {error ? <p role="alert" className="p-3 text-[12px] text-[var(--danger-text)]">{error}</p> : !loaded ? <p role="status" className="p-6 text-center text-[13px] text-[var(--text-medium)]">正在加载书签…</p> : searching ? <>
      <p role="status" className="px-2 py-2 text-[12px] text-[var(--text-medium)]">找到 {searchResults.length} 个书签</p>
      {searchResults.length ? searchResults.map(node => renderBookmark(node)) : <div className="p-6 text-center text-[13px] text-[var(--text-medium)]">
        <Bookmark size={24} className="mx-auto mb-3" /><p>未找到匹配书签</p>
        <button type="button" onClick={onClearSearch} className="mt-2 px-2 text-[var(--accent-text)]">清空搜索</button>
      </div>}
    </> : renderNodes(bookmarkTree)}
    {pendingDelete && <ConfirmDialog title="删除书签？" description={`“${pendingDelete.title || pendingDelete.url}”将从 Chrome 书签中删除。TabFlow 无法撤销此操作。`}
      confirmLabel="删除书签" onConfirm={() => onDeleteBookmark(pendingDelete.id)} onClose={() => setPendingDelete(null)} />}
  </div>;
};
