# 独立游戏本地资产管理工具 — 技术设计文档

> **文档状态**：定稿（v1.2 — 极简纯静态 Web MVP）  
> **目标范围**：一期仅聚焦核心功能（本地目录读写、自定义类别与分组、逻辑条目与文件关联、状态统计、图片/音频/GLB 基础预览、Excel 导出与回写），不做任何多余的附加功能。

---

## 1. 项目概述与设计原则

### 1.1 产品定位
一款面向独立游戏开发者的**纯静态 Web、纯本地运行、零服务端依赖**的资产管理与进度统计工具。打开网页并选择本地项目文件夹后，即可管理各类游戏资源、查看进度统计，并通过 Excel 与外包或团队成员对接。

### 1.2 核心设计原则
1. **极致轻量**：纯前端静态网页（Vite + React + TypeScript），无桌面壳、无后端、无多余外围功能。
2. **本地优先**：项目配置与资产元数据保存在用户选定根目录的 `project.json` 中，所有文件路径均存为**相对路径**。
3. **逻辑条目优先（Logic-First）**：先建逻辑条目（规划、状态、备注、标签），再关联 `0..N` 个本地文件。
4. **面向未来管线预留**：数据模型内置不可变 `UUID` 与类别自定义字段，方便未来扩展配音演员端等垂直工具。

---

## 2. 技术栈选型与系统架构

### 2.1 技术栈

| 层级 | 选型 | 说明 |
| :--- | :--- | :--- |
| **前端框架** | React 19 + TypeScript + Vite | 轻量、类型安全，构建产物为纯静态文件 |
| **UI 与样式** | Tailwind CSS + Lucide Icons | 轻量简洁，无重型组件库负担 |
| **状态管理** | Zustand | 极简状态管理，直接驱动页面与保存逻辑 |
| **数据校验** | Zod | 校验读写 `project.json` 的数据结构 |
| **本地文件读写** | Browser File System Access API | 使用 `showDirectoryPicker()` 直接读写本地目录（支持 Chrome / Edge 等 Chromium 浏览器） |
| **Excel 读写** | ExcelJS | 纯前端实现多 Sheet `.xlsx` 导出与导入回写 |
| **图片/音频预览** | 原生 `<img>` + `<audio>`（或轻量波形） | 零冗余依赖，快速预览图片与试听音频 |
| **3D GLB 预览** | Three.js (`GLTFLoader` + `OrbitControls`) | 按需懒加载，一期仅支持 `.glb` 基础渲染 |
| **统计图表** | Recharts | 展示总体完成度与各类别/状态分布 |

### 2.2 系统分层

```mermaid
flowchart TD
    UI["UI 层 (工作台 / 统计看板 / 媒体与 GLB 预览 / Excel 弹窗)"]
    Store["状态层 (Zustand Store)"]
    Core["核心领域层 src/core (Zod Schema / 统计计算 / Excel 引擎)"]
    FS["本地文件层 src/fs (File System Access API 封装)"]

    UI --> Store
    Store --> Core
    Store --> FS
```

> **运行环境说明**：由于直接使用浏览器 File System Access API 读写本地文件夹，需在桌面端 Chromium 内核浏览器（Chrome / Edge 等）及安全上下文（`http://localhost` 或 `https://`）下打开；若浏览器不支持，入口页直接给出清晰提示。

---

## 3. 本地目录结构与 `project.json` 规范

### 3.1 物理目录布局

新建项目时，用户指定本地根目录，软件在根目录写入 `project.json`，并为每个素材类别创建对应子文件夹：

```text
MyIndieGame_Assets/                 # 用户指定的项目根目录
├── project.json                    # 项目配置与资产元数据（可直接发给协作者共享）
├── Voice/                          # 类别子目录（folderName 可自定义）
│   └── Chapter1/                   # 分组子目录（可选）
│       └── hero_line_001.wav
├── Models_3D/
│   └── hero.glb
├── Art_2D/
└── SFX/
```

### 3.2 核心数据模型（TypeScript / JSON Schema）

```ts
export interface ProjectFile {
  schemaVersion: string;            // 固定 "1.0.0"，为未来扩展预留
  projectId: string;                // UUID v4
  name: string;                     // 项目名称
  createdAt: string;                // ISO 8601
  updatedAt: string;                // ISO 8601

  statuses: StatusDefinition[];     // 可自定义的状态列表
  tags: TagDefinition[];            // 标签库
  categories: CategoryDefinition[]; // 素材类别（每个类别对应一个子文件夹）
  groups: GroupNode[];              // 分组树（归属到具体类别，支持嵌套）
  entries: AssetEntry[];            // 逻辑资产条目
}

export interface StatusDefinition {
  id: string;                       // 如 "placeholder", "commissioned", "recording", "done"
  label: string;                    // 如 "占位符"、"已委托"、"录制中"、"已完成"
  color: string;                    // HEX 颜色
  order: number;
  isCompleted: boolean;             // 是否计入“已完成”统计
  isPlaceholder: boolean;           // 是否计入“占位符”统计
}

export interface TagDefinition {
  id: string;
  name: string;
  color?: string;
}

export interface CategoryDefinition {
  id: string;                       // UUID v4
  name: string;                     // 显示名称，如 "配音"、"3D 模型"
  folderName: string;               // 对应的子文件夹名，如 "Voice"
  customFields: CustomFieldDefinition[]; // 类别专属字段（如配音台词/角色，为未来管线预留）
  order: number;
}

export interface CustomFieldDefinition {
  key: string;                      // 字段键名，如 "script", "character"
  label: string;                    // 显示名，如 "台词"、"角色"
  type: "text" | "multiline" | "number" | "select" | "boolean";
  options?: string[];
}

export interface GroupNode {
  id: string;                       // UUID v4
  categoryId: string;
  parentId: string | null;          // null 表示类别根目录
  name: string;
  folderRelPath?: string;           // 对应的物理子目录相对路径（相对于类别目录）
  order: number;
}

export interface AssetEntry {
  id: string;                       // 不可变 UUID v4（Excel 回写与未来子端合并的锚点）
  code?: string;                    // 可选编号，如 "VO_001"
  categoryId: string;
  groupId: string | null;
  name: string;
  statusId: string;
  tagIds: string[];
  assignee?: string;                // 负责人/外包人员
  notes?: string;                   // 备注
  files: LinkedFile[];              // 关联的本地文件（0..N 个）
  customValues: Record<string, string | number | boolean | null>;
  createdAt: string;
  updatedAt: string;
}

export interface LinkedFile {
  id: string;                       // UUID v4
  relPath: string;                  // 相对项目根目录路径，如 "Voice/Chapter1/hero_001.wav"
  isPrimary?: boolean;              // 是否为主预览文件
  label?: string;                   // 可选说明
}
```

---

## 4. 一期 MVP 核心功能设计

### 4.1 新建与打开项目
* **新建项目**：调用 `showDirectoryPicker({ mode: 'readwrite' })` 选择本地文件夹 -> 输入项目名称 -> 在根目录生成初始 `project.json`（自带一组常用默认状态，如：未开始 / 占位符 / 已委托 / 制作中 / 已完成）。
* **打开项目**：选择包含 `project.json` 的文件夹 -> 用 Zod 校验并加载进入工作台。
* **保存**：修改后直接通过 `FileSystemWritableFileStream` 写回根目录 `project.json`（支持自动保存或手动保存按钮）。

### 4.2 自定义素材类别与分组
* **添加/编辑类别**：自由添加所需素材种类（如配音、音效、2D、3D 模型、动捕、宣传图等），指定对应的子文件夹名，自动在项目根目录下创建该子文件夹；支持为类别添加自定义字段（提供常用模板一键填充）。
* **分组管理**：在每个类别下创建多级分组，同步在对应类别子文件夹下创建物理子目录，方便整理文件。

### 4.3 逻辑条目与文件关联（Logic-First）
* **条目管理**：在类别/分组下新建、编辑、删除逻辑条目，设置名称、编号、状态、标签、负责人、备注及自定义字段值；支持按状态、标签、关键词筛选。
* **文件关联（0..N 个）**：
  * 支持从当前项目目录内选取已有文件进行关联（记录相对路径）。
  * 支持将本地文件直接拖入条目，自动复制到对应类别/分组子目录并完成关联。
  * 检查已关联文件是否存在于本地目录，若文件被外部删除或移动则标出 `缺失`。

### 4.4 媒体与 3D GLB 基础预览
通过 `FileSystemFileHandle.getFile()` 创建临时 `ObjectURL` 进行渲染，切换或卸载时调用 `URL.revokeObjectURL()` 释放：
* **图片预览**（`.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`）：列表显示缩略图，详情面板支持放大查看。
* **音频预览**（`.wav`, `.mp3`, `.ogg`, `.flac`）：支持播放、暂停与进度拖拽试听。
* **3D GLB 预览**（`.glb`）：
  * 动态懒加载 Three.js `GLTFLoader` + `OrbitControls`。
  * 自动居中缩放模型，提供基础光照、鼠标旋转/缩放、网格地面与线框模式切换；若有动画则提供基础播放/暂停。
  * 同一时刻仅渲染 1 个 3D 视口，切换条目时彻底 `dispose` 几何体、材质与渲染器，防止显存泄漏。

### 4.5 项目统计看板
* 顶部概览：总条目数、已完成数/完成率、占位符数量、未关联文件条目数。
* 分布图表：各素材类别的进度条与全局状态分布统计。

### 4.6 Excel 导出与导入回写
* **导出 `.xlsx`（ExcelJS）**：
  * **Sheet 1（项目总览）**：汇总项目整体及各类别在各状态下的数量统计。
  * **Sheet 2..N（按类别分表）**：每个类别一个 Sheet，包含隐藏的 `A 列 (__uuid)`、编号、分组路径、名称、状态（带下拉校验）、负责人、标签、已关联文件数（只读）、备注，以及该类别的自定义字段列。
* **导入回写 `.xlsx`**：
  * 拖入或选择编辑后的 `.xlsx` 文件，按 Sheet 名匹配类别：
    * `UUID` 匹配已有条目 -> 计算差异并更新可写字段（不破坏已关联的本地文件列表）。
    * `UUID` 为空 -> 作为新条目导入。
  * 展示简洁的**变更预览弹窗**（新增 X 条、更新 Y 条、告警 Z 条），用户确认后应用并写回 `project.json`。

---

## 5. 代码目录结构与未来扩展预留

采用单一 Vite 工程，将纯数据与业务逻辑隔离在 `src/core/`，未来做配音演员端等垂直工具时可直接复用：

```text
game_asset_manager/
├── index.html
├── package.json
├── vite.config.ts
├── docs/
│   └── TECHNICAL_DESIGN.md
└── src/
    ├── core/               # 纯 TS（无 UI 依赖）：Zod Schema、统计计算、Excel 导出/导入解析
    ├── fs/                 # File System Access API 读写封装
    ├── store/              # Zustand 状态管理
    ├── components/
    │   └── preview/        # 图片、音频、GLB (Three.js) 预览组件
    └── features/
        ├── welcome/        # 新建/打开项目入口页
        ├── workspace/      # 三栏工作台（类别分组树 / 条目列表 / 详情与预览）
        ├── dashboard/      # 统计看板
        └── excel/          # Excel 导出与导入差异确认弹窗
```

> **面向未来管线（Phase 2+）**：得益于每条资产拥有不可变 `UUID` 且类别支持自定义字段（如配音的台词、角色、情绪），后续推出配音演员端时，只需基于 `src/core` 读取项目文件并筛选配音条目，录制打包后按 `UUID` 回合即可，无需改动一期底层数据结构。

---

## 6. 分阶段开发计划

| 阶段 | 内容 | 验收目标 |
| :--- | :--- | :--- |
| **M1：工程初始化与文件层** | 搭建 Vite + React + TS + Tailwind、`src/core` Zod Schema、`src/fs` 本地目录读写 | 可在浏览器中新建/打开本地项目目录，创建类别子目录并读写 `project.json` |
| **M2：核心工作台** | 类别与分组树、逻辑条目 CRUD、状态/标签/备注/自定义字段、文件关联与拖拽复制、筛选 | 完整走通“建类别 -> 建分组 -> 建条目 -> 关联 0..N 文件”主流程 |
| **M3：媒体与 GLB 预览** | 图片缩略图与预览、音频试听、Three.js GLB 基础渲染与显存释放 | 可流畅预览图片、音频及 `.glb` 模型 |
| **M4：Excel 双向同步与看板** | ExcelJS 多 Sheet 导出、Excel 导入 Diff 预览与回写、统计看板 | 导出修改后可准确回写更新与新增条目，看板数据与条目实时一致 |
