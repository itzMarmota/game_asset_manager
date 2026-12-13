import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CategoryDefinition,
  CustomFieldDefinition,
  CustomFieldType,
  sanitizeFolderName,
} from '../../core/schema';
import { CATEGORY_PRESETS } from '../../core/presets';

interface CategoryModalProps {
  existing?: CategoryDefinition;
  onClose: () => void;
  onSave: (data: {
    name: string;
    folderName: string;
    customFields: CustomFieldDefinition[];
  }) => Promise<void>;
}

const FIELD_TYPES: { value: CustomFieldType; label: string }[] = [
  { value: 'text', label: '单行文本' },
  { value: 'multiline', label: '多行文本' },
  { value: 'number', label: '数字' },
  { value: 'select', label: '下拉单选' },
  { value: 'boolean', label: '是/否' },
];

export function CategoryModal({ existing, onClose, onSave }: CategoryModalProps) {
  const [name, setName] = useState(existing?.name ?? '');
  const [folderName, setFolderName] = useState(existing?.folderName ?? '');
  const [folderTouched, setFolderTouched] = useState(Boolean(existing));
  const [fields, setFields] = useState<CustomFieldDefinition[]>(
    existing?.customFields ?? []
  );
  const [saving, setSaving] = useState(false);

  const applyPreset = (presetKey: string) => {
    const preset = CATEGORY_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    setName(preset.name);
    setFolderName(preset.folderName);
    setFolderTouched(true);
    setFields(
      preset.customFields.map((f) => ({
        ...f,
        options: f.options ? [...f.options] : undefined,
      }))
    );
  };

  const addField = () => {
    setFields((prev) => [
      ...prev,
      { key: `field_${prev.length + 1}`, label: '', type: 'text' },
    ]);
  };

  const updateField = (idx: number, patch: Partial<CustomFieldDefinition>) => {
    setFields((prev) =>
      prev.map((f, i) => (i === idx ? { ...f, ...patch } : f))
    );
  };

  const removeField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const cleanedFields = fields
        .filter((f) => f.label.trim())
        .map((f, idx) => ({
          ...f,
          key: f.key.trim() || `field_${idx + 1}`,
          label: f.label.trim(),
          options:
            f.type === 'select'
              ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
              : undefined,
        }));
      await onSave({
        name: name.trim(),
        folderName: sanitizeFolderName(folderName || name),
        customFields: cleanedFields,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg bg-white border border-gray-200 shadow-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            {existing ? '编辑素材类别' : '添加素材类别'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4 max-h-[80vh] overflow-y-auto">
          {!existing && (
            <div>
              <label className="block text-xs text-gray-500 mb-1.5">
                快速套用预设模板（可选）
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_PRESETS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => applyPreset(p.key)}
                    className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                类别名称 *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!folderTouched) setFolderName(sanitizeFolderName(val));
                }}
                placeholder="例如：动作捕捉"
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                对应子文件夹名 {existing ? '(不可更改)' : '*'}
              </label>
              <input
                type="text"
                required
                disabled={Boolean(existing)}
                value={folderName}
                onChange={(e) => {
                  setFolderTouched(true);
                  setFolderName(e.target.value);
                }}
                placeholder="例如：Mocap"
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 text-sm font-mono text-gray-900 disabled:bg-gray-100 disabled:text-gray-500 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-gray-700">
                专属自定义字段（同步导出到 Excel）
              </label>
              <button
                type="button"
                onClick={addField}
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> 添加字段
              </button>
            </div>

            {fields.length === 0 ? (
              <p className="text-xs text-gray-400 py-3 text-center border border-dashed border-gray-300 rounded-md">
                暂无专属字段
              </p>
            ) : (
              <div className="space-y-2">
                {fields.map((field, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-md bg-gray-50 border border-gray-200 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="字段名（如：台词）"
                        value={field.label}
                        onChange={(e) => updateField(idx, { label: e.target.value })}
                        className="flex-1 px-2.5 py-1 rounded border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
                      />
                      <select
                        value={field.type}
                        onChange={(e) =>
                          updateField(idx, { type: e.target.value as CustomFieldType })
                        }
                        className="px-2 py-1 rounded border border-gray-300 bg-white text-xs text-gray-700 focus:outline-none"
                      >
                        {FIELD_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeField(idx)}
                        className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {field.type === 'select' && (
                      <input
                        type="text"
                        placeholder="选项，用逗号分隔（如：UI, 立绘, 贴图）"
                        value={(field.options ?? []).join(', ')}
                        onChange={(e) =>
                          updateField(idx, {
                            options: e.target.value.split(/[,，]/),
                          })
                        }
                        className="w-full px-2.5 py-1 rounded border border-gray-300 bg-white text-xs text-gray-700 focus:outline-none focus:border-blue-600"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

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
              disabled={saving || !name.trim()}
              className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
            >
              {saving ? '保存中...' : existing ? '保存修改' : '创建类别'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
