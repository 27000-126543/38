import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  History,
  Shield,
  FileText,
  Scale,
  Clock,
  ChevronRight,
  Send,
  AlertCircle,
  RefreshCw,
  Filter,
  Building2,
  BarChart3,
  Eye,
  BookOpen,
  User,
  Loader2,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  heritageLevelLabel,
  detectDesignConflicts,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { DesignPlan } from "../../types";

interface ConflictItem {
  id: string;
  type: "structure" | "material" | "appearance" | "regulation" | "budget";
  severity: "high" | "medium" | "low";
  title: string;
  description: string;
  suggestion: string;
  resolved: boolean;
  historicalRef?: {
    projectName: string;
    conflictType: string;
    resolution: string;
  };
}

export default function ConflictDetection() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const allProjects = useProjectStore((s) => s.projects);
  const designPlans = useProjectStore((s) =>
    s.getDesignPlansByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchDesignPlans = useProjectStore((s) => s.fetchDesignPlans);
  const fetchProjects = useProjectStore((s) => s.fetchProjects);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const addApproval = useMessageStore((s) => s.addApproval);
  const currentUser = useUserStore((s) => s.currentUser);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<DesignPlan | null>(null);
  const [severityFilter, setSeverityFilter] = useState<"all" | "high" | "medium" | "low">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ConflictItem["type"]>("all");
  const [scanning, setScanning] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalRemark, setApprovalRemark] = useState("");

  useEffect(() => {
    if (!projectId) return;
    const load = async () => {
      setLoading(true);
      await Promise.all([
        fetchProject(projectId),
        fetchDesignPlans(projectId),
        fetchProjects().catch(() => []),
      ]);
      setLoading(false);
    };
    load();
  }, [projectId, fetchProject, fetchDesignPlans, fetchProjects]);

  useEffect(() => {
    if (designPlans.length > 0 && !selectedPlan) {
      setSelectedPlan(designPlans[0]);
    }
  }, [designPlans, selectedPlan]);

  const conflicts = useMemo<ConflictItem[]>(() => {
    if (!project || !selectedPlan) return [];
    const list: ConflictItem[] = [];
    const detected = detectDesignConflicts(
      selectedPlan.structuralChanges,
      project.heritageLevel
    );
    detected.forEach((text, idx) => {
      list.push({
        id: `c-${idx}`,
        type: "structure",
        severity: project.heritageLevel === "national" ? "high" : "medium",
        title: "结构变更合规性检测",
        description: text,
        suggestion: "建议补充结构专项论证材料，组织专家评审后重新提交。",
        resolved: false,
        historicalRef:
          idx === 0
            ? {
                projectName: "古戏楼台基加固工程",
                conflictType: "同类结构变更",
                resolution: "提交省级文物主管部门专家论证会审议通过",
              }
            : undefined,
      });
    });
    if (selectedPlan.conflictPoints.length > 0) {
      selectedPlan.conflictPoints.forEach((point, idx) => {
        list.push({
          id: `cp-${idx}`,
          type: point.includes("尺寸") ? "structure" : "appearance",
          severity: point.includes("专家") ? "high" : "medium",
          title: "设计方案冲突点",
          description: point,
          suggestion: "请设计单位复核并给出处理意见，必要时补充说明材料。",
          resolved: false,
        });
      });
    }
    if (project.budget && project.budget.estimatedBudget > 0) {
      const avgBudget = allProjects
        .filter((p) => p.heritageLevel === project.heritageLevel && p.budget?.estimatedBudget)
        .reduce((acc, p) => acc + (p.budget?.estimatedBudget || 0), 0);
      const count = allProjects.filter(
        (p) => p.heritageLevel === project.heritageLevel && p.budget?.estimatedBudget
      ).length;
      if (count > 0) {
        const avg = avgBudget / count;
        const diff = Math.abs(project.budget.estimatedBudget - avg) / avg;
        if (diff > 0.3) {
          list.push({
            id: "budget-1",
            type: "budget",
            severity: diff > 0.5 ? "high" : "medium",
            title: "预算偏差预警",
            description: `当前项目预算 ${formatCurrency(
              project.budget.estimatedBudget
            )}，与同等级文物修缮平均预算 ${formatCurrency(
              Math.round(avg)
            )} 偏差 ${Math.round(diff * 100)}%，超出合理范围。`,
            suggestion: "建议复核预算明细，补充造价依据说明。",
            resolved: false,
            historicalRef: {
              projectName: "同等级项目历史均值",
              conflictType: "预算异常",
              resolution: "提交财政评审中心进行造价复核",
            },
          });
        }
      }
    }
    return list;
  }, [project, selectedPlan, allProjects]);

  const filteredConflicts = useMemo(() => {
    return conflicts.filter((c) => {
      if (severityFilter !== "all" && c.severity !== severityFilter) return false;
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      return true;
    });
  }, [conflicts, severityFilter, typeFilter]);

  const stats = useMemo(() => {
    return {
      total: conflicts.length,
      high: conflicts.filter((c) => c.severity === "high").length,
      medium: conflicts.filter((c) => c.severity === "medium").length,
      low: conflicts.filter((c) => c.severity === "low").length,
      resolved: conflicts.filter((c) => c.resolved).length,
    };
  }, [conflicts]);

  const handleScan = async () => {
    if (!projectId) return;
    setScanning(true);
    try {
      await fetchDesignPlans(projectId);
    } finally {
      setTimeout(() => setScanning(false), 1000);
    }
  };

  const handleSubmitApproval = async () => {
    if (!project || !currentUser) return;
    setSubmitting(true);
    try {
      addApproval({
        type: "design",
        title: `冲突复核申请：${project.name}`,
        targetId: project.id,
        projectId: project.id,
        projectName: project.name,
        applicant: currentUser.name,
        submittedAt: new Date().toISOString(),
        deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
        approverId: "u-001",
      });
      pushMessage({
        toUserId: "u-001",
        type: "approval",
        title: `冲突复核待审批：${project.name}`,
        content: `检测到 ${stats.total} 个冲突点，其中高风险 ${stats.high} 项，请审批。${approvalRemark ? `\n备注：${approvalRemark}` : ""}`,
        relatedId: { type: "project", id: project.id },
        urgent: stats.high > 0,
      });
      setShowApprovalModal(false);
      setApprovalRemark("");
    } finally {
      setSubmitting(false);
    }
  };

  const historyCompareOption = useMemo(() => {
    const similarProjects = allProjects
      .filter((p) => p.id !== project?.id && p.budget?.estimatedBudget)
      .slice(0, 5);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      legend: {
        data: ["预算(万元)", "工期(天)"],
        textStyle: { color: "#52280D" },
        top: 0,
      },
      grid: { left: 50, right: 50, top: 40, bottom: 60 },
      xAxis: {
        type: "category",
        data: [
          project?.name?.slice(0, 6) || "本项目",
          ...similarProjects.map((p) => p.name.slice(0, 6)),
        ],
        axisLabel: {
          color: "#52280D",
          fontSize: 11,
          interval: 0,
          rotate: 20,
        },
        axisLine: { lineStyle: { color: "#EAD2A9" } },
      },
      yAxis: [
        {
          type: "value",
          name: "预算(万元)",
          nameTextStyle: { color: "#8B4513" },
          axisLabel: { color: "#52280D" },
          splitLine: { lineStyle: { color: "#F6E9D4" } },
        },
        {
          type: "value",
          name: "工期(天)",
          nameTextStyle: { color: "#DAA520" },
          axisLabel: { color: "#52280D" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "预算(万元)",
          type: "bar",
          data: [
            Math.round((project?.budget?.estimatedBudget || 0) / 10000),
            ...similarProjects.map((p) =>
              Math.round((p.budget?.estimatedBudget || 0) / 10000)
            ),
          ],
          itemStyle: {
            color: "#8B4513",
            borderRadius: [4, 4, 0, 0],
          },
          barWidth: 24,
        },
        {
          name: "工期(天)",
          type: "line",
          yAxisIndex: 1,
          data: [
            project?.budget?.estimatedDays || 0,
            ...similarProjects.map((p) => p.budget?.estimatedDays || 0),
          ],
          itemStyle: { color: "#DAA520" },
          lineStyle: { width: 3 },
          symbol: "circle",
          symbolSize: 8,
        },
      ],
    };
  }, [project, allProjects]);

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center text-heritage-500 min-h-[60vh]">
        <Loader2 className="w-10 h-10 mx-auto mb-3 animate-spin text-gold-500" />
        <p>加载中...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <AlertCircle className="w-12 h-12 mx-auto mb-3" />
        <p>未找到该项目</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-md hover:bg-heritage-50 text-heritage-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-song font-bold text-heritage-800">冲突检测中心</h1>
            <p className="text-sm text-heritage-500 mt-0.5">
              {project.name} · {heritageLevelLabel[project.heritageLevel]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleScan}
            className="btn-secondary flex items-center gap-2"
            disabled={scanning}
          >
            <RefreshCw className={cn("w-4 h-4", scanning && "animate-spin")} />
            {scanning ? "检测中..." : "重新检测"}
          </button>
          <button
            onClick={() => setShowApprovalModal(true)}
            disabled={stats.total === 0 || submitting}
            className={cn(
              "btn-primary flex items-center gap-2",
              (stats.total === 0 || submitting) && "opacity-50 cursor-not-allowed"
            )}
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {submitting ? "提交中..." : "提交审批"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="冲突总数"
          value={stats.total}
          colorClass="text-heritage-700"
          bgClass="bg-heritage-50 border-heritage-200"
        />
        <StatCard
          icon={<XCircle className="w-5 h-5" />}
          label="高风险"
          value={stats.high}
          colorClass="text-seal-red"
          bgClass="bg-red-50 border-red-200"
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="中风险"
          value={stats.medium}
          colorClass="text-gold-600"
          bgClass="bg-gold-50 border-gold-200"
        />
        <StatCard
          icon={<Shield className="w-5 h-5" />}
          label="低风险"
          value={stats.low}
          colorClass="text-jade-600"
          bgClass="bg-jade-50 border-jade-200"
        />
        <StatCard
          icon={<CheckCircle2 className="w-5 h-5" />}
          label="已处理"
          value={stats.resolved}
          colorClass="text-jade-700"
          bgClass="bg-jade-50 border-jade-300"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-heritage p-6">
            <div className="flex items-center justify-between mb-5 huiwen-line">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  冲突检测结果
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-heritage-400" />
                  <select
                    value={severityFilter}
                    onChange={(e) =>
                      setSeverityFilter(e.target.value as typeof severityFilter)
                    }
                    className="px-2 py-1 text-xs bg-white border border-heritage-200 rounded focus:outline-none focus:border-gold-400 text-heritage-700"
                  >
                    <option value="all">全部等级</option>
                    <option value="high">高风险</option>
                    <option value="medium">中风险</option>
                    <option value="low">低风险</option>
                  </select>
                </div>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                  className="px-2 py-1 text-xs bg-white border border-heritage-200 rounded focus:outline-none focus:border-gold-400 text-heritage-700"
                >
                  <option value="all">全部类型</option>
                  <option value="structure">结构</option>
                  <option value="appearance">外观</option>
                  <option value="material">材料</option>
                  <option value="regulation">法规</option>
                  <option value="budget">预算</option>
                </select>
              </div>
            </div>

            {filteredConflicts.length === 0 ? (
              <div className="py-16 text-center">
                <CheckCircle2 className="w-16 h-16 mx-auto text-jade-400 mb-3" />
                <p className="text-heritage-600 font-medium">未检测到冲突</p>
                <p className="text-sm text-heritage-400 mt-1">
                  设计方案符合文物保护相关规范要求
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredConflicts.map((conflict) => (
                  <ConflictCard key={conflict.id} conflict={conflict} />
                ))}
              </div>
            )}
          </div>

          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <History className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">
                历史数据比对
              </h2>
              <span className="ml-auto text-xs text-heritage-400">
                同等级文物项目对比
              </span>
            </div>
            <div className="h-72">
              <ReactECharts option={historyCompareOption} style={{ height: "100%" }} />
            </div>

            <div className="mt-4 pt-4 border-t border-gold-200/50">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-heritage-500" />
                <span className="text-sm font-medium text-heritage-700">类似项目参考</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {allProjects
                  .filter((p) => p.id !== project.id)
                  .slice(0, 4)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => navigate(`/projects/${p.id}`)}
                      className="flex items-center justify-between p-3 bg-parchment-100 rounded-md border border-gold-200/30 hover:border-gold-300 hover:bg-gold-50 transition-all group"
                    >
                      <div className="flex-1 text-left">
                        <p className="text-sm font-medium text-heritage-700 truncate">
                          {p.name}
                        </p>
                        <p className="text-xs text-heritage-400 mt-0.5">
                          {heritageLevelLabel[p.heritageLevel]} ·{" "}
                          {formatCurrency(p.budget?.estimatedBudget || 0)}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-heritage-400 group-hover:text-gold-500 transition-colors" />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-heritage p-6 sticky top-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Shield className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">
                检测方案
              </h2>
            </div>

            <div className="space-y-3">
              <div className="p-3 bg-parchment-100 rounded-md border-l-4 border-heritage-500">
                <div className="flex items-center gap-2 mb-1">
                  <FileText className="w-4 h-4 text-heritage-600" />
                  <span className="text-sm font-medium text-heritage-700">
                    法规合规检测
                  </span>
                </div>
                <p className="text-xs text-heritage-500">
                  《文物保护法》《文物保护工程管理办法》
                </p>
              </div>

              <div className="p-3 bg-parchment-100 rounded-md border-l-4 border-gold-500">
                <div className="flex items-center gap-2 mb-1">
                  <Scale className="w-4 h-4 text-gold-600" />
                  <span className="text-sm font-medium text-heritage-700">
                    结构安全检测
                  </span>
                </div>
                <p className="text-xs text-heritage-500">
                  木结构、砖石结构荷载与变形验算
                </p>
              </div>

              <div className="p-3 bg-parchment-100 rounded-md border-l-4 border-jade-500">
                <div className="flex items-center gap-2 mb-1">
                  <BarChart3 className="w-4 h-4 text-jade-600" />
                  <span className="text-sm font-medium text-heritage-700">
                    预算合理性检测
                  </span>
                </div>
                <p className="text-xs text-heritage-500">
                  同类型项目造价均值对比分析
                </p>
              </div>

              <div className="p-3 bg-parchment-100 rounded-md border-l-4 border-heritage-400">
                <div className="flex items-center gap-2 mb-1">
                  <Eye className="w-4 h-4 text-heritage-600" />
                  <span className="text-sm font-medium text-heritage-700">
                    外观风貌检测
                  </span>
                </div>
                <p className="text-xs text-heritage-500">
                  文物外观、色彩、形制一致性校验
                </p>
              </div>
            </div>

            {designPlans.length > 0 && (
              <div className="mt-6 pt-4 border-t border-gold-200/50">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="w-4 h-4 text-heritage-500" />
                  <span className="text-sm font-medium text-heritage-700">
                    待检测方案
                  </span>
                </div>
                <div className="space-y-2">
                  {designPlans.map((plan) => (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan)}
                      className={cn(
                        "w-full text-left p-2.5 rounded-md border text-sm transition-all",
                        selectedPlan?.id === plan.id
                          ? "bg-gold-50 border-gold-300 text-heritage-800 font-medium"
                          : "bg-white border-transparent text-heritage-600 hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="truncate">{plan.name}</span>
                        <span className="text-xs text-heritage-400 ml-2">V{plan.version}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 p-4 bg-gold-50 rounded-md border border-gold-200/60">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-gold-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-heritage-700">审批提示</p>
                  <p className="text-xs text-heritage-500 mt-1 leading-relaxed">
                    {stats.high > 0
                      ? `存在 ${stats.high} 项高风险冲突，需组织专家论证后方可提交审批。`
                      : stats.total > 0
                      ? `共 ${stats.total} 项冲突，请逐条确认处理方案后提交。`
                      : "未检测到冲突，可直接提交审批。"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showApprovalModal && (
        <div className="fixed inset-0 bg-heritage-900/50 flex items-center justify-center z-50">
          <div className="card-heritage w-full max-w-lg p-6 mx-4">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-song font-semibold text-heritage-800">
                提交审批
              </h3>
              <button
                onClick={() => setShowApprovalModal(false)}
                className="p-1 rounded hover:bg-heritage-50 text-heritage-500"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-red-50 rounded-md border border-red-200">
                  <p className="text-xs text-seal-red">高风险</p>
                  <p className="text-xl font-bold text-seal-red mt-1">{stats.high}</p>
                </div>
                <div className="p-3 bg-gold-50 rounded-md border border-gold-200">
                  <p className="text-xs text-gold-700">中风险</p>
                  <p className="text-xl font-bold text-gold-600 mt-1">{stats.medium}</p>
                </div>
                <div className="p-3 bg-jade-50 rounded-md border border-jade-200">
                  <p className="text-xs text-jade-700">低风险</p>
                  <p className="text-xl font-bold text-jade-600 mt-1">{stats.low}</p>
                </div>
              </div>

              <div>
                <label className="label-text">审批备注</label>
                <textarea
                  value={approvalRemark}
                  onChange={(e) => setApprovalRemark(e.target.value)}
                  rows={3}
                  className="input-field resize-none"
                  placeholder="请说明冲突处理方案或补充说明..."
                />
              </div>

              <div className="p-3 bg-parchment-100 rounded-md">
                <div className="flex items-center gap-2 text-xs text-heritage-500">
                  <User />
                  <span>提交人：{currentUser?.name}</span>
                  <span className="mx-2">|</span>
                  <span>角色：{currentUser ? userRoleLabel[currentUser.role] : "-"}</span>
                </div>
                <p className="text-xs text-heritage-400 mt-1">
                  预计审批时间：3个工作日
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gold-200/50">
              <button onClick={() => setShowApprovalModal(false)} className="btn-secondary" disabled={submitting}>
                取消
              </button>
              <button
                onClick={handleSubmitApproval}
                disabled={submitting}
                className={cn(
                  "btn-primary flex items-center gap-2",
                  submitting && "opacity-70 cursor-not-allowed"
                )}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {submitting ? "提交中..." : "确认提交"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  colorClass,
  bgClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  colorClass: string;
  bgClass: string;
}) {
  return (
    <div className={cn("p-5 rounded-md border shadow-card", bgClass)}>
      <div className={cn("flex items-center gap-2 mb-2", colorClass)}>
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <p className={cn("text-3xl font-song font-bold", colorClass)}>{value}</p>
    </div>
  );
}

function ConflictCard({ conflict }: { conflict: ConflictItem }) {
  const [expanded, setExpanded] = useState(false);

  const severityConfig = {
    high: {
      label: "高风险",
      dotClass: "bg-seal-red",
      badgeClass: "bg-red-50 text-seal-red border-red-200",
      barClass: "bg-seal-red",
    },
    medium: {
      label: "中风险",
      dotClass: "bg-gold-500",
      badgeClass: "bg-gold-50 text-gold-700 border-gold-300",
      barClass: "bg-gold-500",
    },
    low: {
      label: "低风险",
      dotClass: "bg-jade-500",
      badgeClass: "bg-jade-50 text-jade-700 border-jade-300",
      barClass: "bg-jade-500",
    },
  };

  const typeLabel: Record<ConflictItem["type"], string> = {
    structure: "结构",
    material: "材料",
    appearance: "外观",
    regulation: "法规",
    budget: "预算",
  };

  const s = severityConfig[conflict.severity];

  return (
    <div
      className={cn(
        "rounded-md border transition-all overflow-hidden",
        conflict.resolved
          ? "bg-jade-50/50 border-jade-200"
          : "bg-white border-gold-200/60 hover:shadow-hover"
      )}
    >
      <div
        className="p-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start gap-3">
          <div className={cn("w-2 h-2 rounded-full mt-2", s.dotClass)} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-heritage-800">{conflict.title}</span>
              <span
                className={cn(
                  "px-2 py-0.5 text-xs rounded border",
                  s.badgeClass
                )}
              >
                {s.label}
              </span>
              <span className="px-2 py-0.5 text-xs bg-parchment-100 text-heritage-600 rounded">
                {typeLabel[conflict.type]}
              </span>
              {conflict.resolved && (
                <span className="px-2 py-0.5 text-xs bg-jade-50 text-jade-700 border border-jade-200 rounded flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  已处理
                </span>
              )}
            </div>
            <p className="text-sm text-heritage-600 mt-1.5 leading-relaxed line-clamp-2">
              {conflict.description}
            </p>
          </div>
          <ChevronRight
            className={cn(
              "w-5 h-5 text-heritage-400 flex-shrink-0 mt-1 transition-transform",
              expanded && "rotate-90"
            )}
          />
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-gold-100 space-y-3">
          <div className="h-0.5 bg-parchment-200 rounded-full overflow-hidden">
            <div className={cn("h-full w-full", s.barClass)} />
          </div>

          <div className="p-3 bg-gold-50 rounded-md border border-gold-200/50">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-gold-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs font-medium text-gold-700">处理建议</p>
                <p className="text-sm text-heritage-700 mt-1 leading-relaxed">
                  {conflict.suggestion}
                </p>
              </div>
            </div>
          </div>

          {conflict.historicalRef && (
            <div className="p-3 bg-parchment-100 rounded-md border border-heritage-200/40">
              <div className="flex items-start gap-2">
                <History className="w-4 h-4 text-heritage-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-heritage-600">历史案例参考</p>
                  <p className="text-sm text-heritage-700 mt-1">
                    <span className="text-heritage-500">项目：</span>
                    {conflict.historicalRef.projectName}
                  </p>
                  <p className="text-sm text-heritage-700">
                    <span className="text-heritage-500">类型：</span>
                    {conflict.historicalRef.conflictType}
                  </p>
                  <p className="text-sm text-heritage-700">
                    <span className="text-heritage-500">处置：</span>
                    {conflict.historicalRef.resolution}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button className="btn-secondary text-sm py-1.5 px-3">标记已处理</button>
            <button className="btn-primary text-sm py-1.5 px-3 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" />
              查看详情
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
