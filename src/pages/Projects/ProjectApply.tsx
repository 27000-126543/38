import { useState, useMemo, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  FileText,
  Upload,
  X,
  Image as ImageIcon,
  File,
  AlertCircle,
  ArrowLeft,
  Send,
  Building2,
  Calendar,
  Ruler,
  Wallet,
  Clock,
  Loader2,
} from "lucide-react";
import { useProjectStore } from "../../store/project";
import { useMessageStore } from "../../store/message";
import { useUserStore } from "../../store/user";
import {
  formatCurrency,
  formatFileSize,
  heritageLevelLabel,
  calculateBudgetByLevel,
  generateId,
} from "../../utils";
import { cn } from "../../lib/utils";
import type { FileData, ProjectApplyData } from "../../types";

export default function ProjectApply() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const project = useProjectStore((s) => s.getProjectById(projectId || ""));
  const fetchProject = useProjectStore((s) => s.fetchProject);
  const submitApplyData = useProjectStore((s) => s.submitApplyData);
  const pushMessage = useMessageStore((s) => s.pushMessage);
  const currentUser = useUserStore((s) => s.currentUser);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [surveyReport, setSurveyReport] = useState<FileData | undefined>();
  const [damagePhotos, setDamagePhotos] = useState<FileData[]>([]);
  const [area, setArea] = useState<number>(300);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!projectId) return;
    const load = async () => {
      setLoading(true);
      const data = await fetchProject(projectId);
      if (data?.applyData) {
        setReason(data.applyData.reason || "");
        setDescription(data.applyData.description || "");
        setSurveyReport(data.applyData.surveyReport);
        setDamagePhotos(data.applyData.damagePhotos || []);
      }
      setLoading(false);
    };
    load();
  }, [projectId, fetchProject]);

  const surveyInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const previewBudget = useMemo(() => {
    if (!project) return null;
    return calculateBudgetByLevel(project.heritageLevel, area);
  }, [project, area]);

  const createMockFileData = (file: File): FileData => ({
    id: generateId("f"),
    name: file.name,
    url: URL.createObjectURL(file),
    size: file.size,
    type: file.type,
    uploadedAt: new Date().toISOString(),
  });

  const handleSurveyUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSurveyReport(createMockFileData(file));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newPhotos = files.map(createMockFileData);
    setDamagePhotos((prev) => [...prev, ...newPhotos]);
  };

  const removePhoto = (id: string) => {
    setDamagePhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!reason.trim()) newErrors.reason = "请填写修缮缘由";
    if (!surveyReport) newErrors.surveyReport = "请上传勘察报告";
    if (damagePhotos.length === 0) newErrors.damagePhotos = "请至少上传1张破损照片";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!project || !validate()) return;
    setSubmitting(true);
    try {
      const applyData: ProjectApplyData = {
        reason,
        description,
        surveyReport,
        damagePhotos,
        submitAt: new Date().toISOString(),
      };
      await submitApplyData(project.id, applyData);
      if (currentUser) {
        pushMessage({
          toUserId: currentUser.id,
          type: "approval",
          title: `立项申请已提交：${project.name}`,
          content: `您提交的修缮立项申请已进入审批流程，请等待文保单位审核。`,
          relatedId: { type: "project", id: project.id },
        });
      }
      navigate(`/projects/${project.id}`);
    } finally {
      setSubmitting(false);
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
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-md hover:bg-heritage-50 text-heritage-600 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-song font-bold text-heritage-800">修缮立项申请</h1>
          <p className="text-sm text-heritage-500 mt-0.5">{project.name}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Building2 className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">文物基本信息</h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label-text">文物名称</label>
                <div className="input-field bg-parchment-100 text-heritage-600">
                  {project.heritageName}
                </div>
              </div>
              <div>
                <label className="label-text">保护等级</label>
                <div className="input-field bg-parchment-100 text-heritage-600">
                  {heritageLevelLabel[project.heritageLevel]}
                </div>
              </div>
              <div>
                <label className="label-text">文物地址</label>
                <div className="input-field bg-parchment-100 text-heritage-600">
                  {project.heritageAddress}
                </div>
              </div>
              <div>
                <label className="label-text">建造年代</label>
                <div className="input-field bg-parchment-100 text-heritage-600">
                  {project.heritageAge || "—"}
                </div>
              </div>
            </div>
          </div>

          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <FileText className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">修缮申请内容</h2>
            </div>

            <div className="space-y-5">
              <div>
                <label className="label-text">
                  修缮缘由 <span className="text-seal-red">*</span>
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  className={cn("input-field resize-none", errors.reason && "border-seal-red")}
                  placeholder="请详细描述文物破损情况、险情及修缮的必要性..."
                />
                {errors.reason && (
                  <p className="mt-1 text-xs text-seal-red flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.reason}
                  </p>
                )}
              </div>

              <div>
                <label className="label-text">修缮方案简述</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="input-field resize-none"
                  placeholder="请简要描述拟采取的修缮措施、技术路线等..."
                />
              </div>

              <div>
                <label className="label-text">
                  文物面积（㎡） <span className="text-heritage-400 text-xs">用于估算预算</span>
                </label>
                <div className="flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-heritage-400" />
                  <input
                    type="number"
                    value={area}
                    onChange={(e) => setArea(Number(e.target.value))}
                    className="input-field w-40"
                    min={50}
                    step={10}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="card-heritage p-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Upload className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">附件材料</h2>
            </div>

            <div className="space-y-6">
              <div>
                <label className="label-text">
                  勘察报告 <span className="text-seal-red">*</span>
                </label>
                <input
                  ref={surveyInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleSurveyUpload}
                  className="hidden"
                />
                {surveyReport ? (
                  <div className="flex items-center justify-between p-3 bg-parchment-100 rounded-md border border-gold-200/50">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded bg-heritage-100 flex items-center justify-center">
                        <File className="w-5 h-5 text-heritage-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-heritage-700">{surveyReport.name}</p>
                        <p className="text-xs text-heritage-400">
                          {formatFileSize(surveyReport.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSurveyReport(undefined)}
                      className="p-1.5 rounded hover:bg-heritage-100 text-heritage-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => surveyInputRef.current?.click()}
                    className={cn(
                      "w-full p-6 border-2 border-dashed rounded-md text-center transition-all",
                      errors.surveyReport
                        ? "border-seal-red bg-red-50"
                        : "border-gold-300 bg-parchment-50 hover:border-gold-400 hover:bg-gold-50"
                    )}
                  >
                    <Upload className="w-8 h-8 mx-auto mb-2 text-gold-400" />
                    <p className="text-sm text-heritage-600">点击上传勘察报告</p>
                    <p className="text-xs text-heritage-400 mt-1">支持 PDF、Word 格式</p>
                  </button>
                )}
                {errors.surveyReport && (
                  <p className="mt-1 text-xs text-seal-red flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.surveyReport}
                  </p>
                )}
              </div>

              <div>
                <label className="label-text">
                  破损照片 <span className="text-seal-red">*</span>
                </label>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <div className="grid grid-cols-4 gap-3">
                  {damagePhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative aspect-square rounded-md overflow-hidden border border-gold-200/50 bg-parchment-100 group"
                    >
                      {photo.type.startsWith("image/") ? (
                        <img
                          src={photo.url}
                          alt={photo.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <ImageIcon className="w-8 h-8 text-heritage-400" />
                        </div>
                      )}
                      <button
                        onClick={() => removePhoto(photo.id)}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-seal-red text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-2 py-1">
                        <p className="text-xs text-white truncate">{photo.name}</p>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => photoInputRef.current?.click()}
                    className={cn(
                      "aspect-square rounded-md border-2 border-dashed flex flex-col items-center justify-center transition-all",
                      errors.damagePhotos
                        ? "border-seal-red bg-red-50"
                        : "border-gold-300 bg-parchment-50 hover:border-gold-400 hover:bg-gold-50"
                    )}
                  >
                    <Upload className="w-6 h-6 text-gold-400" />
                    <p className="text-xs text-heritage-500 mt-1">添加照片</p>
                  </button>
                </div>
                {errors.damagePhotos && (
                  <p className="mt-1 text-xs text-seal-red flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {errors.damagePhotos}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button onClick={() => navigate(-1)} className="btn-secondary" disabled={submitting}>
              取消
            </button>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className={cn("btn-primary flex items-center gap-2", submitting && "opacity-70 cursor-not-allowed")}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {submitting ? "提交中..." : "提交申请"}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-heritage p-6 sticky top-6">
            <div className="flex items-center gap-2 mb-5 huiwen-line">
              <Wallet className="w-5 h-5 text-gold-500" />
              <h2 className="text-lg font-song font-semibold text-heritage-700">预算估算预览</h2>
            </div>

            {previewBudget && (
              <div className="space-y-4">
                <div className="text-center py-4 bg-heritage-gradient rounded-md">
                  <p className="text-xs text-gold-200">预估总投资</p>
                  <p className="text-3xl font-song font-bold text-white mt-1 shimmer-gold">
                    {formatCurrency(previewBudget.estimatedBudget)}
                  </p>
                </div>

                <div className="flex items-center justify-between p-3 bg-gold-50 rounded-md border border-gold-200/50">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gold-600" />
                    <span className="text-sm text-heritage-600">预估工期</span>
                  </div>
                  <span className="font-semibold text-heritage-700">
                    {previewBudget.estimatedDays} 天
                  </span>
                </div>

                {previewBudget.breakdown && (
                  <div className="space-y-2 pt-2 border-t border-gold-200/50">
                    <p className="text-xs text-heritage-500 font-medium">费用分项（估算）</p>
                    {[
                      { key: "labor", label: "人工费", color: "bg-heritage-500" },
                      { key: "material", label: "材料费", color: "bg-gold-500" },
                      { key: "equipment", label: "机械费", color: "bg-jade-500" },
                      { key: "management", label: "管理费", color: "bg-heritage-400" },
                      { key: "other", label: "其他", color: "bg-heritage-300" },
                    ].map((item) => {
                      const value = previewBudget.breakdown?.[item.key as keyof typeof previewBudget.breakdown] || 0;
                      const percent = previewBudget.estimatedBudget
                        ? Math.round((value / previewBudget.estimatedBudget) * 100)
                        : 0;
                      return (
                        <div key={item.key}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-heritage-600">{item.label}</span>
                            <span className="text-heritage-700 font-medium">
                              {formatCurrency(value)} ({percent}%)
                            </span>
                          </div>
                          <div className="h-2 bg-parchment-200 rounded-full overflow-hidden">
                            <div
                              className={cn("h-full rounded-full", item.color)}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-xs text-heritage-400 pt-2 border-t border-gold-200/50 flex items-start gap-1">
                  <Calendar className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  此预算仅为参考，最终以设计院方案及财政评审为准。
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
