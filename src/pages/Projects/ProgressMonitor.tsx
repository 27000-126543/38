import { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";
import {
  ArrowLeft,
  TrendingUp,
  AlertTriangle,
  AlertCircle,
  Bell,
  Users,
  Calendar,
  GanttChart,
  Clock,
  CheckCircle2,
  Send,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import {
  formatDate,
  formatDateTime,
  heritageLevelLabel,
  processStatusLabel,
  calculateProgressDeviation,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { WorkProcess, Message } from "../../types";

const WARNING_THRESHOLD = 10;

export default function ProgressMonitor() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) =>
    s.getProcessesByProjectId(projectId || "")
  );
  const fetchProgressOverview = useProjectStore((s) => s.fetchProgressOverview);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const pushWarning = useProjectStore((s) => s.pushWarning);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);
  const getUserById = useUserStore((s) => s.getUserById);
  const messages = useMessageStore((s) =>
    s.getMessagesByUser("u-004").filter(
      (m) => m.relatedId?.projectId === projectId && m.type === "warning"
    )
  );

  const [selectedProcessId, setSelectedProcessId] = useState<string>(
    processes[0]?.id || ""
  );

  useEffect(() => {
    if (!projectId) return;
    (async () => {
      await fetchProgressOverview(projectId);
      await fetchProcesses(projectId);
    })();
  }, [projectId, fetchProgressOverview, fetchProcesses]);

  useEffect(() => {
    if (processes.length > 0 && !selectedProcessId) {
      setSelectedProcessId(processes[0].id);
    }
  }, [processes, selectedProcessId]);

  const overallStats = useMemo(() => {
    if (processes.length === 0) {
      return { actual: 0, planned: 0, deviation: 0 };
    }
    const actual = Math.round(
      processes.reduce((s, p) => s + p.progress, 0) / processes.length
    );
    const planned = Math.round(
      processes.reduce((s, p) => s + p.plannedProgress, 0) / processes.length
    );
    const deviation = calculateProgressDeviation(planned, actual);
    return { actual, planned, deviation };
  }, [processes]);

  const warningProcesses = useMemo(
    () =>
      processes.filter((p) => {
        const dev = calculateProgressDeviation(p.plannedProgress, p.progress);
        return dev < -WARNING_THRESHOLD;
      }),
    [processes]
  );

  const comparisonOption = useMemo(() => {
    if (processes.length === 0) return {};

    return {
      tooltip: {
        backgroundColor: "#FBF5EC",
        borderColor: "#DAA520",
        borderWidth: 1,
        textStyle: { color: "#3E2723" },
        formatter: (params: {
          seriesName: string;
          name: string;
          value: number;
        }) => {
          const process = processes.find((p) => p.name === params.name);
          if (!process) return "";
          const deviation = calculateProgressDeviation(
            process.plannedProgress,
            process.progress
          );
          return `
            <div style="font-family: 'Noto Serif SC', serif;">
              <div style="font-weight:600;margin-bottom:8px;color:#52280D;">${params.name}</div>
              <div style="margin-bottom:4px;">${params.seriesName}：${params.value}%</div>
              <div>偏差率：${
                deviation > 0 ? "+" : ""
              }${deviation}%</div>
            </div>
          `;
        },
      },
      legend: {
        data: ["计划进度", "实际进度"],
        textStyle: { color: "#52280D", fontFamily: "'Noto Serif SC', serif" },
        top: 0,
        right: 0,
      },
      grid: {
        left: 30,
        right: 30,
        top: 50,
        bottom: 60,
      },
      xAxis: {
        type: "category",
        data: processes.map((p) => p.name),
        axisLabel: {
          color: "#52280D",
          fontSize: 11,
          fontFamily: "'Noto Serif SC', serif",
          interval: 0,
          rotate: 20,
        },
        axisLine: { lineStyle: { color: "#DDB67B" } },
      },
      yAxis: {
        type: "value",
        max: 100,
        axisLabel: {
          color: "#52280D",
          formatter: "{value}%",
        },
        axisLine: { lineStyle: { color: "#DDB67B" } },
        splitLine: { lineStyle: { color: "rgba(218,165,32,0.15)" } },
      },
      series: [
        {
          name: "计划进度",
          type: "bar",
          data: processes.map((p) => p.plannedProgress),
          itemStyle: {
            color: "rgba(139,69,19,0.3)",
            borderColor: "#8B4513",
            borderWidth: 1,
            borderRadius: [4, 4, 0, 0],
          },
          barWidth: 18,
        },
        {
          name: "实际进度",
          type: "bar",
          data: processes.map((p) => ({
            value: p.progress,
            itemStyle: {
              color:
                calculateProgressDeviation(p.plannedProgress, p.progress) <
                -WARNING_THRESHOLD
                  ? "#B22222"
                  : p.progress >= 100
                  ? "#2E8B57"
                  : new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                      { offset: 0, color: "#DAA520" },
                      { offset: 1, color: "#8B4513" },
                    ]),
              borderRadius: [4, 4, 0, 0],
            },
          })),
          barWidth: 18,
        },
      ],
    };
  }, [processes]);

  const gaugeOption = useMemo(() => {
    const deviation = overallStats.deviation;
    const isWarning = deviation < -WARNING_THRESHOLD;
    const normalizedValue = Math.max(-30, Math.min(30, deviation));
    const displayValue = (normalizedValue + 30) / 60 * 100;

    return {
      series: [
        {
          type: "gauge",
          center: ["50%", "58%"],
          radius: "85%",
          startAngle: 200,
          endAngle: -20,
          min: -30,
          max: 30,
          splitNumber: 6,
          itemStyle: {
            color: isWarning ? "#B22222" : deviation >= 0 ? "#2E8B57" : "#DAA520",
          },
          progress: {
            show: true,
            width: 18,
            roundCap: true,
          },
          pointer: {
            icon: "path://M2,11 L15.5,15 L15.5,17 L2,21 L6,16 Z",
            length: "60%",
            width: 8,
            offsetCenter: [0, "5%"],
            itemStyle: { color: "#52280D" },
          },
          axisLine: {
            roundCap: true,
            lineStyle: {
              width: 18,
              color: [
                [0.33, "rgba(178,34,34,0.3)"],
                [0.5, "rgba(218,165,32,0.3)"],
                [0.83, "rgba(46,139,87,0.3)"],
                [1, "rgba(46,139,87,0.5)"],
              ],
            },
          },
          axisTick: {
            distance: -28,
            splitNumber: 5,
            lineStyle: {
              color: "#DDB67B",
              width: 1,
            },
          },
          splitLine: {
            distance: -32,
            length: 8,
            lineStyle: {
              color: "#8B4513",
              width: 2,
            },
          },
          axisLabel: {
            distance: -45,
            color: "#52280D",
            fontSize: 11,
            fontFamily: "'Noto Serif SC', serif",
            formatter: (v: number) => `${v}%`,
          },
          anchor: {
            show: true,
            size: 16,
            itemStyle: { color: "#52280D", borderColor: "#DAA520", borderWidth: 2 },
          },
          title: {
            offsetCenter: [0, "25%"],
            fontSize: 13,
            color: "#52280D",
            fontFamily: "'Noto Serif SC', serif",
          },
          detail: {
            valueAnimation: true,
            fontSize: 32,
            fontFamily: "'Noto Serif SC', serif",
            fontWeight: "bold",
            offsetCenter: [0, "-5%"],
            formatter: (v: number) => {
              const val = Math.round(v * 10) / 10;
              return `${val > 0 ? "+" : ""}${val}%`;
            },
            color: isWarning ? "#B22222" : deviation >= 0 ? "#2E8B57" : "#8B4513",
          },
          data: [{ value: deviation, name: "整体进度偏差" }],
        },
      ],
    };
  }, [overallStats]);

  const handlePushWarning = async (process: WorkProcess) => {
    if (!currentUser || !project || !projectId) return;
    const deviation = calculateProgressDeviation(
      process.plannedProgress,
      process.progress
    );
    const message = `${project.name} 的工序《${process.name}》当前进度 ${process.progress}%，计划进度 ${process.plannedProgress}%，偏差 ${deviation}%，已超过预警阈值，请监理单位及时介入处理。`;
    await pushWarning(projectId, {
      processIds: [process.id],
      message,
    });
    pushMessage({
      toUserId: "u-004",
      type: "warning",
      title: `进度预警：${process.name}`,
      content: message,
      relatedId: { type: "process", id: process.id, projectId: project.id },
      urgent: true,
    });
  };

  const handlePushAllWarnings = async () => {
    if (!projectId) return;
    const processIds = warningProcesses.map((p) => p.id);
    const message = warningProcesses
      .map((p) => {
        const dev = calculateProgressDeviation(p.plannedProgress, p.progress);
        return `《${p.name}》偏差 ${dev}%`;
      })
      .join("；");
    await pushWarning(projectId, {
      processIds,
      message,
    });
    warningProcesses.forEach((p) => handlePushWarning(p));
  };

  const selectedProcess = processes.find((p) => p.id === selectedProcessId);

  if (!project) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <AlertTriangle className="w-12 h-12 mx-auto mb-3" />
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
            <h1 className="text-2xl font-song font-bold text-heritage-800">进度监控</h1>
            <p className="text-sm text-heritage-500 mt-0.5">
              {project.name} · {heritageLevelLabel[project.heritageLevel]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() =>
              navigate(
                `/projects/${projectId}/construction-plan`
              )
            }
            className="btn-secondary flex items-center gap-2"
          >
            <GanttChart className="w-4 h-4" />
            施工计划
          </button>
          <button
            onClick={() =>
              navigate(
                `/projects/${projectId}/daily-progress`
              )
            }
            className="btn-primary flex items-center gap-2"
          >
            <Clock className="w-4 h-4" />
            每日进度
          </button>
        </div>
      </div>

      {warningProcesses.length > 0 && (
        <div className="p-5 rounded-md bg-red-50 border-2 border-seal-red/40">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-seal-red/10 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-seal-red" />
              </div>
              <div>
                <h3 className="font-song font-semibold text-seal-red">
                  进度预警：{warningProcesses.length} 道工序偏差超过 {WARNING_THRESHOLD}%
                </h3>
                <p className="text-sm text-seal-red/80 mt-0.5">
                  以下工序实际进度严重滞后于计划，需立即关注并采取纠偏措施
                </p>
              </div>
            </div>
            {currentUser?.role === "cultural" || currentUser?.role === "supervision" ? (
              <button
                onClick={handlePushAllWarnings}
                className="btn-danger flex items-center gap-2"
              >
                <Bell className="w-4 h-4" />
                推送监理
              </button>
            ) : null}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {warningProcesses.map((p) => {
              const deviation = calculateProgressDeviation(
                p.plannedProgress,
                p.progress
              );
              return (
                <div
                  key={p.id}
                  className="p-3 bg-white rounded-md border border-seal-red/20"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {p.isKeyProcess && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-seal-red/10 text-seal-red font-medium">
                          关键
                        </span>
                      )}
                      <span className="text-sm font-medium text-heritage-800">
                        {p.name}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-seal-red">
                      {deviation}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-heritage-500 mb-2">
                    <span>实际 {p.progress}%</span>
                    <span>计划 {p.plannedProgress}%</span>
                  </div>
                  <div className="relative h-2 bg-heritage-100 rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-heritage-200/60 rounded-full"
                      style={{ width: `${p.plannedProgress}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-seal-red rounded-full"
                      style={{ width: `${p.progress}%` }}
                    />
                  </div>
                  {(currentUser?.role === "cultural" ||
                    currentUser?.role === "supervision") && (
                    <button
                      onClick={() => handlePushWarning(p)}
                      className="mt-2 w-full py-1.5 text-xs bg-seal-red/10 text-seal-red rounded hover:bg-seal-red/20 flex items-center justify-center gap-1 transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      推送监理
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-heritage p-6">
          <div className="flex items-center gap-2 mb-5 huiwen-line">
            <TrendingUp className="w-5 h-5 text-gold-500" />
            <h2 className="text-lg font-song font-semibold text-heritage-700">
              计划 vs 实际进度对比
            </h2>
          </div>
          {processes.length > 0 ? (
            <ReactECharts
              option={comparisonOption}
              style={{ height: `${Math.max(300, processes.length * 50)}px`, width: "100%" }}
            />
          ) : (
            <div className="text-center py-16 text-heritage-400">暂无工序数据</div>
          )}
        </div>

        <div className="card-heritage p-6">
          <div className="flex items-center gap-2 mb-3 huiwen-line">
            <AlertCircle className="w-5 h-5 text-gold-500" />
            <h2 className="text-lg font-song font-semibold text-heritage-700">
              进度偏差率
            </h2>
          </div>
          <ReactECharts option={gaugeOption} style={{ height: "260px", width: "100%" }} />
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="p-3 bg-parchment-100 rounded-md text-center">
              <p className="text-xs text-heritage-500 mb-1">计划进度</p>
              <p className="text-xl font-song font-bold text-heritage-700">
                {overallStats.planned}%
              </p>
            </div>
            <div className="p-3 bg-parchment-100 rounded-md text-center">
              <p className="text-xs text-heritage-500 mb-1">实际进度</p>
              <p
                className={cn(
                  "text-xl font-song font-bold",
                  overallStats.deviation < -WARNING_THRESHOLD
                    ? "text-seal-red"
                    : overallStats.actual >= 100
                    ? "text-seal-green"
                    : "text-gold-600"
                )}
              >
                {overallStats.actual}%
              </p>
            </div>
          </div>
          <div className="mt-4 p-3 bg-parchment-100 rounded-md">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="flex items-center gap-1 text-heritage-500">
                <span className="w-3 h-3 rounded-sm bg-seal-red/30" />
                严重滞后 ({-WARNING_THRESHOLD}%以下)
              </span>
            </div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="flex items-center gap-1 text-heritage-500">
                <span className="w-3 h-3 rounded-sm bg-gold-300" />
                轻微滞后 (0% ~ -{WARNING_THRESHOLD}%)
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-heritage-500">
                <span className="w-3 h-3 rounded-sm bg-seal-green/40" />
                正常/超前 (0%以上)
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="card-heritage p-4">
            <h3 className="text-sm font-semibold text-heritage-700 mb-3 huiwen-line">
              工序监控列表
            </h3>
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {processes.length === 0 ? (
                <p className="text-sm text-heritage-400 text-center py-6">
                  暂无工序
                </p>
              ) : (
                processes.map((process) => {
                  const deviation = calculateProgressDeviation(
                    process.plannedProgress,
                    process.progress
                  );
                  const isWarning = deviation < -WARNING_THRESHOLD;
                  return (
                    <button
                      key={process.id}
                      onClick={() => setSelectedProcessId(process.id)}
                      className={cn(
                        "w-full text-left p-3 rounded-md border transition-all",
                        selectedProcessId === process.id
                          ? isWarning
                            ? "bg-red-50 border-seal-red/50 shadow-sm"
                            : "bg-gold-50 border-gold-300 shadow-gold"
                          : "bg-white border-transparent hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-medium text-heritage-700 truncate">
                              {process.name}
                            </p>
                            {isWarning && (
                              <AlertTriangle className="w-3.5 h-3.5 text-seal-red shrink-0" />
                            )}
                            {process.isKeyProcess && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                                关键
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-heritage-400 mt-0.5">
                            {processStatusLabel[process.status]}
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
                                : isWarning
                                ? "text-seal-red"
                                : "text-heritage-400"
                            )}
                          >
                            {deviation > 0 ? "+" : ""}
                            {deviation}%
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 relative h-1.5 bg-heritage-100 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-heritage-200/60 rounded-full"
                          style={{ width: `${process.plannedProgress}%` }}
                        />
                        <div
                          className={cn(
                            "absolute inset-y-0 left-0 rounded-full",
                            isWarning
                              ? "bg-seal-red"
                              : process.progress >= 100
                              ? "bg-seal-green"
                              : "bg-gradient-to-r from-heritage-400 to-gold-400"
                          )}
                          style={{ width: `${process.progress}%` }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          {selectedProcess ? (
            <div className="card-heritage p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="font-song font-semibold text-heritage-800">
                      {selectedProcess.name}
                    </h3>
                    {selectedProcess.isKeyProcess && (
                      <span className="text-xs px-2 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                        关键工序
                      </span>
                    )}
                  </div>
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
              </div>

              {(() => {
                const deviation = calculateProgressDeviation(
                  selectedProcess.plannedProgress,
                  selectedProcess.progress
                );
                const isWarning = deviation < -WARNING_THRESHOLD;
                return (
                  <>
                    <div className="mb-4">
                      <div className="flex items-center justify-between text-sm mb-2">
                        <span className="text-heritage-600">
                          实际 {selectedProcess.progress}% / 计划{" "}
                          {selectedProcess.plannedProgress}%
                        </span>
                        <span
                          className={cn(
                            "font-semibold",
                            deviation > 0
                              ? "text-seal-green"
                              : isWarning
                              ? "text-seal-red"
                              : "text-heritage-600"
                          )}
                        >
                          偏差 {deviation > 0 ? "+" : ""}
                          {deviation}%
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
                            isWarning
                              ? "bg-seal-red"
                              : selectedProcess.progress >= 100
                              ? "bg-seal-green"
                              : "bg-gradient-to-r from-heritage-400 to-gold-400"
                          )}
                          style={{ width: `${selectedProcess.progress}%` }}
                        />
                      </div>
                      {isWarning && (
                        <div className="mt-2 p-2 bg-red-50 border border-seal-red/20 rounded text-xs text-seal-red flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          进度严重滞后，需采取纠偏措施
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-heritage-500">计划工期</span>
                        <span className="text-heritage-800">
                          {formatDate(selectedProcess.plannedStart)} ~{" "}
                          {formatDate(selectedProcess.plannedEnd)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-heritage-500">实际工期</span>
                        <span className="text-heritage-800">
                          {selectedProcess.actualStart
                            ? formatDate(selectedProcess.actualStart)
                            : "—"}{" "}
                          ~{" "}
                          {selectedProcess.actualEnd
                            ? formatDate(selectedProcess.actualEnd)
                            : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-heritage-500">施工日志</span>
                        <span className="text-heritage-800 font-medium">
                          {selectedProcess.dailyReports.length} 条
                        </span>
                      </div>
                    </div>

                    {selectedProcess.description && (
                      <div className="mt-4 p-3 bg-parchment-100 rounded-md border-l-4 border-gold-400">
                        <p className="text-xs text-heritage-600 leading-relaxed">
                          {selectedProcess.description}
                        </p>
                      </div>
                    )}

                    {isWarning &&
                      (currentUser?.role === "cultural" ||
                        currentUser?.role === "supervision") && (
                        <button
                          onClick={() => handlePushWarning(selectedProcess)}
                          className="mt-4 w-full btn-danger flex items-center justify-center gap-2"
                        >
                          <Bell className="w-4 h-4" />
                          推送监理预警
                        </button>
                      )}
                  </>
                );
              })()}
            </div>
          ) : (
            <div className="card-heritage p-16 text-center">
              <TrendingUp className="w-16 h-16 mx-auto text-heritage-300 mb-4" />
              <p className="text-heritage-500">请选择工序查看详情</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="card-heritage p-5">
            <div className="flex items-center justify-between mb-4 huiwen-line">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-gold-500" />
                <h3 className="font-song font-semibold text-heritage-700">
                  监理预警记录
                </h3>
              </div>
              <span className="text-xs text-heritage-400">{messages.length} 条</span>
            </div>
            {messages.length === 0 ? (
              <div className="text-center py-12 text-heritage-400">
                <CheckCircle2 className="w-12 h-12 mx-auto mb-2 text-seal-green/30" />
                <p className="text-sm">暂无预警记录</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {messages.map((msg: Message) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "p-3 rounded-md border",
                      msg.urgent
                        ? "bg-red-50 border-seal-red/30"
                        : "bg-parchment-50 border-gold-200/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p
                        className={cn(
                          "text-sm font-medium",
                          msg.urgent ? "text-seal-red" : "text-heritage-700"
                        )}
                      >
                        {msg.title}
                      </p>
                      {!msg.read && (
                        <span className="w-2 h-2 rounded-full bg-seal-red shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-xs text-heritage-600 leading-relaxed mb-2">
                      {msg.content}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-heritage-400">
                      <span>{formatDateTime(msg.createdAt)}</span>
                      {msg.urgent && (
                        <span className="px-1.5 py-0.5 rounded bg-seal-red/10 text-seal-red">
                          紧急
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
