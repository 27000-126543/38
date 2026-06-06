import type { HeritageLevel, ProjectBudget } from "../types";

export const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

export const formatDate = (
  date: string | Date,
  pattern: string = "yyyy-MM-dd"
): string => {
  const d = typeof date === "string" ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hour = String(d.getHours()).padStart(2, "0");
  const minute = String(d.getMinutes()).padStart(2, "0");
  return pattern
    .replace("yyyy", String(year))
    .replace("MM", month)
    .replace("dd", day)
    .replace("HH", hour)
    .replace("mm", minute);
};

export const formatDateTime = (date: string | Date): string => {
  return formatDate(date, "yyyy-MM-dd HH:mm");
};

export const getDaysBetween = (start: string | Date, end: string | Date): number => {
  const s = typeof start === "string" ? new Date(start) : new Date(start);
  const e = typeof end === "string" ? new Date(end) : new Date(end);
  return Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
};

export const getDaysFromNow = (date: string | Date): number => {
  return getDaysBetween(new Date(), date);
};

export const isOverdue = (deadline: string | Date): boolean => {
  const d = typeof deadline === "string" ? new Date(deadline) : deadline;
  return d.getTime() < Date.now();
};

export const heritageLevelLabel: Record<HeritageLevel, string> = {
  national: "全国重点文物保护单位",
  provincial: "省级文物保护单位",
  municipal: "市级文物保护单位",
  county: "县级文物保护单位",
};

export const heritageLevelBadgeClass: Record<HeritageLevel, string> = {
  national: "bg-red-100 text-seal-red border border-seal-red/30",
  provincial: "bg-orange-100 text-orange-700 border border-orange-300",
  municipal: "bg-gold-100 text-gold-600 border border-gold-400",
  county: "bg-jade-100 text-jade-600 border border-jade-300",
};

export const projectStatusLabel: Record<string, string> = {
  draft: "草稿",
  applying: "立项申请中",
  designing: "方案设计中",
  constructing: "施工进行中",
  accepting: "竣工验收中",
  completed: "已完成归档",
};

export const projectStatusBadgeClass: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  applying: "bg-blue-50 text-blue-700 border border-blue-200",
  designing: "bg-gold-50 text-gold-700 border border-gold-300",
  constructing: "bg-green-50 text-jade-700 border border-jade-300",
  accepting: "bg-heritage-50 text-heritage-700 border border-heritage-300",
  completed: "bg-gray-50 text-gray-500",
};

export const processStatusLabel: Record<string, string> = {
  pending: "待开始",
  "in-progress": "进行中",
  completed: "已完成",
  locked: "已锁定",
};

export const acceptanceResultLabel: Record<string, string> = {
  pending: "待验收",
  qualified: "验收合格",
  unqualified: "验收不合格",
};

export const paymentStatusLabel: Record<string, string> = {
  pending: "待确认",
  confirmed: "待支付",
  paid: "已支付",
};

export const materialChangeStatusLabel: Record<string, string> = {
  pending: "待审批",
  approved: "已批准",
  rejected: "已驳回",
};

export const userRoleLabel: Record<string, string> = {
  cultural: "文保单位",
  design: "设计院",
  construction: "施工队",
  supervision: "监理",
  finance: "财务",
};

export const messageTypeLabel: Record<string, string> = {
  approval: "审批通知",
  acceptance: "验收通知",
  warning: "进度预警",
  payment: "付款通知",
  system: "系统通知",
  design: "设计通知",
  material: "材料变更",
};

export const messageTypeColor: Record<string, string> = {
  approval: "bg-blue-50 text-blue-700",
  acceptance: "bg-jade-50 text-jade-700",
  warning: "bg-red-50 text-seal-red",
  payment: "bg-gold-50 text-gold-700",
  system: "bg-gray-100 text-gray-700",
  design: "bg-heritage-50 text-heritage-700",
  material: "bg-orange-50 text-orange-700",
};

const BUDGET_RATE_BY_LEVEL: Record<HeritageLevel, number> = {
  national: 1.8,
  provincial: 1.3,
  municipal: 1.0,
  county: 0.7,
};

const DAYS_RATE_BY_LEVEL: Record<HeritageLevel, number> = {
  national: 1.6,
  provincial: 1.3,
  municipal: 1.0,
  county: 0.8,
};

const BASE_BUDGET = 500000;
const BASE_DAYS = 90;

export const calculateBudgetByLevel = (
  level: HeritageLevel,
  area?: number
): ProjectBudget => {
  const rate = BUDGET_RATE_BY_LEVEL[level];
  const areaFactor = area ? Math.max(0.5, area / 300) : 1;
  const estimated = Math.round(BASE_BUDGET * rate * areaFactor / 10000) * 10000;
  const labor = Math.round(estimated * 0.3);
  const material = Math.round(estimated * 0.48);
  const equipment = Math.round(estimated * 0.09);
  const management = Math.round(estimated * 0.07);
  const other = estimated - labor - material - equipment - management;
  return {
    estimatedBudget: estimated,
    estimatedDays: Math.round(BASE_DAYS * DAYS_RATE_BY_LEVEL[level] * areaFactor),
    budgetUsed: 0,
    breakdown: { labor, material, equipment, management, other },
  };
};

export const calculateProgressDeviation = (
  planned: number,
  actual: number
): number => {
  if (planned === 0) return 0;
  return Math.round(((actual - planned) / planned) * 10000) / 100;
};

export const calculateMaterialDifference = (
  originalPrice: number,
  newPrice: number,
  quantity: number
): { difference: number; rate: number; needApproval: boolean } => {
  const difference = (newPrice - originalPrice) * quantity;
  const totalOriginal = originalPrice * quantity;
  const rate =
    totalOriginal === 0 ? 0 : Math.round((difference / totalOriginal) * 10000) / 100;
  return {
    difference,
    rate,
    needApproval: Math.abs(rate) > 10,
  };
};

export const detectDesignConflicts = (
  structuralChanges: boolean,
  heritageLevel: HeritageLevel
): string[] => {
  const conflicts: string[] = [];
  if (structuralChanges) {
    conflicts.push("涉及结构变更，需按《文物保护工程管理办法》进行结构专项审批");
    if (heritageLevel === "national" || heritageLevel === "provincial") {
      conflicts.push(
        "高等级文物结构变更需提交省级及以上文物主管部门组织专家论证"
      );
    }
  }
  return conflicts;
};

export const evaluateAcceptance = (
  standards: { passed: boolean | null }[]
): "pending" | "qualified" | "unqualified" => {
  if (standards.some((s) => s.passed === null)) return "pending";
  return standards.every((s) => s.passed === true) ? "qualified" : "unqualified";
};

export const generateId = (prefix = "id"): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
};

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
