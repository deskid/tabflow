import { useState, useEffect, useCallback, useMemo } from 'react';

export function useBookmarks(targetWindowId?: number | null, query = '') {
  const [bookmarkTree, setBookmarkTree] = useState<chrome.bookmarks.BookmarkTreeNode[]>([]);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set(['1', '2']));
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setBookmarkTree(await chrome.bookmarks.getTree());
      setError('');
    } catch {
      setError('书签读取失败，请重新打开 TabFlow。');
    } finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    void refresh();
    const changed = () => { void refresh(); };
    chrome.bookmarks.onCreated.addListener(changed);
    chrome.bookmarks.onRemoved.addListener(changed);
    chrome.bookmarks.onChanged.addListener(changed);
    chrome.bookmarks.onMoved.addListener(changed);
    return () => {
      chrome.bookmarks.onCreated.removeListener(changed);
      chrome.bookmarks.onRemoved.removeListener(changed);
      chrome.bookmarks.onChanged.removeListener(changed);
      chrome.bookmarks.onMoved.removeListener(changed);
    };
  }, [refresh]);

  const searchResults = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const results: chrome.bookmarks.BookmarkTreeNode[] = [];
    if (!needle) return results;
    const visit = (nodes: chrome.bookmarks.BookmarkTreeNode[]) => {
      for (const node of nodes) {
        if (node.url && `${node.title} ${node.url}`.toLowerCase().includes(needle)) results.push(node);
        if (node.children) visit(node.children);
      }
    };
    visit(bookmarkTree);
    return results;
  }, [bookmarkTree, query]);

  const toggleFolder = (folderId: string) => {
    setExpandedFolderIds(previous => {
      const next = new Set(previous);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const openBookmark = async (url: string, newTab = true) => {
    if (targetWindowId === null) throw new Error('来源窗口不可用，请从浏览器窗口重新打开 TabFlow。');
    if (newTab) {
      await chrome.tabs.create({ url, active: true, ...(targetWindowId === undefined ? {} : { windowId: targetWindowId }) });
    } else {
      const current = await chrome.tabs.query({ active: true, ...(targetWindowId === undefined ? { currentWindow: true } : { windowId: targetWindowId }) });
      if (current[0]?.id) await chrome.tabs.update(current[0].id, { url });
    }
    if (targetWindowId !== undefined) await chrome.windows.update(targetWindowId, { focused: true });
  };

  const deleteBookmark = async (id: string) => {
    await chrome.bookmarks.remove(id);
    await refresh();
  };

  const saveTabsAsFolder = async (folderTitle: string, tabsToSave: Array<{ title?: string; url?: string }>) => {
    const links = tabsToSave.filter(tab => tab.url && !/^(chrome|chrome-extension|about):/.test(tab.url));
    if (!links.length) throw new Error('此分组没有可保存的网页。');
    const folder = await chrome.bookmarks.create({ parentId: '1', title: folderTitle || 'TabFlow 标签组' });
    let saved = 0;
    try {
      for (const tab of links) {
        await chrome.bookmarks.create({ parentId: folder.id, title: tab.title || tab.url!, url: tab.url! });
        saved++;
      }
    } catch {
      throw new Error(`已保存 ${saved}/${links.length} 个书签至“${folder.title}”，其余未保存，请检查书签后重试。`);
    } finally { await refresh(); }
    return saved;
  };

  return { bookmarkTree, searchResults, expandedFolderIds, loaded, error, toggleFolder, openBookmark, deleteBookmark, saveTabsAsFolder };
}
