import { create } from 'zustand';
import {
  AssetEntry,
  CategoryDefinition,
  CustomFieldDefinition,
  GroupNode,
  LinkedFile,
  ProjectFile,
  StatusDefinition,
  TagDefinition,
  generateId,
  getGroupFolderRelPath,
  sanitizeFolderName,
} from '../core/schema';
import { CategoryPreset, createInitialProject } from '../core/presets';
import {
  copyFileToDirectory,
  ensureDirectory,
  fileExists,
  pickProjectDirectory,
  readProjectFile,
  writeProjectFile,
} from '../fs/localFs';

export type ActiveView = 'workspace' | 'dashboard';

interface ProjectState {
  dirHandle: FileSystemDirectoryHandle | null;
  project: ProjectFile | null;
  activeView: ActiveView;
  selectedCategoryId: string | null;
  selectedGroupId: string | null; // null means all entries in selected category
  selectedEntryId: string | null;
  missingFilePaths: Set<string>;
  isSaving: boolean;
  lastError: string | null;

  clearError: () => void;
  setActiveView: (view: ActiveView) => void;
  selectCategory: (categoryId: string | null) => void;
  selectGroup: (categoryId: string, groupId: string | null) => void;
  selectEntry: (entryId: string | null) => void;

  createProject: (name: string, presets: CategoryPreset[]) => Promise<void>;
  openProject: () => Promise<void>;
  closeProject: () => void;
  persistProject: (next: ProjectFile) => Promise<void>;
  scanMissingFiles: () => Promise<number>;

  // Categories
  addCategory: (input: {
    name: string;
    folderName: string;
    customFields: CustomFieldDefinition[];
  }) => Promise<void>;
  updateCategory: (
    categoryId: string,
    patch: Partial<Pick<CategoryDefinition, 'name' | 'customFields'>>
  ) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;

  // Groups
  addGroup: (categoryId: string, parentId: string | null, name: string) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;

  // Entries
  addEntry: (categoryId: string, groupId: string | null, name: string) => Promise<AssetEntry | null>;
  updateEntry: (entryId: string, patch: Partial<Omit<AssetEntry, 'id' | 'createdAt'>>) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;

  // Files on Entry
  linkExistingFile: (entryId: string, relPath: string) => Promise<void>;
  importAndLinkFiles: (entryId: string, files: File[]) => Promise<void>;
  unlinkFile: (entryId: string, fileId: string) => Promise<void>;
  setPrimaryFile: (entryId: string, fileId: string) => Promise<void>;

  // Tags & Statuses
  addTag: (name: string, color?: string) => Promise<TagDefinition | null>;
  updateStatuses: (statuses: StatusDefinition[]) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  dirHandle: null,
  project: null,
  activeView: 'workspace',
  selectedCategoryId: null,
  selectedGroupId: null,
  selectedEntryId: null,
  missingFilePaths: new Set(),
  isSaving: false,
  lastError: null,

  clearError: () => set({ lastError: null }),
  setActiveView: (view) => set({ activeView: view }),

  selectCategory: (categoryId) =>
    set({
      activeView: 'workspace',
      selectedCategoryId: categoryId,
      selectedGroupId: null,
      selectedEntryId: null,
    }),

  selectGroup: (categoryId, groupId) =>
    set({
      activeView: 'workspace',
      selectedCategoryId: categoryId,
      selectedGroupId: groupId,
      selectedEntryId: null,
    }),

  selectEntry: (entryId) => set({ selectedEntryId: entryId }),

  createProject: async (name, presets) => {
    try {
      set({ lastError: null });
      const dirHandle = await pickProjectDirectory();
      const project = createInitialProject(name, presets);

      for (const cat of project.categories) {
        await ensureDirectory(dirHandle, cat.folderName);
      }
      await writeProjectFile(dirHandle, project);

      set({
        dirHandle,
        project,
        activeView: 'workspace',
        selectedCategoryId: project.categories[0]?.id ?? null,
        selectedGroupId: null,
        selectedEntryId: null,
        missingFilePaths: new Set(),
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      set({ lastError: (err as Error)?.message ?? '创建项目失败' });
    }
  },

  openProject: async () => {
    try {
      set({ lastError: null });
      const dirHandle = await pickProjectDirectory();
      const project = await readProjectFile(dirHandle);

      set({
        dirHandle,
        project,
        activeView: 'workspace',
        selectedCategoryId: project.categories[0]?.id ?? null,
        selectedGroupId: null,
        selectedEntryId: null,
        missingFilePaths: new Set(),
      });

      await get().scanMissingFiles();
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const msg =
        (err as Error)?.name === 'NotFoundError'
          ? '所选文件夹根目录下未找到 project.json 文件'
          : (err as Error)?.message ?? '打开项目失败';
      set({ lastError: msg });
    }
  },

  closeProject: () =>
    set({
      dirHandle: null,
      project: null,
      selectedCategoryId: null,
      selectedGroupId: null,
      selectedEntryId: null,
      missingFilePaths: new Set(),
      lastError: null,
    }),

  persistProject: async (next) => {
    const { dirHandle } = get();
    if (!dirHandle) return;
    const stamped: ProjectFile = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    set({ project: stamped, isSaving: true, lastError: null });
    try {
      await writeProjectFile(dirHandle, stamped);
    } catch (err) {
      set({ lastError: `保存 project.json 失败: ${(err as Error)?.message}` });
    } finally {
      set({ isSaving: false });
    }
  },

  scanMissingFiles: async () => {
    const { dirHandle, project } = get();
    if (!dirHandle || !project) return 0;

    const missing = new Set<string>();
    const checked = new Map<string, boolean>();

    for (const entry of project.entries) {
      for (const f of entry.files) {
        if (!checked.has(f.relPath)) {
          const exists = await fileExists(dirHandle, f.relPath);
          checked.set(f.relPath, exists);
        }
        if (!checked.get(f.relPath)) {
          missing.add(f.relPath);
        }
      }
    }

    set({ missingFilePaths: missing });
    return missing.size;
  },

  addCategory: async ({ name, folderName, customFields }) => {
    const { dirHandle, project, persistProject } = get();
    if (!dirHandle || !project) return;
    const safeFolder = sanitizeFolderName(folderName || name);
    await ensureDirectory(dirHandle, safeFolder);

    const newCat: CategoryDefinition = {
      id: generateId(),
      name: name.trim(),
      folderName: safeFolder,
      customFields,
      order: project.categories.length,
    };

    await persistProject({
      ...project,
      categories: [...project.categories, newCat],
    });
    set({ selectedCategoryId: newCat.id, selectedGroupId: null, selectedEntryId: null });
  },

  updateCategory: async (categoryId, patch) => {
    const { project, persistProject } = get();
    if (!project) return;
    await persistProject({
      ...project,
      categories: project.categories.map((c) =>
        c.id === categoryId ? { ...c, ...patch } : c
      ),
    });
  },

  deleteCategory: async (categoryId) => {
    const { project, selectedCategoryId, persistProject } = get();
    if (!project) return;
    const remaining = project.categories.filter((c) => c.id !== categoryId);
    await persistProject({
      ...project,
      categories: remaining,
      groups: project.groups.filter((g) => g.categoryId !== categoryId),
      entries: project.entries.filter((e) => e.categoryId !== categoryId),
    });
    if (selectedCategoryId === categoryId) {
      set({
        selectedCategoryId: remaining[0]?.id ?? null,
        selectedGroupId: null,
        selectedEntryId: null,
      });
    }
  },

  addGroup: async (categoryId, parentId, name) => {
    const { dirHandle, project, persistProject } = get();
    if (!dirHandle || !project) return;
    const category = project.categories.find((c) => c.id === categoryId);
    if (!category) return;

    const parentGroup = parentId ? project.groups.find((g) => g.id === parentId) : undefined;
    const safeName = sanitizeFolderName(name);
    const folderRelPath = parentGroup?.folderRelPath
      ? `${parentGroup.folderRelPath}/${safeName}`
      : safeName;

    await ensureDirectory(dirHandle, `${category.folderName}/${folderRelPath}`);

    const newGroup: GroupNode = {
      id: generateId(),
      categoryId,
      parentId,
      name: name.trim(),
      folderRelPath,
      order: project.groups.filter((g) => g.categoryId === categoryId && g.parentId === parentId)
        .length,
    };

    await persistProject({
      ...project,
      groups: [...project.groups, newGroup],
    });
  },

  deleteGroup: async (groupId) => {
    const { project, selectedGroupId, persistProject } = get();
    if (!project) return;

    // 收集该分组及所有子孙分组 ID
    const toRemove = new Set<string>([groupId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const g of project.groups) {
        if (g.parentId && toRemove.has(g.parentId) && !toRemove.has(g.id)) {
          toRemove.add(g.id);
          changed = true;
        }
      }
    }

    await persistProject({
      ...project,
      groups: project.groups.filter((g) => !toRemove.has(g.id)),
      entries: project.entries.map((e) =>
        e.groupId && toRemove.has(e.groupId) ? { ...e, groupId: null } : e
      ),
    });

    if (selectedGroupId && toRemove.has(selectedGroupId)) {
      set({ selectedGroupId: null });
    }
  },

  addEntry: async (categoryId, groupId, name) => {
    const { project, persistProject } = get();
    if (!project) return null;
    const now = new Date().toISOString();
    const defaultStatusId = project.statuses[0]?.id ?? 'todo';

    const entry: AssetEntry = {
      id: generateId(),
      categoryId,
      groupId,
      name: name.trim(),
      statusId: defaultStatusId,
      tagIds: [],
      files: [],
      customValues: {},
      createdAt: now,
      updatedAt: now,
    };

    await persistProject({
      ...project,
      entries: [...project.entries, entry],
    });
    set({ selectedEntryId: entry.id });
    return entry;
  },

  updateEntry: async (entryId, patch) => {
    const { project, persistProject } = get();
    if (!project) return;
    const now = new Date().toISOString();
    await persistProject({
      ...project,
      entries: project.entries.map((e) =>
        e.id === entryId ? { ...e, ...patch, updatedAt: now } : e
      ),
    });
  },

  deleteEntry: async (entryId) => {
    const { project, selectedEntryId, persistProject } = get();
    if (!project) return;
    await persistProject({
      ...project,
      entries: project.entries.filter((e) => e.id !== entryId),
    });
    if (selectedEntryId === entryId) {
      set({ selectedEntryId: null });
    }
  },

  linkExistingFile: async (entryId, relPath) => {
    const { project, persistProject } = get();
    if (!project) return;
    const entry = project.entries.find((e) => e.id === entryId);
    if (!entry) return;
    if (entry.files.some((f) => f.relPath === relPath)) return;

    const linked: LinkedFile = {
      id: generateId(),
      relPath,
      isPrimary: entry.files.length === 0,
    };

    await persistProject({
      ...project,
      entries: project.entries.map((e) =>
        e.id === entryId
          ? { ...e, files: [...e.files, linked], updatedAt: new Date().toISOString() }
          : e
      ),
    });
  },

  importAndLinkFiles: async (entryId, files) => {
    const { dirHandle, project, persistProject } = get();
    if (!dirHandle || !project || files.length === 0) return;
    const entry = project.entries.find((e) => e.id === entryId);
    if (!entry) return;
    const category = project.categories.find((c) => c.id === entry.categoryId);
    if (!category) return;

    const targetDir = getGroupFolderRelPath(category, entry.groupId, project.groups);
    const newLinked: LinkedFile[] = [];

    for (const file of files) {
      const relPath = await copyFileToDirectory(dirHandle, targetDir, file);
      if (!entry.files.some((f) => f.relPath === relPath)) {
        newLinked.push({
          id: generateId(),
          relPath,
          isPrimary: entry.files.length === 0 && newLinked.length === 0,
        });
      }
    }

    if (newLinked.length === 0) return;

    await persistProject({
      ...project,
      entries: project.entries.map((e) =>
        e.id === entryId
          ? { ...e, files: [...e.files, ...newLinked], updatedAt: new Date().toISOString() }
          : e
      ),
    });

    const missing = new Set(get().missingFilePaths);
    for (const f of newLinked) missing.delete(f.relPath);
    set({ missingFilePaths: missing });
  },

  unlinkFile: async (entryId, fileId) => {
    const { project, persistProject } = get();
    if (!project) return;
    await persistProject({
      ...project,
      entries: project.entries.map((e) => {
        if (e.id !== entryId) return e;
        const remaining = e.files.filter((f) => f.id !== fileId);
        if (remaining.length > 0 && !remaining.some((f) => f.isPrimary)) {
          remaining[0] = { ...remaining[0], isPrimary: true };
        }
        return { ...e, files: remaining, updatedAt: new Date().toISOString() };
      }),
    });
  },

  setPrimaryFile: async (entryId, fileId) => {
    const { project, persistProject } = get();
    if (!project) return;
    await persistProject({
      ...project,
      entries: project.entries.map((e) => {
        if (e.id !== entryId) return e;
        return {
          ...e,
          files: e.files.map((f) => ({ ...f, isPrimary: f.id === fileId })),
          updatedAt: new Date().toISOString(),
        };
      }),
    });
  },

  addTag: async (name, color) => {
    const { project, persistProject } = get();
    if (!project) return null;
    const trimmed = name.trim();
    if (!trimmed) return null;
    const existing = project.tags.find((t) => t.name === trimmed);
    if (existing) return existing;

    const tag: TagDefinition = { id: generateId(), name: trimmed, color };
    await persistProject({
      ...project,
      tags: [...project.tags, tag],
    });
    return tag;
  },

  updateStatuses: async (statuses) => {
    const { project, persistProject } = get();
    if (!project) return;
    await persistProject({
      ...project,
      statuses,
    });
  },
}));
