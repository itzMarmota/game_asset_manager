import { ProjectFile, ProjectFileSchema } from '../core/schema';

export const PROJECT_FILENAME = 'project.json';

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function pickProjectDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!isFileSystemAccessSupported()) {
    throw new Error('当前浏览器不支持 File System Access API，请使用最新版 Chrome 或 Edge 浏览器。');
  }
  return window.showDirectoryPicker({ mode: 'readwrite' });
}

export async function ensureDirectory(
  root: FileSystemDirectoryHandle,
  relDirPath: string
): Promise<FileSystemDirectoryHandle> {
  const parts = relDirPath
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  let current = root;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create: true });
  }
  return current;
}

export async function fileExists(
  root: FileSystemDirectoryHandle,
  relPath: string
): Promise<boolean> {
  try {
    await getFileHandleByPath(root, relPath);
    return true;
  } catch {
    return false;
  }
}

export async function getFileHandleByPath(
  root: FileSystemDirectoryHandle,
  relPath: string
): Promise<FileSystemFileHandle> {
  const parts = relPath
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error('无效的文件路径');
  }
  let dir = root;
  for (let i = 0; i < parts.length - 1; i++) {
    dir = await dir.getDirectoryHandle(parts[i], { create: false });
  }
  return dir.getFileHandle(parts[parts.length - 1], { create: false });
}

export async function readProjectFile(
  root: FileSystemDirectoryHandle
): Promise<ProjectFile> {
  const handle = await root.getFileHandle(PROJECT_FILENAME, { create: false });
  const file = await handle.getFile();
  const text = await file.text();
  const raw = JSON.parse(text);
  return ProjectFileSchema.parse(raw);
}

export async function writeProjectFile(
  root: FileSystemDirectoryHandle,
  project: ProjectFile
): Promise<void> {
  const validated = ProjectFileSchema.parse(project);
  const handle = await root.getFileHandle(PROJECT_FILENAME, { create: true });
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(validated, null, 2));
  await writable.close();
}

export async function copyFileToDirectory(
  root: FileSystemDirectoryHandle,
  targetDirRelPath: string,
  file: File
): Promise<string> {
  const dir = await ensureDirectory(root, targetDirRelPath);
  const fileHandle = await dir.getFileHandle(file.name, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(await file.arrayBuffer());
  await writable.close();
  return targetDirRelPath ? `${targetDirRelPath}/${file.name}` : file.name;
}

export async function readFileAsBlobUrl(
  root: FileSystemDirectoryHandle,
  relPath: string
): Promise<{ url: string; size: number; name: string }> {
  const handle = await getFileHandleByPath(root, relPath);
  const file = await handle.getFile();
  const url = URL.createObjectURL(file);
  return { url, size: file.size, name: file.name };
}

export interface ScannedFile {
  relPath: string;
  name: string;
  size: number;
}

export async function listFilesRecursively(
  root: FileSystemDirectoryHandle,
  subDirRelPath?: string
): Promise<ScannedFile[]> {
  let startDir = root;
  let prefix = '';

  if (subDirRelPath) {
    const parts = subDirRelPath.split('/').filter(Boolean);
    for (const part of parts) {
      try {
        startDir = await startDir.getDirectoryHandle(part, { create: false });
      } catch {
        return [];
      }
    }
    prefix = parts.join('/');
  }

  const results: ScannedFile[] = [];

  async function walk(dir: FileSystemDirectoryHandle, currentPrefix: string) {
    for await (const [name, handle] of dir.entries()) {
      if (name.startsWith('.')) continue;
      const relPath = currentPrefix ? `${currentPrefix}/${name}` : name;
      if (relPath === PROJECT_FILENAME) continue;

      if (handle.kind === 'directory') {
        await walk(handle as FileSystemDirectoryHandle, relPath);
      } else {
        const file = await (handle as FileSystemFileHandle).getFile();
        results.push({ relPath, name, size: file.size });
      }
    }
  }

  await walk(startDir, prefix);
  return results.sort((a, b) => a.relPath.localeCompare(b.relPath));
}
