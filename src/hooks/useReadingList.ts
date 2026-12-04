import { useState, useEffect, useCallback } from 'react';

export interface ReadingEntry {
  title: string;
  url: string;
  hasBeenRead: boolean;
  creationTime?: number;
  updateTime?: number;
}

export function useReadingList(targetWindowId?: number | null) {
  const [entries, setEntries] = useState<ReadingEntry[]>([]);
  const [isSupported, setIsSupported] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!chrome.readingList?.query) {
      setIsSupported(false); setLoaded(true);
      return;
    }
    try {
      setEntries(await chrome.readingList.query({}));
      setError('');
    } catch {
      setError('稍后读读取失败，请重新打开 TabFlow。');
    } finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    void refresh();
    if (!chrome.readingList?.onEntryAdded) return;
    const changed = () => { void refresh(); };
    chrome.readingList.onEntryAdded.addListener(changed);
    chrome.readingList.onEntryRemoved.addListener(changed);
    chrome.readingList.onEntryUpdated.addListener(changed);
    return () => {
      chrome.readingList.onEntryAdded.removeListener(changed);
      chrome.readingList.onEntryRemoved.removeListener(changed);
      chrome.readingList.onEntryUpdated.removeListener(changed);
    };
  }, [refresh]);

  const addEntry = async (title: string, url: string) => {
    if (!/^https?:\/\//.test(url)) throw new Error('只能将普通网页添加到稍后读，请先切换到网页。');
    if ((await chrome.readingList.query({ url })).length) return false;
    await chrome.readingList.addEntry({ title, url, hasBeenRead: false });
    await refresh();
    return true;
  };

  const toggleRead = async (entry: ReadingEntry) => {
    await chrome.readingList.updateEntry({ url: entry.url, hasBeenRead: !entry.hasBeenRead });
    await refresh();
  };

  const removeEntry = async (url: string) => {
    await chrome.readingList.removeEntry({ url });
    await refresh();
  };

  const openEntry = async (entry: ReadingEntry) => {
    if (targetWindowId === null) throw new Error('来源窗口不可用，请从浏览器窗口重新打开 TabFlow。');
    await chrome.tabs.create({ url: entry.url, active: true, ...(targetWindowId === undefined ? {} : { windowId: targetWindowId }) });
    if (targetWindowId !== undefined) await chrome.windows.update(targetWindowId, { focused: true });
    if (!entry.hasBeenRead) await toggleRead(entry);
  };

  return {
    entries, unreadEntries: entries.filter(entry => !entry.hasBeenRead), isSupported, loaded, error,
    addEntry, toggleRead, removeEntry, openEntry,
  };
}
