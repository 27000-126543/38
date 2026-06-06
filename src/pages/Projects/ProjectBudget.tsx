import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import type { TooltipComponentFormatterCallbackParams, CustomSeriesRenderItemParams, CustomSeriesRenderItemAPI } from "echarts";
import {
  ArrowLeft,
  RefreshCw,
  Save,
  Wallet,
  Clock,
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart3,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  formatDate,
  heritageLevelLabel,
  calculateBudgetByLevel,
  getDaysBetween,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { WorkProcess, ProjectBudget as ProjectBudgetType } from "../../types";
import type { FinanceOverview } from "../../services/api";

export default function ProjectBudget() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) =>
    s.getProcessesByProjectId(projectId || "")
  );
  const financeOverviews = useProjectStore((s) => s.financeOverviews);
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const fetchFinanceOverview = useProjectStore((s) => s.fetchFinanceOverview);
  const updateProjectBudget = useProjectStore((s) => s.updateProjectBudget);
  const updateProjectStatus = useProjectStore((s) => s.updateProjectStatus);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [budget, setBudget] = useState<ProjectBudgetType | undefined>();
  const [startDate, setStartDate] = useState(formatDate(new Date()));
  const [saved, setSaved] = useState(false);

  const financeOverview: FinanceOverview | undefined = projectId ? financeOverviews[projectId] : undefined;

  useEffect(() => {
    if (!projectId) return;
    const load = async () => {
      setLoading(true);
      const [projData] = await Promise.all([
        fetchProject(projectId),
        fetchProcesses(projectId),
        fetchFinanceOverview(projectId).catch(() => undefined),
      ]);
      if (projData?.budget && projData.budget.estimatedBudget > 0) {
        setBudget(projData.budget);
      } else {
        const autoBudget = calculateBudgetByLevel(projData?.heritageLevel || "municipal");
        setBudget(autoBudget);
      }
      const procs = processes;
      if (procs.length > 0) {
        setStartDate(procs[0].plannedStart);
      }
      setLoading(false);
    };
    load();
  }, [projectId, fetchProject, fetchProcesses, fetchFinanceOverview]);

  const handleAutoGenerate = () => {
    if (!project) return;
    const autoBudget = calculateBudgetByLevel(project.heritageLevel);
    setBudget(autoBudget);
  };

  const handleSave = async () => {
    if (!project || !budget) return;
    setSaving(true);
    try {
      await updateProjectBudget(project.id, budget);
      if (project.status === "applying") {
        await updateProjectStatus(project.id, "designing");
      }
      if (currentUser) {
        pushMessage({
          toUserId: currentUser.id,
          type: "system",
          title: `预算已确认：${project.name}`,
          content: `项目预算已确认，预估总投资 ${formatCurrency(budget.estimatedBudget)}，工期 ${budget.estimatedDays} 天。`,
          relatedId: { type: "project", id: project.id },
        });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const pieOption = useMemo(() => {
    if (!budget?.breakdown) return {};
    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: ¥{c} ({d}%)",
      },
      legend: {
        bottom: 0,
        left: "center",
        textStyle: { color: "#52280D", fontSize: 12 },
      },
      color: ["#8B4513", "#DAA520", "#2F4F4F", "#C99350", "#DDB67B"],
      series: [
        {
          name: "预算分项",
          type: "pie",
          radius: ["45%", "70%"],
          center: ["50%", "45%"],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            borderColor: "#FDF8F0",
            borderWidth: 2,
          },
          label: {
            show: true,
            formatter: "{b}\n{d}%",
            color: "#3E2723",
            fontSize: 11,
          },
          data: [
            { value: budget.breakdown.labor, name: "人工费" },
            { value: budget.breakdown.material, name: "材料费" },
            { value: budget.breakdown.equipment, name: "机械费" },
            { value: budget.breakdown.management, name: "管理费" },
            { value: budget.breakdown.other, name: "其他" },
          ],
        },
      ],
    };
  }, [budget]);

  const ganttData = useMemo(() => {
    if (!processes.length) return [];
    const baseDate = new Date(startDate);
    return processes.map((p, idx) => {
      const start = new Date(baseDate);
      let offsetDays = 0;
      for (let i = 0; i < idx; i++) {
        offsetDays += getDaysBetween(processes[i].plannedStart, processes[i].plannedEnd) + 1;
      }
      start.setDate(start.getDate() + offsetDays);
      const duration = getDaysBetween(p.plannedStart, p.plannedEnd);
      const end = new Date(start);
      end.setDate(end.getDate() + duration);
      return {
        ...p,
        ganttStart: formatDate(start),
        ganttEnd: formatDate(end),
        duration,
      };
    });
  }, [processes, startDate]);

  const ganttOption = useMemo(() => {
    if (!ganttData.length) return {};
    const categories = ganttData.map((p) => p.name);
    const minDate = ganttData[0].ganttStart;
    const maxDate = ganttData[ganttData.length - 1].ganttEnd;

    return {
      tooltip: {
        formatter: (params: TooltipComponentFormatterCallbackParams) => {
          const p = ganttData[(params as { dataIndex: number }).dataIndex];
          return `${p.name}<br/>开始：${p.ganttStart}<br/>结束：${p.ganttEnd}<br/>工期：${p.duration} 天<br/>关键工序：${p.isKeyProcess ? "是" : "否"}`;
        },
      },
      grid: {
        left: 120,
        right: 30,
        top: 30,
        bottom: 40,
      },
      xAxis: {
        type: "time",
        min: minDate,
        max: maxDate,
        axisLabel: {
          color: "#52280D",
          fontSize: 11,
          formatter: (value: number) => formatDate(new Date(value), "MM-dd"),
        },
        axisLine: { lineStyle: { color: "#EAD2A9" } },
        splitLine: { lineStyle: { color: "#F6E9D4", type: "dashed" } },
      },
      yAxis: {
        type: "category",
        data: categories,
        axisLabel: {
          color: "#3E2723",
          fontSize: 12,
          formatter: (value: string) => {
            const p = ganttData.find((d) => d.name === value);
            return p?.isKeyProcess ? `★ ${value}` : value;
          },
        },
        axisLine: { lineStyle: { color: "#EAD2A9" } },
      },
      series: [
        {
          type: "custom",
          renderItem: (params: CustomSeriesRenderItemParams, api: CustomSeriesRenderItemAPI) => {
            const categoryIndex = api.value(0);
            const start = api.coord([api.value(1), categoryIndex]);
            const end = api.coord([api.value(2), categoryIndex]);
            const height = api.size([0, 1])[1] * 0.6;
            const p = ganttData[categoryIndex];
            const colorMap: Record<string, string> = {
              pending: "#C99350",
              "in-progress": "#DAA520",
              completed: "#2F4F4F",
              locked: "#B22222",
            };
            const color = colorMap[p.status] || "#C99350";

            return {
              type: "rect",
              shape: {
                x: start[0],
                y: start[1] - height / 2,
                width: end[0] - start[0],
                height,
                r: 3,
              },
              style: {
                fill: color,
                stroke: "#6B3410",
                lineWidth: 0.5,
                opacity: p.isKeyProcess ? 1 : 0.75,
              },
            };
          },
          encode: {
            x: [1, 2],
            y: 0,
          },
          data: ganttData.map((p, i) => [i, p.ganttStart, p.ganttEnd]),
        },
      ],
    };
  }, [ganttData]);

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
            <h1 className="text-2xl font-song font-bold text-heritage-800">预算与工期</h1>
            <p className="text-sm text-heritage-500 mt-0.5">{project.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAutoGenerate}
            className="btn-secondary flex items-center gap-2"
            disabled={saving}
          >
            <RefreshCw className="w-4 h-4" />
            自动生成预算
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className={cn(
              "btn-primary flex items-center gap-2",
              saved && "bg-seal-green",
              saving && "opacity-70 cursor-not-allowed"
            )}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : saved ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "保存中..." : saved ? "已保存" : "保存并确认"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card-heritage p-5">
          <div className="flex items-center gap-2 text-heritage-500 mb-2">
            <Wallet className="w-4 h-4" />
            <span className="text-sm">预估总投资</span>
          </div>
          <input
            type="number"
            value={budget?.estimatedBudget || 0}
            onChange={(e) =>
              setBudget((prev) =>
                prev ? { ...prev, estimatedBudget: Number(e.target.value) } : prev
              )
            }
            className="text-2xl font-song font-bold text-heritage-800 bg-transparent outline-none w-full border-b border-transparent focus:border-gold-400"
          />
          <p className="text-xs text-heritage-400 mt-1">
            {formatCurrency(budget?.estimatedBudget || 0)}
          </p>
        </div>

        <div className="card-heritage p-5">
          <div className="flex items-center gap-2 text-heritage-500 mb-2">
            <Clock className="w-4 h-4" />
            <span className="text-sm">预估工期</span>
          </div>
          <input
            type="number"
            value={budget?.estimatedDays || 0}
            onChange={(e) =>
              setBudget((prev) =>
                prev ? { ...prev, estimatedDays: Number(e.target.value) } : prev
              )
            }
            className="text-2xl font-song font-bold text-heritage-800 bg-transparent outline-none w-full border-b border-transparent focus:border-gold-400"
          />
          <p className="text-xs text-heritage-400 mt-1">天</p>
        </div>

        <div className="card-heritage p-5">
          <div className="flex items-center gap-2 text-heritage-500 mb-2">
            <TrendingUp className="w-4 h-4" />
            <span className="text-sm">已使用预算</span>
          </div>
          <p className="text-2xl font-song font-bold text-heritage-800">
            {formatCurrency(budget?.budgetUsed || 0)}
          </p>
          <div className="mt-2 h-1.5 bg-parchment-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gold-gradient rounded-full"
              style={{
                width: `${budget?.estimatedBudget ? Math.min(100, ((budget.budgetUsed || 0) / budget.estimatedBudget) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="card-heritage p-5">
          <div className="flex items-center gap-2 text-heritage-500 mb-2">
            <BarChart3 className="w-4 h-4" />
            <span className="text-sm">文物等级系数</span>
          </div>
          <p className="text-2xl font-song font-bold text-heritage-800">
            {heritageLevelLabel[project.heritageLevel]}
          </p>
          <p className="text-xs text-heritage-400 mt-1">
            {project.heritageType || "古建筑"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-heritage p-6">
          <div className="flex items-center gap-2 mb-5 huiwen-line">
            <PieChartIcon className="w-5 h-5 text-gold-500" />
            <h2 className="text-lg font-song font-semibold text-heritage-700">预算分项构成</h2>
          </div>
          {budget?.breakdown ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="h-72">
                <ReactECharts option={pieOption} style={{ height: "100%" }} />
              </div>
              <div className="space-y-3">
                {[
                  { key: "labor", label: "人工费", color: "bg-heritage-500" },
                  { key: "material", label: "材料费", color: "bg-gold-500" },
                  { key: "equipment", label: "机械费", color: "bg-jade-500" },
                  { key: "management", label: "管理费", color: "bg-heritage-400" },
                  { key: "other", label: "其他费用", color: "bg-heritage-300" },
                ].map((item) => {
                  const value = budget.breakdown?.[item.key as keyof typeof budget.breakdown] || 0;
                  return (
                    <div key={item.key} className="p-3 bg-parchment-100 rounded-md">
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <div className={cn("w-3 h-3 rounded-sm", item.color)} />
                          <span className="text-sm text-heritage-600">{item.label}</span>
                        </div>
                        <span className="text-sm font-medium text-heritage-800">
                          {formatCurrency(value)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={value}
                          onChange={(e) => {
                            const newVal = Number(e.target.value);
                            setBudget((prev) => {
                              if (!prev?.breakdown) return prev;
                              const newBreakdown = {
                                ...prev.breakdown,
                                [item.key]: newVal,
                              };
                              const newTotal = Object.values(newBreakdown).reduce(
                                (a, b) => a + b,
                                0
                              );
                              return {
                                ...prev,
                                breakdown: newBreakdown,
                                estimatedBudget: newTotal,
                              };
                            });
                          }}
                          className="w-full px-2 py-1 text-xs bg-white border border-heritage-200 rounded focus:outline-none focus:border-gold-400"
                        />
                        <span className="text-xs text-heritage-400 w-16 text-right">
                          {budget.estimatedBudget
                            ? Math.round((value / budget.estimatedBudget) * 100)
                            : 0}
                          %
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-heritage-400">
              点击"自动生成预算"生成分项数据
            </div>
          )}
        </div>

        <div className="card-heritage p-6">
          <div className="flex items-center justify-between mb-5 huiwen-line">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">工期甘特图</h2>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-heritage-500">项目起始日期</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-1 text-xs bg-white border border-heritage-200 rounded focus:outline-none focus:border-gold-400"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 mb-3 text-xs text-heritage-500">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-sm bg-jade-500" />
              <span>已完成</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-sm bg-gold-500" />
              <span>进行中</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-sm bg-heritage-400" />
              <span>待开始</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-sm bg-seal-red" />
              <span>已锁定</span>
            </div>
            <div className="flex items-center gap-1 ml-auto">
              <span className="text-gold-600">★</span>
              <span>关键工序</span>
            </div>
          </div>

          <div className="h-80">
            {ganttData.length > 0 ? (
              <ReactECharts option={ganttOption} style={{ height: "100%" }} />
            ) : (
              <div className="h-full flex items-center justify-center text-heritage-400">
                暂无工序数据
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card-heritage p-6">
        <div className="flex items-center gap-2 mb-5 huiwen-line">
          <BarChart3 className="w-5 h-5 text-gold-500" />
          <h2 className="text-lg font-song font-semibold text-heritage-700">施工工序明细</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gold-200/50">
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">序号</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">工序名称</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">关键工序</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">计划开始</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">计划结束</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">工期(天)</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">进度</th>
                <th className="text-left py-3 px-4 text-heritage-600 font-medium">状态</th>
              </tr>
            </thead>
            <tbody>
              {ganttData.map((p, idx) => (
                <tr
                  key={p.id}
                  className="border-b border-gold-100/50 hover:bg-parchment-100/50 transition-colors"
                >
                  <td className="py-3 px-4 text-heritage-500">{idx + 1}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      {p.isKeyProcess && <span className="text-gold-500">★</span>}
                      <span className="text-heritage-700 font-medium">{p.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {p.isKeyProcess ? (
                      <span className="px-2 py-0.5 text-xs bg-gold-100 text-gold-700 rounded border border-gold-300">
                        是
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs bg-parchment-100 text-heritage-500 rounded">
                        否
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-heritage-600">{p.ganttStart}</td>
                  <td className="py-3 px-4 text-heritage-600">{p.ganttEnd}</td>
                  <td className="py-3 px-4 text-heritage-700 font-medium">{p.duration}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-parchment-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gold-gradient rounded-full"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <span className="text-xs text-heritage-600">{p.progress}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <ProcessStatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ProcessStatusBadge({ status }: { status: WorkProcess["status"] }) {
  const config: Record<
    WorkProcess["status"],
    { label: string; className: string }
  > = {
    pending: {
      label: "待开始",
      className: "bg-parchment-100 text-heritage-500 border border-heritage-200",
    },
    "in-progress": {
      label: "进行中",
      className: "bg-gold-50 text-gold-700 border border-gold-300",
    },
    completed: {
      label: "已完成",
      className: "bg-jade-50 text-jade-700 border border-jade-300",
    },
    locked: {
      label: "已锁定",
      className: "bg-red-50 text-seal-red border border-red-200",
    },
  };
  const c = config[status];
  return (
    <span className={cn("px-2 py-0.5 text-xs rounded border", c.className)}>
      {c.label}
    </span>
  );
}
