import {
  CategoryDefinition,
  CustomFieldDefinition,
  ProjectFile,
  StatusDefinition,
  generateId,
} from './schema';

export const DEFAULT_STATUSES: StatusDefinition[] = [
  {
    id: 'todo',
    label: '未开始',
    color: '#64748b',
    order: 0,
    isCompleted: false,
    isPlaceholder: false,
  },
  {
    id: 'placeholder',
    label: '占位符',
    color: '#f59e0b',
    order: 1,
    isCompleted: false,
    isPlaceholder: true,
  },
  {
    id: 'commissioned',
    label: '已委托',
    color: '#8b5cf6',
    order: 2,
    isCompleted: false,
    isPlaceholder: false,
  },
  {
    id: 'in_progress',
    label: '制作中',
    color: '#3b82f6',
    order: 3,
    isCompleted: false,
    isPlaceholder: false,
  },
  {
    id: 'done',
    label: '已完成',
    color: '#10b981',
    order: 4,
    isCompleted: true,
    isPlaceholder: false,
  },
];

export interface CategoryPreset {
  key: string;
  name: string;
  folderName: string;
  description: string;
  customFields: CustomFieldDefinition[];
}

export const CATEGORY_PRESETS: CategoryPreset[] = [
  {
    key: 'voice',
    name: '配音',
    folderName: 'Voice',
    description: '角色对话、旁白配音（含台词/角色/语气字段）',
    customFields: [
      { key: 'character', label: '角色', type: 'text' },
      { key: 'script', label: '台词文本', type: 'multiline' },
      { key: 'emotion', label: '语气/情绪', type: 'text' },
    ],
  },
  {
    key: 'sfx',
    name: '音效',
    folderName: 'SFX',
    description: '环境音、交互音效、战斗音效',
    customFields: [
      { key: 'trigger', label: '触发场景', type: 'text' },
      { key: 'loop', label: '循环播放', type: 'boolean' },
    ],
  },
  {
    key: 'art_2d',
    name: '2D 美术',
    folderName: 'Art_2D',
    description: '立绘、UI、图标、贴图等 2D 资源',
    customFields: [
      { key: 'resolution', label: '目标分辨率', type: 'text' },
      { key: 'usage', label: '用途', type: 'select', options: ['UI', '角色立绘', '场景贴图', '图标', '其他'] },
    ],
  },
  {
    key: 'model_3d',
    name: '3D 模型',
    folderName: 'Models_3D',
    description: '角色、道具、场景 GLB / GLTF 模型',
    customFields: [
      { key: 'polyBudget', label: '面数预算', type: 'number' },
      { key: 'rigged', label: '包含骨骼动画', type: 'boolean' },
    ],
  },
  {
    key: 'mocap',
    name: '动作捕捉',
    folderName: 'Mocap',
    description: '角色动作与过场动捕数据',
    customFields: [
      { key: 'fps', label: '帧率', type: 'number' },
      { key: 'actor', label: '动捕演员', type: 'text' },
    ],
  },
  {
    key: 'promo',
    name: '宣传素材',
    folderName: 'Promo',
    description: '商店头图、截图、宣传海报',
    customFields: [
      { key: 'platform', label: '投放平台', type: 'select', options: ['Steam', 'TapTap', 'B站', '小红书', '通用'] },
      { key: 'dimensions', label: '尺寸要求', type: 'text' },
    ],
  },
];

export function createCategoryFromPreset(preset: CategoryPreset, order: number): CategoryDefinition {
  return {
    id: generateId(),
    name: preset.name,
    folderName: preset.folderName,
    customFields: preset.customFields.map((f) => ({
      ...f,
      options: f.options ? [...f.options] : undefined,
    })),
    order,
  };
}

export function createInitialProject(
  name: string,
  selectedPresets: CategoryPreset[]
): ProjectFile {
  const now = new Date().toISOString();
  return {
    schemaVersion: '1.0.0',
    projectId: generateId(),
    name: name.trim() || '未命名游戏项目',
    createdAt: now,
    updatedAt: now,
    statuses: DEFAULT_STATUSES.map((s) => ({ ...s })),
    tags: [],
    categories: selectedPresets.map((preset, idx) => createCategoryFromPreset(preset, idx)),
    groups: [],
    entries: [],
  };
}
