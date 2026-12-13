import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FolderSearch,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CustomValue, getGroupPath, getPrimaryFile } from '../../core/schema';
import { useProjectStore } from '../../store/useProjectStore';
import { MediaPreview } from '../../components/preview/MediaPreview';
import { FilePickerModal } from './FilePickerModal';

export function EntryInspector() {
  const {
    dirHandle,
    project,
    selectedEntryId,
    missingFilePaths,
    updateEntry,
    deleteEntry,
    linkExistingFile,
    importAndLinkFiles,
    unlinkFile,
    setPrimaryFile,
    addTag,
  } = useProjectStore();

  const [previewFileId, setPreviewFileId] = useState<string | null>(null);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const entry = project?.entries.find((e) => e.id === selectedEntryId);
  const category = project?.categories.find((c) => c.id === entry?.categoryId);

  useEffect(() => {
    setPreviewFileId(null);
  }, [selectedEntryId]);

  if (!project || !dirHandle) return null;

  if (!entry || !category) {
    return (
      <aside className="w-96 shrink-0 border-l border-gray-200 bg-gray-50 flex items-center justify-center p-6 text-xs text-gray-400 text-center">
        选中任意资源条目查看详情、预览或关联文件
      </aside>
    );
  }

  const categoryGroups = project.groups.filter((g) => g.categoryId === category.id);
  const activePreviewFile =
    entry.files.find((f) => f.id === previewFileId) ?? getPrimaryFile(entry);

  const handleToggleTag = async (tagId: string) => {
    const next = entry.tagIds.includes(tagId)
      ? entry.tagIds.filter((id) => id !== tagId)
      : [...entry.tagIds, tagId];
    await updateEntry(entry.id, { tagIds: next });
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const tag = await addTag(newTagName.trim());
    if (tag && !entry.tagIds.includes(tag.id)) {
      await updateEntry(entry.id, { tagIds: [...entry.tagIds, tag.id] });
    }
    setNewTagName('');
  };

  const handleCustomFieldChange = async (key: string, value: CustomValue) => {
    await updateEntry(entry.id, {
      customValues: {
        ...entry.customValues,
        [key]: value,
      },
    });
  };

  return (
    <aside className="w-96 shrink-0 border-l border-gray-200 bg-gray-50 flex flex-col overflow-hidden">
      <div className="px-4 py-2.5 border-b border-gray-200 bg-white flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-700 truncate">条目详情</span>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`确定删除条目「${entry.name}」吗？（不会删除本地文件）`)) {
              deleteEntry(entry.id);
            }
          }}
          className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
          title="删除条目"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* 媒体预览区 */}
        {activePreviewFile && (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-gray-600">预览</label>
            <MediaPreview dirHandle={dirHandle} relPath={activePreviewFile.relPath} />
          </div>
        )}

        {/* 基本信息 */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-gray-600 mb-1">条目名称</label>
            <input
              type="text"
              value={entry.name}
              onChange={(e) => updateEntry(entry.id, { name: e.target.value })}
              className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-sm text-gray-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-gray-600 mb-1">编号（可选）</label>
              <input
                type="text"
                placeholder="如 VO_001"
                value={entry.code ?? ''}
                onChange={(e) =>
                  updateEntry(entry.id, { code: e.target.value || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs font-mono text-gray-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-600 mb-1">状态</label>
              <select
                value={entry.statusId}
                onChange={(e) => updateEntry(entry.id, { statusId: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
              >
                {[...project.statuses]
                  .sort((a, b) => a.order - b.order)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs text-gray-600 mb-1">所属分组</label>
              <select
                value={entry.groupId ?? ''}
                onChange={(e) =>
                  updateEntry(entry.id, { groupId: e.target.value || null })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
              >
                <option value="">未分组</option>
                {categoryGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {getGroupPath(g.id, project.groups)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-gray-600 mb-1">负责人/外包</label>
              <input
                type="text"
                placeholder="例如：配音演员A"
                value={entry.assignee ?? ''}
                onChange={(e) =>
                  updateEntry(entry.id, { assignee: e.target.value || undefined })
                }
                className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        {/* 关联文件 (0..N) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-700">
              关联本地文件 ({entry.files.length})
            </label>
            <button
              type="button"
              onClick={() => setShowFilePicker(true)}
              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <FolderSearch className="w-3.5 h-3.5" /> 关联已有文件
            </button>
          </div>

          {entry.files.length > 0 && (
            <div className="space-y-1">
              {entry.files.map((file) => {
                const isMissing = missingFilePaths.has(file.relPath);
                const isViewing = activePreviewFile?.id === file.id;
                return (
                  <div
                    key={file.id}
                    onClick={() => setPreviewFileId(file.id)}
                    className={`px-2.5 py-1.5 rounded-md border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      isViewing
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      {isMissing && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-red-600 shrink-0"
                          aria-label="文件缺失"
                        />
                      )}
                      <span
                        className={`truncate font-mono text-[11px] ${
                          isMissing ? 'text-red-600 line-through' : 'text-gray-800'
                        }`}
                        title={file.relPath}
                      >
                        {file.relPath.split('/').pop()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={file.isPrimary ? '主预览文件' : '设为主文件'}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPrimaryFile(entry.id, file.id);
                        }}
                        className={`p-0.5 rounded cursor-pointer ${
                          file.isPrimary
                            ? 'text-amber-500'
                            : 'text-gray-300 hover:text-gray-600'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        title="解除关联"
                        onClick={(e) => {
                          e.stopPropagation();
                          unlinkFile(entry.id, file.id);
                        }}
                        className="p-0.5 rounded text-gray-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 拖拽复制导入区 */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setDragOver(false);
              const files = Array.from(e.dataTransfer.files);
              if (files.length > 0) await importAndLinkFiles(entry.id, files);
            }}
            className={`block p-3 rounded-md border border-dashed text-center text-xs cursor-pointer ${
              dragOver
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-300 bg-white hover:border-gray-400 text-gray-500'
            }`}
          >
            <input
              type="file"
              multiple
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length > 0) await importAndLinkFiles(entry.id, files);
                e.target.value = '';
              }}
            />
            <Upload className="w-4 h-4 mx-auto mb-1 text-gray-400" />
            <span>拖入或选择文件（自动复制到对应目录并关联）</span>
          </label>
        </div>

        {/* 标签 */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-gray-700">标签</label>
          <div className="flex flex-wrap gap-1.5">
            {project.tags.map((tag) => {
              const active = entry.tagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => handleToggleTag(tag.id)}
                  className={`px-2 py-0.5 rounded text-xs border cursor-pointer ${
                    active
                      ? 'bg-blue-50 border-blue-400 text-blue-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
          <form onSubmit={handleAddTag} className="flex gap-1.5">
            <input
              type="text"
              placeholder="新增标签..."
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              className="flex-1 px-2.5 py-1 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={!newTagName.trim()}
              className="px-2.5 py-1 rounded-md border border-gray-300 bg-white hover:bg-gray-100 text-xs text-gray-700 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* 类别自定义字段 */}
        {category.customFields.length > 0 && (
          <div className="space-y-2.5">
            <label className="text-xs font-medium text-gray-700">
              {category.name}属性
            </label>
            {category.customFields.map((field) => {
              const val = entry.customValues[field.key];
              return (
                <div key={field.key}>
                  <label className="block text-xs text-gray-600 mb-1">
                    {field.label}
                  </label>
                  {field.type === 'text' && (
                    <input
                      type="text"
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) =>
                        handleCustomFieldChange(field.key, e.target.value || null)
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
                    />
                  )}
                  {field.type === 'multiline' && (
                    <textarea
                      rows={3}
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) =>
                        handleCustomFieldChange(field.key, e.target.value || null)
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600 resize-y"
                    />
                  )}
                  {field.type === 'number' && (
                    <input
                      type="number"
                      value={typeof val === 'number' ? val : ''}
                      onChange={(e) =>
                        handleCustomFieldChange(
                          field.key,
                          e.target.value === '' ? null : Number(e.target.value)
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
                    />
                  )}
                  {field.type === 'select' && (
                    <select
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) =>
                        handleCustomFieldChange(field.key, e.target.value || null)
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600"
                    >
                      <option value="">请选择</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}
                  {field.type === 'boolean' && (
                    <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          handleCustomFieldChange(field.key, e.target.checked)
                        }
                      />
                      <span>是</span>
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 备注 */}
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">备注</label>
          <textarea
            rows={3}
            placeholder="记录修改意见、外包沟通记录等..."
            value={entry.notes ?? ''}
            onChange={(e) =>
              updateEntry(entry.id, { notes: e.target.value || undefined })
            }
            className="w-full px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-900 focus:outline-none focus:border-blue-600 resize-y"
          />
        </div>
      </div>

      {showFilePicker && (
        <FilePickerModal
          dirHandle={dirHandle}
          defaultSubDir={category.folderName}
          alreadyLinkedPaths={new Set(entry.files.map((f) => f.relPath))}
          onSelect={(relPath) => linkExistingFile(entry.id, relPath)}
          onClose={() => setShowFilePicker(false)}
        />
      )}
    </aside>
  );
}
