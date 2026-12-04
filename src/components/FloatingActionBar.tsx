import React from 'react';
import { FolderPlus, VolumeX, Pin, Trash2, X } from 'lucide-react';

interface FloatingActionBarProps {
  selectedCount: number;
  onGroupSelected: () => void;
  onCloseSelected: () => void;
  onMuteSelected: () => void;
  onPinSelected: () => void;
  onClearSelection: () => void;
}

export const FloatingActionBar: React.FC<FloatingActionBarProps> = ({
  selectedCount,
  onGroupSelected,
  onCloseSelected,
  onMuteSelected,
  onPinSelected,
  onClearSelection,
}) => {
  if (selectedCount === 0) return null;

  return (
    <div role="group" aria-label="所选标签操作" className="shrink-0 border-t-hairline border-[var(--accent-border)] bg-[var(--accent-subtle)]">
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-[var(--text-high)]">
        <div className="flex items-center gap-1.5 text-[12px] font-medium">
          <span className="min-w-5 h-5 px-1 rounded bg-[var(--blue-11)] flex items-center justify-center text-[12px] font-semibold text-[var(--blue-1)] tabular-nums">
            {selectedCount}
          </span>
          <span>已选</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onGroupSelected}
            title="成组"
            aria-label="将所选标签成组"
            className="icon-button"
          >
            <FolderPlus size={14} />
          </button>

          <button
            type="button"
            onClick={onMuteSelected}
            title="静音"
            aria-label="静音所选标签"
            className="icon-button"
          >
            <VolumeX size={14} />
          </button>

          <button
            type="button"
            onClick={onPinSelected}
            title="固定"
            aria-label="固定所选标签"
            className="icon-button"
          >
            <Pin size={14} />
          </button>

          <button
            type="button"
            onClick={onCloseSelected}
            title="关闭"
            aria-label="关闭所选标签"
            className="icon-button hover:!text-[var(--danger-text)]"
          >
            <Trash2 size={14} />
          </button>

          <button
            type="button"
            onClick={onClearSelection}
            title="取消"
            aria-label="取消选择标签"
            className="icon-button"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
