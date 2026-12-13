import { useState } from 'react';
import { Download, FolderOutput, RefreshCw, Upload } from 'lucide-react';
import { exportProjectToExcel } from '../../core/excel';
import { useProjectStore } from '../../store/useProjectStore';
import { ExcelImportModal } from '../excel/ExcelImportModal';

export function TopBar() {
  const {
    project,
    isSaving,
    missingFilePaths,
    scanMissingFiles,
    closeProject,
  } = useProjectStore();

  const [exporting, setExporting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showImport, setShowImport] = useState(false);

  if (!project) return null;

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportProjectToExcel(project);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `${project.name}_资产状态表_${dateStr}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleScan = async () => {
    setScanning(true);
    try {
      await scanMissingFiles();
    } finally {
      setScanning(false);
    }
  };

  return (
    <>
      <header className="h-12 shrink-0 px-4 border-b border-gray-200 bg-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-sm font-semibold text-gray-900 truncate">
            {project.name}
          </h1>
          <span className="text-xs text-gray-400">
            {isSaving ? '保存中...' : '已保存'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleScan}
            disabled={scanning}
            className="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            校验文件
            {missingFilePaths.size > 0 && (
              <span className="px-1.5 rounded bg-red-100 text-red-700 text-[11px]">
                {missingFilePaths.size} 缺失
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? '导出中...' : '导出 Excel'}
          </button>

          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50 text-xs text-gray-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            导入 Excel
          </button>

          <button
            type="button"
            onClick={closeProject}
            className="px-2.5 py-1.5 rounded-md text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <FolderOutput className="w-3.5 h-3.5" />
            切换项目
          </button>
        </div>
      </header>

      {showImport && <ExcelImportModal onClose={() => setShowImport(false)} />}
    </>
  );
}
