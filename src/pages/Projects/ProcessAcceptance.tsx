import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardCheck,
  FileText,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Send,
  AlertCircle,
  Star,
  Stamp,
  Eye,
  Check,
  X,
  Clock,
  User,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatDate,
  formatDateTime,
  evaluateAcceptance,
  acceptanceResultLabel,
  processStatusLabel,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import FileUpload, { type UploadedFile } from "../../components/ui/FileUpload";
import StatusBadge from "../../components/ui/StatusBadge";
import type { StandardItem, WorkProcess, FileData, AcceptanceResult } from "../../types";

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

const DEFAULT_STANDARDS: Record<string, StandardItem[]> = {
  default: [
    { id: "s-def-1", name: "材料规格符合性", requirement: "符合设计文件要求", passed: null },
    { id: "s-def-2", name: "工艺质量", requirement: "满足《古建筑修建工程质量检验评定标准》", passed: null },
    { id: "s-def-3", name: "结构安全性", requirement: "荷载试验/检测合格", passed: null },
  ],
};

export default function ProcessAcceptance() {
  const { projectId, processId } = useParams<{ projectId: string; processId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const processes = useProjectStore((s) => s.getProcessesByProjectId(projectId || ""));
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchProcesses = useProjectStore((s) => s.fetchProcesses);
  const submitAcceptance = useProjectStore((s) => s.submitAcceptance);
  const createPaymentNode = useProjectStore((s) => s.createPaymentNode);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const addApproval = useMessageStore((s) => s.addApproval);
  const currentUser = useUserStore((s) => s.currentUser);
  const getUserById = useUserStore((s) => s.getUserById);

  const [loading, setLoading] = useState(true);

  const process = processes.find((p) => p.id === processId);
  const keyProcesses = processes.filter((p) => p.isKeyProcess);

  useEffect(() => {
    const load = async () => {
      if (!projectId || !processId) return;
      setLoading(true);
      try {
        await fetchProject(projectId);
        await fetchProcesses(projectId);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [projectId, processId, fetchProject, fetchProcesses]);

  const [standards, setStandards] = useState<StandardItem[]>(() => {
    if (process?.acceptance?.standards?.length) {
      return process.acceptance.standards;
    }
    return DEFAULT_STANDARDS.default.map((s) => ({ ...s }));
  });
  const [remark, setRemark] = useState(process?.acceptance?.remark || "");
  const [reportFiles, setReportFiles] = useState<UploadedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const autoResult = useMemo<AcceptanceResult>(() => {
    return evaluateAcceptance(standards);
  }, [standards]);

  const handleStandardToggle = (stdId: string, value: boolean | null) => {
    setStandards((prev) =>
      prev.map((s) => (s.id === stdId ? { ...s, passed: value } : s))
    );
  };

  const handleSubmit = async () => {
    if (!process || !project || !currentUser) return;
    if (autoResult === "pending") return;

    setSubmitting(true);

    try {
      const inspectionReport = reportFiles[0]
        ? uploadedToFileData(reportFiles[0])
        : process.acceptance?.inspectionReport;

      await submitAcceptance(process.id, {
        inspectorId: currentUser.id,
        inspectionReport,
        result: autoResult,
        standards,
        remark,
      });

      if (autoResult === "qualified" && process.paymentAmount) {
        const existingPayments = useProjectStore
          .getState()
          .getPaymentsByProjectId(project.id);
        if (!existingPayments.some((p) => p.processId === process.id)) {
          await createPaymentNode(project.id, process.id, process.name, process.paymentAmount);
        }
      }

      pushMessage({
        toUserId: project.participants.culturalUnitId || currentUser.id,
        type: "acceptance",
        title: `${process.name} 验收${autoResult === "qualified" ? "合格" : "不合格"}`,
        content: `项目《${project.name}》工序「${process.name}」验收${autoResult === "qualified" ? "合格" : "不合格"}，共判定 ${standards.length} 项标准。${autoResult === "unqualified" ? "请及时组织整改。" : "可进入下一工序或申请付款。"}`,
        relatedId: { type: "acceptance", id: process.id, projectId: project.id },
        urgent: autoResult === "unqualified",
      });

      if (autoResult === "unqualified") {
        addApproval({
          type: "rectification",
          title: `整改通知：${process.name}`,
          targetId: process.id,
          projectId: project.id,
          projectName: project.name,
          applicant: currentUser.name,
          submittedAt: new Date().toISOString(),
          deadline: new Date(Date.now() + 7 * 86400000).toISOString(),
          approverId: project.participants.constructionTeamId || currentUser.id,
        });
      }

      navigate(-1);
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

  if (!project || !process) {
    return (
      <div className="p-8 text-center text-heritage-500">
        <AlertCircle className="w-12 h-12 mx-auto mb-3" />
        <p>未找到该工序信息</p>
      </div>
    );
  }

  const inspector = process.acceptance?.inspectorId
    ? getUserById(process.acceptance.inspectorId)
    : null;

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
            <h1 className="text-2xl font-song font-bold text-heritage-800">工序验收</h1>
            <p className="text-sm text-heritage-500 mt-0.5">
              {project.name} · {process.name}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <ProcessCard process={process} inspector={inspector?.name} />

          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <ClipboardCheck className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">验收标准逐项判定</h2>
              <span className="ml-auto text-xs text-heritage-400">
                共 {standards.length} 项
              </span>
            </div>

            <div className="space-y-3">
              {standards.map((std) => (
                <div
                  key={std.id}
                  className={cn(
                    "p-4 rounded-md border transition-all",
                    std.passed === true && "bg-jade-50/60 border-jade-200",
                    std.passed === false && "bg-red-50/60 border-red-200",
                    std.passed === null && "bg-white border-gold-200/50"
                  )}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-heritage-800">{std.name}</span>
                        {std.passed === true && (
                          <span className="flex items-center gap-1 text-xs text-seal-green">
                            <Check className="w-3 h-3" /> 合格
                          </span>
                        )}
                        {std.passed === false && (
                          <span className="flex items-center gap-1 text-xs text-seal-red">
                            <X className="w-3 h-3" /> 不合格
                          </span>
                        )}
                        {std.passed === null && (
                          <span className="flex items-center gap-1 text-xs text-heritage-400">
                            <Clock className="w-3 h-3" /> 待判定
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-heritage-600 mt-1">
                        <span className="text-heritage-400">标准要求：</span>
                        {std.requirement}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleStandardToggle(std.id, true)}
                        className={cn(
                          "w-9 h-9 rounded-md border-2 flex items-center justify-center transition-all",
                          std.passed === true
                            ? "bg-seal-green border-seal-green text-white"
                            : "bg-white border-heritage-200 text-heritage-400 hover:border-seal-green hover:text-seal-green"
                        )}
                        title="判定合格"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleStandardToggle(std.id, null)}
                        className={cn(
                          "w-9 h-9 rounded-md border-2 flex items-center justify-center transition-all",
                          std.passed === null
                            ? "bg-gold-500 border-gold-500 text-white"
                            : "bg-white border-heritage-200 text-heritage-400 hover:border-gold-500 hover:text-gold-500"
                        )}
                        title="重置"
                      >
                        <MinusCircle className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleStandardToggle(std.id, false)}
                        className={cn(
                          "w-9 h-9 rounded-md border-2 flex items-center justify-center transition-all",
                          std.passed === false
                            ? "bg-seal-red border-seal-red text-white"
                            : "bg-white border-heritage-200 text-heritage-400 hover:border-seal-red hover:text-seal-red"
                        )}
                        title="判定不合格"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5">
              <label className="label-text">验收备注</label>
              <textarea
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                rows={3}
                className="input-field resize-none"
                placeholder="请填写验收意见或补充说明..."
              />
            </div>
          </div>

          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <FileText className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">检测报告上传</h2>
            </div>
            <FileUpload
              files={reportFiles}
              onChange={setReportFiles}
              maxFiles={5}
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              hint="支持 PDF / 图片 / Word，单文件最大 10MB，最多 5 个"
            />
            {process.acceptance?.inspectionReport && reportFiles.length === 0 && (
              <div className="mt-3 p-3 bg-gold-50 rounded-md border border-gold-200/50 flex items-center gap-2">
                <FileText className="w-4 h-4 text-gold-600 shrink-0" />
                <span className="text-sm text-heritage-700">已有报告：</span>
                <button className="text-sm text-gold-600 hover:underline flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {process.acceptance.inspectionReport.name}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-heritage p-6 sticky top-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Stamp className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">系统自动判定</h2>
            </div>

            <div className="flex flex-col items-center justify-center py-6">
              <div
                className={cn(
                  "relative w-36 h-36 flex items-center justify-center font-song font-black text-2xl tracking-widest rounded-full border-4",
                  autoResult === "qualified" &&
                    "border-seal-green text-seal-green bg-green-50",
                  autoResult === "unqualified" &&
                    "border-seal-red text-seal-red bg-red-50",
                  autoResult === "pending" &&
                    "border-gold-400 text-gold-600 bg-gold-50"
                )}
                style={{
                  boxShadow:
                    autoResult === "qualified"
                      ? "0 0 24px rgba(46,139,87,0.2), inset 0 0 12px rgba(46,139,87,0.08)"
                      : autoResult === "unqualified"
                      ? "0 0 24px rgba(178,34,34,0.2), inset 0 0 12px rgba(178,34,34,0.08)"
                      : "0 0 24px rgba(218,165,32,0.2), inset 0 0 12px rgba(218,165,32,0.08)",
                  transform: "rotate(-6deg)",
                }}
              >
                <div className="absolute inset-2 rounded-full border-2 border-current opacity-40" />
                <div className="flex flex-col items-center">
                  <span className="text-xs tracking-widest opacity-70 mb-0.5">验收</span>
                  <span>{acceptanceResultLabel[autoResult]}</span>
                </div>
              </div>
              <p className="mt-5 text-sm text-heritage-500 text-center">
                {autoResult === "pending" && "请完成全部标准项判定后提交"}
                {autoResult === "qualified" && "全部标准项合格，可提交验收"}
                {autoResult === "unqualified" && "存在不合格项，将生成整改通知单"}
              </p>
            </div>

            <div className="space-y-3 mt-4">
              <div className="p-3 bg-parchment-100 rounded-md">
                <div className="flex justify-between text-sm">
                  <span className="text-heritage-500">合格项</span>
                  <span className="font-medium text-seal-green">
                    {standards.filter((s) => s.passed === true).length}
                  </span>
                </div>
                <div className="flex justify-between text-sm mt-1.5">
                  <span className="text-heritage-500">不合格项</span>
                  <span className="font-medium text-seal-red">
                    {standards.filter((s) => s.passed === false).length}
                  </span>
                </div>
                <div className="flex justify-between text-sm mt-1.5">
                  <span className="text-heritage-500">待判定</span>
                  <span className="font-medium text-gold-600">
                    {standards.filter((s) => s.passed === null).length}
                  </span>
                </div>
              </div>

              {currentUser && (
                <div className="p-3 bg-parchment-100 rounded-md flex items-center gap-2">
                  <User className="w-4 h-4 text-heritage-500 shrink-0" />
                  <div className="text-sm">
                    <p className="text-heritage-700 font-medium">{currentUser.name}</p>
                    <p className="text-xs text-heritage-400">
                      {userRoleLabel[currentUser.role]}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleSubmit}
              disabled={autoResult === "pending" || submitting}
              className={cn(
                "btn-primary w-full mt-6 flex items-center justify-center gap-2",
                (autoResult === "pending" || submitting) &&
                  "opacity-50 cursor-not-allowed"
              )}
            >
              <Send className="w-4 h-4" />
              {submitting ? "提交中..." : "提交验收结论"}
            </button>
          </div>

          {keyProcesses.length > 0 && (
            <div className="card-heritage p-6">
              <div className="flex items-center gap-2 mb-4 huiwen-line">
                <Star className="w-4 h-4 text-gold-500" />
                <h3 className="text-sm font-song font-semibold text-heritage-700">
                  本项目关键工序
                </h3>
              </div>
              <div className="space-y-2">
                {keyProcesses.map((kp) => (
                  <button
                    key={kp.id}
                    onClick={() => navigate(`/projects/${project.id}/acceptance/${kp.id}`)}
                    className={cn(
                      "w-full text-left p-2.5 rounded-md border text-sm transition-all flex items-center justify-between",
                      kp.id === process.id
                        ? "bg-gold-50 border-gold-300 text-heritage-800 font-medium"
                        : "bg-white border-transparent text-heritage-600 hover:bg-parchment-100 hover:border-heritage-200"
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-gold-500" />
                      {kp.name}
                    </span>
                    <StatusBadge
                      status={
                        kp.acceptance?.result === "qualified"
                          ? "approved"
                          : kp.acceptance?.result === "unqualified"
                          ? "rejected"
                          : "pending"
                      }
                      size="sm"
                      label={
                        kp.acceptance
                          ? acceptanceResultLabel[kp.acceptance.result]
                          : processStatusLabel[kp.status]
                      }
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProcessCard({
  process,
  inspector,
}: {
  process: WorkProcess;
  inspector?: string;
}) {
  return (
    <div
      className={cn(
        "relative card-heritage p-6 overflow-hidden",
        process.isKeyProcess && "border-2 border-gold-300"
      )}
    >
      {process.isKeyProcess && (
        <div className="absolute top-3 right-3">
          <span className="flex items-center gap-1 px-3 py-1 bg-gold-gradient text-white text-xs font-song font-semibold rounded-sm shadow-gold">
            <Star className="w-3.5 h-3.5" />
            关键工序
          </span>
        </div>
      )}

      <div className="flex items-start gap-6">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-xl font-song font-bold text-heritage-800">
              {process.name}
            </h2>
            <StatusBadge
              status={
                process.acceptance?.result === "qualified"
                  ? "approved"
                  : process.acceptance?.result === "unqualified"
                  ? "rejected"
                  : process.status === "locked"
                  ? "error"
                  : process.status === "completed"
                  ? "success"
                  : "in_progress"
              }
              label={
                process.acceptance
                  ? acceptanceResultLabel[process.acceptance.result]
                  : processStatusLabel[process.status]
              }
            />
          </div>

          {process.description && (
            <p className="text-sm text-heritage-600 mb-4">{process.description}</p>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-heritage-400 text-xs">计划开始</p>
              <p className="text-heritage-700 font-medium">
                {formatDate(process.plannedStart)}
              </p>
            </div>
            <div>
              <p className="text-heritage-400 text-xs">实际开始</p>
              <p className="text-heritage-700 font-medium">
                {process.actualStart ? formatDate(process.actualStart) : "-"}
              </p>
            </div>
            <div>
              <p className="text-heritage-400 text-xs">计划结束</p>
              <p className="text-heritage-700 font-medium">
                {formatDate(process.plannedEnd)}
              </p>
            </div>
            <div>
              <p className="text-heritage-400 text-xs">实际结束</p>
              <p className="text-heritage-700 font-medium">
                {process.actualEnd ? formatDate(process.actualEnd) : "-"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="flex-1">
              <div className="flex justify-between text-xs text-heritage-500 mb-1">
                <span>施工进度</span>
                <span>{process.progress}%</span>
              </div>
              <div className="h-2 bg-parchment-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gold-gradient rounded-full transition-all"
                  style={{ width: `${process.progress}%` }}
                />
              </div>
            </div>
            {process.paymentAmount !== undefined && (
              <div className="text-right">
                <p className="text-xs text-heritage-400">对应付款</p>
                <p className="text-heritage-700 font-song font-semibold">
                  ¥{process.paymentAmount.toLocaleString()}
                </p>
              </div>
            )}
          </div>

          {process.acceptance && (
            <div className="mt-4 pt-4 border-t border-gold-200/50 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-heritage-400 text-xs">验收人</p>
                <p className="text-heritage-700 font-medium">
                  {inspector || "-"}
                </p>
              </div>
              <div>
                <p className="text-heritage-400 text-xs">验收时间</p>
                <p className="text-heritage-700 font-medium">
                  {formatDateTime(process.acceptance.inspectedAt)}
                </p>
              </div>
            </div>
          )}
        </div>

        {process.acceptance && (
          <div className="shrink-0 hidden md:block">
            <div
              className={cn(
                "w-24 h-24 flex items-center justify-center font-song font-bold text-sm rounded-full border-3 transform rotate-[-8deg]",
                process.acceptance.result === "qualified" &&
                  "border-seal-green text-seal-green bg-green-50/50",
                process.acceptance.result === "unqualified" &&
                  "border-seal-red text-seal-red bg-red-50/50",
                process.acceptance.result === "pending" &&
                  "border-gold-500 text-gold-600 bg-gold-50/50"
              )}
              style={{ borderWidth: "3px" }}
            >
              <div className="flex flex-col items-center">
                <span className="text-[10px] opacity-60">验收</span>
                <span>{acceptanceResultLabel[process.acceptance.result]}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
