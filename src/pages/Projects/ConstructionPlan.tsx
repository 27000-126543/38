import { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import {
  ArrowLeft,
  Calendar,
  User,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Play,
  Flag,
  Users,
  GanttChart,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import {
  formatDate,
  formatDateTime,
  getDaysBetween,
  heritageLevelLabel,
  processStatusLabel,
  calculateProgressDeviation,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { WorkProcess } from "../../types";

const RESPONSIBLE_MAP: Record<string, { userId: string; role: string }> = {
  "脚手架搭设与防护": { userId: "u-003", role: "施工负责人" },
  "屋面揭瓦与构件编号": { userId: "u-003", role: "施工负责人" },
  "木构件加固与墩接": { userId: "u-002", role: "设计负责人" },
  "基础加固处理": { userId: "u-003", role: "施工负责人" },
  "屋面瓦作": { userId: "u-003", role: "施工负责人" },
  "油饰彩画修复": { userId: "u-003", role: "彩画技师" },
  "地仗处理": { userId: "u-003", role: "施工负责人" },
  "彩画绘制": { userId: "u-003", role: "彩画技师" },
};

export default function ConstructionPlan() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) =>
    s.getProcessesByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const startProcess = useProjectStore((s) => s.startProcess);
  const completeProcess = useProjectStore((s) => s.completeProcess);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);
  const getUserById = useUserStore((s) => s.getUserById);
  const [selectedProcess, setSelectedProcess] = useState<WorkProcess | null>(
    processes[0] || null
  );

  useEffect(() => {
    if (!projectId) return;
    (async () => {
      await fetchProject(projectId);
      await fetchProcesses(projectId);
    })();
  }, [projectId, fetchProject, fetchProcesses]);

  useEffect(() => {
    if (processes.length > 0 && !selectedProcess) {
      setSelectedProcess(processes[0]);
    }
  }, [processes, selectedProcess]);

  const ganttOption = useMemo(() => {
    if (processes.length === 0) return {};

    const allDates: string[] = [];
    processes.forEach((p) => {
      allDates.push(p.plannedStart, p.plannedEnd);
      if (p.actualStart) allDates.push(p.actualStart);
      if (p.actualEnd) allDates.push(p.actualEnd);
    });

    const sortedDates = allDates
      .map((d) => new Date(d).getTime())
      .sort((a, b) => a - b);
    const minDate = new Date(sortedDates[0]);
    const maxDate = new Date(sortedDates[sortedDates.length - 1]);
    minDate.setDate(minDate.getDate() - 3);
    maxDate.setDate(maxDate.getDate() + 3);

    const renderItem = (
      params: { name: string; value: [number, number, number] },
      api: {
        value: (index: number) => number | string;
        coord: (values: [string | number, string | number]) => [number, number];
        size: () => [number, number];
      }
    ) => {
      const categoryIndex = api.value(0) as number;
      const start = api.coord([api.value(1), categoryIndex]) as [number, number];
      const end = api.coord([api.value(2), categoryIndex]) as [number, number];
      const height = api.size()[1];

      const rectShape = {
        x: start[0],
        y: start[1] - height / 2 + 2,
        width: Math.max(end[0] - start[0], 2),
        height: height - 4,
      };

      return {
        type: "rect",
        shape: rectShape,
        style: {
          fill:
            params.name === "实际进度"
              ? processes[categoryIndex]?.progress >= 100
                ? "#2E8B57"
                : "#DAA520"
              : "rgba(139,69,19,0.2)",
          stroke:
            params.name === "实际进度"
              ? processes[categoryIndex]?.progress >= 100
                ? "#2E8B57"
                : "#DAA520"
              : "#8B4513",
          lineWidth: 1,
        },
      };
    };

    const plannedData = processes.map((p, idx) => [
      idx,
      p.plannedStart,
      p.plannedEnd,
      p.name,
    ]);

    const actualData = processes
      .filter((p) => p.actualStart || p.progress > 0)
      .map((p) => {
        const idx = processes.indexOf(p);
        const start = p.actualStart || p.plannedStart;
        const totalDays = getDaysBetween(p.plannedStart, p.plannedEnd);
        const progressDays = Math.round((totalDays * p.progress) / 100);
        const startDate = new Date(start);
        startDate.setDate(startDate.getDate() + progressDays);
        return [idx, start, startDate.toISOString().split("T")[0], p.name];
      });

    return {
      tooltip: {
        backgroundColor: "#FBF5EC",
        borderColor: "#DAA520",
        borderWidth: 1,
        textStyle: { color: "#3E2723" },
        formatter: (params: {
          seriesName: string;
          value: [number, string, string, string];
        }) => {
          const data = params.value;
          const process = processes[data[0]];
          const deviation = calculateProgressDeviation(
            process.plannedProgress,
            process.progress
          );
          return `
            <div style="font-family: 'Noto Serif SC', serif;">
              <div style="font-weight:600;margin-bottom:8px;color:#52280D;">${data[3]}</div>
              <div style="margin-bottom:4px;">${params.seriesName}</div>
              <div style="margin-bottom:4px;">开始：${data[1]}</div>
              <div style="margin-bottom:4px;">结束：${data[2]}</div>
              <div>进度偏差：${
                deviation > 0 ? "+" : ""
              }${deviation}%</div>
            </div>
          `;
        },
      },
      grid: {
        left: 140,
        right: 30,
        top: 30,
        bottom: 60,
      },
      xAxis: {
        type: "time",
        min: minDate.toISOString(),
        max: maxDate.toISOString(),
        axisLabel: {
          color: "#8B4513",
          formatter: (value: number) => {
            const d = new Date(value);
            return `${d.getMonth() + 1}/${d.getDate()}`;
          },
        },
        axisLine: { lineStyle: { color: "#DDB67B" } },
        splitLine: { lineStyle: { color: "rgba(218,165,32,0.15)" } },
      },
      yAxis: {
        type: "category",
        data: processes.map((p) => p.name),
        inverse: true,
        axisLabel: {
          color: "#3E2723",
          fontSize: 12,
          fontFamily: "'Noto Serif SC', serif",
        },
        axisLine: { lineStyle: { color: "#DDB67B" } },
        splitLine: { show: false },
      },
      series: [
        {
          name: "计划工期",
          type: "custom",
          renderItem,
          encode: { x: [1, 2], y: 0 },
          data: plannedData,
          z: 1,
        },
        {
          name: "实际进度",
          type: "custom",
          renderItem,
          encode: { x: [1, 2], y: 0 },
          data: actualData,
          z: 2,
        },
      ],
    };
  }, [processes]);

  const getResponsible = (processName: string) => {
    const map = RESPONSIBLE_MAP[processName];
    if (!map) return null;
    const user = getUserById(map.userId);
    return { user, role: map.role };
  };

  const handleStartProcess = (processId: string) => {
    startProcess(processId);
    const process = processes.find((p) => p.id === processId);
    if (currentUser && project && process) {
      pushMessage({
        toUserId: "u-004",
        type: "warning",
        title: `工序开始通知：${process.name}`,
        content: `${project.name} 的工序《${process.name}》已开始施工，请监理单位做好旁站监督准备。`,
        relatedId: { type: "process", id: processId, projectId: project.id },
        urgent: process.isKeyProcess,
      });
    }
  };

  const handleCompleteProcess = (processId: string) => {
    completeProcess(processId);
    const process = processes.find((p) => p.id === processId);
    if (currentUser && project && process) {
      pushMessage({
        toUserId: "u-004",
        type: "acceptance",
        title: `工序待验收：${process.name}`,
        content: `${project.name} 的工序《${process.name}》已完成施工，请安排验收。`,
        relatedId: { type: "process", id: processId, projectId: project.id },
        urgent: true,
      });
    }
  };

  if (!project) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <AlertTriangle className="w-12 h-12 mx-auto mb-3" />
        <p>未找到该项目</p>
      </div>
    );
  }

  const totalPlannedDays =
    processes.length > 0
      ? getDaysBetween(processes[0].plannedStart, processes[processes.length - 1].plannedEnd)
      : 0;

  const overallProgress =
    processes.length > 0
      ? Math.round(processes.reduce((s, p) => s + p.progress, 0) / processes.length)
      : 0;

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
            <h1 className="text-2xl font-song font-bold text-heritage-800">施工计划</h1>
            <p className="text-sm text-heritage-500 mt-0.5">
              {project.name} · {heritageLevelLabel[project.heritageLevel]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() =>
              navigate(
                `/projects/${projectId}/daily-progress`
              )
            }
            className="btn-secondary flex items-center gap-2"
          >
            <Clock className="w-4 h-4" />
            每日进度
          </button>
          <button
            onClick={() =>
              navigate(
                `/projects/${projectId}/progress-monitor`
              )
            }
            className="btn-primary flex items-center gap-2"
          >
            <GanttChart className="w-4 h-4" />
            进度监控
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="card-heritage p-4">
          <div className="flex items-center gap-2 text-heritage-500 text-xs mb-1">
            <Calendar className="w-3.5 h-3.5" />
            总工期
          </div>
          <p className="text-2xl font-song font-bold text-heritage-800">
            {totalPlannedDays}
            <span className="text-sm font-normal text-heritage-400 ml-1">天</span>
          </p>
        </div>
        <div className="card-heritage p-4">
          <div className="flex items-center gap-2 text-heritage-500 text-xs mb-1">
            <Flag className="w-3.5 h-3.5" />
            总工序
          </div>
          <p className="text-2xl font-song font-bold text-heritage-800">
            {processes.length}
            <span className="text-sm font-normal text-heritage-400 ml-1">道</span>
          </p>
        </div>
        <div className="card-heritage p-4">
          <div className="flex items-center gap-2 text-heritage-500 text-xs mb-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            已完成
          </div>
          <p className="text-2xl font-song font-bold text-seal-green">
            {processes.filter((p) => p.status === "completed").length}
            <span className="text-sm font-normal text-heritage-400 ml-1">道</span>
          </p>
        </div>
        <div className="card-heritage p-4">
          <div className="flex items-center gap-2 text-heritage-500 text-xs mb-1">
            <Users className="w-3.5 h-3.5" />
            整体进度
          </div>
          <p className="text-2xl font-song font-bold text-gold-600">
            {overallProgress}
            <span className="text-sm font-normal text-heritage-400 ml-1">%</span>
          </p>
        </div>
      </div>

      <div className="card-heritage p-6">
        <div className="flex items-center justify-between mb-5 huiwen-line">
          <div className="flex items-center gap-2">
            <GanttChart className="w-5 h-5 text-gold-500" />
            <h2 className="text-lg font-song font-semibold text-heritage-700">施工甘特图</h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-3 rounded-sm border border-heritage-500 bg-heritage-500/20" />
              <span className="text-heritage-600">计划工期</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-3 rounded-sm bg-gold-400" />
              <span className="text-heritage-600">进行中</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 h-3 rounded-sm bg-seal-green" />
              <span className="text-heritage-600">已完成</span>
            </span>
          </div>
        </div>
        {processes.length > 0 ? (
          <ReactECharts
            option={ganttOption}
            style={{ height: `${processes.length * 50 + 80}px`, width: "100%" }}
          />
        ) : (
          <div className="text-center py-12 text-heritage-400">暂无工序数据</div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="card-heritage p-4">
            <h3 className="text-sm font-semibold text-heritage-700 mb-3 huiwen-line">
              工序清单
            </h3>
            <div className="space-y-2">
              {processes.length === 0 ? (
                <p className="text-sm text-heritage-400 text-center py-6">暂无工序</p>
              ) : (
                processes.map((process) => {
                  const deviation = calculateProgressDeviation(
                    process.plannedProgress,
                    process.progress
                  );
                  return (
                    <button
                      key={process.id}
                      onClick={() => setSelectedProcess(process)}
                      className={cn(
                        "w-full text-left p-3 rounded-md border transition-all",
                        selectedProcess?.id === process.id
                          ? "bg-gold-50 border-gold-300 shadow-gold"
                          : "bg-white border-transparent hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-medium text-heritage-700 truncate">
                              {process.name}
                            </p>
                            {process.isKeyProcess && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                                关键
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-heritage-400 mt-1">
                            {formatDate(process.plannedStart)} ~{" "}
                            {formatDate(process.plannedEnd)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-heritage-700">
                            {process.progress}%
                          </p>
                          <p
                            className={cn(
                              "text-[10px] font-medium",
                              deviation > 0
                                ? "text-seal-green"
                                : deviation < -5
                                ? "text-seal-red"
                                : "text-heritage-400"
                            )}
                          >
                            {deviation > 0 ? "+" : ""}
                            {deviation}%
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          {selectedProcess ? (
            <div className="card-heritage p-6">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-song font-bold text-heritage-800">
                      {selectedProcess.name}
                    </h2>
                    {selectedProcess.isKeyProcess && (
                      <span className="text-xs px-2 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                        关键工序
                      </span>
                    )}
                    <span
                      className={cn(
                        "text-xs px-2 py-0.5 rounded-sm font-medium",
                        selectedProcess.status === "completed" &&
                          "bg-jade-50 text-jade-700 border border-jade-200",
                        selectedProcess.status === "in-progress" &&
                          "bg-gold-50 text-gold-700 border border-gold-200",
                        selectedProcess.status === "locked" &&
                          "bg-red-50 text-seal-red border border-red-200",
                        selectedProcess.status === "pending" &&
                          "bg-gray-50 text-gray-500 border border-gray-200"
                      )}
                    >
                      {processStatusLabel[selectedProcess.status]}
                    </span>
                  </div>
                  {selectedProcess.description && (
                    <p className="mt-2 text-sm text-heritage-500 leading-relaxed">
                      {selectedProcess.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {selectedProcess.status === "pending" &&
                    currentUser?.role === "construction" && (
                      <button
                        onClick={() => handleStartProcess(selectedProcess.id)}
                        className="btn-primary flex items-center gap-2"
                      >
                        <Play className="w-4 h-4" />
                        开始施工
                      </button>
                    )}
                  {selectedProcess.status === "in-progress" &&
                    currentUser?.role === "construction" &&
                    selectedProcess.progress >= 95 && (
                      <button
                        onClick={() => handleCompleteProcess(selectedProcess.id)}
                        className="btn-success flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        提交验收
                      </button>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="p-4 bg-parchment-100 rounded-md">
                  <p className="text-xs text-heritage-500 mb-1">计划时间</p>
                  <p className="text-sm font-medium text-heritage-700">
                    {formatDate(selectedProcess.plannedStart)} ~{" "}
                    {formatDate(selectedProcess.plannedEnd)}
                  </p>
                  <p className="text-xs text-heritage-400 mt-0.5">
                    共 {getDaysBetween(selectedProcess.plannedStart, selectedProcess.plannedEnd)}{" "}
                    天
                  </p>
                </div>
                <div className="p-4 bg-parchment-100 rounded-md">
                  <p className="text-xs text-heritage-500 mb-1">实际时间</p>
                  <p className="text-sm font-medium text-heritage-700">
                    {selectedProcess.actualStart
                      ? formatDate(selectedProcess.actualStart)
                      : "—"}{" "}
                    ~{" "}
                    {selectedProcess.actualEnd
                      ? formatDate(selectedProcess.actualEnd)
                      : "—"}
                  </p>
                  {selectedProcess.actualStart && !selectedProcess.actualEnd && (
                    <p className="text-xs text-heritage-400 mt-0.5">
                      已进行 {getDaysBetween(selectedProcess.actualStart, new Date())} 天
                    </p>
                  )}
                </div>
              </div>

              <div className="mb-5">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-heritage-600">
                    实际进度 {selectedProcess.progress}% / 计划进度{" "}
                    {selectedProcess.plannedProgress}%
                  </span>
                  <span
                    className={cn(
                      "font-medium",
                      calculateProgressDeviation(
                        selectedProcess.plannedProgress,
                        selectedProcess.progress
                      ) > 0
                        ? "text-seal-green"
                        : calculateProgressDeviation(
                            selectedProcess.plannedProgress,
                            selectedProcess.progress
                          ) < -5
                        ? "text-seal-red"
                        : "text-heritage-500"
                    )}
                  >
                    偏差{" "}
                    {calculateProgressDeviation(
                      selectedProcess.plannedProgress,
                      selectedProcess.progress
                    ) > 0
                      ? "+"
                      : ""}
                    {calculateProgressDeviation(
                      selectedProcess.plannedProgress,
                      selectedProcess.progress
                    )}
                    %
                  </span>
                </div>
                <div className="relative h-3 bg-heritage-100 rounded-full overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-heritage-200/60 rounded-full"
                    style={{ width: `${selectedProcess.plannedProgress}%` }}
                  />
                  <div
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-full transition-all duration-500",
                      selectedProcess.status === "completed"
                        ? "bg-seal-green"
                        : calculateProgressDeviation(
                            selectedProcess.plannedProgress,
                            selectedProcess.progress
                          ) < -5
                        ? "bg-seal-red"
                        : "bg-gradient-to-r from-heritage-400 to-gold-400"
                    )}
                    style={{ width: `${selectedProcess.progress}%` }}
                  />
                </div>
              </div>

              <div className="p-4 bg-parchment-100 rounded-md">
                <div className="flex items-center gap-2 mb-3">
                  <User className="w-4 h-4 text-gold-500" />
                  <span className="text-sm font-semibold text-heritage-700">责任人</span>
                </div>
                {(() => {
                  const resp = getResponsible(selectedProcess.name);
                  if (!resp?.user) {
                    return <p className="text-sm text-heritage-400">待分配</p>;
                  }
                  return (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gold-100 flex items-center justify-center text-sm font-bold text-gold-600">
                        {resp.user.name?.charAt(0)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-heritage-700">
                          {resp.user.name}
                        </p>
                        <p className="text-xs text-heritage-500">
                          {resp.role} ·{" "}
                          {resp.user.orgName || userRoleLabel[resp.user.role]}
                        </p>
                        {resp.user.phone && (
                          <p className="text-xs text-heritage-400 mt-0.5">
                            {resp.user.phone}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {selectedProcess.dailyReports.length > 0 && (
                <div className="mt-5 pt-5 border-t border-gold-200/50">
                  <h3 className="text-sm font-semibold text-heritage-700 mb-3">
                    施工日志（{selectedProcess.dailyReports.length}）
                  </h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {selectedProcess.dailyReports
                      .slice()
                      .reverse()
                      .map((report) => (
                        <div
                          key={report.id}
                          className="p-3 bg-parchment-50 rounded-md border border-gold-100/50"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-heritage-700">
                              {formatDate(report.date)}
                            </span>
                            <span className="text-xs text-seal-green">
                              +{report.progress}%
                            </span>
                          </div>
                          {report.remark && (
                            <p className="text-xs text-heritage-600 leading-relaxed">
                              {report.remark}
                            </p>
                          )}
                          <div className="mt-1.5 flex items-center gap-3 text-xs text-heritage-400">
                            {report.weather && <span>天气：{report.weather}</span>}
                            {report.workers && <span>工人：{report.workers}人</span>}
                            {report.photos.length > 0 && (
                              <span>照片：{report.photos.length}张</span>
                            )}
                          </div>
                          <p className="text-[10px] text-heritage-300 mt-1">
                            {formatDateTime(report.createdAt)}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card-heritage p-16 text-center">
              <GanttChart className="w-16 h-16 mx-auto text-heritage-300 mb-4" />
              <p className="text-heritage-500">请选择工序查看详情</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
