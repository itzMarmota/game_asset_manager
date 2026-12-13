import { useMemo } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { computeProjectStats } from '../../core/stats';
import { useProjectStore } from '../../store/useProjectStore';

export function DashboardView() {
  const { project, selectCategory } = useProjectStore();

  const stats = useMemo(
    () => (project ? computeProjectStats(project) : null),
    [project]
  );

  if (!project || !stats) return null;

  const pieData = stats.statusStats.filter((s) => s.count > 0);
  const sortedStatuses = [...project.statuses].sort((a, b) => a.order - b.order);

  return (
    <div className="flex-1 overflow-y-auto p-6 bg-gray-50 space-y-5">
      <div>
        <h2 className="text-base font-semibold text-gray-900">项目统计看板</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          {project.name} · 共 {project.categories.length} 个素材类别
        </p>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="text-xs text-gray-500">总资产条目</div>
          <div className="text-2xl font-semibold text-gray-900 mt-1">
            {stats.totalEntries}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="text-xs text-gray-500">总体完成度</div>
          <div className="text-2xl font-semibold text-gray-900 mt-1">
            {stats.completionRate}%
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">
            {stats.completedEntries} / {stats.totalEntries}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="text-xs text-gray-500">占位符条目</div>
          <div className="text-2xl font-semibold text-gray-900 mt-1">
            {stats.placeholderEntries}
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <div className="text-xs text-gray-500">未关联本地文件</div>
          <div className="text-2xl font-semibold text-gray-900 mt-1">
            {stats.unlinkedEntries}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 各类别进度 */}
        <div className="lg:col-span-2 p-4 rounded-lg bg-white border border-gray-200 space-y-4">
          <h3 className="text-sm font-semibold text-gray-900">各素材类别进度</h3>
          {stats.categoryStats.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">暂无类别数据</p>
          ) : (
            <div className="space-y-3.5">
              {stats.categoryStats.map((cat) => (
                <div
                  key={cat.categoryId}
                  onClick={() => selectCategory(cat.categoryId)}
                  className="space-y-1 cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-800 group-hover:text-blue-600">
                      {cat.name}
                    </span>
                    <span className="text-gray-500">
                      {cat.completed}/{cat.total} ({cat.completionRate}%)
                      {cat.placeholder > 0 && (
                        <span className="text-amber-600 ml-2">
                          占位 {cat.placeholder}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-gray-100 overflow-hidden flex">
                    {cat.total > 0 &&
                      sortedStatuses.map((st) => {
                        const count = cat.byStatus[st.id] ?? 0;
                        if (count === 0) return null;
                        const pct = (count / cat.total) * 100;
                        return (
                          <div
                            key={st.id}
                            style={{ width: `${pct}%`, backgroundColor: st.color }}
                            title={`${st.label}: ${count}`}
                          />
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 状态分布饼图 */}
        <div className="p-4 rounded-lg bg-white border border-gray-200 flex flex-col">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">状态分布</h3>
          {pieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400 py-10">
              暂无条目数据
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={2}
                    >
                      {pieData.map((item) => (
                        <Cell key={item.statusId} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e5e7eb',
                        borderRadius: '0.375rem',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1">
                {stats.statusStats.map((st) => (
                  <div
                    key={st.statusId}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 text-gray-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: st.color }}
                      />
                      <span>{st.label}</span>
                    </div>
                    <span className="font-mono text-gray-500">{st.count}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 负责人分布 */}
      {stats.assigneeStats.length > 0 && (
        <div className="p-4 rounded-lg bg-white border border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">负责人 / 外包进度</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {stats.assigneeStats.map((item) => (
              <div
                key={item.assignee}
                className="p-3 rounded-md bg-gray-50 border border-gray-200 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-medium text-gray-800">{item.assignee}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    完成 {item.completed} / {item.total}
                  </div>
                </div>
                <span className="text-sm font-semibold text-gray-900">
                  {item.completionRate}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
