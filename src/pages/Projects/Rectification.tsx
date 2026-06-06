import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  AlertTriangle,
  FileText,
  Upload,
  Send,
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  XCircle,
  ClipboardList,
  Eye,
  Clock,
  User,
  FileCheck,
  RotateCcw,
  ListChecks,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import { api } from "../../services/api";
import {
  formatDate,
  formatDateTime,
  isOverdue,
  getDaysFromNow,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import FileUpload, { type UploadedFile } from "../../components/ui/FileUpload";
import StatusBadge from "../../components/ui/StatusBadge";
import type { WorkProcess, FileData, StandardItem, AcceptanceResult } from "../../types";
import { evaluateAcceptance } from "../../utils";

function uploadedToFileData(uf: UploadedFile): FileData {
  return {
    id: uf.id,
    name: uf.name,
    url: "#",
    size: uf.size,
    type: uf.file.type,
    uploadedAt: new Date().toISOString(),
  };
}

const RECTIFY_STATUS_CONFIG = {
  pending: {
    label: "待整改",
    badge: "pending" as const,
    textClass: "text-seal-red",
  },
  rectifying: {
    label: "整改中",
    badge: "in_progress" as const,
    textClass: "text-gold-600",
  },
  "re-inspected": {
    label: "已复查",
    badge: "approved" as const,
    textClass: "text-seal-green",
  },
};

export default function Rectification() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) => s.getProcessesByProjectId(projectId || ""));
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const rectifyProcess = useProjectStore((s) => s.rectifyProcess);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!projectId) return;
      setLoading(true);
      try {
        await fetchProject(projectId);
        await fetchProcesses(projectId);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [projectId, fetchProject, fetchProcesses]);

  const rectificationProcesses = useMemo(() => {
    return processes.filter(
      (p) =>
        p.acceptance?.rectificationNotice ||
        p.acceptance?.result === "unqualified" ||
        p.status === "locked"
    );
  }, [processes]);

  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(
    rectificationProcesses[0]?.id || null
  );

  const selectedProcess = rectificationProcesses.find(
    (p) => p.id === selectedProcessId
  );
  const notice = selectedProcess?.acceptance?.rectificationNotice;

  const [planFiles, setPlanFiles] = useState<UploadedFile[]>([]);
  const [reinspectStandards, setReinspectStandards] = useState<StandardItem[]>(() => {
    return [];
  });
  const [reinspectRemark, setReinspectRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reinspectStandardsInit = (process: WorkProcess) => {
    if (process.acceptance?.standards?.length) {
      return process.acceptance.standards.map((s) =>
        s.passed === false ? { ...s, passed: null } : s
      );
    }
    return [];
  };

  const handleSelectProcess = (pid: string) => {
    setSelectedProcessId(pid);
    setPlanFiles([]);
    setReinspectRemark("");
    const p = rectificationProcesses.find((x) => x.id === pid);
    if (p) {
      setReinspectStandards(reinspectStandardsInit(p));
    }
  };

  const handleSubmitRectifyPlan = async () => {
    if (!selectedProcess || !currentUser || !notice) return;
    setSubmitting(true);

    try {
      const planFile = planFiles[0] ? uploadedToFileData(planFiles[0]) : undefined;

      await rectifyProcess(selectedProcess.id, planFile);

      pushMessage({
        toUserId: project?.participants.supervisorId || currentUser.id,
        type: "approval",
        title: `整改方案已提交：${selectedProcess.name}`,
        content: `施工队已提交《${selectedProcess.name}》整改方案，请监理组织复查验收。`,
        relatedId: {
          type: "rectification",
          id: notice.id,
          projectId: project?.id,
        },
      });

      setPlanFiles([]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReinspection = async () => {
    if (!selectedProcess || !project || !currentUser || !selectedProcess.acceptance) return;
    const result = evaluateAcceptance(reinspectStandards);
    if (result === "pending") return;

    setSubmitting(true);

    try {
      const updatedStandards = selectedProcess.acceptance?.standards.map((s) => {
        const reinspect = reinspectStandards.find((r) => r.id === s.id);
        return reinspect && reinspect.passed !== null ? reinspect : s;
      }) || reinspectStandards;

      await api.acceptance.reInspect(selectedProcess.acceptance.id, {
        inspectorId: currentUser.id,
        inspectionReport: selectedProcess.acceptance?.inspectionReport,
        result: result as AcceptanceResult,
        standards: updatedStandards,
        remark: reinspectRemark,
      });

      await fetchProcesses(projectId || "");

      pushMessage({
        toUserId: project.participants.constructionTeamId || currentUser.id,
        type: "acceptance",
        title: `复查验收${result === "qualified" ? "合格" : "不合格"}：${selectedProcess.name}`,
        content: `工序「${selectedProcess.name}」复查验收${result === "qualified" ? "合格，可解除锁定。" : "仍不合格，请继续整改。"}`,
        relatedId: {
          type: "acceptance",
          id: selectedProcess.id,
          projectId: project.id,
        },
        urgent: result === "unqualified",
      });

      setReinspectRemark("");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <div className="w-12 h-12 mx-auto mb-3 border-4 border-gold-300 border-t-gold-600 rounded-full animate-spin" />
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
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-md hover:bg-heritage-50 text-heritage-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-song font-bold text-heritage-800">
              整改管理
            </h1>
            <p className="text-sm text-heritage-500 mt-0.5">{project.name}</p>
          </div>
        </div>
        <StatusBadge
          status={rectificationProcesses.some((p) => p.acceptance?.rectificationNotice?.status === "pending") ? "warning" : "info"}
          label={`待整改 ${rectificationProcesses.filter((p) => p.acceptance?.rectificationNotice?.status === "pending").length} 项`}
        />
      </div>

      {rectificationProcesses.length === 0 ? (
        <div className="card-heritage p-16 text-center">
          <CheckCircle2 className="w-16 h-16 mx-auto text-jade-400 mb-4" />
          <p className="text-lg font-song font-medium text-heritage-700">
            暂无整改任务
          </p>
          <p className="text-sm text-heritage-400 mt-2">
            所有工序验收合格，项目进展顺利
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="card-heritage p-4">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList className="w-4 h-4 text-gold-500" />
                <span className="font-song font-semibold text-heritage-700 text-sm">
                  整改通知单列表
                </span>
              </div>
              <div className="space-y-2">
                {rectificationProcesses.map((p) => {
                  const n = p.acceptance?.rectificationNotice;
                  const status = n?.status || "pending";
                  const cfg = RECTIFY_STATUS_CONFIG[status];
                  const overdue = n && isOverdue(n.deadline) && status !== "re-inspected";
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectProcess(p.id)}
                      className={cn(
                        "w-full text-left p-3 rounded-md border transition-all",
                        selectedProcessId === p.id
                          ? "bg-gold-50 border-gold-300 shadow-sm"
                          : "bg-white border-gold-100/50 hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-heritage-800 truncate">
                            {p.name}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <StatusBadge
                              status={cfg.badge}
                              size="sm"
                              label={cfg.label}
                              showIcon={false}
                            />
                            {overdue && (
                              <span className="flex items-center gap-0.5 text-[10px] text-seal-red font-medium">
                                <AlertTriangle className="w-3 h-3" />
                                已逾期
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {n && (
                        <div className="mt-2 pt-2 border-t border-gold-100/50 flex items-center gap-1 text-[11px] text-heritage-400">
                          <CalendarClock className="w-3 h-3" />
                          截止：{formatDate(n.deadline)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            {selectedProcess && notice && (
              <>
                <div className="card-heritage p-6 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-seal-red" />
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <AlertTriangle className="w-5 h-5 text-seal-red" />
                        <h2 className="text-xl font-song font-bold text-heritage-800">
                          整改通知单
                        </h2>
                        <StatusBadge
                          status={RECTIFY_STATUS_CONFIG[notice.status].badge}
                          label={RECTIFY_STATUS_CONFIG[notice.status].label}
                        />
                      </div>
                      <p className="text-sm text-heritage-500">
                        工序：{selectedProcess.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-heritage-400">单据编号</p>
                      <p className="text-sm font-mono font-medium text-heritage-700">
                        {notice.id.toUpperCase()}
                      </p>
                      <p className="text-xs text-heritage-400 mt-1">
                        签发：{formatDateTime(notice.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
                    <div className="p-3 bg-parchment-100 rounded-md">
                      <div className="flex items-center gap-1 text-xs text-heritage-400 mb-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        整改截止日期
                      </div>
                      <div className="flex items-center gap-2">
                        <p
                          className={cn(
                            "text-lg font-song font-bold",
                            isOverdue(notice.deadline) && notice.status !== "re-inspected"
                              ? "text-seal-red"
                              : "text-heritage-800"
                          )}
                        >
                          {formatDate(notice.deadline)}
                        </p>
                        {notice.status !== "re-inspected" && (
                          <span
                            className={cn(
                              "px-2 py-0.5 text-xs rounded",
                              isOverdue(notice.deadline)
                                ? "bg-red-50 text-seal-red border border-red-200"
                                : getDaysFromNow(notice.deadline) <= 3
                                ? "bg-gold-50 text-gold-700 border border-gold-200"
                                : "bg-jade-50 text-jade-700 border border-jade-200"
                            )}
                          >
                            {isOverdue(notice.deadline)
                              ? `逾期 ${Math.abs(getDaysFromNow(notice.deadline))} 天`
                              : `剩余 ${getDaysFromNow(notice.deadline)} 天`}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="p-3 bg-parchment-100 rounded-md">
                      <div className="flex items-center gap-1 text-xs text-heritage-400 mb-1">
                        <ListChecks className="w-3.5 h-3.5" />
                        问题数量
                      </div>
                      <p className="text-lg font-song font-bold text-heritage-800">
                        {notice.issues.length} 项
                      </p>
                    </div>
                  </div>

                  <div className="huiwen-line mb-4">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-seal-red" />
                      <span className="font-song font-semibold text-heritage-700">
                        问题清单
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {notice.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 p-3 bg-red-50/40 rounded-md border border-red-100"
                      >
                        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-seal-red text-white flex items-center justify-center font-song font-bold text-xs">
                          {idx + 1}
                        </span>
                        <p className="text-sm text-heritage-700 leading-relaxed flex-1">
                          {issue}
                        </p>
                      </div>
                    ))}
                  </div>

                  {notice.status === "re-inspected" && notice.rectifiedAt && (
                    <div className="mt-5 pt-5 border-t border-gold-200/50">
                      <div className="flex items-center gap-2 mb-3">
                        <FileCheck className="w-4 h-4 text-seal-green" />
                        <span className="font-song font-semibold text-heritage-700 text-sm">
                          整改完成信息
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-xs text-heritage-400">整改完成时间</p>
                          <p className="text-heritage-700 font-medium">
                            {formatDateTime(notice.rectifiedAt)}
                          </p>
                        </div>
                        {notice.rectificationPlan && (
                          <div>
                            <p className="text-xs text-heritage-400">整改方案</p>
                            <button className="text-gold-600 hover:underline flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              {notice.rectificationPlan.name}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {notice.status === "pending" && currentUser?.role === "construction" && (
                  <div className="card-heritage p-6">
                    <div className="flex items-center gap-2 mb-5 huiwen-line">
                      <Upload className="w-5 h-5 text-gold-500" />
                      <h2 className="text-lg font-song font-semibold text-heritage-700">
                        提交整改方案
                      </h2>
                    </div>
                    <FileUpload
                      files={planFiles}
                      onChange={setPlanFiles}
                      maxFiles={3}
                      accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                      hint="上传整改方案文档、施工照片等，支持 PDF / 图片 / Word"
                    />
                    {notice.rectificationPlan && planFiles.length === 0 && (
                      <div className="mt-3 p-3 bg-gold-50 rounded-md border border-gold-200/50 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gold-600 shrink-0" />
                        <span className="text-sm text-heritage-700">已有方案：</span>
                        <button className="text-sm text-gold-600 hover:underline flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" />
                          {notice.rectificationPlan.name}
                        </button>
                      </div>
                    )}
                    <button
                      onClick={handleSubmitRectifyPlan}
                      disabled={planFiles.length === 0 || submitting}
                      className={cn(
                        "btn-primary mt-5 flex items-center gap-2",
                        (planFiles.length === 0 || submitting) &&
                          "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Send className="w-4 h-4" />
                      {submitting ? "提交中..." : "提交整改方案"}
                    </button>
                  </div>
                )}

                {notice.status === "rectifying" &&
                  (currentUser?.role === "supervision" || currentUser?.role === "cultural") && (
                    <div className="card-heritage p-6">
                      <div className="flex items-center gap-2 mb-5 huiwen-line">
                        <RotateCcw className="w-5 h-5 text-gold-500" />
                        <h2 className="text-lg font-song font-semibold text-heritage-700">
                          复查验收
                        </h2>
                      </div>

                      {notice.rectificationPlan && (
                        <div className="mb-5 p-3 bg-gold-50 rounded-md border border-gold-200/50">
                          <div className="flex items-center gap-2 mb-1">
                            <FileText className="w-4 h-4 text-gold-600" />
                            <span className="text-sm font-medium text-heritage-700">
                              整改方案：
                            </span>
                            <button className="text-sm text-gold-600 hover:underline flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              {notice.rectificationPlan.name}
                            </button>
                          </div>
                          <p className="text-xs text-heritage-400">
                            提交时间：{formatDateTime(notice.rectifiedAt || notice.rectificationPlan.uploadedAt)}
                          </p>
                        </div>
                      )}

                      <div className="space-y-3">
                        <p className="text-sm font-medium text-heritage-600">不合格项复查判定：</p>
                        {(reinspectStandards.length > 0
                          ? reinspectStandards
                          : selectedProcess.acceptance?.standards || []
                        )
                          .filter((s) => {
                            const original = selectedProcess.acceptance?.standards.find(
                              (x) => x.id === s.id
                            );
                            return original?.passed === false || s.passed === false;
                          })
                          .map((std) => {
                            const current = reinspectStandards.find((r) => r.id === std.id) || std;
                            return (
                              <div
                                key={std.id}
                                className={cn(
                                  "p-4 rounded-md border transition-all",
                                  current.passed === true &&
                                    "bg-jade-50/60 border-jade-200",
                                  current.passed === false &&
                                    "bg-red-50/60 border-red-200",
                                  current.passed === null &&
                                    "bg-white border-gold-200/50"
                                )}
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex-1">
                                    <p className="font-medium text-heritage-800 text-sm">
                                      {std.name}
                                    </p>
                                    <p className="text-xs text-heritage-500 mt-0.5">
                                      标准要求：{std.requirement}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      onClick={() =>
                                        setReinspectStandards((prev) => {
                                          const list =
                                            prev.length > 0
                                              ? prev
                                              : reinspectStandardsInit(selectedProcess);
                                          return list.map((s) =>
                                            s.id === std.id ? { ...s, passed: true } : s
                                          );
                                        })
                                      }
                                      className={cn(
                                        "px-3 py-1.5 text-xs rounded-md border-2 font-medium transition-all",
                                        current.passed === true
                                          ? "bg-seal-green border-seal-green text-white"
                                          : "bg-white border-heritage-200 text-heritage-500 hover:border-seal-green hover:text-seal-green"
                                      )}
                                    >
                                      合格
                                    </button>
                                    <button
                                      onClick={() =>
                                        setReinspectStandards((prev) => {
                                          const list =
                                            prev.length > 0
                                              ? prev
                                              : reinspectStandardsInit(selectedProcess);
                                          return list.map((s) =>
                                            s.id === std.id ? { ...s, passed: false } : s
                                          );
                                        })
                                      }
                                      className={cn(
                                        "px-3 py-1.5 text-xs rounded-md border-2 font-medium transition-all",
                                        current.passed === false
                                          ? "bg-seal-red border-seal-red text-white"
                                          : "bg-white border-heritage-200 text-heritage-500 hover:border-seal-red hover:text-seal-red"
                                      )}
                                    >
                                      不合格
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>

                      <div className="mt-5">
                        <label className="label-text">复查意见</label>
                        <textarea
                          value={reinspectRemark}
                          onChange={(e) => setReinspectRemark(e.target.value)}
                          rows={3}
                          className="input-field resize-none"
                          placeholder="请填写复查验收意见..."
                        />
                      </div>

                      {currentUser && (
                        <div className="mt-4 p-3 bg-parchment-100 rounded-md flex items-center gap-2">
                          <User className="w-4 h-4 text-heritage-500 shrink-0" />
                          <div className="text-sm">
                            <p className="text-heritage-700 font-medium">
                              {currentUser.name}
                            </p>
                            <p className="text-xs text-heritage-400">
                              {userRoleLabel[currentUser.role]}
                            </p>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={handleReinspection}
                        disabled={submitting}
                        className="btn-primary mt-5 flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {submitting ? "提交中..." : "提交复查结论"}
                      </button>
                    </div>
                  )}

                {notice.status === "re-inspected" && (
                  <div className="card-heritage p-6 bg-jade-50/30 border-jade-200">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-seal-green/10 flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6 text-seal-green" />
                      </div>
                      <div>
                        <h3 className="font-song font-bold text-lg text-heritage-800">
                          整改已完成
                        </h3>
                        <p className="text-sm text-heritage-500">
                          该工序整改通过复查验收，可继续后续施工
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {notice.status === "pending" &&
                  currentUser?.role !== "construction" && (
                    <div className="card-heritage p-6 bg-gold-50/50">
                      <div className="flex items-center gap-2 text-gold-700">
                        <Clock className="w-5 h-5" />
                        <p className="text-sm font-medium">
                          等待施工队提交整改方案...
                        </p>
                      </div>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
