import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  File,
  Paperclip,
  Plus,
  Search,
  Volume2,
} from 'lucide-react';
import {
  getGroupPath,
  getPreviewKind,
  getPrimaryFile,
} from '../../core/schema';
import { useProjectStore } from '../../store/useProjectStore';
import { ImageThumb } from '../../components/preview/ImageThumb';

export function EntryList() {
  const {
    dirHandle,
    project,
    selectedCategoryId,
    selectedGroupId,
    selectedEntryId,
    missingFilePaths,
    selectEntry,
    addEntry,
    importAndLinkFiles,
  } = useProjectStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [newEntryName, setNewEntryName] = useState('');
  const [dragOverEntryId, setDragOverEntryId] = useState<string | null>(null);

  const category = project?.categories.find((c) => c.id === selectedCategoryId);

  const descendantGroupIds = useMemo(() => {
    if (!project || !selectedGroupId) return null;
    const ids = new Set<string>([selectedGroupId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const g of project.groups) {
        if (g.parentId && ids.has(g.parentId) && !ids.has(g.id)) {
          ids.add(g.id);
          changed = true;
        }
      }
    }
    return ids;
  }, [project, selectedGroupId]);

  const filteredEntries = useMemo(() => {
    if (!project || !selectedCategoryId) return [];
    const q = search.trim().toLowerCase();
    return project.entries.filter((entry) => {
      if (entry.categoryId !== selectedCategoryId) return false;
      if (descendantGroupIds && (!entry.groupId || !descendantGroupIds.has(entry.groupId))) {
        return false;
      }
      if (statusFilter !== 'all' && entry.statusId !== statusFilter) return false;
      if (tagFilter !== 'all' && !entry.tagIds.includes(tagFilter)) return false;
      if (q) {
        const hay = [
          entry.name,
          entry.code ?? '',
          entry.assignee ?? '',
          entry.notes ?? '',
          ...Object.values(entry.customValues).map((v) => (v == null ? '' : String(v))),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [project, selectedCategoryId, descendantGroupIds, statusFilter, tagFilter, search]);

  if (!project || !dirHandle) return null;

  if (!category) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
        请在左侧选择或添加一个素材类别
      </div>
    );
  }

  const statusMap = new Map(project.statuses.map((s) => [s.id, s]));
  const tagMap = new Map(project.tags.map((t) => [t.id, t]));
  const activeGroupPath = selectedGroupId
    ? getGroupPath(selectedGroupId, project.groups)
    : null;

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntryName.trim()) return;
    await addEntry(category.id, selectedGroupId, newEntryName.trim());
    setNewEntryName('');
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-white">
      {/* 头部标题与快速新增 */}
      <div className="px-4 py-3 border-b border-gray-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5 truncate">
              <span>{category.name}</span>
              {activeGroupPath && (
                <span className="text-xs font-normal text-gray-500">
                  / {activeGroupPath}
                </span>
              )}
            </h2>
            <p className="text-[11px] text-gray-400 font-mono">
              /{category.folderName} · {filteredEntries.length} 条
            </p>
          </div>

          <form onSubmit={handleCreateEntry} className="flex items-center gap-1.5 shrink-0">
            <input
              type="text"
              placeholder="输入条目名称，回车新建"
              value={newEntryName}
              onChange={(e) => setNewEntryName(e.target.value)}
              className="w-48 px-2.5 py-1.5 rounded-md border border-gray-300 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={!newEntryName.trim()}
              className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> 新建
            </button>
          </form>
        </div>

        {/* 搜索与筛选 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索名称、编号、负责人、备注..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-700 focus:outline-none focus:border-blue-600"
          >
            <option value="all">全部状态</option>
            {[...project.statuses]
              .sort((a, b) => a.order - b.order)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
          </select>

          {project.tags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs text-gray-700 focus:outline-none focus:border-blue-600"
            >
              <option value="all">全部标签</option>
              {project.tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 条目列表 */}
      <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
        {filteredEntries.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 text-xs py-16">
            <p>暂无符合条件的资源条目</p>
            <p className="mt-1">在右上角新建条目，或拖拽文件到条目行关联</p>
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const status = statusMap.get(entry.statusId);
            const selected = selectedEntryId === entry.id;
            const primary = getPrimaryFile(entry);
            const primaryKind = primary ? getPreviewKind(primary.relPath) : null;
            const hasMissing = entry.files.some((f) => missingFilePaths.has(f.relPath));
            const groupPath = getGroupPath(entry.groupId, project.groups);

            return (
              <div
                key={entry.id}
                onClick={() => selectEntry(entry.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverEntryId(entry.id);
                }}
                onDragLeave={() => setDragOverEntryId(null)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setDragOverEntryId(null);
                  const dropped = Array.from(e.dataTransfer.files);
                  if (dropped.length > 0) {
                    await importAndLinkFiles(entry.id, dropped);
                    selectEntry(entry.id);
                  }
                }}
                className={`px-4 py-2.5 cursor-pointer flex items-center gap-3 ${
                  dragOverEntryId === entry.id
                    ? 'bg-blue-100'
                    : selected
                    ? 'bg-blue-50'
                    : 'hover:bg-gray-50'
                }`}
              >
                {primary && primaryKind === 'image' && !missingFilePaths.has(primary.relPath) ? (
                  <ImageThumb dirHandle={dirHandle} relPath={primary.relPath} />
                ) : (
                  <div className="w-8 h-8 rounded bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 text-gray-500">
                    {primaryKind === 'audio' ? (
                      <Volume2 className="w-4 h-4 text-gray-600" />
                    ) : primaryKind === 'model3d' ? (
                      <Box className="w-4 h-4 text-gray-600" />
                    ) : (
                      <File className="w-4 h-4 text-gray-400" />
                    )}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {entry.code && (
                      <span className="text-[11px] font-mono text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                        {entry.code}
                      </span>
                    )}
                    <span className="text-sm font-medium text-gray-900 truncate">
                      {entry.name}
                    </span>
                    {hasMissing && (
                      <span
                        title="存在缺失的本地文件"
                        className="inline-flex items-center gap-0.5 text-[11px] text-red-700 bg-red-50 border border-red-200 px-1.5 rounded"
                      >
                        <AlertTriangle className="w-3 h-3" /> 缺失
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-gray-500 truncate">
                    {groupPath && <span>{groupPath}</span>}
                    {entry.assignee && <span>负责人：{entry.assignee}</span>}
                    {entry.tagIds.length > 0 && (
                      <div className="flex items-center gap-1">
                        {entry.tagIds.slice(0, 3).map((tid) => {
                          const t = tagMap.get(tid);
                          return t ? (
                            <span
                              key={tid}
                              className="px-1.5 rounded bg-gray-100 text-gray-600 text-[10px]"
                            >
                              {t.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-xs ${
                      entry.files.length > 0 ? 'text-gray-600' : 'text-gray-300'
                    }`}
                    title="已关联文件数"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    {entry.files.length}
                  </span>

                  {status && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-gray-200 bg-white text-[11px] text-gray-700">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: status.color }}
                      />
                      {status.label}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
