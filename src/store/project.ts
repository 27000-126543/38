import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Project,
  DesignPlan,
  WorkProcess,
  MaterialChange,
  PaymentNode,
  DailyReport,
  AcceptanceRecord,
  FileData,
  ProjectApplyData,
  ProjectBudget,
  RectificationNotice,
} from "../types";
import {
  mockProjects,
  mockDesignPlans,
  mockWorkProcesses,
  mockMaterialChanges,
  mockPaymentNodes,
} from "../mock/data";
import { generateId } from "../utils";

interface ProjectState {
  projects: Project[];
  designPlans: DesignPlan[];
  workProcesses: WorkProcess[];
  materialChanges: MaterialChange[];
  paymentNodes: PaymentNode[];

  getProjectById: (id: string) => Project | undefined;
  getDesignPlansByProjectId: (projectId: string) => DesignPlan[];
  getProcessesByProjectId: (projectId: string) => WorkProcess[];
  getMaterialChangesByProjectId: (projectId: string) => MaterialChange[];
  getPaymentsByProjectId: (projectId: string) => PaymentNode[];

  createProject: (
    data: Pick<
      Project,
      "name" | "heritageName" | "heritageLevel" | "heritageAddress"
    > &
      Partial<Pick<Project, "heritageAge" | "heritageType" | "coverImage">>
  ) => Project;
  submitApplyData: (projectId: string, applyData: ProjectApplyData) => void;
  updateProjectBudget: (projectId: string, budget: ProjectBudget) => void;
  updateProjectStatus: (projectId: string, status: Project["status"]) => void;

  addDesignPlan: (
    projectId: string,
    data: Omit<DesignPlan, "id" | "projectId" | "submittedAt" | "approved">
  ) => void;
  approveDesignPlan: (planId: string, approverId: string) => void;

  addDailyReport: (
    processId: string,
    report: Omit<DailyReport, "id" | "processId" | "createdAt">
  ) => void;
  startProcess: (processId: string) => void;
  completeProcess: (processId: string) => void;

  submitAcceptance: (
    processId: string,
    acceptance: Omit<
      AcceptanceRecord,
      "id" | "processId" | "projectId" | "inspectedAt" | "result"
    > & {
      result: AcceptanceRecord["result"];
      rectificationNotice?: RectificationNotice;
    }
  ) => void;
  rectifyProcess: (
    processId: string,
    planFile?: FileData,
    rectifiedAt?: string
  ) => void;

  submitMaterialChange: (
    data: Omit<
      MaterialChange,
      "id" | "priceDifference" | "differenceRate" | "requiresApproval" | "submittedAt" | "status"
    > & { priceDifference: number; differenceRate: number; requiresApproval: boolean }
  ) => void;
  reviewMaterialChange: (
    changeId: string,
    approved: boolean,
    reviewerId: string,
    rejectReason?: string
  ) => void;

  createPaymentNode: (
    projectId: string,
    processId: string,
    processName: string,
    amount: number
  ) => void;
  confirmPayment: (paymentId: string, confirmerId: string) => void;
  markPaymentPaid: (paymentId: string, voucher?: FileData) => void;

  updateBudgetUsed: (projectId: string, amount: number) => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: mockProjects,
      designPlans: mockDesignPlans,
      workProcesses: mockWorkProcesses,
      materialChanges: mockMaterialChanges,
      paymentNodes: mockPaymentNodes,

      getProjectById: (id) => get().projects.find((p) => p.id === id),
      getDesignPlansByProjectId: (projectId) =>
        get().designPlans.filter((d) => d.projectId === projectId),
      getProcessesByProjectId: (projectId) =>
        get()
          .workProcesses.filter((w) => w.projectId === projectId)
          .sort((a, b) => a.order - b.order),
      getMaterialChangesByProjectId: (projectId) =>
        get().materialChanges.filter((m) => m.projectId === projectId),
      getPaymentsByProjectId: (projectId) =>
        get().paymentNodes.filter((p) => p.projectId === projectId),

      createProject: (data) => {
        const now = new Date().toISOString();
        const newProject: Project = {
          id: generateId("p"),
          status: "draft",
          createdAt: now,
          budget: { estimatedBudget: 0, estimatedDays: 0, budgetUsed: 0 },
          participants: { culturalUnitId: "u-001" },
          timeline: [
            { phase: "立项申请", status: "active", time: now.split("T")[0] },
            { phase: "方案设计", status: "pending" },
            { phase: "施工阶段", status: "pending" },
            { phase: "竣工验收", status: "pending" },
            { phase: "结算归档", status: "pending" },
          ],
          ...data,
        };
        set((s) => ({ projects: [...s.projects, newProject] }));
        return newProject;
      },

      submitApplyData: (projectId, applyData) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? { ...p, applyData, status: "applying" }
              : p
          ),
        })),

      updateProjectBudget: (projectId, budget) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, budget } : p
          ),
        })),

      updateProjectStatus: (projectId, status) =>
        set((s) => ({
          projects: s.projects.map((p) => {
            if (p.id !== projectId) return p;
            const statusPhaseMap: Record<string, string> = {
              applying: "立项申请",
              designing: "方案设计",
              constructing: "施工阶段",
              accepting: "竣工验收",
              completed: "结算归档",
            };
            const phaseName = statusPhaseMap[status];
            const newTimeline = p.timeline?.map((t) => {
              if (t.phase === phaseName) {
                return { ...t, status: "active" as const, time: new Date().toISOString().split("T")[0] };
              }
              const ordered = ["立项申请", "方案设计", "施工阶段", "竣工验收", "结算归档"];
              const phaseIdx = ordered.indexOf(phaseName);
              const curIdx = ordered.indexOf(t.phase);
              if (curIdx < phaseIdx) return { ...t, status: "done" as const };
              return t;
            });
            return { ...p, status, timeline: newTimeline };
          }),
        })),

      addDesignPlan: (projectId, data) => {
        const plan: DesignPlan = {
          id: generateId("d"),
          projectId,
          submittedAt: new Date().toISOString(),
          approved: false,
          ...data,
        };
        set((s) => ({ designPlans: [...s.designPlans, plan] }));
      },

      approveDesignPlan: (planId, approverId) =>
        set((s) => ({
          designPlans: s.designPlans.map((d) =>
            d.id === planId ? { ...d, approved: true, approvedBy: approverId } : d
          ),
        })),

      addDailyReport: (processId, report) => {
        const newReport: DailyReport = {
          id: generateId("dr"),
          processId,
          createdAt: new Date().toISOString(),
          ...report,
        };
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (w.id !== processId) return w;
            const newProgress = Math.min(100, w.progress + report.progress);
            return {
              ...w,
              progress: newProgress,
              actualStart: w.actualStart || new Date().toISOString().split("T")[0],
              dailyReports: [...w.dailyReports, newReport],
              status: newProgress >= 100 ? "completed" : "in-progress",
              actualEnd:
                newProgress >= 100
                  ? new Date().toISOString().split("T")[0]
                  : w.actualEnd,
            };
          }),
        }));
      },

      startProcess: (processId) =>
        set((s) => ({
          workProcesses: s.workProcesses.map((w) =>
            w.id === processId
              ? { ...w, status: "in-progress", actualStart: new Date().toISOString().split("T")[0] }
              : w
          ),
        })),

      completeProcess: (processId) =>
        set((s) => ({
          workProcesses: s.workProcesses.map((w) =>
            w.id === processId
              ? {
                  ...w,
                  status: "completed",
                  progress: 100,
                  actualEnd: new Date().toISOString().split("T")[0],
                }
              : w
          ),
        })),

      submitAcceptance: (processId, acceptance) => {
        const project = get()
          .getProcessesByProjectId("")
          .find((w) => w.id === processId);
        const record: AcceptanceRecord = {
          id: generateId("acc"),
          processId,
          projectId: project?.projectId || "",
          inspectedAt: new Date().toISOString(),
          ...acceptance,
        };
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (w.id !== processId) return w;
            const locked = acceptance.result === "unqualified";
            return { ...w, acceptance: record, status: locked ? "locked" : w.status };
          }),
          projects: s.projects.map((p) => {
            const hasProcess = s.workProcesses.some(
              (w) => w.id === processId && w.projectId === p.id
            );
            if (!hasProcess) return p;
            const allDone = s.workProcesses
              .filter((w) => w.projectId === p.id)
              .every((w) => w.id === processId ? acceptance.result === "qualified" : w.status === "completed");
            if (allDone && p.status === "constructing") {
              return { ...p, status: "accepting" };
            }
            return p;
          }),
        }));
      },

      rectifyProcess: (processId, planFile) =>
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (w.id !== processId || !w.acceptance?.rectificationNotice) return w;
            return {
              ...w,
              status: "in-progress",
              acceptance: {
                ...w.acceptance,
                result: "pending",
                rectificationNotice: {
                  ...w.acceptance.rectificationNotice,
                  status: "rectifying",
                  rectificationPlan: planFile,
                  rectifiedAt: new Date().toISOString(),
                },
              },
            };
          }),
        })),

      submitMaterialChange: (data) => {
        const change: MaterialChange = {
          id: generateId("mc"),
          submittedAt: new Date().toISOString(),
          status: data.requiresApproval ? "pending" : "approved",
          ...data,
        };
        set((s) => ({ materialChanges: [...s.materialChanges, change] }));
      },

      reviewMaterialChange: (changeId, approved, reviewerId, rejectReason) =>
        set((s) => ({
          materialChanges: s.materialChanges.map((m) =>
            m.id === changeId
              ? {
                  ...m,
                  status: approved ? "approved" : "rejected",
                  approvedBy: approved ? reviewerId : undefined,
                  reviewedAt: new Date().toISOString(),
                  rejectReason: !approved ? rejectReason : undefined,
                }
              : m
          ),
        })),

      createPaymentNode: (projectId, processId, processName, amount) => {
        const payment: PaymentNode = {
          id: generateId("pay"),
          projectId,
          processId,
          processName,
          amount,
          status: "pending",
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ paymentNodes: [...s.paymentNodes, payment] }));
      },

      confirmPayment: (paymentId) =>
        set((s) => ({
          paymentNodes: s.paymentNodes.map((p) =>
            p.id === paymentId
              ? { ...p, status: "confirmed", confirmedAt: new Date().toISOString() }
              : p
          ),
        })),

      markPaymentPaid: (paymentId, voucher) =>
        set((s) => {
          const payment = s.paymentNodes.find((p) => p.id === paymentId);
          if (!payment) return s;
          const paidAt = new Date().toISOString();
          return {
            paymentNodes: s.paymentNodes.map((p) =>
              p.id === paymentId ? { ...p, status: "paid", paidAt, voucher } : p
            ),
            projects: s.projects.map((p) =>
              p.id === payment.projectId
                ? {
                    ...p,
                    budget: {
                      ...p.budget!,
                      budgetUsed: (p.budget?.budgetUsed || 0) + payment.amount,
                    },
                  }
                : p
            ),
          };
        }),

      updateBudgetUsed: (projectId, amount) =>
        set((s) => ({
          projects: s.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  budget: {
                    ...p.budget!,
                    budgetUsed: (p.budget?.budgetUsed || 0) + amount,
                  },
                }
              : p
          ),
        })),
    }),
    {
      name: "heritage-project-storage",
    }
  )
);
