import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  PackageSearch,
  Send,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Plus,
  Eye,
  Calculator,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  FileText,
  User,
  X,
  ChevronRight,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  formatDateTime,
  calculateMaterialDifference,
  materialChangeStatusLabel,
  userRoleLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import FileUpload, { type UploadedFile } from "../../components/ui/FileUpload";
import StatusBadge from "../../components/ui/StatusBadge";
import type { MaterialChange, FileData } from "../../types";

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

interface FormState {
  originalMaterial: string;
  newMaterial: string;
  originalPrice: string;
  newPrice: string;
  quantity: string;
  reason: string;
}

const EMPTY_FORM: FormState = {
  originalMaterial: "",
  newMaterial: "",
  originalPrice: "",
  newPrice: "",
  quantity: "",
  reason: "",
};

export default function MaterialChange() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const materialChanges = useProjectStore((s) =>
    s.getMaterialChangesByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchMaterialChanges = useProjectStore((s) => s.fetchMaterialChanges);
  const submitMaterialChange = useProjectStore((s) => s.submitMaterialChange);
  const reviewMaterialChange = useProjectStore((s) => s.reviewMaterialChange);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const addApproval = useMessageStore((s) => s.addApproval);
  const currentUser = useUserStore((s) => s.currentUser);
  const getUserById = useUserStore((s) => s.getUserById);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!projectId) return;
      setLoading(true);
      try {
        await fetchProject(projectId);
        await fetchMaterialChanges(projectId);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [projectId, fetchProject, fetchMaterialChanges]);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [tableFiles, setTableFiles] = useState<UploadedFile[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<"list" | "apply">("list");
  const [selectedId, setSelectedId] = useState<string | null>(
    materialChanges.find((m) => m.status === "pending")?.id || null
  );
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);

  const diffCalc = useMemo(() => {
    const oP = parseFloat(form.originalPrice) || 0;
    const nP = parseFloat(form.newPrice) || 0;
    const qty = parseFloat(form.quantity) || 0;
    if (oP <= 0 || nP <= 0 || qty <= 0) {
      return { difference: 0, rate: 0, needApproval: false, valid: false };
    }
    const result = calculateMaterialDifference(oP, nP, qty);
    return { ...result, valid: true };
  }, [form.originalPrice, form.newPrice, form.quantity]);

  const originalTotal =
    (parseFloat(form.originalPrice) || 0) * (parseFloat(form.quantity) || 0);
  const newTotal =
    (parseFloat(form.newPrice) || 0) * (parseFloat(form.quantity) || 0);

  const handleInputChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!project || !currentUser) return;
    if (!form.originalMaterial || !form.newMaterial || !diffCalc.valid) return;

    setSubmitting(true);

    try {
      const comparisonTable = tableFiles[0]
        ? uploadedToFileData(tableFiles[0])
        : undefined;

      await submitMaterialChange({
        projectId: project.id,
        originalMaterial: form.originalMaterial,
        newMaterial: form.newMaterial,
        originalPrice: parseFloat(form.originalPrice),
        newPrice: parseFloat(form.newPrice),
        quantity: parseFloat(form.quantity),
        priceDifference: diffCalc.difference,
        differenceRate: diffCalc.rate,
        comparisonTable,
        requiresApproval: diffCalc.needApproval,
        reason: form.reason,
      });

      await fetchMaterialChanges(projectId || "");

      const latestChanges = useProjectStore.getState().getMaterialChangesByProjectId(project.id);
      const created = latestChanges[latestChanges.length - 1];
      const needApproval = created?.requiresApproval ?? diffCalc.needApproval;

      if (needApproval) {
        addApproval({
          type: "material",
          title: `材料变更待审批：${form.newMaterial}`,
          targetId: created?.id || "",
          projectId: project.id,
          projectName: project.name,
          applicant: currentUser.name,
          submittedAt: new Date().toISOString(),
          deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
          approverId: project.participants.culturalUnitId || currentUser.id,
        });
      }

      pushMessage({
        toUserId:
          needApproval
            ? project.participants.culturalUnitId || currentUser.id
            : currentUser.id,
        type: "material",
        title: needApproval
          ? `材料变更待审批：差异率 ${diffCalc.rate}%`
          : `材料变更已自动批准`,
        content: `原「${form.originalMaterial}」变更为「${form.newMaterial}」，${
          diffCalc.difference >= 0 ? "增加" : "减少"
        } ${formatCurrency(Math.abs(diffCalc.difference))}，差异率 ${Math.abs(
          diffCalc.rate
        )}%。${
          needApproval
            ? "因差异率超过 10%，需文保单位审批。"
            : "系统已自动批准。"
        }`,
        relatedId: { type: "material", id: created?.id || "", projectId: project.id },
        urgent: needApproval,
      });

      setForm(EMPTY_FORM);
      setTableFiles([]);
      setActiveTab("list");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (change: MaterialChange) => {
    if (!currentUser) return;
    await reviewMaterialChange(change.id, true, currentUser.id);
    await fetchMaterialChanges(projectId || "");
    pushMessage({
      toUserId: project?.participants.constructionTeamId || currentUser.id,
      type: "material",
      title: `材料变更已批准：${change.newMaterial}`,
      content: `您提交的「${change.originalMaterial}」变更为「${change.newMaterial}」已批准。`,
      relatedId: { type: "material", id: change.id, projectId: change.projectId },
    });
  };

  const handleConfirmReject = async (change: MaterialChange) => {
    if (!currentUser) return;
    await reviewMaterialChange(change.id, false, currentUser.id, rejectReason);
    await fetchMaterialChanges(projectId || "");
    pushMessage({
      toUserId: project?.participants.constructionTeamId || currentUser.id,
      type: "material",
      title: `材料变更被驳回：${change.newMaterial}`,
      content: `您提交的「${change.originalMaterial}」变更为「${change.newMaterial}」被驳回。原因：${rejectReason}`,
      relatedId: { type: "material", id: change.id, projectId: change.projectId },
      urgent: true,
    });
    setShowRejectModal(false);
    setRejectReason("");
    setSelectedId(null);
  };

  const selected = materialChanges.find((m) => m.id === selectedId);
  const canReview =
    currentUser?.role === "cultural" || currentUser?.role === "supervision";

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
              材料变更管理
            </h1>
            <p className="text-sm text-heritage-500 mt-0.5">{project.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("list")}
            className={cn(
              "px-4 py-2 rounded-md text-sm font-medium transition-all",
              activeTab === "list"
                ? "bg-heritage-gradient text-white"
                : "bg-white border border-heritage-200 text-heritage-600 hover:bg-heritage-50"
            )}
          >
            变更记录
          </button>
          <button
            onClick={() => setActiveTab("apply")}
            className={cn(
              "px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-1.5",
              activeTab === "apply"
                ? "bg-heritage-gradient text-white"
                : "bg-white border border-heritage-200 text-heritage-600 hover:bg-heritage-50"
            )}
          >
            <Plus className="w-4 h-4" />
            申请变更
          </button>
        </div>
      </div>

      {activeTab === "apply" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-heritage p-6">
              <div className="flex items-center gap-2 mb-5 huiwen-line">
                <PackageSearch className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  变更申请表单
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">
                    原材料名称 <span className="text-seal-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.originalMaterial}
                    onChange={(e) =>
                      handleInputChange("originalMaterial", e.target.value)
                    }
                    className="input-field"
                    placeholder="例如：传统青灰瓦"
                  />
                </div>
                <div>
                  <label className="label-text">
                    新材料名称 <span className="text-seal-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.newMaterial}
                    onChange={(e) =>
                      handleInputChange("newMaterial", e.target.value)
                    }
                    className="input-field"
                    placeholder="例如：仿古青灰瓦（宜兴产）"
                  />
                </div>

                <div>
                  <label className="label-text">
                    原单价（元） <span className="text-seal-red">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.originalPrice}
                    onChange={(e) =>
                      handleInputChange("originalPrice", e.target.value)
                    }
                    className="input-field"
                    placeholder="例如：3.20"
                  />
                </div>
                <div>
                  <label className="label-text">
                    新单价（元） <span className="text-seal-red">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.newPrice}
                    onChange={(e) =>
                      handleInputChange("newPrice", e.target.value)
                    }
                    className="input-field"
                    placeholder="例如：3.80"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="label-text">
                    数量 <span className="text-seal-red">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={form.quantity}
                    onChange={(e) => handleInputChange("quantity", e.target.value)}
                    className="input-field"
                    placeholder="请输入变更材料数量"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="label-text">变更原因</label>
                  <textarea
                    value={form.reason}
                    onChange={(e) => handleInputChange("reason", e.target.value)}
                    rows={3}
                    className="input-field resize-none"
                    placeholder="请说明材料变更的原因，如原计划产地供货不足、品质差异等..."
                  />
                </div>
              </div>
            </div>

            <div className="card-heritage p-6">
              <div className="flex items-center gap-2 mb-5 huiwen-line">
                <FileText className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  价格对比表上传
                </h2>
              </div>
              <FileUpload
                files={tableFiles}
                onChange={setTableFiles}
                maxFiles={3}
                accept=".pdf,.xls,.xlsx,.jpg,.jpeg,.png"
                hint="上传价格对比表、报价单、材料说明等佐证材料"
              />
            </div>
          </div>

          <div className="space-y-6">
            <div className="card-heritage p-6 sticky top-6">
              <div className="flex items-center gap-2 mb-5 huiwen-line">
                <Calculator className="w-5 h-5 text-gold-500" />
                <h2 className="text-lg font-song font-semibold text-heritage-700">
                  系统自动计算
                </h2>
              </div>

              <div className="space-y-3">
                <div className="p-3 bg-parchment-100 rounded-md">
                  <div className="flex justify-between text-sm">
                    <span className="text-heritage-500">原总价</span>
                    <span className="font-medium text-heritage-700 font-mono">
                      {formatCurrency(originalTotal)}
                    </span>
                  </div>
                </div>
                <div className="p-3 bg-parchment-100 rounded-md">
                  <div className="flex justify-between text-sm">
                    <span className="text-heritage-500">新总价</span>
                    <span className="font-medium text-heritage-700 font-mono">
                      {formatCurrency(newTotal)}
                    </span>
                  </div>
                </div>

                <div className="h-px bg-gold-200/50" />

                <div className="p-3 bg-parchment-100 rounded-md">
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-heritage-500">价格差额</span>
                    <span
                      className={cn(
                        "font-bold font-mono flex items-center gap-1",
                        diffCalc.difference > 0
                          ? "text-seal-red"
                          : diffCalc.difference < 0
                          ? "text-seal-green"
                          : "text-heritage-600"
                      )}
                    >
                      {diffCalc.difference > 0 ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : diffCalc.difference < 0 ? (
                        <TrendingDown className="w-4 h-4" />
                      ) : null}
                      {diffCalc.difference >= 0 ? "+" : ""}
                      {formatCurrency(diffCalc.difference)}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-parchment-100 rounded-md">
                  <div className="flex justify-between text-sm items-center">
                    <span className="text-heritage-500">差异率</span>
                    <span
                      className={cn(
                        "font-bold font-mono",
                        Math.abs(diffCalc.rate) > 10
                          ? "text-seal-red"
                          : Math.abs(diffCalc.rate) > 5
                          ? "text-gold-600"
                          : "text-seal-green"
                      )}
                    >
                      {diffCalc.rate >= 0 ? "+" : ""}
                      {diffCalc.rate.toFixed(2)}%
                    </span>
                  </div>
                </div>

                {diffCalc.valid && (
                  <div
                    className={cn(
                      "p-3 rounded-md border flex items-start gap-2",
                      diffCalc.needApproval
                        ? "bg-red-50 border-red-200"
                        : "bg-jade-50 border-jade-200"
                    )}
                  >
                    {diffCalc.needApproval ? (
                      <ShieldAlert className="w-5 h-5 text-seal-red shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 text-seal-green shrink-0 mt-0.5" />
                    )}
                    <div className="text-sm">
                      <p
                        className={cn(
                          "font-medium",
                          diffCalc.needApproval ? "text-seal-red" : "text-seal-green"
                        )}
                      >
                        {diffCalc.needApproval ? "需文保审批" : "系统自动批准"}
                      </p>
                      <p className="text-heritage-500 text-xs mt-0.5">
                        {diffCalc.needApproval
                          ? "差异率超过 10% 阈值，按规定需文保单位审批后方可执行。"
                          : "差异率在 10% 以内，系统自动批准通过。"}
                      </p>
                    </div>
                  </div>
                )}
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
                onClick={handleSubmit}
                disabled={
                  !diffCalc.valid ||
                  !form.originalMaterial ||
                  !form.newMaterial ||
                  submitting
                }
                className={cn(
                  "btn-primary w-full mt-5 flex items-center justify-center gap-2",
                  (!diffCalc.valid ||
                    !form.originalMaterial ||
                    !form.newMaterial ||
                    submitting) &&
                    "opacity-50 cursor-not-allowed"
                )}
              >
                <Send className="w-4 h-4" />
                {submitting ? "提交中..." : "提交变更申请"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="card-heritage p-4">
              <div className="flex items-center gap-2 mb-3">
                <PackageSearch className="w-4 h-4 text-gold-500" />
                <span className="font-song font-semibold text-heritage-700 text-sm">
                  变更记录（{materialChanges.length}）
                </span>
              </div>
              {materialChanges.length === 0 ? (
                <p className="text-sm text-heritage-400 text-center py-4">
                  暂无材料变更记录
                </p>
              ) : (
                <div className="space-y-2">
                  {materialChanges.map((mc) => (
                    <button
                      key={mc.id}
                      onClick={() => setSelectedId(mc.id)}
                      className={cn(
                        "w-full text-left p-3 rounded-md border transition-all",
                        selectedId === mc.id
                          ? "bg-gold-50 border-gold-300 shadow-sm"
                          : "bg-white border-gold-100/50 hover:bg-parchment-100 hover:border-heritage-200"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-heritage-800 truncate">
                            {mc.newMaterial}
                          </p>
                          <p className="text-xs text-heritage-400 mt-0.5 truncate">
                            原：{mc.originalMaterial}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <StatusBadge
                              status={
                                mc.status === "approved"
                                  ? "approved"
                                  : mc.status === "rejected"
                                  ? "rejected"
                                  : "reviewing"
                              }
                              size="sm"
                              label={materialChangeStatusLabel[mc.status]}
                              showIcon={false}
                            />
                            {mc.requiresApproval && mc.status === "pending" && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-seal-red border border-red-200">
                                待审批
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-heritage-300 shrink-0 mt-1" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            {selected ? (
              <div className="card-heritage p-6 space-y-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-song font-bold text-heritage-800">
                      变更详情
                    </h2>
                    <p className="text-xs text-heritage-400 mt-0.5">
                      单据编号：{selected.id.toUpperCase()}
                    </p>
                  </div>
                  <StatusBadge
                    status={
                      selected.status === "approved"
                        ? "approved"
                        : selected.status === "rejected"
                        ? "rejected"
                        : "reviewing"
                    }
                    label={materialChangeStatusLabel[selected.status]}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-parchment-100 rounded-md">
                    <p className="text-xs text-heritage-400 mb-1">原材料</p>
                    <p className="font-medium text-heritage-700">
                      {selected.originalMaterial}
                    </p>
                    <p className="text-sm text-heritage-500 mt-1 font-mono">
                      单价 ¥{selected.originalPrice.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-4 bg-parchment-100 rounded-md">
                    <p className="text-xs text-heritage-400 mb-1">新材料</p>
                    <p className="font-medium text-heritage-700">
                      {selected.newMaterial}
                    </p>
                    <p className="text-sm text-heritage-500 mt-1 font-mono">
                      单价 ¥{selected.newPrice.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-4 bg-parchment-100 rounded-md">
                    <p className="text-xs text-heritage-400 mb-1">数量</p>
                    <p className="font-medium text-heritage-700 font-mono">
                      {selected.quantity.toLocaleString()}
                    </p>
                  </div>
                  <div className="p-4 bg-parchment-100 rounded-md">
                    <p className="text-xs text-heritage-400 mb-1">差额</p>
                    <p
                      className={cn(
                        "font-bold font-mono",
                        selected.priceDifference > 0
                          ? "text-seal-red"
                          : selected.priceDifference < 0
                          ? "text-seal-green"
                          : "text-heritage-700"
                      )}
                    >
                      {selected.priceDifference >= 0 ? "+" : ""}
                      {formatCurrency(selected.priceDifference)}
                    </p>
                    <p
                      className={cn(
                        "text-xs font-mono",
                        Math.abs(selected.differenceRate) > 10
                          ? "text-seal-red"
                          : "text-heritage-500"
                      )}
                    >
                      差异率 {selected.differenceRate.toFixed(2)}%
                    </p>
                  </div>
                </div>

                {selected.requiresApproval && (
                  <div className="p-3 bg-red-50 rounded-md border border-red-200 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-seal-red shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-seal-red">需文保审批</p>
                      <p className="text-heritage-500 text-xs mt-0.5">
                        差异率超过 10%，按规定需文保单位审批
                      </p>
                    </div>
                  </div>
                )}

                {selected.reason && (
                  <div>
                    <p className="text-xs text-heritage-400 mb-1.5">变更原因</p>
                    <p className="text-sm text-heritage-700 leading-relaxed">
                      {selected.reason}
                    </p>
                  </div>
                )}

                {selected.rejectReason && (
                  <div>
                    <p className="text-xs text-heritage-400 mb-1.5">驳回原因</p>
                    <p className="text-sm text-seal-red leading-relaxed">
                      {selected.rejectReason}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-heritage-400 mb-1">提交时间</p>
                    <p className="text-heritage-700">
                      {formatDateTime(selected.submittedAt)}
                    </p>
                  </div>
                  {selected.reviewedAt && (
                    <div>
                      <p className="text-xs text-heritage-400 mb-1">审批时间</p>
                      <p className="text-heritage-700">
                        {formatDateTime(selected.reviewedAt)}
                      </p>
                    </div>
                  )}
                  {selected.approvedBy && (
                    <div>
                      <p className="text-xs text-heritage-400 mb-1">审批人</p>
                      <p className="text-heritage-700">
                        {getUserById(selected.approvedBy)?.name || "-"}
                      </p>
                    </div>
                  )}
                </div>

                {selected.comparisonTable && (
                  <div>
                    <p className="text-xs text-heritage-400 mb-1.5">价格对比表</p>
                    <button className="flex items-center gap-1.5 text-sm text-gold-600 hover:underline">
                      <Eye className="w-4 h-4" />
                      {selected.comparisonTable.name}
                    </button>
                  </div>
                )}

                {selected.status === "pending" && canReview && (
                  <div className="pt-4 border-t border-gold-200/50 flex items-center justify-end gap-3">
                    <button
                      onClick={() => {
                        setSelectedId(selected.id);
                        setShowRejectModal(true);
                      }}
                      className="btn-danger flex items-center gap-2"
                    >
                      <XCircle className="w-4 h-4" />
                      驳回
                    </button>
                    <button
                      onClick={() => handleApprove(selected)}
                      className="btn-success flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      批准
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="card-heritage p-16 text-center">
                <PackageSearch className="w-16 h-16 mx-auto text-heritage-200 mb-4" />
                <p className="text-heritage-500">请选择左侧记录查看详情</p>
              </div>
            )}
          </div>
        </div>
      )}

      {showRejectModal && selected && (
        <div className="fixed inset-0 bg-heritage-900/50 flex items-center justify-center z-50">
          <div className="card-heritage w-full max-w-lg p-6 mx-4">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-song font-semibold text-heritage-800">
                驳回变更申请
              </h3>
              <button
                onClick={() => setShowRejectModal(false)}
                className="p-1 rounded hover:bg-heritage-50 text-heritage-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="label-text">驳回原因</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
                className="input-field resize-none"
                placeholder="请说明驳回原因..."
              />
            </div>
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gold-200/50">
              <button
                onClick={() => setShowRejectModal(false)}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={() => handleConfirmReject(selected)}
                disabled={!rejectReason.trim()}
                className={cn(
                  "btn-danger flex items-center gap-2",
                  !rejectReason.trim() && "opacity-50 cursor-not-allowed"
                )}
              >
                <XCircle className="w-4 h-4" />
                确认驳回
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
