import React, { useEffect, useState, useMemo, useSyncExternalStore } from 'react';
import { X, Search } from 'lucide-react';
import { cancelBuiltinModel, checkBuiltinModel, getBuiltinModelState, subscribeBuiltinModel } from './services/builtinModel';
import { BuiltinModelStatus } from './components/BuiltinModelStatus';
import { useTabsManager, type GroupingExecutionResult } from './hooks/useTabsManager';
import { GroupingResultNotice } from './components/GroupingResultNotice';
import { useBookmarks } from './hooks/useBookmarks';
import { useReadingList } from './hooks/useReadingList';
import { useSettings } from './hooks/useSettings';
import { Header } from './components/Header';
import { NavTabs, VIEW_LABELS, type MainTabType } from './components/NavTabs';
import { TabItem } from './components/TabItem';
import { TabGroupHeader } from './components/TabGroupHeader';
import { PinnedTabsSection } from './components/PinnedTabsSection';
import { BookmarksView } from './components/BookmarksView';
import { ReadingListView } from './components/ReadingListView';
import { FloatingActionBar } from './components/FloatingActionBar';
import { StatusBar } from './components/StatusBar';
import { SettingsModal } from './components/SettingsModal';
import { UndoToast } from './components/UndoToast';
import { useCleanup } from './hooks/useCleanup';
import { ArchiveView } from './components/ArchiveView';
import { ConfirmDialog } from './components/ConfirmDialog';

export const App: React.FC = () => {
  const [currentTabType, setCurrentTabType] = useState<MainTabType>('tabs');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [dismissedBatch, setDismissedBatch] = useState('');
  const [groupingError, setGroupingError] = useState('');
  const [groupingResult, setGroupingResult] = useState<GroupingExecutionResult | null>(null);
  const [draggedTabId, setDraggedTabId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null);
  const [addingReading, setAddingReading] = useState(false);
  const [pendingClose, setPendingClose] = useState<{ ids: number[]; title: string; description: string } | null>(null);
  const cleanup = useCleanup();
  const {
    tabs, groups, activeTabId, currentWindowId, windowError, undoError, selectedTabIds, isGrouping, isUndoing,
    undoToastVisible, dismissUndoToast, activateTab, closeTab, closeTabs, createNewTab, toggleMute, togglePin,
    discardTab, duplicateTab, moveTab, toggleGroupCollapse, updateGroup, ungroupGroup, groupSelectedTabs,
    groupWithAI, undoGrouping, findDuplicates, toggleSelectTab, clearSelection,
  } = useTabsManager();
  const bookmarks = useBookmarks(currentWindowId, searchQuery);
  const reading = useReadingList(currentWindowId);
  const { settings, updateSettings, updateAISettings, error: settingsError } = useSettings();
  const builtinState = useSyncExternalStore(subscribeBuiltinModel, getBuiltinModelState);
  const builtinBusy = builtinState.busy === true;

  useEffect(() => {
    if (settings.aiSettings.provider === 'chrome_builtin' && !getBuiltinModelState().busy) void checkBuiltinModel().catch(() => {});
  }, [settings.aiSettings.provider]);
  useEffect(() => {
    if (settings.aiSettings.provider !== 'chrome_builtin' && builtinBusy) cancelBuiltinModel();
  }, [settings.aiSettings.provider, builtinBusy]);
  useEffect(() => {
    if (windowError && isGrouping && builtinBusy) cancelBuiltinModel();
  }, [windowError, isGrouping, builtinBusy]);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const performAction = async (action: () => Promise<unknown>, message?: string) => {
    setNotice(null);
    try {
      await action();
      if (message) setNotice({ message });
    } catch (error) {
      setNotice({ error: true, message: error instanceof Error ? error.message : '操作失败，请重试。' });
    }
  };
  const handleSearchChange = (query: string) => { setSearchQuery(query); clearSelection(); };
  const openArchive = () => { clearSelection(); setArchiveOpen(true); };
  const builtinBatchProgress = builtinState.totalTabs ? ` ${builtinState.completedTabs || 0}/${builtinState.totalTabs}` : '';
  const builtinGroupingLabel = builtinState.status === 'downloading'
    ? `下载中${builtinState.progress === undefined ? '' : ` ${Math.round(builtinState.progress * 100)}%`}`
    : builtinState.status === 'checking' ? '检测中'
      : builtinState.status === 'preparing' && !builtinState.completedTabs ? '初始化' : `整理中${builtinBatchProgress}`;

  const handleDragStart = (event: React.DragEvent, tabId: number) => {
    setDraggedTabId(tabId);
    event.dataTransfer.setData('text/plain', tabId.toString());
    event.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = (event: React.DragEvent) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; };
  const handleDrop = (event: React.DragEvent, targetTabId: number) => {
    event.preventDefault();
    const target = tabs.find(tab => tab.id === targetTabId);
    if (draggedTabId !== null && draggedTabId !== targetTabId && target) void performAction(() => moveTab(draggedTabId, target.index));
    setDraggedTabId(null);
  };

  const activeTab = tabs.find(tab => tab.id === activeTabId);
  const readingDisabledReason = currentWindowId === null ? '请从浏览器窗口重新打开 TabFlow。'
    : !/^https?:\/\//.test(activeTab?.url ?? '') ? '切换到普通网页后即可添加。'
      : reading.entries.some(entry => entry.url === activeTab?.url) ? '当前网页已在稍后读中。' : '';
  const addActiveReading = () => {
    if (!activeTab?.url || addingReading) return;
    const url = activeTab.url;
    setAddingReading(true);
    void performAction(async () => {
      const added = await reading.addEntry(activeTab.title || url, url);
      setNotice({ message: added ? '已添加到稍后读' : '当前网页已在稍后读中' });
    }).finally(() => setAddingReading(false));
  };

  const searching = Boolean(searchQuery.trim());
  const filteredTabs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return query ? tabs.filter(tab => `${tab.title || ''} ${tab.url || ''} ${groups.get(tab.groupId)?.title || ''}`.toLowerCase().includes(query)) : tabs;
  }, [tabs, groups, searchQuery]);
  const groupedStructure = useMemo(() => {
    const pinned: chrome.tabs.Tab[] = [];
    const ungrouped: chrome.tabs.Tab[] = [];
    const groupItems = new Map<number, chrome.tabs.Tab[]>();
    for (const tab of filteredTabs) {
      if (tab.pinned) pinned.push(tab);
      else if (groups.has(tab.groupId)) groupItems.set(tab.groupId, [...(groupItems.get(tab.groupId) ?? []), tab]);
      else ungrouped.push(tab);
    }
    return { pinned, ungrouped, groupItems };
  }, [filteredTabs, groups]);
  const duplicates = findDuplicates();
  const tabsVisible = !archiveOpen && currentTabType === 'tabs';

  const renderTab = (tab: chrome.tabs.Tab) => <TabItem key={tab.id} tab={tab} isActive={tab.id === activeTabId}
    isSelected={selectedTabIds.has(tab.id!)} density={settings.density}
    onActivate={id => { void performAction(() => activateTab(id)); }} onClose={id => { void performAction(() => closeTab(id)); }}
    onToggleSelect={toggleSelectTab} onToggleMute={(id, muted) => { void performAction(() => toggleMute(id, muted)); }}
    onTogglePin={(id, pinned) => { void performAction(() => togglePin(id, pinned)); }}
    onDiscard={id => { void performAction(() => discardTab(id)); }} onDuplicate={id => { void performAction(() => duplicateTab(id)); }}
    onDragStart={handleDragStart} onDragEnd={() => setDraggedTabId(null)} onDragOver={handleDragOver} onDrop={handleDrop}
    cleanupProtected={cleanup.protectedTabIds.includes(tab.id!)}
    onToggleCleanupProtection={(id, protect) => { void cleanup.protect('tab', id, protect).catch(() => {}); }}
    onProtectSite={url => { void cleanup.update({ protectedSites: [...new Set([...cleanup.config.protectedSites, new URL(url).hostname])] }).catch(() => {}); }} />;

  return <div className="flex flex-col h-dvh w-full bg-[var(--app-bg)] text-[var(--text-high)] font-sans select-none overflow-hidden">
    <Header searchQuery={searchQuery} onSearchChange={handleSearchChange}
      searchLabel={{ tabs: '搜索标签或分组', bookmarks: '搜索书签', readingList: '搜索稍后读' }[currentTabType]}
      showSearch={!archiveOpen} showGrouping={tabsVisible} archiveOpen={archiveOpen}
      onOpenArchive={() => { clearSelection(); setArchiveOpen(value => !value); }}
      onTriggerAI={async () => {
        setGroupingError(''); setGroupingResult(null);
        try { const result = await groupWithAI(settings.aiSettings); if (result) setGroupingResult(result); }
        catch (error) {
          if (!(error instanceof Error && error.name === 'AbortError')) setGroupingError(error instanceof Error ? error.message : 'AI 分类失败，请检查设置后重试。');
        }
      }}
      onOpenStandalone={() => { void performAction(async () => {
        const response = await chrome.runtime.sendMessage({ action: 'OPEN_STANDALONE_WINDOW', windowId: currentWindowId });
        if (!response?.success) throw new Error(response?.error || '无法打开独立窗口，请重试。');
      }); }}
      onOpenSettings={() => setIsSettingsOpen(true)} targetAvailable={currentWindowId !== null}
      isGrouping={isGrouping || isUndoing || (settings.aiSettings.provider === 'chrome_builtin' && builtinBusy)}
      groupingLabel={isUndoing ? '恢复中' : settings.aiSettings.provider === 'chrome_builtin' ? builtinGroupingLabel : undefined} />

    {windowError && <p role="alert" className="shrink-0 px-3 py-2 text-[12px] text-[var(--danger-text)] border-b-hairline border-[var(--border-subtle)]">{windowError}</p>}
    {settings.aiSettings.provider === 'chrome_builtin' && builtinBusy && <BuiltinModelStatus compact />}
    {groupingResult && <GroupingResultNotice result={groupingResult} onSettings={() => setIsSettingsOpen(true)} onDismiss={() => setGroupingResult(null)} />}
    {groupingError && <div role="alert" className="shrink-0 px-3 py-2 text-[12px] bg-[var(--surface)] border-b-hairline border-[var(--border-subtle)]">
      <p className="break-words text-[var(--danger-text)]">{groupingError}</p>
      <button type="button" onClick={() => setIsSettingsOpen(true)} className="mr-3 text-[var(--accent-text)]">检查 AI 设置</button>
      <button type="button" onClick={() => setGroupingError('')}>关闭</button>
    </div>}
    {cleanup.status.lastBatchId && cleanup.status.lastBatchId !== dismissedBatch && cleanup.entries.some(entry => entry.batchId === cleanup.status.lastBatchId) &&
      <div role="status" className="shrink-0 px-3 py-2 text-[12px] bg-[var(--surface)] border-b-hairline border-[var(--border-subtle)]">
        <p>{cleanup.status.message}</p><div className="flex gap-3 mt-1 text-[var(--accent-text)]">
          <button type="button" disabled={cleanup.busy || currentWindowId === null} onClick={() => { void cleanup.restore(cleanup.entries.filter(entry => entry.batchId === cleanup.status.lastBatchId).map(entry => entry.id), currentWindowId ?? undefined).catch(() => {}); }}>撤销</button>
          <button type="button" onClick={openArchive}>查看</button>
          <button type="button" onClick={() => setDismissedBatch(cleanup.status.lastBatchId!)}>关闭</button>
        </div>
      </div>}
    {cleanup.error && <div role="alert" className="shrink-0 px-3 py-1 text-[12px] text-[var(--danger-text)]">{cleanup.error}<button type="button" className="ml-2" onClick={cleanup.clearError}>关闭</button></div>}
    <NavTabs activeTab={archiveOpen ? null : currentTabType} tabsCount={tabs.length} readingListUnreadCount={reading.unreadEntries.length}
      onChangeTab={tab => { clearSelection(); setArchiveOpen(false); setCurrentTabType(tab); }} />

    <main id="workspace-content" tabIndex={-1} aria-label={archiveOpen ? '归档记录' : VIEW_LABELS[currentTabType]}
      className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 pt-1 scrollbar-thin">
      {archiveOpen && <ArchiveView cleanup={cleanup} windowId={currentWindowId} backLabel={`返回${VIEW_LABELS[currentTabType]}`} onBack={() => setArchiveOpen(false)} />}
      {tabsVisible && <>
        {searching && <p role="status" className="px-2 py-2 text-[12px] text-[var(--text-medium)]">找到 {filteredTabs.length} 个标签</p>}
        <PinnedTabsSection pinnedTabs={groupedStructure.pinned} activeTabId={activeTabId}
          onActivate={id => { void performAction(() => activateTab(id)); }} onClose={id => { void performAction(() => closeTab(id)); }}
          onUnpin={id => { void performAction(() => togglePin(id, true)); }} />
        {[...groupedStructure.groupItems].map(([groupId, groupTabs]) => {
          const group = groups.get(groupId)!;
          const allGroupTabs = tabs.filter(tab => tab.groupId === groupId);
          return <section key={groupId} aria-label={group.title || '未命名分组'}>
            <TabGroupHeader group={group} tabCount={groupTabs.length} totalCount={allGroupTabs.length} searching={searching}
              cleanupProtected={cleanup.protectedGroupIds.includes(group.id)}
              onToggleCleanupProtection={(id, protect) => { void cleanup.protect('group', id, protect).catch(() => {}); }}
              onToggleCollapse={(id, collapsed) => { void performAction(() => toggleGroupCollapse(id, collapsed)); }}
              onUpdateGroup={(id, updates) => { void performAction(() => updateGroup(id, updates)); }}
              onCloseGroup={() => setPendingClose({ ids: allGroupTabs.map(tab => tab.id!), title: `关闭“${group.title || '未命名分组'}”？`, description: `将关闭此分组的全部 ${allGroupTabs.length} 个标签。未保存的内容可能丢失。` })}
              onUngroup={id => { void performAction(() => ungroupGroup(id), '已解散分组，标签已保留'); }}
              onAddTabInGroup={id => { void performAction(() => createNewTab(id)); }}
              onSaveAsBookmarkFolder={title => { void performAction(async () => {
                const saved = await bookmarks.saveTabsAsFolder(title, allGroupTabs);
                setNotice({ message: `已保存 ${saved} 个书签到“${title}”` });
              }); }} />
            <div id={`group-tabs-${groupId}`} hidden={!searching && group.collapsed} className="pl-1.5 space-y-0.5 border-l-hairline border-[var(--border-subtle)] ml-1.5 my-0.5">
              {(searching || !group.collapsed) && groupTabs.map(renderTab)}
            </div>
          </section>;
        })}
        {groupedStructure.ungrouped.length > 0 && <section className="space-y-0.5 pt-1" aria-label="未分组标签">
          {groupedStructure.groupItems.size > 0 && <h2 className="text-[12px] font-medium text-[var(--text-medium)] px-2 py-1">未分组标签 ({groupedStructure.ungrouped.length})</h2>}
          {groupedStructure.ungrouped.map(renderTab)}
        </section>}
        {filteredTabs.length === 0 && <div className="p-8 text-center text-[13px] text-[var(--text-medium)]">
          <Search size={24} className="mx-auto mb-3" />
          <p>{currentWindowId === null && !windowError ? '正在读取标签…' : searching ? '未找到匹配标签' : '当前窗口没有标签'}</p>
          {searching && <button type="button" className="mt-2 px-2 text-[var(--accent-text)]" onClick={() => handleSearchChange('')}>清空搜索</button>}
        </div>}
      </>}
      {!archiveOpen && currentTabType === 'bookmarks' && <BookmarksView bookmarkTree={bookmarks.bookmarkTree} searchQuery={searchQuery}
        searchResults={bookmarks.searchResults} expandedFolderIds={bookmarks.expandedFolderIds} loaded={bookmarks.loaded} error={bookmarks.error}
        onClearSearch={() => handleSearchChange('')} onToggleFolder={bookmarks.toggleFolder}
        onOpenBookmark={url => { void performAction(() => bookmarks.openBookmark(url)); }}
        onDeleteBookmark={async id => { await bookmarks.deleteBookmark(id); setNotice({ message: '已删除书签' }); }} />}
      {!archiveOpen && currentTabType === 'readingList' && <ReadingListView entries={reading.entries} searchQuery={searchQuery}
        isSupported={reading.isSupported} loaded={reading.loaded} error={reading.error} addDisabledReason={readingDisabledReason} adding={addingReading}
        onClearSearch={() => handleSearchChange('')} onAddCurrentTab={addActiveReading}
        onToggleRead={entry => { void performAction(() => reading.toggleRead(entry)); }}
        onRemove={async url => { await reading.removeEntry(url); setNotice({ message: '已移除稍后读内容' }); }}
        onOpen={entry => { void performAction(() => reading.openEntry(entry)); }} />}
    </main>

    {notice && <div role={notice.error ? 'alert' : 'status'} className={`shrink-0 flex items-center gap-2 px-3 py-2 border-t-hairline border-[var(--border-subtle)] text-[12px] ${notice.error ? 'bg-[var(--danger-subtle)] text-[var(--danger-text)]' : 'bg-[var(--success-subtle)] text-[var(--success-text)]'}`}>
      <p className="min-w-0 flex-1 break-words">{notice.message}</p><button type="button" aria-label="关闭操作提示" onClick={() => setNotice(null)} className="icon-button"><X size={14} /></button>
    </div>}
    {tabsVisible && <>
      <UndoToast visible={undoToastVisible} busy={isUndoing} disabled={isGrouping} error={undoError} onUndo={undoGrouping} onDismiss={dismissUndoToast} />
      <FloatingActionBar selectedCount={selectedTabIds.size}
        onGroupSelected={() => { void performAction(() => groupSelectedTabs('新标签组', 'blue')); }}
        onCloseSelected={() => setPendingClose({ ids: [...selectedTabIds], title: `关闭所选 ${selectedTabIds.size} 个标签？`, description: '未保存的内容可能丢失。' })}
        onMuteSelected={() => { void performAction(async () => { await Promise.all([...selectedTabIds].map(id => toggleMute(id))); clearSelection(); }, '所选标签已静音'); }}
        onPinSelected={() => { void performAction(async () => { await Promise.all([...selectedTabIds].map(id => togglePin(id))); clearSelection(); }, '所选标签已固定'); }}
        onClearSelection={clearSelection} />
      <StatusBar totalTabs={tabs.length} discardedCount={tabs.filter(tab => tab.discarded).length} duplicateCount={duplicates.length}
        targetAvailable={currentWindowId !== null} onNewTab={() => { void performAction(() => createNewTab()); }}
        onCleanDuplicates={() => setPendingClose({ ids: duplicates.map(tab => tab.id!), title: `清理 ${duplicates.length} 个重复标签？`, description: '按完整网址识别，保留当前、固定和正在发声的标签。未保存的内容可能丢失。' })} />
    </>}
    {pendingClose && <ConfirmDialog title={pendingClose.title} description={pendingClose.description} confirmLabel={`关闭 ${pendingClose.ids.length} 个标签`}
      onClose={() => setPendingClose(null)} onConfirm={async () => { await closeTabs(pendingClose.ids); setNotice({ message: `已关闭 ${pendingClose.ids.length} 个标签` }); }} />}
    <SettingsModal currentWindowId={currentWindowId} isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)}
      settings={settings} error={settingsError} onUpdateSettings={updateSettings} onUpdateAISettings={updateAISettings} />
  </div>;
};
