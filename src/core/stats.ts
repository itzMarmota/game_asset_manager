import { ProjectFile } from './schema';

export interface StatusStat {
  statusId: string;
  label: string;
  color: string;
  count: number;
}

export interface CategoryStat {
  categoryId: string;
  name: string;
  total: number;
  completed: number;
  placeholder: number;
  completionRate: number;
  byStatus: Record<string, number>;
}

export interface AssigneeStat {
  assignee: string;
  total: number;
  completed: number;
  completionRate: number;
}

export interface ProjectStats {
  totalEntries: number;
  completedEntries: number;
  placeholderEntries: number;
  unlinkedEntries: number;
  completionRate: number;
  statusStats: StatusStat[];
  categoryStats: CategoryStat[];
  assigneeStats: AssigneeStat[];
}

export function computeProjectStats(project: ProjectFile): ProjectStats {
  const statusMap = new Map(project.statuses.map((s) => [s.id, s]));
  const statusCounts = new Map<string, number>();
  for (const s of project.statuses) {
    statusCounts.set(s.id, 0);
  }

  let completedEntries = 0;
  let placeholderEntries = 0;
  let unlinkedEntries = 0;

  const assigneeMap = new Map<string, { total: number; completed: number }>();

  for (const entry of project.entries) {
    statusCounts.set(entry.statusId, (statusCounts.get(entry.statusId) ?? 0) + 1);
    const status = statusMap.get(entry.statusId);
    if (status?.isCompleted) completedEntries++;
    if (status?.isPlaceholder) placeholderEntries++;
    if (entry.files.length === 0) unlinkedEntries++;

    const assignee = entry.assignee?.trim() || '未分配';
    const cur = assigneeMap.get(assignee) ?? { total: 0, completed: 0 };
    cur.total++;
    if (status?.isCompleted) cur.completed++;
    assigneeMap.set(assignee, cur);
  }

  const totalEntries = project.entries.length;
  const completionRate = totalEntries > 0 ? Math.round((completedEntries / totalEntries) * 100) : 0;

  const statusStats: StatusStat[] = [...project.statuses]
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      statusId: s.id,
      label: s.label,
      color: s.color,
      count: statusCounts.get(s.id) ?? 0,
    }));

  const categoryStats: CategoryStat[] = [...project.categories]
    .sort((a, b) => a.order - b.order)
    .map((cat) => {
      const catEntries = project.entries.filter((e) => e.categoryId === cat.id);
      const byStatus: Record<string, number> = {};
      let completed = 0;
      let placeholder = 0;

      for (const e of catEntries) {
        byStatus[e.statusId] = (byStatus[e.statusId] ?? 0) + 1;
        const st = statusMap.get(e.statusId);
        if (st?.isCompleted) completed++;
        if (st?.isPlaceholder) placeholder++;
      }

      const total = catEntries.length;
      return {
        categoryId: cat.id,
        name: cat.name,
        total,
        completed,
        placeholder,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        byStatus,
      };
    });

  const assigneeStats: AssigneeStat[] = Array.from(assigneeMap.entries())
    .map(([assignee, data]) => ({
      assignee,
      total: data.total,
      completed: data.completed,
      completionRate: data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    totalEntries,
    completedEntries,
    placeholderEntries,
    unlinkedEntries,
    completionRate,
    statusStats,
    categoryStats,
    assigneeStats,
  };
}
