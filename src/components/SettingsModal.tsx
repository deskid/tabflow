import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { X, Moon, Sun, Monitor, LayoutGrid, List, RotateCcw } from 'lucide-react';
import { UserSettings } from '../hooks/useSettings';
import { DEFAULT_GROUPING_PROMPT, type AISettings } from '../services/aiGrouper';
import { AIProviderSettings } from './AIProviderSettings';
import { GROUPING_PROMPT_PRESETS } from '../services/groupingPresets';
import { useCleanup } from '../hooks/useCleanup';
import { CleanupSettings } from './CleanupSettings';
import { ArchiveView } from './ArchiveView';
import { SelectField } from './SelectField';
import { CleanupPreview } from './CleanupPreview';
import { CleanupManagement } from './CleanupManagement';
import type { CleanupPlan } from '../services/cleanup';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  error?: string | null;
  onUpdateSettings: (updates: Partial<UserSettings>) => void;
  onUpdateAISettings: (aiUpdates: Partial<AISettings>) => void;
  currentWindowId?: number | null;
  variant?: 'dialog' | 'page';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  error,
  onUpdateSettings,
  onUpdateAISettings,
  currentWindowId,
  variant = 'dialog',
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const cleanup = useCleanup();
  const [view, setView] = useState<'settings' | 'cleanup' | 'preview' | 'archive'>('settings');
  const [preview, setPreview] = useState<CleanupPlan>();
  useLayoutEffect(() => {
    if (!isOpen) return;
    setView('settings');
    if (variant === 'page') return;
    const dialog = dialogRef.current!;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [isOpen, variant]);
  useLayoutEffect(() => {
    if (!isOpen) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    headingRef.current?.focus({ preventScroll: true });
  }, [isOpen, view]);
  const analyze = () => {
    setPreview(undefined); setView('preview');
    void cleanup.preview().then(setPreview).catch(() => {});
  };
  if (!isOpen) return null;

  const { theme, density, autoGroupNewTabs, aiSettings } = settings;
  const currentPrompt = aiSettings.customPrompt ?? DEFAULT_GROUPING_PROMPT;
  const currentPreset = currentPrompt === DEFAULT_GROUPING_PROMPT ? 'default'
    : GROUPING_PROMPT_PRESETS.find((preset) => preset.prompt === currentPrompt)?.id || 'custom';

  const content = (
      <section className={`flex flex-col min-h-0 w-full bg-[var(--app-bg)] p-4 text-[13px] text-[var(--text-high)] ${variant === 'page' ? 'h-full max-w-2xl mx-auto' : 'max-h-[calc(100dvh-24px)]'}`}>
        <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b-hairline border-[var(--border-subtle)]">
          <h2 ref={headingRef} id={headingId} tabIndex={-1} className="font-semibold text-[14px]">{{ settings: '偏好设置', cleanup: '清理管理', preview: '清理建议', archive: '归档记录' }[view]}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭设置"
            className="icon-button"
          >
            <X size={15} />
          </button>
        </div>

        <div ref={bodyRef} className="min-h-0 flex-1 py-3 px-0.5 space-y-4 overflow-y-auto scrollbar-thin">
          {view === 'preview' ? <CleanupPreview plan={preview} cleanup={cleanup} onBack={() => setView('cleanup')} onRefresh={analyze} /> : view === 'archive' ? <ArchiveView cleanup={cleanup} windowId={currentWindowId ?? null} backLabel="返回清理管理" onBack={() => setView('cleanup')} /> : view === 'cleanup' ? <CleanupManagement cleanup={cleanup} onBack={() => setView('settings')} onPreview={analyze} onOpenArchive={() => setView('archive')} /> : <>
          {error && <p role="alert" className="break-words text-[12px] text-[var(--danger-text)]">{error}</p>}
          <fieldset>
            <legend className="font-medium block mb-1.5 text-[12px] text-[var(--text-medium)]">外观主题</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'system', label: '跟随系统', icon: Monitor },
                { id: 'light', label: '浅色', icon: Sun },
                { id: 'dark', label: '暗黑', icon: Moon },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={theme === id}
                  onClick={() => onUpdateSettings({ theme: id as any })}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md border-hairline transition-colors duration-150 ease-out text-[12px] ${
                    theme === id
                      ? 'border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-medium)]'
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="font-medium block mb-1.5 text-[12px] text-[var(--text-medium)]">列表密度</legend>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={density === 'comfortable'}
                onClick={() => onUpdateSettings({ density: 'comfortable' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md border-hairline transition-colors duration-150 ease-out text-[12px] ${
                  density === 'comfortable'
                    ? 'border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-medium)]'
                }`}
              >
                <LayoutGrid size={13} />
                <span>舒适</span>
              </button>

              <button
                type="button"
                aria-pressed={density === 'compact'}
                onClick={() => onUpdateSettings({ density: 'compact' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md border-hairline transition-colors duration-150 ease-out text-[12px] ${
                  density === 'compact'
                    ? 'border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent-text)] font-medium'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-medium)]'
                }`}
              >
                <List size={13} />
                <span>紧凑</span>
              </button>
            </div>
          </fieldset>

          <div className="flex items-center justify-between p-2 rounded-md bg-[var(--surface)] border-hairline border-[var(--border-subtle)]">
            <div>
              <div className="font-medium text-[13px] text-[var(--text-high)]">新标签页自动归类</div>

            </div>
            <button
              type="button"
              role="switch"
              aria-label="新标签页自动归类"
              aria-checked={autoGroupNewTabs}
              onClick={() => onUpdateSettings({ autoGroupNewTabs: !autoGroupNewTabs })}
              className={`w-9 h-5 rounded-full p-0.5 transition-colors duration-200 ease-out flex items-center shrink-0 ${
                autoGroupNewTabs ? 'bg-[var(--accent-solid)] justify-end' : 'bg-[var(--border-interactive)] justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-2xs" />
            </button>
          </div>

          <div className="h-hairline bg-[var(--border-subtle)]" />

          <CleanupSettings cleanup={cleanup} currentModel={aiSettings} onManage={() => setView('cleanup')} />

          <AIProviderSettings active={isOpen} settings={aiSettings} onUpdate={onUpdateAISettings} />

          {aiSettings.provider !== 'heuristic' && <>
            <div className="h-hairline bg-[var(--border-subtle)]" />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="grouping-style" className="font-medium text-[12px] text-[var(--text-medium)]">
                  分组风格
                </label>
                <button
                  type="button"
                  onClick={() => onUpdateAISettings({ customPrompt: DEFAULT_GROUPING_PROMPT })}
                  title="重置为默认提示词"
                  className="flex items-center gap-1 text-[12px] text-[var(--accent-text)] hover:underline transition-colors duration-150 ease-out"
                >
                  <RotateCcw size={11} />
                  <span>恢复默认</span>
                </button>
              </div>

              <SelectField
                id="grouping-style"
                name="grouping-style"
                value={currentPreset}
                onChange={(event) => {
                  const preset = GROUPING_PROMPT_PRESETS.find((item) => item.id === event.target.value);
                  if (event.target.value === 'default') onUpdateAISettings({ customPrompt: DEFAULT_GROUPING_PROMPT });
                  else if (preset) onUpdateAISettings({ customPrompt: preset.prompt });
                }}
                containerClassName="mb-1.5"
              >
                <option value="default">默认</option>
                {GROUPING_PROMPT_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
                {currentPreset === 'custom' && <option value="custom">自定义</option>}
              </SelectField>

              <textarea
                aria-label="分组提示词"
                rows={4}
                value={currentPrompt}
                onChange={(e) => onUpdateAISettings({ customPrompt: e.target.value })}
                placeholder="输入自定义标签分组规则..."
                className="w-full p-2 rounded-md bg-[var(--app-bg)] border-hairline border-[var(--border-subtle)] focus:border-[var(--accent-border)] text-[12px] text-[var(--text-high)] placeholder-[var(--text-low)] outline-none leading-relaxed resize-y scrollbar-thin transition-colors duration-150 ease-out"
              />

            </div>
          </>}
          </>}
        </div>

        <div className="shrink-0 pt-2.5 border-t-hairline border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <span className="text-[12px] text-[var(--text-medium)]">更改自动保存</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-8 px-3.5 py-1 rounded-md bg-[var(--blue-11)] hover:bg-[var(--blue-12)] text-[var(--blue-1)] font-medium text-[12px] transition-colors duration-150 ease-out"
          >
            完成
          </button>
        </div>
      </section>
  );
  return variant === 'page' ? content : <dialog ref={dialogRef} aria-labelledby={headingId}
    onCancel={event => { event.preventDefault(); onClose(); }}
    className="m-auto w-[calc(100%_-_24px)] max-w-lg max-h-[calc(100dvh-24px)] overflow-hidden rounded-lg border-hairline border-[var(--border-interactive)] bg-[var(--app-bg)] p-0 text-[var(--text-high)]">
    {content}
  </dialog>;
};
