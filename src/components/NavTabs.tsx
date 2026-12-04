import React from 'react';
import { Layers, Bookmark, BookOpen } from 'lucide-react';

export type MainTabType = 'tabs' | 'bookmarks' | 'readingList';
export const VIEW_LABELS: Record<MainTabType, string> = { tabs: '标签', bookmarks: '书签', readingList: '稍后读' };

interface NavTabsProps {
  activeTab: MainTabType | null;
  onChangeTab: (tab: MainTabType) => void;
  tabsCount: number;
  readingListUnreadCount: number;
}

export const NavTabs: React.FC<NavTabsProps> = ({ activeTab, onChangeTab, tabsCount, readingListUnreadCount }) => {
  const items = [
    { id: 'tabs' as const, icon: Layers, count: tabsCount },
    { id: 'bookmarks' as const, icon: Bookmark },
    { id: 'readingList' as const, icon: BookOpen, count: readingListUnreadCount || undefined },
  ];
  return (
    <nav aria-label="资料导航" className="shrink-0 px-2.5 py-1.5 border-b-hairline border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
      <div className="flex items-center gap-1 bg-[var(--surface)] p-0.5 rounded-lg">
        {items.map(({ id, icon: Icon, count }) => (
          <button key={id} type="button" aria-current={activeTab === id ? 'page' : undefined}
            aria-label={id === 'readingList' && count ? `稍后读，${count} 条未读` : VIEW_LABELS[id]}
            onClick={() => onChangeTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 min-h-8 px-1 rounded-md text-[12px] font-medium border-hairline transition-colors duration-150 ease-out ${
              activeTab === id ? 'bg-[var(--app-bg)] text-[var(--accent-text)] border-[var(--border-subtle)]' : 'text-[var(--text-medium)] hover:text-[var(--text-high)] border-transparent'
            }`}>
            <Icon size={14} className="shrink-0" /><span>{VIEW_LABELS[id]}</span>
            {count !== undefined && <span className="text-[var(--text-medium)] tabular-nums">{count}</span>}
          </button>
        ))}
      </div>
    </nav>
  );
};
