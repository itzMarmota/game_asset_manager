import { useState } from 'react';
import { FolderOpen, FolderPlus, AlertTriangle } from 'lucide-react';
import { CATEGORY_PRESETS } from '../../core/presets';
import { isFileSystemAccessSupported } from '../../fs/localFs';
import { useProjectStore } from '../../store/useProjectStore';

export function WelcomePage() {
  const { createProject, openProject, lastError, clearError } = useProjectStore();
  const [showCreate, setShowCreate] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [selectedPresetKeys, setSelectedPresetKeys] = useState<string[]>([
    'voice',
    'sfx',
    'art_2d',
    'model_3d',
  ]);

  const supported = isFileSystemAccessSupported();

  const togglePreset = (key: string) => {
    setSelectedPresetKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    const presets = CATEGORY_PRESETS.filter((p) => selectedPresetKeys.includes(p.key));
    await createProject(projectName.trim(), presets);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex items-center justify-center p-6">
      <div className="w-full max-w-xl bg-white border border-gray-200 rounded-lg p-6 shadow-xs">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-gray-900">Game Asset Manager</h1>
          <p className="text-sm text-gray-500 mt-1">
            本地独立游戏资产管理与进度统计工具
          </p>
        </div>

        {!supported && (
          <div className="mb-5 p-3 rounded-md bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-800 text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">当前浏览器不支持本地目录读写</p>
              <p className="text-xs mt-0.5 text-amber-700">
                请使用桌面版 Chrome 或 Edge 浏览器打开本页面。
              </p>
            </div>
          </div>
        )}

        {lastError && (
          <div className="mb-5 p-3 rounded-md bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-red-700 text-sm">
            <span>{lastError}</span>
            <button
              onClick={clearError}
              className="text-xs px-2 py-1 rounded border border-red-300 bg-white hover:bg-red-50 cursor-pointer"
            >
              关闭
            </button>
          </div>
        )}

        {!showCreate ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              disabled={!supported}
              onClick={() => {
                clearError();
                setShowCreate(true);
              }}
              className="p-4 rounded-md border border-gray-200 bg-white hover:bg-gray-50 hover:border-gray-300 text-left disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <div className="flex items-center gap-2 font-medium text-gray-900 text-sm">
                <FolderPlus className="w-4 h-4 text-blue-600" />
                新建项目
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                选择本地资源文件夹，在根目录生成 project.json 并创建分类子目录。
              </p>
            </button>

            <button
              disabled={!supported}
              onClick={() => openProject()}
              className="p-4 rounded-md border border-gray-200 bg-white hover:bg-gray-50 hover:border-gray-300 text-left disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <div className="flex items-center gap-2 font-medium text-gray-900 text-sm">
                <FolderOpen className="w-4 h-4 text-blue-600" />
                打开已有项目
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                选择包含 project.json 的本地文件夹继续编辑。
              </p>
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <h2 className="text-sm font-semibold text-gray-900">新建项目</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-xs text-gray-500 hover:text-gray-900 cursor-pointer"
              >
                返回
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                项目名称 *
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="输入项目名称"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-gray-300 text-sm text-gray-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                初始素材种类（创建后可随时增删）
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CATEGORY_PRESETS.map((preset) => {
                  const active = selectedPresetKeys.includes(preset.key);
                  return (
                    <label
                      key={preset.key}
                      className={`p-2.5 rounded-md border flex items-start gap-2 cursor-pointer text-sm ${
                        active
                          ? 'border-blue-500 bg-blue-50/50'
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => togglePreset(preset.key)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-gray-900">
                          {preset.name}{' '}
                          <span className="font-mono text-gray-400">
                            /{preset.folderName}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                          {preset.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={!projectName.trim()}
                className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
              >
                选择目录并创建
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
