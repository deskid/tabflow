import React, { useRef, useEffect } from 'react';
import { Search, Sparkles, ExternalLink, Settings, X, Archive } from 'lucide-react';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onTriggerAI: () => void;
  onOpenStandalone: () => void;
  onOpenSettings: () => void;
  isGrouping: boolean;
  groupingLabel?: string;
  targetAvailable?: boolean;
  onOpenArchive?: () => void;
  searchLabel: string;
  showSearch?: boolean;
  showGrouping?: boolean;
  archiveOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onTriggerAI,
  onOpenStandalone,
  onOpenSettings,
  isGrouping,
  groupingLabel,
  targetAvailable = true,
  onOpenArchive,
  searchLabel,
  showSearch = true,
  showGrouping = true,
  archiveOpen = false,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || document.querySelector('dialog[open], :popover-open')) return;
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input, textarea, select'))) return;
      if ((e.key === '/' && !e.metaKey && !e.ctrlKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p')) {
        const input = showSearch ? searchInputRef.current : document.querySelector<HTMLInputElement>('[aria-label="搜索归档"]');
        if (!input) return;
        e.preventDefault();
        input.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSearch]);

  return (
    <header className="shrink-0 p-2.5 pb-2 border-b-hairline border-[var(--border-subtle)] bg-[var(--app-bg)]">
      <div className={`flex flex-wrap items-center justify-between gap-2 ${showSearch ? 'mb-2' : ''}`}>
        <div className="flex items-center gap-1.5">
          <img
            src={chrome.runtime.getURL ? chrome.runtime.getURL("icons/icon48.png") : "icons/icon48.png"}
            alt=""
            className="w-5 h-5 rounded-md shrink-0 shadow-2xs"
          />
          <span className="font-semibold text-[14px] text-[var(--text-high)] tracking-tight">
            TabFlow
          </span>
        </div>

        <div className="flex items-center gap-1">
          {showGrouping && <button
            type="button"
            disabled={isGrouping || !targetAvailable}
            onClick={onTriggerAI}
            className="flex items-center gap-1.5 min-h-8 px-2 rounded-md bg-[var(--accent-subtle)] hover:bg-[var(--surface-hover)] border-hairline border-[var(--accent-border)] text-[var(--accent-text)] text-[12px] font-medium transition-colors duration-200 ease-out disabled:opacity-60"
            title="使用当前分类引擎整理标签页"
            aria-busy={isGrouping}
          >
            <Sparkles size={12} className={isGrouping ? 'animate-spin' : ''} />
            <span>{isGrouping ? (groupingLabel || '整理中') : '智能分组'}</span>
          </button>}

          <button
            type="button"
            onClick={onOpenStandalone}
            disabled={!targetAvailable}
            title="独立窗口打开"
            aria-label="独立窗口打开"
            className="icon-button"
          >
            <ExternalLink size={14} />
          </button>

          <button type="button" onClick={onOpenArchive} title="归档记录" aria-label="归档记录"
            aria-pressed={archiveOpen} className={`icon-button ${archiveOpen ? 'bg-[var(--accent-subtle)] text-[var(--accent-text)]' : ''}`}><Archive size={14} /></button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="设置"
            aria-label="设置"
            className="icon-button"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      {showSearch && <search aria-label={searchLabel} className="relative flex items-center">
        <Search size={14} className="absolute left-2.5 text-[var(--text-low)] pointer-events-none shrink-0" />
        <input
          ref={searchInputRef}
          type="search"
          aria-label={searchLabel}
          autoComplete="off"
          spellCheck={false}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              onSearchChange('');
              e.stopPropagation();
            }
          }}
          placeholder={searchLabel}
          className="w-full min-h-9 pl-8 pr-9 py-1.5 rounded-md bg-[var(--surface)] border-hairline border-[var(--border-subtle)] focus:border-[var(--accent-border)] text-[13px] text-[var(--text-high)] placeholder-[var(--text-medium)] transition-colors duration-200 ease-out"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => { onSearchChange(''); searchInputRef.current?.focus(); }}
            aria-label="清空搜索"
            className="icon-button absolute right-1"
          >
            <X size={13} />
          </button>
        ) : (
          <span className="absolute right-2 text-[12px] font-mono px-1 py-0.2 rounded bg-[var(--surface-hover)] text-[var(--text-medium)] pointer-events-none">
            /
          </span>
        )}
      </search>}
    </header>
  );
};
