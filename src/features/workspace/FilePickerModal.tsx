import { useEffect, useState } from 'react';
import { File, Search, X } from 'lucide-react';
import { ScannedFile, listFilesRecursively } from '../../fs/localFs';

interface FilePickerModalProps {
  dirHandle: FileSystemDirectoryHandle;
  defaultSubDir?: string;
  alreadyLinkedPaths: Set<string>;
  onSelect: (relPath: string) => Promise<void>;
  onClose: () => void;
}

export function FilePickerModal({
  dirHandle,
  defaultSubDir,
  alreadyLinkedPaths,
  onSelect,
  onClose,
}: FilePickerModalProps) {
  const [scope, setScope] = useState<'category' | 'all'>(defaultSubDir ? 'category' : 'all');
  const [files, setFiles] = useState<ScannedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    listFilesRecursively(dirHandle, scope === 'category' ? defaultSubDir : undefined)
      .then((list) => {
        if (active) setFiles(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dirHandle, scope, defaultSubDir]);

  const filtered = files.filter((f) =>
    f.relPath.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-lg bg-white border border-gray-200 shadow-lg overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">关联项目目录中的已有文件</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 border-b border-gray-200 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索文件名或路径..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-900 focus:outline-none focus:border-blue-600"
            />
          </div>
          {defaultSubDir && (
            <div className="flex rounded-md border border-gray-300 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setScope('category')}
                className={`px-2.5 py-1.5 cursor-pointer ${
                  scope === 'category' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                当前类别
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1.5 border-l border-gray-300 cursor-pointer ${
                  scope === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                全部目录
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
          {loading ? (
            <p className="text-center text-xs text-gray-400 py-8">正在扫描目录...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-8">
              当前范围内没有找到文件
            </p>
          ) : (
            filtered.map((f) => {
              const linked = alreadyLinkedPaths.has(f.relPath);
              return (
                <button
                  key={f.relPath}
                  type="button"
                  disabled={linked}
                  onClick={async () => {
                    await onSelect(f.relPath);
                    onClose();
                  }}
                  className="w-full px-4 py-2 text-left flex items-center justify-between gap-2 text-xs hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <File className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="truncate font-mono text-gray-800">{f.relPath}</span>
                  </div>
                  <span className="text-[11px] text-gray-400 shrink-0">
                    {linked ? '已关联' : `${(f.size / 1024).toFixed(1)} KB`}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
