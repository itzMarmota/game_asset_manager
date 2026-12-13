import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { StatusDefinition, generateId } from '../../core/schema';

interface StatusModalProps {
  statuses: StatusDefinition[];
  onClose: () => void;
  onSave: (statuses: StatusDefinition[]) => Promise<void>;
}

export function StatusModal({ statuses, onClose, onSave }: StatusModalProps) {
  const [list, setList] = useState<StatusDefinition[]>(() =>
    [...statuses].sort((a, b) => a.order - b.order).map((s) => ({ ...s }))
  );

  const addStatus = () => {
    setList((prev) => [
      ...prev,
      {
        id: generateId(),
        label: '新状态',
        color: '#2563eb',
        order: prev.length,
        isCompleted: false,
        isPlaceholder: false,
      },
    ]);
  };

  const updateItem = (idx: number, patch: Partial<StatusDefinition>) => {
    setList((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const removeItem = (idx: number) => {
    if (list.length <= 1) return;
    setList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = list
      .filter((s) => s.label.trim())
      .map((s, idx) => ({ ...s, label: s.label.trim(), order: idx }));
    if (cleaned.length === 0) return;
    await onSave(cleaned);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg bg-white border border-gray-200 shadow-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">管理资源状态</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div className="space-y-2 max-h-[55vh] overflow-y-auto">
            {list.map((status, idx) => (
              <div
                key={status.id}
                className="flex items-center gap-2 p-2 rounded-md bg-gray-50 border border-gray-200"
              >
                <input
                  type="color"
                  value={status.color}
                  onChange={(e) => updateItem(idx, { color: e.target.value })}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={status.label}
                  onChange={(e) => updateItem(idx, { label: e.target.value })}
                  className="flex-1 px-2 py-1 rounded border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
                />
                <label className="flex items-center gap-1 text-xs text-gray-600 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={status.isCompleted}
                    onChange={(e) => updateItem(idx, { isCompleted: e.target.checked })}
                  />
                  完成
                </label>
                <label className="flex items-center gap-1 text-xs text-gray-600 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={status.isPlaceholder}
                    onChange={(e) => updateItem(idx, { isPlaceholder: e.target.checked })}
                  />
                  占位
                </label>
                <button
                  type="button"
                  disabled={list.length <= 1}
                  onClick={() => removeItem(idx)}
                  className="p-1 text-gray-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addStatus}
            className="w-full py-1.5 rounded-md border border-dashed border-gray-300 hover:border-gray-400 text-xs text-gray-600 flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> 新增状态
          </button>

          <div className="pt-2 flex justify-end gap-2 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white cursor-pointer"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
