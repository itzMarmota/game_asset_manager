import { useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  ExcelImportPlan,
  applyExcelImportPlan,
  parseExcelImportDiff,
} from '../../core/excel';
import { ensureDirectory } from '../../fs/localFs';
import { useProjectStore } from '../../store/useProjectStore';

interface ExcelImportModalProps {
  onClose: () => void;
}

export function ExcelImportModal({ onClose }: ExcelImportModalProps) {
  const { dirHandle, project, persistProject } = useProjectStore();
  const [plan, setPlan] = useState<ExcelImportPlan | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [parsing, setParsing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!project || !dirHandle) return null;

  const handleFile = async (file: File) => {
    setParsing(true);
    setError(null);
    try {
      const buffer = await file.arrayBuffer();
      const result = await parseExcelImportDiff(project, buffer);
      setPlan(result);
      setSelectedIds(new Set(result.actions.map((a) => a.actionId)));
    } catch (err) {
      setError(`解析 Excel 失败：${(err as Error)?.message ?? '文件格式不正确'}`);
    } finally {
      setParsing(false);
    }
  };

  const toggleAction = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApply = async () => {
    if (!plan || selectedIds.size === 0) return;
    setApplying(true);
    try {
      const { nextProject, newGroupFolders } = applyExcelImportPlan(
        project,
        plan,
        selectedIds
      );
      for (const folder of newGroupFolders) {
        await ensureDirectory(dirHandle, folder);
      }
      await persistProject(nextProject);
      onClose();
    } catch (err) {
      setError(`应用变更失败：${(err as Error)?.message}`);
    } finally {
      setApplying(false);
    }
  };

  const updateCount =
    plan?.actions.filter((a) => a.kind === 'update' && selectedIds.has(a.actionId)).length ?? 0;
  const createCount =
    plan?.actions.filter((a) => a.kind === 'create' && selectedIds.has(a.actionId)).length ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white border border-gray-200 shadow-lg overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-gray-600" />
            <h3 className="text-sm font-semibold text-gray-900">导入 Excel 回写项目</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {!plan ? (
            <label className="block p-10 rounded-md border border-dashed border-gray-300 hover:border-gray-400 bg-gray-50 text-center cursor-pointer">
              <input
                type="file"
                accept=".xlsx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              <Upload className="w-6 h-6 mx-auto text-gray-400 mb-2" />
              <p className="text-sm font-medium text-gray-700">
                {parsing ? '正在解析 Excel...' : '点击选择 .xlsx 文件'}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                按隐藏 UUID 匹配已有条目更新，空白 UUID 行将作为新条目导入（不改动已关联的本地文件）
              </p>
            </label>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  待更新：{plan.actions.filter((a) => a.kind === 'update').length} 条
                </span>
                <span className="px-2 py-1 rounded bg-green-50 text-green-700 border border-green-200">
                  待新增：{plan.actions.filter((a) => a.kind === 'create').length} 条
                </span>
                <span className="px-2 py-1 rounded bg-gray-100 text-gray-600">
                  无变更：{plan.unchangedCount} 条
                </span>
              </div>

              {plan.warnings.length > 0 && (
                <div className="p-3 rounded-md bg-amber-50 border border-amber-200 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    解析提示 ({plan.warnings.length})
                  </div>
                  <ul className="text-xs text-amber-700 list-disc pl-4 space-y-0.5 max-h-24 overflow-y-auto">
                    {plan.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.actions.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-500">
                  未检测到需要更新或新增的条目。
                </div>
              ) : (
                <div className="space-y-2">
                  {plan.actions.map((action) => {
                    const checked = selectedIds.has(action.actionId);
                    return (
                      <label
                        key={action.actionId}
                        className={`block p-3 rounded-md border text-xs cursor-pointer ${
                          checked
                            ? 'border-blue-400 bg-white'
                            : 'border-gray-200 bg-gray-50 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAction(action.actionId)}
                          />
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                              action.kind === 'create'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {action.kind === 'create' ? '新增' : '更新'}
                          </span>
                          <span className="text-gray-500 shrink-0">
                            [{action.categoryName}]
                          </span>
                          <span className="font-medium text-gray-900 truncate">
                            {action.entryName}
                          </span>
                        </div>

                        {action.kind === 'update' && (
                          <div className="mt-2 pl-6 space-y-1 text-[11px]">
                            {action.changes.map((c, idx) => (
                              <div key={idx} className="text-gray-600">
                                <span className="font-medium text-gray-700">{c.field}：</span>
                                <span className="line-through text-red-600">
                                  {c.from || '(空)'}
                                </span>
                                <span className="mx-1.5 text-gray-400">→</span>
                                <span className="text-green-700">
                                  {c.to || '(空)'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          {plan ? (
            <button
              type="button"
              onClick={() => {
                setPlan(null);
                setSelectedIds(new Set());
              }}
              className="text-xs text-gray-500 hover:text-gray-900 cursor-pointer"
            >
              重新选择文件
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 cursor-pointer"
            >
              取消
            </button>
            {plan && plan.actions.length > 0 && (
              <button
                type="button"
                disabled={applying || selectedIds.size === 0}
                onClick={handleApply}
                className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
              >
                {applying
                  ? '正在写入...'
                  : `确认应用（更新 ${updateCount} / 新增 ${createCount}）`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
