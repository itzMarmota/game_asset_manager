import { Suspense, lazy, useEffect, useState } from 'react';
import { FileQuestion, Maximize2, Volume2, X } from 'lucide-react';
import { getPreviewKind } from '../../core/schema';
import { readFileAsBlobUrl } from '../../fs/localFs';

const GlbViewer = lazy(() => import('./GlbViewer'));

interface MediaPreviewProps {
  dirHandle: FileSystemDirectoryHandle;
  relPath: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaPreview({ dirHandle, relPath }: MediaPreviewProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ size: number; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState(false);

  const kind = getPreviewKind(relPath);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setBlobUrl(null);
    setError(null);
    setMeta(null);

    readFileAsBlobUrl(dirHandle, relPath)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        createdUrl = res.url;
        setBlobUrl(res.url);
        setMeta({ size: res.size, name: res.name });
      })
      .catch(() => {
        if (active) setError('无法读取本地文件（文件可能已被移动或删除）');
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [dirHandle, relPath]);

  if (error) {
    return (
      <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
        {error}
      </div>
    );
  }

  if (!blobUrl) {
    return (
      <div className="h-32 rounded-md bg-white border border-gray-200 flex items-center justify-center text-xs text-gray-400">
        正在读取文件...
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {kind === 'image' && (
        <>
          <div className="relative group rounded-md overflow-hidden border border-gray-200 checkerboard flex items-center justify-center h-52">
            <img
              src={blobUrl}
              alt={meta?.name ?? relPath}
              className="max-w-full max-h-full object-contain"
            />
            <button
              type="button"
              onClick={() => setLightbox(true)}
              className="absolute top-2 right-2 p-1.5 rounded bg-white/90 border border-gray-300 text-gray-700 opacity-0 group-hover:opacity-100 transition cursor-pointer"
              title="放大预览"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
          {lightbox && (
            <div
              onClick={() => setLightbox(false)}
              className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-8"
            >
              <button
                type="button"
                onClick={() => setLightbox(false)}
                className="absolute top-5 right-5 p-2 rounded-full bg-white text-gray-900 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={blobUrl}
                alt={meta?.name ?? relPath}
                onClick={(e) => e.stopPropagation()}
                className="max-w-[90vw] max-h-[88vh] object-contain rounded checkerboard"
              />
            </div>
          )}
        </>
      )}

      {kind === 'audio' && (
        <div className="p-3 rounded-md bg-white border border-gray-200 space-y-2">
          <div className="flex items-center gap-2 text-xs text-gray-700">
            <Volume2 className="w-4 h-4 text-gray-500 shrink-0" />
            <span className="truncate font-medium">{meta?.name}</span>
          </div>
          <audio src={blobUrl} controls className="w-full h-9" />
        </div>
      )}

      {kind === 'model3d' && (
        <Suspense
          fallback={
            <div className="h-60 rounded-md bg-white border border-gray-200 flex items-center justify-center text-xs text-gray-400">
              正在初始化 3D 预览器...
            </div>
          }
        >
          <GlbViewer url={blobUrl} dirHandle={dirHandle} relPath={relPath} />
        </Suspense>
      )}

      {kind === 'other' && (
        <div className="p-3 rounded-md bg-white border border-gray-200 flex items-center gap-2.5 text-xs text-gray-500">
          <FileQuestion className="w-4 h-4 text-gray-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-gray-800 truncate">{meta?.name}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">当前格式暂不支持内置预览</p>
          </div>
        </div>
      )}

      {meta && (
        <div className="flex items-center justify-between text-[11px] text-gray-400 px-0.5">
          <span className="truncate font-mono">{relPath}</span>
          <span className="shrink-0 ml-2">{formatSize(meta.size)}</span>
        </div>
      )}
    </div>
  );
}
