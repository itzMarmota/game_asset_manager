import { useEffect, useState } from 'react';
import { readFileAsBlobUrl } from '../../fs/localFs';

interface ImageThumbProps {
  dirHandle: FileSystemDirectoryHandle;
  relPath: string;
}

export function ImageThumb({ dirHandle, relPath }: ImageThumbProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    readFileAsBlobUrl(dirHandle, relPath)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        created = res.url;
        setUrl(res.url);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [dirHandle, relPath]);

  if (!url) {
    return <div className="w-8 h-8 rounded bg-gray-100 border border-gray-200 shrink-0" />;
  }

  return (
    <img
      src={url}
      alt=""
      className="w-8 h-8 rounded object-cover border border-gray-200 checkerboard shrink-0"
    />
  );
}
