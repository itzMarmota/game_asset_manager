import ExcelJS from 'exceljs';
import {
  AssetEntry,
  CategoryDefinition,
  CustomValue,
  GroupNode,
  ProjectFile,
  TagDefinition,
  generateId,
  getGroupPath,
  getPrimaryFile,
  sanitizeFolderName,
} from './schema';
import { computeProjectStats } from './stats';

const SUMMARY_SHEET_NAME = '项目总览';

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[:\\/?*[\]]/g, '_').trim();
  return (cleaned || 'Sheet').slice(0, 31);
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text.trim();
    }
    if ('result' in val && val.result !== undefined) {
      return String(val.result).trim();
    }
  }
  return String(val).trim();
}

export async function exportProjectToExcel(project: ProjectFile): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Game Asset Manager';
  wb.created = new Date();

  const stats = computeProjectStats(project);
  const statusMap = new Map(project.statuses.map((s) => [s.id, s]));
  const tagMap = new Map(project.tags.map((t) => [t.id, t]));
  const sortedStatuses = [...project.statuses].sort((a, b) => a.order - b.order);

  // Sheet 1: 项目总览
  const summary = wb.addWorksheet(SUMMARY_SHEET_NAME);
  summary.addRow(['项目名称', project.name]);
  summary.addRow(['导出时间', new Date().toLocaleString('zh-CN')]);
  summary.addRow(['总条目数', stats.totalEntries]);
  summary.addRow(['已完成数', stats.completedEntries]);
  summary.addRow(['总体完成率', `${stats.completionRate}%`]);
  summary.addRow(['占位符数', stats.placeholderEntries]);
  summary.addRow(['未关联文件数', stats.unlinkedEntries]);
  summary.addRow([]);

  const headerRow = summary.addRow([
    '素材类别',
    '总数',
    '完成率',
    ...sortedStatuses.map((s) => s.label),
  ]);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  for (const catStat of stats.categoryStats) {
    summary.addRow([
      catStat.name,
      catStat.total,
      `${catStat.completionRate}%`,
      ...sortedStatuses.map((s) => catStat.byStatus[s.id] ?? 0),
    ]);
  }

  summary.columns.forEach((col, i) => {
    col.width = i === 0 ? 22 : 14;
  });

  // Sheet 2..N: 每个类别一张表
  const statusLabels = sortedStatuses.map((s) => s.label);
  const statusListFormula = `"${statusLabels.map((l) => l.replace(/"/g, '""')).join(',')}"`;

  const sortedCategories = [...project.categories].sort((a, b) => a.order - b.order);
  const usedSheetNames = new Set<string>([SUMMARY_SHEET_NAME]);

  for (const cat of sortedCategories) {
    let sheetName = sanitizeSheetName(cat.name);
    let suffix = 1;
    while (usedSheetNames.has(sheetName)) {
      sheetName = sanitizeSheetName(`${cat.name}_${suffix++}`);
    }
    usedSheetNames.add(sheetName);

    const ws = wb.addWorksheet(sheetName);
    const headers = [
      '__uuid',
      '编号',
      '分组路径',
      '条目名称',
      '状态',
      '负责人',
      '标签',
      '关联文件(只读)',
      '备注',
      ...cat.customFields.map((f) => f.label),
    ];

    const hRow = ws.addRow(headers);
    hRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hRow.height = 24;
    hRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    });

    const catEntries = project.entries.filter((e) => e.categoryId === cat.id);
    for (const entry of catEntries) {
      const statusLabel = statusMap.get(entry.statusId)?.label ?? '';
      const groupPath = getGroupPath(entry.groupId, project.groups);
      const tagNames = entry.tagIds
        .map((tid) => tagMap.get(tid)?.name)
        .filter(Boolean)
        .join(', ');
      const primary = getPrimaryFile(entry);
      const fileSummary =
        entry.files.length === 0
          ? '0'
          : `${entry.files.length} 个 (${primary?.relPath ?? ''})`;

      const customCells = cat.customFields.map((field) => {
        const val = entry.customValues[field.key];
        if (val === null || val === undefined) return '';
        if (typeof val === 'boolean') return val ? '是' : '否';
        return val;
      });

      const row = ws.addRow([
        entry.id,
        entry.code ?? '',
        groupPath,
        entry.name,
        statusLabel,
        entry.assignee ?? '',
        tagNames,
        fileSummary,
        entry.notes ?? '',
        ...customCells,
      ]);

      // 状态列下拉数据校验
      if (statusLabels.length > 0) {
        row.getCell(5).dataValidation = {
          type: 'list',
          allowBlank: false,
          formulae: [statusListFormula],
        };
      }
    }

    // 列宽与隐藏 UUID 列
    ws.getColumn(1).hidden = true;
    ws.getColumn(1).width = 38;
    ws.getColumn(2).width = 16;
    ws.getColumn(3).width = 22;
    ws.getColumn(4).width = 26;
    ws.getColumn(5).width = 14;
    ws.getColumn(6).width = 16;
    ws.getColumn(7).width = 22;
    ws.getColumn(8).width = 28;
    ws.getColumn(9).width = 32;
    cat.customFields.forEach((f, idx) => {
      ws.getColumn(10 + idx).width = f.type === 'multiline' ? 40 : 20;
    });

    ws.views = [{ state: 'frozen', ySplit: 1 }];
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export interface FieldChange {
  field: string;
  from: string;
  to: string;
}

export interface ExcelUpdateAction {
  actionId: string;
  kind: 'update';
  categoryId: string;
  categoryName: string;
  entryId: string;
  entryName: string;
  changes: FieldChange[];
  patch: {
    code?: string;
    groupPath: string;
    name: string;
    statusId: string;
    assignee?: string;
    tagNames: string[];
    notes?: string;
    customValues: Record<string, CustomValue>;
  };
}

export interface ExcelCreateAction {
  actionId: string;
  kind: 'create';
  categoryId: string;
  categoryName: string;
  entryName: string;
  payload: {
    code?: string;
    groupPath: string;
    name: string;
    statusId: string;
    assignee?: string;
    tagNames: string[];
    notes?: string;
    customValues: Record<string, CustomValue>;
  };
}

export type ExcelImportAction = ExcelUpdateAction | ExcelCreateAction;

export interface ExcelImportPlan {
  actions: ExcelImportAction[];
  warnings: string[];
  unchangedCount: number;
}

function parseCustomValue(
  raw: string,
  fieldType: CategoryDefinition['customFields'][number]['type']
): CustomValue {
  if (raw === '') return null;
  if (fieldType === 'number') {
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
  }
  if (fieldType === 'boolean') {
    return ['true', '1', '是', 'yes', 'y'].includes(raw.toLowerCase());
  }
  return raw;
}

function formatCustomValueForDiff(val: CustomValue | undefined): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? '是' : '否';
  return String(val);
}

export async function parseExcelImportDiff(
  project: ProjectFile,
  buffer: ArrayBuffer
): Promise<ExcelImportPlan> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);

  const actions: ExcelImportAction[] = [];
  const warnings: string[] = [];
  let unchangedCount = 0;

  const categoryBySheet = new Map<string, CategoryDefinition>();
  for (const cat of project.categories) {
    categoryBySheet.set(cat.name, cat);
    categoryBySheet.set(sanitizeSheetName(cat.name), cat);
  }

  const statusByLabel = new Map(project.statuses.map((s) => [s.label, s]));
  const statusById = new Map(project.statuses.map((s) => [s.id, s]));
  const defaultStatusId = project.statuses[0]?.id ?? 'todo';
  const entryById = new Map(project.entries.map((e) => [e.id, e]));
  const tagById = new Map(project.tags.map((t) => [t.id, t]));

  wb.eachSheet((ws) => {
    if (ws.name === SUMMARY_SHEET_NAME) return;
    const category = categoryBySheet.get(ws.name);
    if (!category) {
      warnings.push(`工作表「${ws.name}」未匹配到项目中的任何素材类别，已跳过。`);
      return;
    }

    const headerRow = ws.getRow(1);
    const headerIndexMap = new Map<string, number>();
    headerRow.eachCell((cell, colNumber) => {
      const label = cellToString(cell.value);
      if (label) headerIndexMap.set(label, colNumber);
    });

    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const uuid = cellToString(row.getCell(1).value);
      const code = cellToString(row.getCell(2).value);
      const groupPath = cellToString(row.getCell(3).value);
      const name = cellToString(row.getCell(4).value);
      const statusLabel = cellToString(row.getCell(5).value);
      const assignee = cellToString(row.getCell(6).value);
      const tagsRaw = cellToString(row.getCell(7).value);
      const notes = cellToString(row.getCell(9).value);

      if (!uuid && !name) return; // 空行
      if (!name) {
        warnings.push(`「${ws.name}」第 ${rowNumber} 行缺少条目名称，已跳过。`);
        return;
      }

      const tagNames = tagsRaw
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean);

      const matchedStatus = statusByLabel.get(statusLabel);
      if (statusLabel && !matchedStatus) {
        warnings.push(
          `「${ws.name}」第 ${rowNumber} 行（${name}）状态「${statusLabel}」未定义，将保留原状态或使用默认状态。`
        );
      }

      const customValues: Record<string, CustomValue> = {};
      for (const field of category.customFields) {
        const colIdx = headerIndexMap.get(field.label);
        if (colIdx) {
          const raw = cellToString(row.getCell(colIdx).value);
          customValues[field.key] = parseCustomValue(raw, field.type);
        }
      }

      if (uuid && entryById.has(uuid)) {
        const existing = entryById.get(uuid)!;
        const nextStatusId = matchedStatus?.id ?? existing.statusId;
        const changes: FieldChange[] = [];

        if ((existing.code ?? '') !== code) {
          changes.push({ field: '编号', from: existing.code ?? '', to: code });
        }
        const existingGroupPath = getGroupPath(existing.groupId, project.groups);
        if (existingGroupPath !== groupPath) {
          changes.push({ field: '分组', from: existingGroupPath || '未分组', to: groupPath || '未分组' });
        }
        if (existing.name !== name) {
          changes.push({ field: '名称', from: existing.name, to: name });
        }
        if (existing.statusId !== nextStatusId) {
          changes.push({
            field: '状态',
            from: statusById.get(existing.statusId)?.label ?? existing.statusId,
            to: statusById.get(nextStatusId)?.label ?? nextStatusId,
          });
        }
        if ((existing.assignee ?? '') !== assignee) {
          changes.push({ field: '负责人', from: existing.assignee ?? '', to: assignee });
        }

        const existingTagNames = existing.tagIds
          .map((id) => tagById.get(id)?.name)
          .filter(Boolean) as string[];
        if (existingTagNames.join(',') !== tagNames.join(',')) {
          changes.push({
            field: '标签',
            from: existingTagNames.join(', '),
            to: tagNames.join(', '),
          });
        }

        if ((existing.notes ?? '') !== notes) {
          changes.push({ field: '备注', from: existing.notes ?? '', to: notes });
        }

        const mergedCustomValues: Record<string, CustomValue> = { ...existing.customValues };
        for (const field of category.customFields) {
          if (field.key in customValues) {
            const oldStr = formatCustomValueForDiff(existing.customValues[field.key]);
            const newStr = formatCustomValueForDiff(customValues[field.key]);
            if (oldStr !== newStr) {
              changes.push({ field: field.label, from: oldStr, to: newStr });
            }
            mergedCustomValues[field.key] = customValues[field.key];
          }
        }

        if (changes.length === 0) {
          unchangedCount++;
          return;
        }

        actions.push({
          actionId: `update:${existing.id}`,
          kind: 'update',
          categoryId: category.id,
          categoryName: category.name,
          entryId: existing.id,
          entryName: name,
          changes,
          patch: {
            code: code || undefined,
            groupPath,
            name,
            statusId: nextStatusId,
            assignee: assignee || undefined,
            tagNames,
            notes: notes || undefined,
            customValues: mergedCustomValues,
          },
        });
      } else {
        if (uuid) {
          warnings.push(`「${ws.name}」第 ${rowNumber} 行 UUID 未在当前项目中找到，将作为新条目导入。`);
        }
        actions.push({
          actionId: `create:${category.id}:${rowNumber}`,
          kind: 'create',
          categoryId: category.id,
          categoryName: category.name,
          entryName: name,
          payload: {
            code: code || undefined,
            groupPath,
            name,
            statusId: matchedStatus?.id ?? defaultStatusId,
            assignee: assignee || undefined,
            tagNames,
            notes: notes || undefined,
            customValues,
          },
        });
      }
    });
  });

  return { actions, warnings, unchangedCount };
}

export function applyExcelImportPlan(
  project: ProjectFile,
  plan: ExcelImportPlan,
  selectedActionIds: Set<string>
): { nextProject: ProjectFile; newGroupFolders: string[] } {
  const now = new Date().toISOString();
  const nextTags: TagDefinition[] = [...project.tags];
  const nextGroups: GroupNode[] = [...project.groups];
  const nextEntries: AssetEntry[] = [...project.entries];
  const newGroupFolders: string[] = [];

  const categoryMap = new Map(project.categories.map((c) => [c.id, c]));

  function ensureTagIds(names: string[]): string[] {
    const ids: string[] = [];
    for (const rawName of names) {
      const name = rawName.trim();
      if (!name) continue;
      let tag = nextTags.find((t) => t.name === name);
      if (!tag) {
        tag = { id: generateId(), name };
        nextTags.push(tag);
      }
      if (!ids.includes(tag.id)) ids.push(tag.id);
    }
    return ids;
  }

  function ensureGroupByPath(categoryId: string, groupPath: string): string | null {
    const parts = groupPath
      .split('/')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return null;

    const category = categoryMap.get(categoryId);
    let parentId: string | null = null;
    const relSegments: string[] = [];

    for (const part of parts) {
      relSegments.push(sanitizeFolderName(part));
      let group = nextGroups.find(
        (g) => g.categoryId === categoryId && g.parentId === parentId && g.name === part
      );
      if (!group) {
        const folderRelPath = relSegments.join('/');
        group = {
          id: generateId(),
          categoryId,
          parentId,
          name: part,
          folderRelPath,
          order: nextGroups.filter((g) => g.categoryId === categoryId && g.parentId === parentId)
            .length,
        };
        nextGroups.push(group);
        if (category) {
          newGroupFolders.push(`${category.folderName}/${folderRelPath}`);
        }
      }
      parentId = group.id;
    }

    return parentId;
  }

  for (const action of plan.actions) {
    if (!selectedActionIds.has(action.actionId)) continue;

    if (action.kind === 'update') {
      const idx = nextEntries.findIndex((e) => e.id === action.entryId);
      if (idx === -1) continue;
      const existing = nextEntries[idx];
      const groupId = ensureGroupByPath(action.categoryId, action.patch.groupPath);
      const tagIds = ensureTagIds(action.patch.tagNames);

      nextEntries[idx] = {
        ...existing,
        code: action.patch.code,
        groupId,
        name: action.patch.name,
        statusId: action.patch.statusId,
        assignee: action.patch.assignee,
        tagIds,
        notes: action.patch.notes,
        customValues: action.patch.customValues,
        updatedAt: now,
      };
    } else {
      const groupId = ensureGroupByPath(action.categoryId, action.payload.groupPath);
      const tagIds = ensureTagIds(action.payload.tagNames);

      nextEntries.push({
        id: generateId(),
        code: action.payload.code,
        categoryId: action.categoryId,
        groupId,
        name: action.payload.name,
        statusId: action.payload.statusId,
        tagIds,
        assignee: action.payload.assignee,
        notes: action.payload.notes,
        files: [],
        customValues: action.payload.customValues,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return {
    nextProject: {
      ...project,
      tags: nextTags,
      groups: nextGroups,
      entries: nextEntries,
      updatedAt: now,
    },
    newGroupFolders,
  };
}
