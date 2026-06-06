import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useProjectStore } from "../../store/project";
import {
  formatCurrency,
  formatDate,
  projectStatusLabel,
  projectStatusBadgeClass,
  heritageLevelLabel,
  heritageLevelBadgeClass,
  calculateProgressDeviation,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { Project, HeritageLevel, ProjectStatus, WorkProcess } from "../../types";

const STATUS_FILTERS: Array<{ value: ProjectStatus | "all"; label: string }> = [
  { value: "all", label: "全部状态" },
  { value: "draft", label: "草稿" },
  { value: "applying", label: "立项申请中" },
  { value: "designing", label: "方案设计中" },
  { value: "constructing", label: "施工进行中" },
  { value: "accepting", label: "竣工验收中" },
  { value: "completed", label: "已完成归档" },
];

const LEVEL_FILTERS: Array<{ value: HeritageLevel | "all"; label: string }> = [
  { value: "all", label: "全部级别" },
  { value: "national", label: "全国重点" },
  { value: "provincial", label: "省级" },
  { value: "municipal", label: "市级" },
  { value: "county", label: "县级" },
];

export default function ProjectList() {
  const navigate = useNavigate();
  const { projects, fetchProjects, getProcessesByProjectId } = useProjectStore();

  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "all">("all");
  const [levelFilter, setLevelFilter] = useState<HeritageLevel | "all">("all");
  const [sortBy, setSortBy] = useState<"createdAt" | "budget" | "name">("createdAt");
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchKeyword(keyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    let mounted = true;
    const loadProjects = async () => {
      setLoading(true);
      try {
        const params: { status?: string; level?: string; keyword?: string; sortBy?: string } = {};
        if (statusFilter !== "all") params.status = statusFilter;
        if (levelFilter !== "all") params.level = levelFilter;
        if (searchKeyword.trim()) params.keyword = searchKeyword.trim();
        if (sortBy) params.sortBy = sortBy;
        await fetchProjects(params);
      } catch (err) {
        console.error("加载项目列表失败:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadProjects();
    return () => {
      mounted = false;
    };
  }, [statusFilter, levelFilter, searchKeyword, sortBy, fetchProjects]);

  const filteredProjects = useMemo(() => projects, [projects]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: projects.length };
    STATUS_FILTERS.forEach(f => {
      if (f.value !== "all") {
        counts[f.value] = projects.filter(p => p.status === f.value).length;
      }
    });
    return counts;
  }, [projects]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-heritage-800 huiwen-line">
            项目管理
          </h1>
          <p className="mt-2 text-sm text-heritage-500">
            共 {projects.length} 个项目，当前筛选出 {filteredProjects.length} 个
          </p>
        </div>
        <button className="btn-primary">
          <span className="flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            新建项目
          </span>
        </button>
      </div>

      <div className="card-heritage p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="搜索项目名称、文物名称或地址..."
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
              className="input-field pl-10"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-heritage-500 shrink-0">排序：</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as typeof sortBy)}
              className="input-field w-auto min-w-[140px]"
            >
              <option value="createdAt">创建时间</option>
              <option value="name">项目名称</option>
              <option value="budget">预算金额</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            {STATUS_FILTERS.map(filter => (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                  statusFilter === filter.value
                    ? "bg-heritage-gradient text-white shadow-gold"
                    : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
                )}
              >
                {filter.label}
                {filter.value !== "all" && (
                  <span className="ml-1.5 text-xs opacity-75">
                    ({statusCounts[filter.value] || 0})
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-heritage-500 shrink-0">文物级别：</span>
            {LEVEL_FILTERS.map(filter => (
              <button
                key={filter.value}
                onClick={() => setLevelFilter(filter.value)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                  levelFilter === filter.value
                    ? "bg-gold-gradient text-white shadow-gold"
                    : "bg-parchment-100 text-heritage-600 hover:bg-heritage-50 border border-heritage-100"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card-heritage overflow-hidden">
              <div className="aspect-[16/10] bg-heritage-100 animate-pulse" />
              <div className="p-4 space-y-3">
                <div className="h-5 bg-heritage-100 rounded animate-pulse w-3/4" />
                <div className="h-4 bg-heritage-100 rounded animate-pulse w-1/2" />
                <div className="h-4 bg-heritage-100 rounded animate-pulse w-2/3" />
                <div className="h-4 bg-heritage-100 rounded animate-pulse w-full" />
                <div className="h-3 bg-heritage-100 rounded animate-pulse w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="card-heritage p-16 text-center">
          <svg className="w-16 h-16 mx-auto text-heritage-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <p className="mt-4 text-heritage-500">未找到符合条件的项目</p>
          <button
            onClick={() => {
              setKeyword("");
              setStatusFilter("all");
              setLevelFilter("all");
            }}
            className="mt-4 text-sm text-gold-600 hover:text-gold-700 font-medium"
          >
            清除筛选条件
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
          {filteredProjects.map(project => (
            <ProjectGridCard
              key={project.id}
              project={project}
              processes={getProcessesByProjectId(project.id)}
              onClick={() => navigate(`/projects/${project.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectGridCard({
  project,
  processes,
  onClick,
}: {
  project: Project;
  processes: WorkProcess[];
  onClick: () => void;
}) {
  const overallProgress = useMemo(() => {
    if (processes.length === 0) return { actual: 0, planned: 0 };
    const actual = Math.round(
      processes.reduce((sum, p) => sum + p.progress, 0) / processes.length
    );
    const planned = Math.round(
      processes.reduce((sum, p) => sum + p.plannedProgress, 0) / processes.length
    );
    return { actual, planned };
  }, [processes]);

  const deviation = calculateProgressDeviation(
    overallProgress.planned,
    overallProgress.actual
  );

  const budgetUsedPercent = project.budget?.estimatedBudget
    ? Math.min(100, Math.round((project.budget.budgetUsed / project.budget.estimatedBudget) * 100))
    : 0;

  return (
    <div
      onClick={onClick}
      className="card-heritage overflow-hidden cursor-pointer hover:shadow-hover transition-all duration-300 group"
    >
      <div className="aspect-[16/10] relative overflow-hidden bg-heritage-100">
        {project.coverImage ? (
          <img
            src={project.coverImage}
            alt={project.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-heritage-100 to-gold-100">
            <svg className="w-14 h-14 text-heritage-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
          <span className={cn("badge-level shadow-sm", heritageLevelBadgeClass[project.heritageLevel])}>
            {heritageLevelLabel[project.heritageLevel]}
          </span>
          <span className={cn("text-xs px-2 py-0.5 rounded-sm font-medium shadow-sm", projectStatusBadgeClass[project.status])}>
            {projectStatusLabel[project.status]}
          </span>
        </div>
        <div className="absolute bottom-3 left-3 right-3">
          <h3 className="font-song font-semibold text-white drop-shadow-sm line-clamp-1 text-lg">
            {project.name}
          </h3>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="space-y-1.5">
          <p className="text-sm text-heritage-600 flex items-center gap-1.5 line-clamp-1">
            <svg className="w-3.5 h-3.5 text-heritage-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z" />
            </svg>
            <span className="truncate">{project.heritageName}</span>
          </p>
          {project.heritageAge && (
            <p className="text-xs text-heritage-400 flex items-center gap-1.5">
              <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {project.heritageAge}
            </p>
          )}
          <p className="text-xs text-heritage-400 flex items-center gap-1.5 line-clamp-1">
            <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="truncate">{project.heritageAddress}</span>
          </p>
        </div>

        {processes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-heritage-500">施工进度</span>
              <span className="font-medium text-heritage-700">
                {overallProgress.actual}%
                <span className={cn(
                  "ml-1.5",
                  deviation > 0 ? "text-jade-600" : deviation < -5 ? "text-seal-red" : "text-heritage-500"
                )}>
                  {deviation > 0 ? `+${deviation}%` : `${deviation}%`}
                </span>
              </span>
            </div>
            <div className="h-1.5 bg-heritage-100 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-heritage-400 to-gold-400 rounded-full transition-all duration-500"
                style={{ width: `${overallProgress.actual}%` }}
              />
            </div>
          </div>
        )}

        {project.budget && project.budget.estimatedBudget > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-heritage-500">预算使用</span>
              <span className="font-medium text-heritage-700">
                {formatCurrency(project.budget.budgetUsed)}
                <span className="text-heritage-400 font-normal"> / {formatCurrency(project.budget.estimatedBudget)}</span>
              </span>
            </div>
            <div className="h-1.5 bg-heritage-100 rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  budgetUsedPercent > 80 ? "bg-seal-red" : budgetUsedPercent > 50 ? "bg-gold-400" : "bg-jade-500"
                )}
                style={{ width: `${budgetUsedPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="pt-2 mt-2 border-t border-gold-100 flex items-center justify-between">
          <span className="text-xs text-heritage-400">
            创建于 {formatDate(project.createdAt)}
          </span>
          <span className="text-xs text-gold-600 font-medium group-hover:text-gold-700 flex items-center gap-0.5">
            查看详情
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
