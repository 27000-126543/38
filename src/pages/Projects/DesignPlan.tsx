import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Upload,
  X,
  File,
  FileText,
  Image as ImageIcon,
  Plus,
  Save,
  AlertTriangle,
  CheckCircle2,
  FileCode,
  Eye,
  Download,
  Trash2,
  Clock,
  User,
  Edit3,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatFileSize,
  formatDateTime,
  detectDesignConflicts,
  generateId,
  heritageLevelLabel,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { FileData, DesignPlan as DesignPlanType } from "../../types";

export default function DesignPlan() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const designPlans = useProjectStore((s) =>
    s.getDesignPlansByProjectId(projectId || "")
  );
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const fetchDesignPlans = useProjectStore((s) => s.fetchDesignPlans);
  const addDesignPlan = useProjectStore((s) => s.addDesignPlan);
  const approveDesignPlan = useProjectStore((s) => s.approveDesignPlan);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const addApproval = useMessageStore((s) => s.addApproval);
  const currentUser = useUserStore((s) => s.currentUser);
  const getUserById = useUserStore((s) => s.getUserById);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [planName, setPlanName] = useState("");
  const [description, setDescription] = useState("");
  const [document, setDocument] = useState<FileData | undefined>();
  const [drawings, setDrawings] = useState<FileData[]>([]);
  const [structuralChanges, setStructuralChanges] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<DesignPlanType | null>(null);

  useEffect(() => {
    if (!projectId) return;
    const load = async () => {
      setLoading(true);
      await Promise.all([
        fetchProject(projectId),
        fetchDesignPlans(projectId),
      ]);
      setLoading(false);
    };
    load();
  }, [projectId, fetchProject, fetchDesignPlans]);

  useEffect(() => {
    if (designPlans.length > 0 && !selectedPlan) {
      setSelectedPlan(designPlans[0]);
    }
  }, [designPlans, selectedPlan]);

  const docInputRef = useRef<HTMLInputElement>(null);
  const dwgInputRef = useRef<HTMLInputElement>(null);

  const createMockFileData = (file: File): FileData => ({
    id: generateId("f"),
    name: file.name,
    url: URL.createObjectURL(file),
    size: file.size,
    type: file.type,
    uploadedAt: new Date().toISOString(),
  });

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setDocument(createMockFileData(file));
  };

  const handleDrawingUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newDrawings = files.map(createMockFileData);
    setDrawings((prev) => [...prev, ...newDrawings]);
  };

  const removeDrawing = (id: string) => {
    setDrawings((prev) => prev.filter((d) => d.id !== id));
  };

  const resetForm = () => {
    setPlanName("");
    setDescription("");
    setDocument(undefined);
    setDrawings([]);
    setStructuralChanges(false);
    setShowNewForm(false);
  };

  const handleSubmit = async () => {
    if (!project || !planName.trim()) return;
    setSubmitting(true);
    try {
      const conflicts = detectDesignConflicts(structuralChanges, project.heritageLevel);
      await addDesignPlan(project.id, {
        version: designPlans.length + 1,
        name: planName,
        document,
        drawings,
        structuralChanges,
        conflictDetected: conflicts.length > 0,
        conflictPoints: conflicts,
        description,
      });
      if (conflicts.length > 0 && currentUser) {
        pushMessage({
          toUserId: currentUser.id,
          type: "design",
          title: `设计方案检测提示：${planName}`,
          content: `方案检测到 ${conflicts.length} 个冲突点，请查看详情并补充相关审批材料。`,
          relatedId: { type: "project", id: project.id },
        });
        addApproval({
          type: "design",
          title: `设计方案审批：${planName}`,
          targetId: generateId("d"),
          projectId: project.id,
          projectName: project.name,
          applicant: currentUser.name,
          submittedAt: new Date().toISOString(),
          deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
          approverId: "u-001",
        });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (plan: DesignPlanType) => {
    if (!currentUser) return;
    setApproving(plan.id);
    try {
      await approveDesignPlan(plan.id, currentUser.id);
      if (project) {
        pushMessage({
          toUserId: currentUser.id,
          type: "approval",
          title: `方案已批准：${plan.name}`,
          content: `设计方案《${plan.name}》已通过审批。`,
          relatedId: { type: "project", id: project.id },
        });
      }
      setSelectedPlan({ ...plan, approved: true, approvedBy: currentUser.id });
    } finally {
      setApproving(null);
    }
  };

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
            <h1 className="text-2xl font-song font-bold text-heritage-800">设计方案管理</h1>
            <p className="text-sm text-heritage-500 mt-0.5">
              {project.name} · {heritageLevelLabel[project.heritageLevel]}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowNewForm(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          新建方案
        </button>
      </div>

      {showNewForm && (
        <div className="card-heritage p-6 border-2 border-gold-300/50">
          <div className="flex items-center justify-between mb-5 huiwen-line">
            <div className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">
                新建设计方案
              </h2>
            </div>
            <button
              onClick={resetForm}
              className="p-1.5 rounded hover:bg-heritage-50 text-heritage-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-5">
              <div>
                <label className="label-text">
                  方案名称 <span className="text-seal-red">*</span>
                </label>
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="input-field"
                  placeholder="如：文庙大成殿修缮方案V3"
                />
              </div>

              <div>
                <label className="label-text">方案说明</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="input-field resize-none"
                  placeholder="请描述设计依据、技术路线、主要修缮措施..."
                />
              </div>

              <div>
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={structuralChanges}
                      onChange={(e) => setStructuralChanges(e.target.checked)}
                      className="sr-only"
                    />
                    <div
                      className={cn(
                        "w-5 h-5 rounded border-2 flex items-center justify-center transition-all",
                        structuralChanges
                          ? "bg-gold-500 border-gold-500"
                          : "border-heritage-300 bg-white"
                      )}
                    >
                      {structuralChanges && (
                        <svg
                          className="w-3 h-3 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={3}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                  <span className="text-sm text-heritage-700">涉及结构变更</span>
                  {structuralChanges && (
                    <span className="px-2 py-0.5 text-xs bg-red-50 text-seal-red border border-red-200 rounded flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      需专项审批
                    </span>
                  )}
                </label>
                {structuralChanges && (
                  <p className="mt-2 text-xs text-heritage-500 pl-8">
                    根据《文物保护工程管理办法》，结构变更需提交专项论证材料。
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <label className="label-text">设计说明书</label>
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleDocUpload}
                  className="hidden"
                />
                {document ? (
                  <div className="flex items-center justify-between p-3 bg-parchment-100 rounded-md border border-gold-200/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded bg-heritage-100 flex items-center justify-center">
                        <FileText className="w-5 h-5 text-heritage-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-heritage-700">{document.name}</p>
                        <p className="text-xs text-heritage-400">
                          {formatFileSize(document.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setDocument(undefined)}
                      className="p-1.5 rounded hover:bg-heritage-100 text-heritage-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => docInputRef.current?.click()}
                    className="w-full p-6 border-2 border-dashed border-gold-300 bg-parchment-50 hover:border-gold-400 hover:bg-gold-50 rounded-md text-center transition-all"
                  >
                    <Upload className="w-8 h-8 mx-auto mb-2 text-gold-400" />
                    <p className="text-sm text-heritage-600">上传设计说明书</p>
                    <p className="text-xs text-heritage-400 mt-1">PDF、Word 格式</p>
                  </button>
                )}
              </div>

              <div>
                <label className="label-text">图纸文件</label>
                <input
                  ref={dwgInputRef}
                  type="file"
                  multiple
                  accept=".dwg,.pdf,.png,.jpg,.jpeg"
                  onChange={handleDrawingUpload}
                  className="hidden"
                />
                <div className="grid grid-cols-3 gap-3">
                  {drawings.map((d) => (
                    <div
                      key={d.id}
                      className="relative p-3 bg-parchment-100 rounded-md border border-gold-200/50 group"
                    >
                      <div className="w-full aspect-square mb-2 bg-white rounded flex items-center justify-center overflow-hidden">
                        {d.type.startsWith("image/") ? (
                          <img src={d.url} alt={d.name} className="w-full h-full object-cover" />
                        ) : (
                          <FileCode className="w-8 h-8 text-heritage-400" />
                        )}
                      </div>
                      <p className="text-xs text-heritage-700 truncate">{d.name}</p>
                      <p className="text-xs text-heritage-400">{formatFileSize(d.size)}</p>
                      <button
                        onClick={() => removeDrawing(d.id)}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-seal-red text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => dwgInputRef.current?.click()}
                    className="aspect-square p-3 border-2 border-dashed border-gold-300 bg-parchment-50 hover:border-gold-400 hover:bg-gold-50 rounded-md flex flex-col items-center justify-center transition-all"
                  >
                    <Upload className="w-6 h-6 text-gold-400" />
                    <p className="text-xs text-heritage-500 mt-1">添加图纸</p>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gold-200/50">
            <button onClick={resetForm} className="btn-secondary" disabled={submitting}>
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={!planName.trim() || submitting}
              className={cn(
                "btn-primary flex items-center gap-2",
                (!planName.trim() || submitting) && "opacity-50 cursor-not-allowed"
              )}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {submitting ? "提交中..." : "提交方案"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <div className="card-heritage p-4">
            <h3 className="text-sm font-semibold text-heritage-700 mb-3 huiwen-line">
              方案版本列表
            </h3>
            <div className="space-y-2">
              {designPlans.length === 0 ? (
                <p className="text-sm text-heritage-400 text-center py-6">暂无方案</p>
              ) : (
                designPlans.map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    className={cn(
                      "w-full text-left p-3 rounded-md border transition-all",
                      selectedPlan?.id === plan.id
                        ? "bg-gold-50 border-gold-300 shadow-gold"
                        : "bg-white border-transparent hover:bg-parchment-100 hover:border-heritage-200"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-heritage-700 truncate">
                          {plan.name}
                        </p>
                        <p className="text-xs text-heritage-400 mt-0.5">
                          V{plan.version} · {formatDateTime(plan.submittedAt)}
                        </p>
                      </div>
                      {plan.approved ? (
                        <CheckCircle2 className="w-4 h-4 text-seal-green flex-shrink-0 mt-0.5" />
                      ) : plan.conflictDetected ? (
                        <AlertTriangle className="w-4 h-4 text-seal-red flex-shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-gold-500 flex-shrink-0 mt-0.5" />
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          {selectedPlan ? (
            <div className="space-y-6">
              <div className="card-heritage p-6">
                <div className="flex items-start justify-between mb-5">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-song font-bold text-heritage-800">
                        {selectedPlan.name}
                      </h2>
                      <span className="px-2 py-0.5 text-xs bg-parchment-100 text-heritage-600 rounded border border-heritage-200">
                        V{selectedPlan.version}
                      </span>
                      {selectedPlan.approved ? (
                        <span className="seal-stamp-green">已批准</span>
                      ) : selectedPlan.conflictDetected ? (
                        <span className="seal-stamp-red">待复核</span>
                      ) : (
                        <span className="seal-stamp-yellow">待审批</span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-heritage-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        提交于 {formatDateTime(selectedPlan.submittedAt)}
                      </span>
                      {selectedPlan.approvedBy && (
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          批准人：{getUserById(selectedPlan.approvedBy)?.name || "—"}
                        </span>
                      )}
                    </div>
                  </div>
                  {!selectedPlan.approved && currentUser?.role === "cultural" && (
                    <button
                      onClick={() => handleApprove(selectedPlan)}
                      disabled={approving === selectedPlan.id}
                      className={cn(
                        "btn-success flex items-center gap-2",
                        approving === selectedPlan.id && "opacity-70 cursor-not-allowed"
                      )}
                    >
                      {approving === selectedPlan.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      {approving === selectedPlan.id ? "审批中..." : "通过审批"}
                    </button>
                  )}
                </div>

                {selectedPlan.description && (
                  <div className="p-4 bg-parchment-100 rounded-md border-l-4 border-gold-400">
                    <p className="text-sm text-heritage-700 leading-relaxed">
                      {selectedPlan.description}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4 mt-5">
                  <div className="p-4 bg-parchment-100 rounded-md text-center">
                    <p className="text-xs text-heritage-500 mb-1">图纸数量</p>
                    <p className="text-2xl font-song font-bold text-heritage-700">
                      {selectedPlan.drawings.length}
                    </p>
                  </div>
                  <div className="p-4 bg-parchment-100 rounded-md text-center">
                    <p className="text-xs text-heritage-500 mb-1">结构变更</p>
                    <p
                      className={cn(
                        "text-2xl font-song font-bold",
                        selectedPlan.structuralChanges ? "text-seal-red" : "text-jade-600"
                      )}
                    >
                      {selectedPlan.structuralChanges ? "是" : "否"}
                    </p>
                  </div>
                  <div className="p-4 bg-parchment-100 rounded-md text-center">
                    <p className="text-xs text-heritage-500 mb-1">冲突检测</p>
                    <p
                      className={cn(
                        "text-2xl font-song font-bold",
                        selectedPlan.conflictDetected ? "text-seal-red" : "text-jade-600"
                      )}
                    >
                      {selectedPlan.conflictDetected ? `${selectedPlan.conflictPoints.length}项` : "通过"}
                    </p>
                  </div>
                </div>
              </div>

              {selectedPlan.conflictDetected && selectedPlan.conflictPoints.length > 0 && (
                <div className="card-heritage p-6 border-2 border-red-200/60">
                  <div className="flex items-center gap-2 mb-4">
                    <AlertTriangle className="w-5 h-5 text-seal-red" />
                    <h3 className="text-lg font-song font-semibold text-heritage-700">
                      冲突检测结果
                    </h3>
                    <span className="ml-auto px-2 py-0.5 text-xs bg-red-50 text-seal-red border border-red-200 rounded">
                      {selectedPlan.conflictPoints.length} 项待处理
                    </span>
                  </div>
                  <div className="space-y-3">
                    {selectedPlan.conflictPoints.map((point, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 p-3 bg-red-50/50 rounded-md border border-red-100"
                      >
                        <span className="w-6 h-6 rounded-full bg-seal-red text-white text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-sm text-heritage-700 leading-relaxed">{point}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedPlan.document && (
                <div className="card-heritage p-6">
                  <div className="flex items-center gap-2 mb-4 huiwen-line">
                    <FileText className="w-5 h-5 text-gold-500" />
                    <h3 className="text-lg font-song font-semibold text-heritage-700">
                      设计说明书
                    </h3>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-parchment-100 rounded-md border border-gold-200/50">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded bg-heritage-100 flex items-center justify-center">
                        <File className="w-6 h-6 text-heritage-600" />
                      </div>
                      <div>
                        <p className="font-medium text-heritage-700">
                          {selectedPlan.document.name}
                        </p>
                        <p className="text-xs text-heritage-400">
                          {formatFileSize(selectedPlan.document.size)} ·{" "}
                          {formatDateTime(selectedPlan.document.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button className="p-2 rounded hover:bg-heritage-100 text-heritage-600 transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 rounded hover:bg-heritage-100 text-heritage-600 transition-colors">
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="card-heritage p-6">
                <div className="flex items-center gap-2 mb-4 huiwen-line">
                  <ImageIcon className="w-5 h-5 text-gold-500" />
                  <h3 className="text-lg font-song font-semibold text-heritage-700">
                    图纸文件（{selectedPlan.drawings.length}）
                  </h3>
                </div>
                {selectedPlan.drawings.length === 0 ? (
                  <p className="text-center text-heritage-400 py-8">暂无图纸文件</p>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {selectedPlan.drawings.map((d) => (
                      <div
                        key={d.id}
                        className="group bg-parchment-100 rounded-md border border-gold-200/50 overflow-hidden hover:shadow-hover transition-all"
                      >
                        <div className="aspect-square bg-white flex items-center justify-center overflow-hidden relative">
                          {d.type.startsWith("image/") ? (
                            <img
                              src={d.url}
                              alt={d.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FileCode className="w-12 h-12 text-heritage-300" />
                          )}
                          <div className="absolute inset-0 bg-heritage-800/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                            <button className="w-9 h-9 rounded-full bg-white/90 text-heritage-700 flex items-center justify-center hover:bg-white">
                              <Eye className="w-4 h-4" />
                            </button>
                            <button className="w-9 h-9 rounded-full bg-white/90 text-heritage-700 flex items-center justify-center hover:bg-white">
                              <Download className="w-4 h-4" />
                            </button>
                            <button className="w-9 h-9 rounded-full bg-seal-red/90 text-white flex items-center justify-center hover:bg-seal-red">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="p-3">
                          <p className="text-sm font-medium text-heritage-700 truncate">
                            {d.name}
                          </p>
                          <p className="text-xs text-heritage-400 mt-0.5">
                            {formatFileSize(d.size)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card-heritage p-16 text-center">
              <FileText className="w-16 h-16 mx-auto text-heritage-300 mb-4" />
              <p className="text-heritage-500">请选择或创建设计方案</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
