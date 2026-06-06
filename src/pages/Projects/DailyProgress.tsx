import { useMemo, useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Cloud,
  Users,
  Image as ImageIcon,
  Send,
  Calendar,
  TrendingUp,
  AlertTriangle,
  X,
  Upload,
  ChevronLeft,
  ChevronRight,
  Eye,
  Download,
  GanttChart,
  Clock,
  Trash2,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useUserStore } from "../../store/user";
import { useMessageStore } from "../../store/message";
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  heritageLevelLabel,
  processStatusLabel,
  generateId,
  calculateProgressDeviation,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { FileData, WorkProcess, DailyReport } from "../../types";

const WEATHER_OPTIONS = [
  "晴",
  "多云",
  "阴",
  "小雨",
  "中雨",
  "大雨",
  "雷阵雨",
  "雪",
  "雾",
];

export default function DailyProgress() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) =>
    s.getProcessesByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const addDailyReport = useProjectStore((s) => s.addDailyReport);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);

  const activeProcesses = useMemo(
    () => processes.filter((p) => p.status === "in-progress"),
    [processes]
  );

  const [selectedProcessId, setSelectedProcessId] = useState<string>(
    activeProcesses[0]?.id || ""
  );
  const [reportDate, setReportDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [progress, setProgress] = useState<number>(1);
  const [weather, setWeather] = useState<string>("晴");
  const [workers, setWorkers] = useState<number>(8);
  const [remark, setRemark] = useState<string>("");
  const [photos, setPhotos] = useState<FileData[]>([]);
  const [previewPhoto, setPreviewPhoto] = useState<FileData | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!projectId) return;
    (async () => {
      await fetchProject(projectId);
      await fetchProcesses(projectId);
    })();
  }, [projectId, fetchProject, fetchProcesses]);

  useEffect(() => {
    if (activeProcesses.length > 0 && !selectedProcessId) {
      setSelectedProcessId(activeProcesses[0].id);
    }
  }, [activeProcesses, selectedProcessId]);

  const selectedProcess = processes.find((p) => p.id === selectedProcessId);

  const allReports = useMemo(() => {
    const reports: Array<DailyReport & { processName: string }> = [];
    processes.forEach((p) => {
      p.dailyReports.forEach((r) => {
        reports.push({ ...r, processName: p.name });
      });
    });
    return reports.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [processes]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newPhotos: FileData[] = files.map((file) => ({
      id: generateId("ph"),
      name: file.name,
      url: URL.createObjectURL(file),
      size: file.size,
      type: file.type,
      uploadedAt: new Date().toISOString(),
    }));
    setPhotos((prev) => [...prev, ...newPhotos]);
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSubmit = () => {
    if (!selectedProcessId || progress <= 0) return;
    addDailyReport(selectedProcessId, {
      date: reportDate,
      progress,
      photos,
      remark: remark.trim() || undefined,
      weather,
      workers,
    });

    const process = processes.find((p) => p.id === selectedProcessId);
    if (process && currentUser && project) {
      const newProgress = Math.min(100, process.progress + progress);
      const deviation = calculateProgressDeviation(
        process.plannedProgress,
        newProgress
      );
      if (deviation < -10) {
        pushMessage({
          toUserId: "u-004",
          type: "warning",
          title: `进度预警：${process.name}`,
          content: `${project.name} 的工序《${process.name}》填报后进度偏差 ${deviation}%，已超过 10% 预警阈值，请监理单位关注。`,
          relatedId: { type: "process", id: selectedProcessId, projectId: project.id },
          urgent: true,
        });
      }
    }

    setProgress(1);
    setRemark("");
    setPhotos([]);
  };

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
            <h1 className="text-2xl font-song font-bold text-heritage-800">每日进度</h1>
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
                `/projects/${projectId}/progress-monitor`
              )
            }
            className="btn-primary flex items-center gap-2"
          >
            <TrendingUp className="w-4 h-4" />
            进度监控
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-heritage p-6 border-2 border-gold-300/50">
            <div className="flex items-center justify-between mb-5 huiwen-line">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  进度填报
                </h2>
              </div>
              <span className="text-xs text-heritage-400">
                今日 {formatDate(new Date())}
              </span>
            </div>

            <div className="space-y-5">
              <div>
                <label className="label-text">
                  选择工序 <span className="text-seal-red">*</span>
                </label>
                {activeProcesses.length === 0 ? (
                  <div className="p-4 bg-parchment-100 rounded-md text-center text-heritage-500 text-sm">
                    当前没有进行中的工序
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeProcesses.map((p) => {
                      const deviation = calculateProgressDeviation(
                        p.plannedProgress,
                        p.progress
                      );
                      return (
                        <button
                          key={p.id}
                          onClick={() => setSelectedProcessId(p.id)}
                          className={cn(
                            "w-full text-left p-3 rounded-md border transition-all",
                            selectedProcessId === p.id
                              ? "bg-gold-50 border-gold-400 shadow-gold"
                              : "bg-white border-heritage-200 hover:border-gold-300 hover:bg-parchment-50"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {p.isKeyProcess && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-gold-100 text-gold-700 font-medium">
                                  关键
                                </span>
                              )}
                              <span className="text-sm font-medium text-heritage-700">
                                {p.name}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "text-xs font-medium",
                                deviation > 0
                                  ? "text-seal-green"
                                  : deviation < -5
                                  ? "text-seal-red"
                                  : "text-heritage-500"
                              )}
                            >
                              {p.progress}%
                            </span>
                          </div>
                          <div className="mt-2 relative h-1.5 bg-heritage-100 rounded-full overflow-hidden">
                            <div
                              className="absolute inset-y-0 left-0 bg-heritage-200/60 rounded-full"
                              style={{ width: `${p.plannedProgress}%` }}
                            />
                            <div
                              className={cn(
                                "absolute inset-y-0 left-0 rounded-full",
                                deviation < -5
                                  ? "bg-seal-red"
                                  : "bg-gradient-to-r from-heritage-400 to-gold-400"
                              )}
                              style={{ width: `${p.progress}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-text">
                    填报日期 <span className="text-seal-red">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" />
                    <input
                      type="date"
                      value={reportDate}
                      onChange={(e) => setReportDate(e.target.value)}
                      max={new Date().toISOString().split("T")[0]}
                      className="input-field pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-text">
                    今日进度(%) <span className="text-seal-red">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={progress}
                      onChange={(e) =>
                        setProgress(
                          Math.min(
                            100,
                            Math.max(0, Number(e.target.value) || 0)
                          )
                        )
                      }
                      className="input-field"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-1">
                      <button
                        onClick={() =>
                          setProgress(Math.max(0, progress - 1))
                        }
                        className="w-5 h-5 rounded bg-heritage-100 text-heritage-600 flex items-center justify-center hover:bg-heritage-200"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() =>
                          setProgress(Math.min(100, progress + 1))
                        }
                        className="w-5 h-5 rounded bg-heritage-100 text-heritage-600 flex items-center justify-center hover:bg-heritage-200"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label-text">
                    天气情况
                  </label>
                  <div className="relative">
                    <Cloud className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" />
                    <select
                      value={weather}
                      onChange={(e) => setWeather(e.target.value)}
                      className="input-field pl-10 appearance-none"
                    >
                      {WEATHER_OPTIONS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label-text">
                    工人数量
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-heritage-400" />
                    <input
                      type="number"
                      min={0}
                      value={workers}
                      onChange={(e) =>
                        setWorkers(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="input-field pl-10"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-heritage-400">
                      人
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="label-text">施工备注</label>
                <textarea
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  rows={3}
                  className="input-field resize-none"
                  placeholder="记录今日施工内容、遇到的问题、明日计划等..."
                />
              </div>

              <div>
                <label className="label-text flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4" />
                  现场照片
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                {photos.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 mb-3">
                    {photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="relative aspect-square rounded-md overflow-hidden border border-gold-200/50 group"
                      >
                        <img
                          src={photo.url}
                          alt={photo.name}
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => setPreviewPhoto(photo)}
                        />
                        <div className="absolute inset-0 bg-heritage-800/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setPreviewPhoto(photo)}
                            className="w-7 h-7 rounded-full bg-white/90 text-heritage-700 flex items-center justify-center hover:bg-white"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => removePhoto(photo.id)}
                            className="w-7 h-7 rounded-full bg-seal-red/90 text-white flex items-center justify-center hover:bg-seal-red"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  onClick={() => photoInputRef.current?.click()}
                  className="w-full p-4 border-2 border-dashed border-gold-300 bg-parchment-50 hover:border-gold-400 hover:bg-gold-50 rounded-md text-center transition-all"
                >
                  <Upload className="w-6 h-6 mx-auto mb-1 text-gold-400" />
                  <p className="text-sm text-heritage-600">
                    点击上传现场照片
                  </p>
                  <p className="text-xs text-heritage-400 mt-0.5">
                    支持多图上传，JPG/PNG 格式
                  </p>
                </button>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => {
                    setProgress(1);
                    setRemark("");
                    setPhotos([]);
                  }}
                  className="btn-secondary"
                >
                  重置
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={
                    !selectedProcessId ||
                    progress <= 0 ||
                    currentUser?.role !== "construction"
                  }
                  className={cn(
                    "btn-primary flex items-center gap-2",
                    (!selectedProcessId ||
                      progress <= 0 ||
                      currentUser?.role !== "construction") &&
                      "opacity-50 cursor-not-allowed"
                  )}
                >
                  <Send className="w-4 h-4" />
                  提交进度
                </button>
              </div>

              {currentUser?.role !== "construction" && (
                <div className="p-3 bg-gold-50 border border-gold-200 rounded-md text-xs text-gold-700">
                  <AlertTriangle className="w-3.5 h-3.5 inline mr-1.5" />
                  仅施工队角色可填报每日进度
                </div>
              )}
            </div>
          </div>

          {selectedProcess && (
            <div className="card-heritage p-5">
              <h3 className="text-sm font-semibold text-heritage-700 mb-3 huiwen-line">
                当前工序信息
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-heritage-500">工序名称</span>
                  <span className="text-heritage-800 font-medium">
                    {selectedProcess.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-heritage-500">状态</span>
                  <span
                    className={cn(
                      "text-xs px-2 py-0.5 rounded-sm font-medium",
                      selectedProcess.status === "in-progress" &&
                        "bg-gold-50 text-gold-700 border border-gold-200"
                    )}
                  >
                    {processStatusLabel[selectedProcess.status]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-heritage-500">累计进度</span>
                  <span className="text-heritage-800 font-medium">
                    {selectedProcess.progress}% / 计划 {selectedProcess.plannedProgress}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-heritage-500">已填报日志</span>
                  <span className="text-heritage-800 font-medium">
                    {selectedProcess.dailyReports.length} 条
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          <div className="card-heritage p-6">
            <div className="flex items-center justify-between mb-5 huiwen-line">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  施工日志
                </h2>
              </div>
              <span className="text-xs text-heritage-400">
                共 {allReports.length} 条记录
              </span>
            </div>

            {allReports.length === 0 ? (
              <div className="text-center py-16 text-heritage-400">
                <ImageIcon className="w-16 h-16 mx-auto mb-3 text-heritage-200" />
                <p>暂无施工日志</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[calc(100vh-300px)] overflow-y-auto pr-2">
                {allReports.map((report) => (
                  <div
                    key={report.id}
                    className="p-4 bg-parchment-50 rounded-md border border-gold-100/60"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-heritage-800">
                            {report.processName}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded bg-seal-green text-white font-medium">
                            +{report.progress}%
                          </span>
                        </div>
                        <p className="text-xs text-heritage-400 mt-0.5">
                          {formatDate(report.date)} · {formatDateTime(report.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-heritage-500">
                        {report.weather && (
                          <span className="flex items-center gap-1">
                            <Cloud className="w-3 h-3" />
                            {report.weather}
                          </span>
                        )}
                        {report.workers && (
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {report.workers}人
                          </span>
                        )}
                      </div>
                    </div>

                    {report.remark && (
                      <p className="text-sm text-heritage-600 leading-relaxed mb-3 bg-white p-3 rounded border border-gold-100/50">
                        {report.remark}
                      </p>
                    )}

                    {report.photos.length > 0 && (
                      <div>
                        <p className="text-xs text-heritage-500 mb-2">
                          现场照片（{report.photos.length}）
                        </p>
                        <div className="grid grid-cols-6 gap-2">
                          {report.photos.map((photo) => (
                            <div
                              key={photo.id}
                              className="relative aspect-square rounded overflow-hidden border border-gold-200/50 cursor-pointer group"
                              onClick={() => setPreviewPhoto(photo)}
                            >
                              <img
                                src={photo.url}
                                alt={photo.name}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-heritage-800/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Eye className="w-4 h-4 text-white" />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-heritage-900/90 flex items-center justify-center p-8"
          onClick={() => setPreviewPhoto(null)}
        >
          <button
            onClick={() => setPreviewPhoto(null)}
            className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-5xl max-h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewPhoto.url}
              alt={previewPhoto.name}
              className="max-w-full max-h-[85vh] rounded-md shadow-2xl"
            />
            <div className="mt-4 flex items-center justify-between text-white">
              <div>
                <p className="font-medium">{previewPhoto.name}</p>
                <p className="text-sm text-white/60 mt-0.5">
                  {formatFileSize(previewPhoto.size)} ·{" "}
                  {formatDateTime(previewPhoto.uploadedAt)}
                </p>
              </div>
              <a
                href={previewPhoto.url}
                download={previewPhoto.name}
                className="flex items-center gap-2 px-4 py-2 rounded bg-white/10 hover:bg-white/20 text-white text-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                下载
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
