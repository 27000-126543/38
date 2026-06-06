import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useProjectStore } from "../../store/project";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  projectStatusLabel,
  projectStatusBadgeClass,
  heritageLevelLabel,
  heritageLevelBadgeClass,
  processStatusLabel,
  acceptanceResultLabel,
  paymentStatusLabel,
  materialChangeStatusLabel,
  formatFileSize,
  calculateProgressDeviation,
  isOverdue,
  getDaysFromNow,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { Project, DesignPlan, WorkProcess, PaymentNode, MaterialChange, User } from "../../types";

type TabKey = "apply" | "design" | "construction" | "acceptance" | "finance";

const TABS: Array<{ key: TabKey; label: string; icon: JSX.Element }> = [
  {
    key: "apply",
    label: "立项",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    key: "design",
    label: "设计",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
      </svg>
    ),
  },
  {
    key: "construction",
    label: "施工",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    ),
  },
  {
    key: "acceptance",
    label: "验收",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    key: "finance",
    label: "财务",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabKey>("apply");
  const [loading, setLoading] = useState(true);

  const {
    getProjectById,
    getDesignPlansByProjectId,
    getProcessesByProjectId,
    getMaterialChangesByProjectId,
    getPaymentsByProjectId,
    fetchProject,
    fetchProcesses,
    fetchDesignPlans,
    fetchMaterialChanges,
    fetchPayments,
  } = useProjectStore();
  const { getUserById } = useUserStore();

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchProject(id),
          fetchProcesses(id),
          fetchDesignPlans(id),
          fetchMaterialChanges(id),
          fetchPayments(id),
        ]);
      } catch (err) {
        console.error("加载项目详情失败:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadData();
    return () => {
      mounted = false;
    };
  }, [id, fetchProject, fetchProcesses, fetchDesignPlans, fetchMaterialChanges, fetchPayments]);

  const project = useMemo(() => (id ? getProjectById(id) : undefined), [id, getProjectById]);
  const designPlans = useMemo(() => (id ? getDesignPlansByProjectId(id) : []), [id, getDesignPlansByProjectId]);
  const processes = useMemo(() => (id ? getProcessesByProjectId(id) : []), [id, getProcessesByProjectId]);
  const materialChanges = useMemo(() => (id ? getMaterialChangesByProjectId(id) : []), [id, getMaterialChangesByProjectId]);
  const payments = useMemo(() => (id ? getPaymentsByProjectId(id) : []), [id, getPaymentsByProjectId]);

  const overallProgress = useMemo(() => {
    if (processes.length === 0) return { actual: 0, planned: 0 };
    return {
      actual: Math.round(processes.reduce((s, p) => s + p.progress, 0) / processes.length),
      planned: Math.round(processes.reduce((s, p) => s + p.plannedProgress, 0) / processes.length),
    };
  }, [processes]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-24 bg-heritage-100 rounded animate-pulse" />
        <div className="relative overflow-hidden rounded-md border border-gold-200/60 bg-heritage-gradient">
          <div className="p-6 md:p-8">
            <div className="flex flex-col lg:flex-row lg:items-start gap-6">
              <div className="w-full lg:w-64 aspect-[4/3] rounded-md bg-heritage-700/30 animate-pulse" />
              <div className="flex-1 space-y-4">
                <div className="flex gap-2">
                  <div className="h-6 w-16 bg-heritage-100/30 rounded animate-pulse" />
                  <div className="h-6 w-20 bg-heritage-100/30 rounded animate-pulse" />
                </div>
                <div className="h-8 w-3/4 bg-heritage-100/30 rounded animate-pulse" />
                <div className="h-6 w-1/2 bg-heritage-100/30 rounded animate-pulse" />
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="space-y-2">
                      <div className="h-3 w-16 bg-heritage-100/30 rounded animate-pulse" />
                      <div className="h-6 w-20 bg-heritage-100/30 rounded animate-pulse" />
                    </div>
                  ))}
                </div>
                <div className="h-4 w-2/3 bg-heritage-100/30 rounded animate-pulse" />
              </div>
            </div>
          </div>
        </div>
        <div className="card-heritage overflow-hidden">
          <div className="border-b border-gold-200/60 px-2">
            <div className="flex gap-2 py-3.5 px-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-5 w-16 bg-heritage-100 rounded animate-pulse" />
              ))}
            </div>
          </div>
          <div className="p-5 md:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="card-heritage p-5 space-y-3">
                  <div className="h-6 w-24 bg-heritage-100 rounded animate-pulse" />
                  {Array.from({ length: 5 }).map((_, j) => (
                    <div key={j} className="flex gap-4">
                      <div className="h-4 w-20 bg-heritage-100 rounded animate-pulse shrink-0" />
                      <div className="h-4 w-32 bg-heritage-100 rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="card-heritage p-16 text-center">
        <p className="text-heritage-500">项目不存在</p>
        <button onClick={() => navigate("/projects")} className="mt-4 btn-secondary">
          返回项目列表
        </button>
      </div>
    );
  }

  const budgetUsedPercent = project.budget?.estimatedBudget
    ? Math.min(100, Math.round((project.budget.budgetUsed / project.budget.estimatedBudget) * 100))
    : 0;

  const deviation = calculateProgressDeviation(overallProgress.planned, overallProgress.actual);

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate("/projects")}
        className="flex items-center gap-1.5 text-sm text-heritage-500 hover:text-heritage-700 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        返回项目列表
      </button>

      <div className="relative overflow-hidden rounded-md border border-gold-200/60 bg-heritage-gradient">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-0 right-0 w-96 h-96 rounded-full bg-gold-300 blur-3xl -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-gold-200 blur-3xl translate-y-1/3 -translate-x-1/4" />
        </div>

        <div className="relative p-6 md:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start gap-6">
            <div className="w-full lg:w-64 aspect-[4/3] rounded-md overflow-hidden border-2 border-gold-300/40 shadow-lg shrink-0 bg-heritage-700/50">
              {project.coverImage ? (
                <img src={project.coverImage} alt={project.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <svg className="w-16 h-16 text-gold-200/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className={cn("badge-level", heritageLevelBadgeClass[project.heritageLevel])}>
                  {heritageLevelLabel[project.heritageLevel]}
                </span>
                <span className={cn("text-xs px-2 py-0.5 rounded-sm font-medium", projectStatusBadgeClass[project.status])}>
                  {projectStatusLabel[project.status]}
                </span>
                {project.heritageType && (
                  <span className="text-xs px-2 py-0.5 rounded-sm bg-white/10 text-gold-100 border border-gold-300/30">
                    {project.heritageType}
                  </span>
                )}
              </div>

              <h1 className="text-2xl md:text-3xl font-song font-bold text-white mb-2 drop-shadow-sm">
                {project.name}
              </h1>

              <p className="text-gold-100/80 font-song text-lg mb-4">
                {project.heritageName}
                {project.heritageAge && <span className="ml-2 text-gold-100/60 text-sm">· {project.heritageAge}</span>}
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
                <div>
                  <p className="text-xs text-gold-100/60 mb-1">项目预算</p>
                  <p className="text-xl font-semibold text-white">
                    {project.budget?.estimatedBudget ? formatCurrency(project.budget.estimatedBudget) : "待编制"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gold-100/60 mb-1">已使用</p>
                  <p className="text-xl font-semibold text-white">
                    {project.budget?.estimatedBudget ? `${budgetUsedPercent}%` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gold-100/60 mb-1">施工进度</p>
                  <p className="text-xl font-semibold text-white">{overallProgress.actual}%</p>
                </div>
                <div>
                  <p className="text-xs text-gold-100/60 mb-1">工期</p>
                  <p className="text-xl font-semibold text-white">
                    {project.budget?.estimatedDays ? `${project.budget.estimatedDays}天` : "待编制"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-gold-100/70 text-sm">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {project.heritageAddress}
              </div>
            </div>
          </div>

          {project.timeline && project.timeline.length > 0 && (
            <div className="mt-6 pt-6 border-t border-gold-300/20">
              <p className="text-xs text-gold-100/60 mb-4">项目流程</p>
              <div className="relative">
                <div className="absolute left-0 right-0 top-[18px] h-0.5 bg-gold-300/30">
                  <div
                    className="h-full bg-gradient-to-r from-gold-300 to-gold-400 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(
                        0,
                        ((project.timeline.findIndex(t => t.status === "active") + 1) / project.timeline.length) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="relative flex justify-between">
                  {project.timeline.map((t, idx) => {
                    const isActive = t.status === "active";
                    const isDone = t.status === "done";
                    return (
                      <div key={t.phase} className="flex flex-col items-center gap-2 min-w-0 px-2">
                        <div className={cn(
                          "w-9 h-9 rounded-full flex items-center justify-center border-2 text-sm font-semibold transition-all z-10 shrink-0",
                          isDone && "bg-gold-400 border-gold-300 text-heritage-800",
                          isActive && "bg-white border-gold-300 text-heritage-700 ring-4 ring-gold-200/40",
                          !isDone && !isActive && "bg-heritage-700/60 border-gold-300/30 text-gold-100/50"
                        )}>
                          {isDone ? (
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            idx + 1
                          )}
                        </div>
                        <div className="text-center min-w-0">
                          <p className={cn(
                            "text-xs font-medium whitespace-nowrap",
                            (isDone || isActive) ? "text-white" : "text-gold-100/50"
                          )}>
                            {t.phase}
                          </p>
                          {t.time && (
                            <p className={cn(
                              "text-[10px] mt-0.5",
                              (isDone || isActive) ? "text-gold-100/60" : "text-gold-100/30"
                            )}>
                              {t.time}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card-heritage overflow-hidden">
        <div className="border-b border-gold-200/60 px-2">
          <div className="flex overflow-x-auto">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "px-5 py-3.5 flex items-center gap-2 text-sm font-medium transition-all border-b-2 whitespace-nowrap",
                  activeTab === tab.key
                    ? "text-heritage-700 border-gold-400 bg-gold-50/50"
                    : "text-heritage-500 border-transparent hover:text-heritage-700 hover:bg-heritage-50/50"
                )}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 md:p-6">
          {activeTab === "apply" && <ApplyTab project={project} getUserById={getUserById} />}
          {activeTab === "design" && <DesignTab plans={designPlans} getUserById={getUserById} />}
          {activeTab === "construction" && <ConstructionTab processes={processes} deviation={deviation} />}
          {activeTab === "acceptance" && <AcceptanceTab processes={processes} getUserById={getUserById} />}
          {activeTab === "finance" && (
            <FinanceTab
              project={project}
              payments={payments}
              materialChanges={materialChanges}
              budgetUsedPercent={budgetUsedPercent}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ApplyTab({ project, getUserById }: { project: Project; getUserById: (id: string) => User | undefined }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="card-heritage p-5">
          <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">文物信息</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex">
              <dt className="w-24 shrink-0 text-heritage-500">文物名称</dt>
              <dd className="text-heritage-800 font-medium">{project.heritageName}</dd>
            </div>
            <div className="flex">
              <dt className="w-24 shrink-0 text-heritage-500">文物级别</dt>
              <dd>
                <span className={cn("badge-level", heritageLevelBadgeClass[project.heritageLevel])}>
                  {heritageLevelLabel[project.heritageLevel]}
                </span>
              </dd>
            </div>
            <div className="flex">
              <dt className="w-24 shrink-0 text-heritage-500">文物类型</dt>
              <dd className="text-heritage-800">{project.heritageType || "—"}</dd>
            </div>
            <div className="flex">
              <dt className="w-24 shrink-0 text-heritage-500">建造年代</dt>
              <dd className="text-heritage-800">{project.heritageAge || "—"}</dd>
            </div>
            <div className="flex">
              <dt className="w-24 shrink-0 text-heritage-500">坐落位置</dt>
              <dd className="text-heritage-800">{project.heritageAddress}</dd>
            </div>
          </dl>
        </div>

        <div className="card-heritage p-5">
          <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">参与单位</h3>
          <dl className="space-y-3 text-sm">
            {Object.entries(project.participants).map(([key, userId]) => {
              if (!userId) return null;
              const user = getUserById(userId as string);
              const labels: Record<string, string> = {
                culturalUnitId: "文保单位",
                designInstituteId: "设计单位",
                constructionTeamId: "施工单位",
                supervisorId: "监理单位",
                financeId: "财务单位",
              };
              return (
                <div key={key} className="flex items-center gap-3">
                  <dt className="w-20 shrink-0 text-heritage-500">{labels[key] || key}</dt>
                  {user ? (
                    <dd className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-heritage-100 flex items-center justify-center text-xs font-medium text-heritage-700">
                        {user.name?.charAt(0)}
                      </div>
                      <div>
                        <p className="text-heritage-800 font-medium">{user.name}</p>
                        <p className="text-xs text-heritage-400">{user.orgName}</p>
                      </div>
                    </dd>
                  ) : (
                    <dd className="text-heritage-400">待分配</dd>
                  )}
                </div>
              );
            })}
          </dl>
        </div>
      </div>

      <div className="card-heritage p-5">
        <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">立项申请</h3>
        {project.applyData ? (
          <div className="space-y-5">
            <div>
              <p className="text-sm text-heritage-500 mb-1.5">修缮理由</p>
              <p className="text-sm text-heritage-800 leading-relaxed bg-parchment-100 rounded-md p-4 border border-gold-100/60">
                {project.applyData.reason}
              </p>
            </div>
            {project.applyData.description && (
              <div>
                <p className="text-sm text-heritage-500 mb-1.5">详细说明</p>
                <p className="text-sm text-heritage-700 leading-relaxed">{project.applyData.description}</p>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {project.applyData.surveyReport && (
                <div>
                  <p className="text-sm text-heritage-500 mb-2">勘察报告</p>
                  <FileCard file={project.applyData.surveyReport} />
                </div>
              )}
              {project.applyData.damagePhotos.length > 0 && (
                <div>
                  <p className="text-sm text-heritage-500 mb-2">
                    破损照片 ({project.applyData.damagePhotos.length})
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {project.applyData.damagePhotos.map(f => (
                      <FileCard key={f.id} file={f} compact />
                    ))}
                  </div>
                </div>
              )}
            </div>
            {project.applyData.submitAt && (
              <p className="text-xs text-heritage-400">提交时间：{formatDateTime(project.applyData.submitAt)}</p>
            )}
          </div>
        ) : (
          <div className="text-center py-12 text-heritage-400">
            <p>尚未提交立项申请材料</p>
          </div>
        )}
      </div>
    </div>
  );
}

function DesignTab({ plans, getUserById }: { plans: DesignPlan[]; getUserById: (id: string) => User | undefined }) {
  if (plans.length === 0) {
    return (
      <div className="text-center py-16 text-heritage-400">
        <svg className="w-16 h-16 mx-auto mb-3 text-heritage-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p>暂无设计方案</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {plans.map(plan => (
        <div key={plan.id} className="card-heritage p-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="font-song font-semibold text-lg text-heritage-800">{plan.name}</h3>
                <span className="text-xs px-2 py-0.5 rounded-sm bg-heritage-100 text-heritage-600">V{plan.version}</span>
                {plan.approved ? (
                  <span className="seal-stamp-green">已审批</span>
                ) : (
                  <span className="seal-stamp-yellow">待审批</span>
                )}
              </div>
              <p className="text-xs text-heritage-400">提交于 {formatDateTime(plan.submittedAt)}</p>
            </div>
            {plan.approvedBy && (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-jade-100 flex items-center justify-center text-sm font-semibold text-jade-700">
                  {getUserById(plan.approvedBy)?.name?.charAt(0)}
                </div>
                <div className="text-xs">
                  <p className="text-heritage-700 font-medium">{getUserById(plan.approvedBy)?.name}</p>
                  <p className="text-heritage-400">审批人</p>
                </div>
              </div>
            )}
          </div>

          {plan.description && (
            <p className="text-sm text-heritage-600 mb-4 leading-relaxed">{plan.description}</p>
          )}

          {plan.conflictDetected && plan.conflictPoints.length > 0 && (
            <div className="mb-4 p-4 rounded-md bg-red-50 border border-red-200/60">
              <p className="text-sm font-medium text-seal-red mb-2 flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                检测到冲突点，需关注
              </p>
              <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
                {plan.conflictPoints.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plan.document && (
              <div>
                <p className="text-sm text-heritage-500 mb-2">设计说明书</p>
                <FileCard file={plan.document} />
              </div>
            )}
            <div>
              <p className="text-sm text-heritage-500 mb-2">设计图纸 ({plan.drawings.length})</p>
              <div className="space-y-2">
                {plan.drawings.map(f => <FileCard key={f.id} file={f} compact />)}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ConstructionTab({ processes, deviation }: { processes: WorkProcess[]; deviation: number }) {
  if (processes.length === 0) {
    return (
      <div className="text-center py-16 text-heritage-400">
        <p>暂无施工工序</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="card-heritage p-4 text-center">
          <p className="text-xs text-heritage-500 mb-1">总工序</p>
          <p className="text-2xl font-song font-bold text-heritage-800">{processes.length}</p>
        </div>
        <div className="card-heritage p-4 text-center">
          <p className="text-xs text-heritage-500 mb-1">已完成</p>
          <p className="text-2xl font-song font-bold text-jade-600">
            {processes.filter(p => p.status === "completed").length}
          </p>
        </div>
        <div className="card-heritage p-4 text-center">
          <p className="text-xs text-heritage-500 mb-1">进度偏差</p>
          <p className={cn(
            "text-2xl font-song font-bold",
            deviation > 0 ? "text-jade-600" : deviation < -5 ? "text-seal-red" : "text-heritage-700"
          )}>
            {deviation > 0 ? `+${deviation}` : deviation}%
          </p>
        </div>
      </div>

      <div className="relative pl-6">
        <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-heritage-200 via-gold-200 to-heritage-200" />
        <div className="space-y-4">
          {processes.map((process, idx) => {
            const procDeviation = calculateProgressDeviation(process.plannedProgress, process.progress);
            return (
              <div key={process.id} className="relative">
                <div className={cn(
                  "absolute -left-[22px] top-5 w-5 h-5 rounded-full border-2 border-white shadow-sm flex items-center justify-center",
                  process.status === "completed" && "bg-jade-500",
                  process.status === "in-progress" && "bg-gold-400 ring-4 ring-gold-200/50",
                  process.status === "locked" && "bg-seal-red",
                  process.status === "pending" && "bg-heritage-300"
                )}>
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>

                <div className={cn(
                  "card-heritage p-4 transition-all",
                  process.isKeyProcess && "border-l-4 border-l-gold-400"
                )}>
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-song font-semibold text-heritage-800">
                          {idx + 1}. {process.name}
                        </h4>
                        {process.isKeyProcess && (
                          <span className="text-xs px-1.5 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                            关键工序
                          </span>
                        )}
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded-sm font-medium",
                          process.status === "completed" && "bg-jade-50 text-jade-700 border border-jade-200",
                          process.status === "in-progress" && "bg-gold-50 text-gold-700 border border-gold-200",
                          process.status === "locked" && "bg-red-50 text-seal-red border border-red-200",
                          process.status === "pending" && "bg-gray-50 text-gray-500 border border-gray-200",
                        )}>
                          {processStatusLabel[process.status]}
                        </span>
                      </div>
                      {process.description && (
                        <p className="mt-1 text-xs text-heritage-500">{process.description}</p>
                      )}
                    </div>
                    <div className="text-xs text-heritage-400 whitespace-nowrap">
                      <p>计划：{formatDate(process.plannedStart)} ~ {formatDate(process.plannedEnd)}</p>
                      {(process.actualStart || process.actualEnd) && (
                        <p className="mt-0.5">
                          实际：{process.actualStart ? formatDate(process.actualStart) : "—"} ~ {process.actualEnd ? formatDate(process.actualEnd) : "—"}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-heritage-500">
                        实际 {process.progress}% / 计划 {process.plannedProgress}%
                      </span>
                      <span className={cn(
                        "font-medium",
                        procDeviation > 0 ? "text-jade-600" : procDeviation < -5 ? "text-seal-red" : "text-heritage-500"
                      )}>
                        {procDeviation > 0 ? `+${procDeviation}%` : `${procDeviation}%`}
                      </span>
                    </div>
                    <div className="relative h-2 bg-heritage-100 rounded-full overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-heritage-200/60 rounded-full"
                        style={{ width: `${process.plannedProgress}%` }}
                      />
                      <div
                        className={cn(
                          "absolute inset-y-0 left-0 rounded-full transition-all duration-500",
                          process.status === "completed"
                            ? "bg-jade-500"
                            : procDeviation < -5
                            ? "bg-seal-red"
                            : "bg-gradient-to-r from-heritage-400 to-gold-400"
                        )}
                        style={{ width: `${process.progress}%` }}
                      />
                    </div>
                  </div>

                  {process.paymentAmount && (
                    <div className="mt-3 pt-3 border-t border-gold-100/60 flex items-center justify-between text-xs">
                      <span className="text-heritage-500">工序款项</span>
                      <span className="text-heritage-800 font-semibold">{formatCurrency(process.paymentAmount)}</span>
                    </div>
                  )}

                  {process.dailyReports.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gold-100/60">
                      <p className="text-xs text-heritage-500 mb-2">
                        最近日报 ({process.dailyReports.length})
                      </p>
                      <div className="space-y-2">
                        {process.dailyReports.slice(-3).reverse().map(report => (
                          <div key={report.id} className="p-2.5 rounded-md bg-parchment-50 border border-gold-100/50 text-xs">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-heritage-700 font-medium">{formatDate(report.date)}</span>
                              <span className="text-jade-600">+{report.progress}%</span>
                            </div>
                            {report.remark && <p className="text-heritage-600 leading-relaxed">{report.remark}</p>}
                            <div className="mt-1 flex items-center gap-3 text-heritage-400">
                              {report.weather && <span>天气：{report.weather}</span>}
                              {report.workers && <span>工人：{report.workers}人</span>}
                              {report.photos.length > 0 && <span>照片：{report.photos.length}张</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function AcceptanceTab({ processes, getUserById }: { processes: WorkProcess[]; getUserById: (id: string) => User | undefined }) {
  const accepted = processes.filter(p => p.acceptance);

  if (accepted.length === 0) {
    return (
      <div className="text-center py-16 text-heritage-400">
        <p>暂无验收记录</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {accepted.map(process => {
        const acc = process.acceptance!;
        return (
          <div key={process.id} className="card-heritage p-5">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h4 className="font-song font-semibold text-lg text-heritage-800">{process.name}</h4>
                <p className="text-xs text-heritage-400 mt-0.5">验收时间：{formatDateTime(acc.inspectedAt)}</p>
              </div>
              <span className={cn(
                "seal-stamp",
                acc.result === "qualified" && "seal-stamp-green",
                acc.result === "unqualified" && "seal-stamp-red",
                acc.result === "pending" && "seal-stamp-yellow",
              )}>
                {acceptanceResultLabel[acc.result]}
              </span>
            </div>

            <div className="flex items-center gap-2 text-sm text-heritage-600 mb-4">
              <div className="w-6 h-6 rounded-full bg-heritage-100 flex items-center justify-center text-xs font-medium">
                {getUserById(acc.inspectorId)?.name?.charAt(0)}
              </div>
              <span>{getUserById(acc.inspectorId)?.name || "未知"}（监理）</span>
            </div>

            <div className="space-y-3 mb-4">
              <p className="text-sm font-medium text-heritage-700">验收标准</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {acc.standards.map(s => (
                  <div key={s.id} className="flex items-center gap-2 p-2.5 rounded-md bg-parchment-50 border border-gold-100/50 text-sm">
                    {s.passed === true && (
                      <span className="w-5 h-5 rounded-full bg-jade-100 text-jade-600 flex items-center justify-center shrink-0">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                    )}
                    {s.passed === false && (
                      <span className="w-5 h-5 rounded-full bg-red-100 text-seal-red flex items-center justify-center shrink-0">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </span>
                    )}
                    {s.passed === null && (
                      <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center shrink-0 text-xs">
                        ?
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-heritage-800 truncate">{s.name}</p>
                      <p className="text-xs text-heritage-400">要求：{s.requirement}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {acc.rectificationNotice && (
              <div className="p-4 rounded-md bg-red-50 border border-red-200/60">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-seal-red flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    整改通知
                  </p>
                  <span className={cn(
                    "text-xs px-2 py-0.5 rounded-sm font-medium",
                    acc.rectificationNotice.status === "pending" && "bg-red-100 text-seal-red",
                    acc.rectificationNotice.status === "rectifying" && "bg-gold-100 text-gold-700",
                    acc.rectificationNotice.status === "re-inspected" && "bg-jade-100 text-jade-700",
                  )}>
                    {acc.rectificationNotice.status === "pending" && "待整改"}
                    {acc.rectificationNotice.status === "rectifying" && "整改中"}
                    {acc.rectificationNotice.status === "re-inspected" && "已复查"}
                  </span>
                </div>
                <ul className="text-sm text-red-700 space-y-1 list-disc list-inside mb-3">
                  {acc.rectificationNotice.issues.map((issue, i) => <li key={i}>{issue}</li>)}
                </ul>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-red-600">
                    截止：{formatDate(acc.rectificationNotice.deadline)}
                    {isOverdue(acc.rectificationNotice.deadline) && acc.rectificationNotice.status !== "re-inspected" && (
                      <span className="ml-1">（已逾期{Math.abs(getDaysFromNow(acc.rectificationNotice.deadline))}天）</span>
                    )}
                  </span>
                  {acc.rectificationNotice.rectifiedAt && (
                    <span className="text-heritage-500">整改于：{formatDate(acc.rectificationNotice.rectifiedAt)}</span>
                  )}
                </div>
              </div>
            )}

            {acc.inspectionReport && (
              <div className="mt-4">
                <p className="text-sm text-heritage-500 mb-2">验收报告</p>
                <FileCard file={acc.inspectionReport} />
              </div>
            )}

            {acc.remark && (
              <p className="mt-4 pt-4 border-t border-gold-100/60 text-sm text-heritage-600">
                备注：{acc.remark}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FinanceTab({ project, payments, materialChanges, budgetUsedPercent }: {
  project: Project;
  payments: PaymentNode[];
  materialChanges: MaterialChange[];
  budgetUsedPercent: number;
}) {
  const totalPaid = payments.filter(p => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const totalPending = payments.filter(p => p.status !== "paid").reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-6">
      {project.budget && project.budget.estimatedBudget > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="card-heritage p-4">
              <p className="text-xs text-heritage-500 mb-1">预算总额</p>
              <p className="text-xl font-song font-bold text-heritage-800">
                {formatCurrency(project.budget.estimatedBudget)}
              </p>
            </div>
            <div className="card-heritage p-4">
              <p className="text-xs text-heritage-500 mb-1">已使用</p>
              <p className="text-xl font-song font-bold text-gold-600">
                {formatCurrency(project.budget.budgetUsed)}
              </p>
              <p className="text-xs text-heritage-400 mt-0.5">{budgetUsedPercent}%</p>
            </div>
            <div className="card-heritage p-4">
              <p className="text-xs text-heritage-500 mb-1">已支付</p>
              <p className="text-xl font-song font-bold text-jade-600">{formatCurrency(totalPaid)}</p>
            </div>
            <div className="card-heritage p-4">
              <p className="text-xs text-heritage-500 mb-1">待支付</p>
              <p className="text-xl font-song font-bold text-heritage-600">{formatCurrency(totalPending)}</p>
            </div>
          </div>

          {project.budget.breakdown && (
            <div className="card-heritage p-5">
              <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">预算明细</h3>
              <div className="space-y-3">
                {Object.entries(project.budget.breakdown).map(([k, v]) => {
                  const labels: Record<string, string> = {
                    labor: "人工费", material: "材料费", equipment: "机械费",
                    management: "管理费", other: "其他费用",
                  };
                  const percent = project.budget?.estimatedBudget
                    ? Math.round((v / project.budget.estimatedBudget) * 100)
                    : 0;
                  return (
                    <div key={k}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-heritage-600">{labels[k] || k}</span>
                        <span className="text-heritage-800 font-medium">
                          {formatCurrency(v)} <span className="text-heritage-400 font-normal">({percent}%)</span>
                        </span>
                      </div>
                      <div className="h-2 bg-heritage-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-heritage-400 to-gold-400 rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="card-heritage p-8 text-center text-heritage-400">
          <p>预算尚未编制</p>
        </div>
      )}

      <div className="card-heritage p-5">
        <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">付款记录</h3>
        {payments.length === 0 ? (
          <p className="text-center py-8 text-heritage-400 text-sm">暂无付款记录</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gold-200/60">
                  <th className="text-left py-2.5 px-3 text-heritage-500 font-medium">工序</th>
                  <th className="text-left py-2.5 px-3 text-heritage-500 font-medium">金额</th>
                  <th className="text-left py-2.5 px-3 text-heritage-500 font-medium">状态</th>
                  <th className="text-left py-2.5 px-3 text-heritage-500 font-medium">时间</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id} className="border-b border-gold-100/50 last:border-b-0 hover:bg-heritage-50/30">
                    <td className="py-3 px-3 text-heritage-800">{p.processName}</td>
                    <td className="py-3 px-3 text-heritage-800 font-medium">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-3">
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-sm font-medium",
                        p.status === "paid" && "bg-jade-50 text-jade-700 border border-jade-200",
                        p.status === "confirmed" && "bg-gold-50 text-gold-700 border border-gold-200",
                        p.status === "pending" && "bg-gray-50 text-gray-600 border border-gray-200",
                      )}>
                        {paymentStatusLabel[p.status]}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-heritage-400 text-xs">
                      {p.paidAt ? formatDate(p.paidAt) : p.confirmedAt ? formatDate(p.confirmedAt) : formatDate(p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card-heritage p-5">
        <h3 className="font-song font-semibold text-heritage-800 mb-4 huiwen-line">材料变更</h3>
        {materialChanges.length === 0 ? (
          <p className="text-center py-8 text-heritage-400 text-sm">暂无材料变更记录</p>
        ) : (
          <div className="space-y-3">
            {materialChanges.map(mc => (
              <div key={mc.id} className="p-4 rounded-md bg-parchment-50 border border-gold-100/50">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-heritage-800">{mc.newMaterial}</p>
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-sm font-medium",
                        mc.status === "approved" && "bg-jade-50 text-jade-700 border border-jade-200",
                        mc.status === "pending" && "bg-gold-50 text-gold-700 border border-gold-200",
                        mc.status === "rejected" && "bg-gray-50 text-gray-600 border border-gray-200",
                      )}>
                        {materialChangeStatusLabel[mc.status]}
                      </span>
                    </div>
                    <p className="text-xs text-heritage-500 mt-0.5">
                      替换自：{mc.originalMaterial} · 数量 {mc.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn(
                      "font-semibold",
                      mc.priceDifference > 0 ? "text-seal-red" : "text-jade-600"
                    )}>
                      {mc.priceDifference > 0 ? "+" : ""}{formatCurrency(mc.priceDifference)}
                    </p>
                    <p className="text-xs text-heritage-400">差异率 {mc.differenceRate}%</p>
                  </div>
                </div>
                {mc.reason && <p className="text-sm text-heritage-600">{mc.reason}</p>}
                <p className="text-xs text-heritage-400 mt-1.5">
                  提交于 {formatDateTime(mc.submittedAt)}
                  {mc.reviewedAt && ` · 审核于 ${formatDateTime(mc.reviewedAt)}`}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FileCard({ file, compact = false }: { file: { id: string; name: string; url: string; size: number; type: string; uploadedAt: string }; compact?: boolean }) {
  const isImage = file.type.startsWith("image/");
  return (
    <a href={file.url} className={cn(
      "flex items-center gap-3 p-3 rounded-md bg-white border border-heritage-100 hover:border-gold-300 hover:shadow-sm transition-all",
      compact && "p-2"
    )}>
      {isImage ? (
        <div className="w-10 h-10 rounded bg-heritage-100 flex items-center justify-center shrink-0 overflow-hidden">
          <svg className="w-5 h-5 text-heritage-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      ) : (
        <div className="w-10 h-10 rounded bg-gold-50 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-gold-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-heritage-800 truncate font-medium">{file.name}</p>
        <p className="text-xs text-heritage-400">
          {formatFileSize(file.size)} · {formatDate(file.uploadedAt)}
        </p>
      </div>
    </a>
  );
}
