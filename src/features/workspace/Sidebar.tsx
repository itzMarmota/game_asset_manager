import { useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { CategoryDefinition, GroupNode } from '../../core/schema';
import { useProjectStore } from '../../store/useProjectStore';
import { CategoryModal } from './CategoryModal';
import { StatusModal } from './StatusModal';

export function Sidebar() {
  const {
    project,
    activeView,
    selectedCategoryId,
    selectedGroupId,
    setActiveView,
    selectCategory,
    selectGroup,
    addCategory,
    updateCategory,
    deleteCategory,
    addGroup,
    deleteGroup,
    updateStatuses,
  } = useProjectStore();

  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set());
  const [showAddCat, setShowAddCat] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDefinition | null>(null);
  const [showStatusModal, setShowStatusModal] = useState(false);

  if (!project) return null;

  const sortedCategories = [...project.categories].sort((a, b) => a.order - b.order);

  const toggleExpand = (catId: string) => {
    setExpandedCats((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const handlePromptAddGroup = async (categoryId: string, parentId: string | null) => {
    const name = window.prompt('请输入新分组名称（将同步创建子文件夹）：');
    if (!name?.trim()) return;
    await addGroup(categoryId, parentId, name.trim());
    setExpandedCats((prev) => new Set(prev).add(categoryId));
  };

  const renderGroupTree = (categoryId: string, parentId: string | null, depth: number) => {
    const children = project.groups
      .filter((g) => g.categoryId === categoryId && g.parentId === parentId)
      .sort((a, b) => a.order - b.order);

    if (children.length === 0) return null;

    return (
      <div className="space-y-0.5">
        {children.map((group: GroupNode) => {
          const active =
            activeView === 'workspace' &&
            selectedCategoryId === categoryId &&
            selectedGroupId === group.id;
          const count = project.entries.filter((e) => e.groupId === group.id).length;

          return (
            <div key={group.id}>
              <div
                style={{ paddingLeft: `${depth * 14 + 26}px` }}
                className={`group flex items-center justify-between pr-2 py-1 rounded-md text-xs cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
                onClick={() => selectGroup(categoryId, group.id)}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Folder className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                  <span className="truncate">{group.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] text-gray-400 group-hover:hidden">
                    {count}
                  </span>
                  <button
                    type="button"
                    title="新建子分组"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePromptAddGroup(categoryId, group.id);
                    }}
                    className="hidden group-hover:inline-flex p-0.5 text-gray-500 hover:text-blue-600 cursor-pointer"
                  >
                    <FolderPlus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="删除分组"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (
                        window.confirm(
                          `确定删除分组「${group.name}」吗？（其下条目将移至未分组，不会删除本地文件）`
                        )
                      ) {
                        deleteGroup(group.id);
                      }
                    }}
                    className="hidden group-hover:inline-flex p-0.5 text-gray-500 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              {renderGroupTree(categoryId, group.id, depth + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <aside className="w-60 shrink-0 border-r border-gray-200 bg-gray-50 flex flex-col">
      <div className="p-2.5 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveView('dashboard')}
          className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-2 cursor-pointer ${
            activeView === 'dashboard'
              ? 'bg-blue-600 text-white'
              : 'text-gray-700 hover:bg-gray-200/70'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          项目统计看板
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-medium text-gray-500">素材类别</span>
          <button
            type="button"
            onClick={() => setShowAddCat(true)}
            className="inline-flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> 添加
          </button>
        </div>

        {sortedCategories.length === 0 ? (
          <p className="text-xs text-gray-400 px-2 py-4 text-center">
            暂无素材类别
          </p>
        ) : (
          <div className="space-y-0.5">
            {sortedCategories.map((cat) => {
              const isExpanded = expandedCats.has(cat.id) || selectedCategoryId === cat.id;
              const isCatActive =
                activeView === 'workspace' &&
                selectedCategoryId === cat.id &&
                selectedGroupId === null;
              const entryCount = project.entries.filter((e) => e.categoryId === cat.id).length;

              return (
                <div key={cat.id} className="space-y-0.5">
                  <div
                    className={`group flex items-center justify-between px-1.5 py-1.5 rounded-md text-xs cursor-pointer ${
                      isCatActive
                        ? 'bg-blue-50 text-blue-700 font-medium'
                        : 'text-gray-700 hover:bg-gray-200/60'
                    }`}
                    onClick={() => {
                      selectCategory(cat.id);
                      setExpandedCats((prev) => new Set(prev).add(cat.id));
                    }}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(cat.id);
                        }}
                        className="p-0.5 text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {isCatActive ? (
                        <FolderOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      )}
                      <span className="truncate">{cat.name}</span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="text-[11px] text-gray-400 group-hover:hidden">
                        {entryCount}
                      </span>
                      <button
                        type="button"
                        title="新建分组"
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePromptAddGroup(cat.id, null);
                        }}
                        className="hidden group-hover:inline-flex p-0.5 text-gray-500 hover:text-blue-600 cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="编辑类别与自定义字段"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCat(cat);
                        }}
                        className="hidden group-hover:inline-flex p-0.5 text-gray-500 hover:text-gray-900 cursor-pointer"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="删除类别"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            window.confirm(
                              `确定从项目中移除类别「${cat.name}」及其下 ${entryCount} 条记录吗？（本地文件夹不会被删除）`
                            )
                          ) {
                            deleteCategory(cat.id);
                          }
                        }}
                        className="hidden group-hover:inline-flex p-0.5 text-gray-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && renderGroupTree(cat.id, null, 0)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="p-2.5 border-t border-gray-200">
        <button
          type="button"
          onClick={() => setShowStatusModal(true)}
          className="w-full px-2.5 py-1.5 rounded-md text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-200/60 flex items-center gap-2 cursor-pointer"
        >
          <Settings2 className="w-3.5 h-3.5" />
          管理资源状态
        </button>
      </div>

      {showAddCat && (
        <CategoryModal
          onClose={() => setShowAddCat(false)}
          onSave={async (data) => {
            await addCategory(data);
          }}
        />
      )}

      {editingCat && (
        <CategoryModal
          existing={editingCat}
          onClose={() => setEditingCat(null)}
          onSave={async (data) => {
            await updateCategory(editingCat.id, {
              name: data.name,
              customFields: data.customFields,
            });
          }}
        />
      )}

      {showStatusModal && (
        <StatusModal
          statuses={project.statuses}
          onClose={() => setShowStatusModal(false)}
          onSave={updateStatuses}
        />
      )}
    </aside>
  );
}
