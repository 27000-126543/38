export type UserRole =
  | "cultural"
  | "design"
  | "construction"
  | "supervision"
  | "finance";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  orgName?: string;
}

export type HeritageLevel = "national" | "provincial" | "municipal" | "county";

export type ProjectStatus =
  | "draft"
  | "applying"
  | "designing"
  | "constructing"
  | "accepting"
  | "completed";

export interface FileData {
  id: string;
  name: string;
  url: string;
  size: number;
  type: string;
  uploadedAt: string;
}

export interface ProjectApplyData {
  reason: string;
  surveyReport?: FileData;
  submitAt?: string;
  description?: string;
  damagePhotos: FileData[];
}

export interface ProjectBudget {
  estimatedBudget: number;
  estimatedDays: number;
  actualBudget?: number;
  budgetUsed: number;
  breakdown?: {
    labor: number;
    material: number;
    equipment: number;
    management: number;
    other: number;
  };
}

export interface ProjectParticipants {
  culturalUnitId: string;
  designInstituteId?: string;
  constructionTeamId?: string;
  supervisorId?: string;
  financeId?: string;
}

export interface Project {
  id: string;
  name: string;
  heritageName: string;
  heritageLevel: HeritageLevel;
  heritageAddress: string;
  heritageAge?: string;
  heritageType?: string;
  status: ProjectStatus;
  coverImage?: string;
  createdAt: string;
  applyData?: ProjectApplyData;
  budget?: ProjectBudget;
  participants: ProjectParticipants;
  timeline?: { phase: string; status: "done" | "active" | "pending"; time?: string }[];
}

export interface DesignPlan {
  id: string;
  projectId: string;
  version: number;
  name: string;
  document?: FileData;
  drawings: FileData[];
  structuralChanges: boolean;
  conflictDetected: boolean;
  conflictPoints: string[];
  approved: boolean;
  approvedBy?: string;
  submittedAt: string;
  description?: string;
}

export type ProcessStatus = "pending" | "in-progress" | "completed" | "locked";

export interface StandardItem {
  id: string;
  name: string;
  requirement: string;
  passed: boolean | null;
}

export interface DailyReport {
  id: string;
  processId: string;
  date: string;
  progress: number;
  photos: FileData[];
  remark?: string;
  createdAt: string;
  weather?: string;
  workers?: number;
}

export type AcceptanceResult = "pending" | "qualified" | "unqualified";

export interface RectificationNotice {
  id: string;
  acceptanceId: string;
  issues: string[];
  deadline: string;
  rectificationPlan?: FileData;
  status: "pending" | "rectifying" | "re-inspected";
  createdAt: string;
  rectifiedAt?: string;
}

export interface AcceptanceRecord {
  id: string;
  processId: string;
  projectId: string;
  inspectorId: string;
  inspectionReport?: FileData;
  result: AcceptanceResult;
  standards: StandardItem[];
  rectificationNotice?: RectificationNotice;
  inspectedAt: string;
  remark?: string;
}

export interface WorkProcess {
  id: string;
  projectId: string;
  name: string;
  isKeyProcess: boolean;
  plannedStart: string;
  plannedEnd: string;
  actualStart?: string;
  actualEnd?: string;
  progress: number;
  plannedProgress: number;
  status: ProcessStatus;
  order: number;
  dailyReports: DailyReport[];
  acceptance?: AcceptanceRecord;
  description?: string;
  paymentAmount?: number;
}

export type MaterialChangeStatus = "pending" | "approved" | "rejected";

export interface MaterialChange {
  id: string;
  projectId: string;
  originalMaterial: string;
  newMaterial: string;
  originalPrice: number;
  newPrice: number;
  quantity: number;
  priceDifference: number;
  differenceRate: number;
  comparisonTable?: FileData;
  status: MaterialChangeStatus;
  requiresApproval: boolean;
  approvedBy?: string;
  submittedAt: string;
  reviewedAt?: string;
  reason?: string;
  rejectReason?: string;
}

export type PaymentStatus = "pending" | "confirmed" | "paid";

export interface PaymentNode {
  id: string;
  projectId: string;
  processId: string;
  processName: string;
  amount: number;
  status: PaymentStatus;
  confirmedAt?: string;
  paidAt?: string;
  voucher?: FileData;
  createdAt: string;
  remark?: string;
}

export type MessageType =
  | "approval"
  | "acceptance"
  | "warning"
  | "payment"
  | "system"
  | "design"
  | "material";

export interface Message {
  id: string;
  toUserId: string;
  type: MessageType;
  title: string;
  content: string;
  relatedId?: {
    type: string;
    id: string;
    projectId?: string;
  };
  voucher?: FileData;
  read: boolean;
  createdAt: string;
  urgent?: boolean;
  escalationLevel?: number;
}

export interface ApprovalTask {
  id: string;
  type: "material" | "design" | "payment" | "rectification";
  title: string;
  targetId: string;
  projectId: string;
  projectName: string;
  applicant: string;
  submittedAt: string;
  deadline: string;
  status: "pending" | "approved" | "rejected" | "escalated";
  approverId: string;
  escalationLevel: number;
}
