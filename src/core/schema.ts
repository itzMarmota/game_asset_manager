import { z } from 'zod';

export const StatusDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  color: z.string().min(1),
  order: z.number(),
  isCompleted: z.boolean(),
  isPlaceholder: z.boolean(),
});

export const TagDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().optional(),
});

export const CustomFieldTypeSchema = z.enum([
  'text',
  'multiline',
  'number',
  'select',
  'boolean',
]);

export const CustomFieldDefinitionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: CustomFieldTypeSchema,
  options: z.array(z.string()).optional(),
});

export const CategoryDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  folderName: z.string().min(1),
  customFields: z.array(CustomFieldDefinitionSchema).default([]),
  order: z.number(),
});

export const GroupNodeSchema = z.object({
  id: z.string().min(1),
  categoryId: z.string().min(1),
  parentId: z.string().nullable(),
  name: z.string().min(1),
  folderRelPath: z.string().optional(),
  order: z.number(),
});

export const LinkedFileSchema = z.object({
  id: z.string().min(1),
  relPath: z.string().min(1),
  isPrimary: z.boolean().optional(),
  label: z.string().optional(),
});

export const CustomValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const AssetEntrySchema = z.object({
  id: z.string().min(1),
  code: z.string().optional(),
  categoryId: z.string().min(1),
  groupId: z.string().nullable(),
  name: z.string().min(1),
  statusId: z.string().min(1),
  tagIds: z.array(z.string()).default([]),
  assignee: z.string().optional(),
  notes: z.string().optional(),
  files: z.array(LinkedFileSchema).default([]),
  customValues: z.record(z.string(), CustomValueSchema).default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ProjectFileSchema = z.object({
  schemaVersion: z.string().default('1.0.0'),
  projectId: z.string().min(1),
  name: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  statuses: z.array(StatusDefinitionSchema),
  tags: z.array(TagDefinitionSchema).default([]),
  categories: z.array(CategoryDefinitionSchema).default([]),
  groups: z.array(GroupNodeSchema).default([]),
  entries: z.array(AssetEntrySchema).default([]),
});

export type StatusDefinition = z.infer<typeof StatusDefinitionSchema>;
export type TagDefinition = z.infer<typeof TagDefinitionSchema>;
export type CustomFieldType = z.infer<typeof CustomFieldTypeSchema>;
export type CustomFieldDefinition = z.infer<typeof CustomFieldDefinitionSchema>;
export type CategoryDefinition = z.infer<typeof CategoryDefinitionSchema>;
export type GroupNode = z.infer<typeof GroupNodeSchema>;
export type LinkedFile = z.infer<typeof LinkedFileSchema>;
export type CustomValue = z.infer<typeof CustomValueSchema>;
export type AssetEntry = z.infer<typeof AssetEntrySchema>;
export type ProjectFile = z.infer<typeof ProjectFileSchema>;

export function generateId(): string {
  return crypto.randomUUID();
}

export function sanitizeFolderName(name: string): string {
  return name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\.+$/g, '') || 'untitled';
}

export function getGroupPath(groupId: string | null, groups: GroupNode[]): string {
  if (!groupId) return '';
  const map = new Map(groups.map((g) => [g.id, g]));
  const parts: string[] = [];
  let cur: GroupNode | undefined = map.get(groupId);
  const visited = new Set<string>();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    parts.unshift(cur.name);
    cur = cur.parentId ? map.get(cur.parentId) : undefined;
  }
  return parts.join('/');
}

export function getGroupFolderRelPath(
  category: CategoryDefinition,
  groupId: string | null,
  groups: GroupNode[]
): string {
  if (!groupId) return category.folderName;
  const map = new Map(groups.map((g) => [g.id, g]));
  const group = map.get(groupId);
  if (group?.folderRelPath) {
    return `${category.folderName}/${group.folderRelPath}`;
  }
  const parts: string[] = [];
  let cur: GroupNode | undefined = group;
  const visited = new Set<string>();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    parts.unshift(sanitizeFolderName(cur.name));
    cur = cur.parentId ? map.get(cur.parentId) : undefined;
  }
  return parts.length > 0 ? `${category.folderName}/${parts.join('/')}` : category.folderName;
}

export function getFileExtension(path: string): string {
  const idx = path.lastIndexOf('.');
  if (idx === -1) return '';
  return path.slice(idx).toLowerCase();
}

export type PreviewKind = 'image' | 'audio' | 'model3d' | 'other';

export function getPreviewKind(path: string): PreviewKind {
  const ext = getFileExtension(path);
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) return 'image';
  if (['.wav', '.mp3', '.ogg', '.flac', '.m4a'].includes(ext)) return 'audio';
  if (ext === '.glb' || ext === '.gltf') return 'model3d';
  return 'other';
}

export function getPrimaryFile(entry: AssetEntry): LinkedFile | undefined {
  return entry.files.find((f) => f.isPrimary) ?? entry.files[0];
}
