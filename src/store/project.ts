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
import { api, type FinanceOverview, type ProgressOverview } from "../services/api";

interface ProjectState {
  projects: Project[];
  designPlans: DesignPlan[];
  workProcesses: WorkProcess[];
  materialChanges: MaterialChange[];
  paymentNodes: PaymentNode[];
  financeOverviews: Record<string, FinanceOverview>;
  progressOverviews: Record<string, ProgressOverview>;

  getProjectById: (id: string) => Project | undefined;
  getDesignPlansByProjectId: (projectId: string) => DesignPlan[];
  getProcessesByProjectId: (projectId: string) => WorkProcess[];
  getMaterialChangesByProjectId: (projectId: string) => MaterialChange[];
  getPaymentsByProjectId: (projectId: string) => PaymentNode[];

  fetchProjects: (params?: { status?: string; level?: string; keyword?: string; sortBy?: string }) => Promise<Project[]>;
  fetchProject: (id: string) => Promise<Project | undefined>;
  fetchProcesses: (projectId: string) => Promise<WorkProcess[]>;
  fetchDesignPlans: (projectId: string) => Promise<DesignPlan[]>;
  fetchMaterialChanges: (projectId: string) => Promise<MaterialChange[]>;
  fetchPayments: (projectId: string) => Promise<PaymentNode[]>;
  fetchFinanceOverview: (projectId: string) => Promise<FinanceOverview | undefined>;
  fetchProgressOverview: (projectId: string) => Promise<ProgressOverview | undefined>;

  createProject: (
    data: Pick<
      Project,
      "name" | "heritageName" | "heritageLevel" | "heritageAddress"
    > &
      Partial<Pick<Project, "heritageAge" | "heritageType" | "coverImage">>
  ) => Promise<Project>;
  submitApplyData: (projectId: string, applyData: ProjectApplyData) => Promise<void>;
  updateProjectBudget: (projectId: string, budget: ProjectBudget) => Promise<void>;
  updateProjectStatus: (projectId: string, status: Project["status"]) => Promise<void>;

  addDesignPlan: (
    projectId: string,
    data: Omit<DesignPlan, "id" | "projectId" | "submittedAt" | "approved">
  ) => Promise<void>;
  approveDesignPlan: (planId: string, approverId: string) => Promise<void>;

  addDailyReport: (
    processId: string,
    report: Omit<DailyReport, "id" | "processId" | "createdAt">
  ) => Promise<void>;
  startProcess: (processId: string) => Promise<void>;
  completeProcess: (processId: string) => Promise<void>;

  submitAcceptance: (
    processId: string,
    acceptance: Omit<
      AcceptanceRecord,
      "id" | "processId" | "projectId" | "inspectedAt" | "result"
    > & {
      result: AcceptanceRecord["result"];
      rectificationNotice?: RectificationNotice;
    }
  ) => Promise<void>;
  rectifyProcess: (
    rectificationId: string,
    planFile?: FileData,
    rectifiedAt?: string
  ) => Promise<void>;

  submitMaterialChange: (
    data: Omit<
      MaterialChange,
      "id" | "priceDifference" | "differenceRate" | "requiresApproval" | "submittedAt" | "status"
    > & { priceDifference: number; differenceRate: number; requiresApproval: boolean }
  ) => Promise<void>;
  reviewMaterialChange: (
    changeId: string,
    approved: boolean,
    reviewerId: string,
    rejectReason?: string
  ) => Promise<void>;

  createPaymentNode: (
    projectId: string,
    processId: string,
    processName: string,
    amount: number
  ) => Promise<void>;
  confirmPayment: (paymentId: string, confirmerId: string) => Promise<void>;
  markPaymentPaid: (paymentId: string, voucher?: FileData) => Promise<void>;

  updateBudgetUsed: (projectId: string, amount: number) => void;

  pushWarning: (
    projectId: string,
    data: { processIds?: string[]; message?: string }
  ) => Promise<void>;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: [],
      designPlans: [],
      workProcesses: [],
      materialChanges: [],
      paymentNodes: [],
      financeOverviews: {},
      progressOverviews: {},

      getProjectById: (id) => {
        const found = get().projects.find((p) => p.id === id);
        return found;
      },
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

      fetchProjects: async (params) => {
        const projects = await api.projects.list(params);
        set({ projects });
        return projects;
      },

      fetchProject: async (id) => {
        try {
          const project = await api.projects.get(id);
          set((s) => ({
            projects: s.projects.some((p) => p.id === id)
              ? s.projects.map((p) => (p.id === id ? project : p))
              : [...s.projects, project],
          }));
          return project;
        } catch {
          return undefined;
        }
      },

      fetchProcesses: async (projectId) => {
        const processes = await api.processes.list(projectId);
        set((s) => ({
          workProcesses: [
            ...s.workProcesses.filter((w) => w.projectId !== projectId),
            ...processes,
          ],
        }));
        return processes;
      },

      fetchDesignPlans: async (projectId) => {
        const plans = await api.design.list(projectId);
        set((s) => ({
          designPlans: [
            ...s.designPlans.filter((d) => d.projectId !== projectId),
            ...plans,
          ],
        }));
        return plans;
      },

      fetchMaterialChanges: async (projectId) => {
        const changes = await api.material.list(projectId);
        set((s) => ({
          materialChanges: [
            ...s.materialChanges.filter((m) => m.projectId !== projectId),
            ...changes,
          ],
        }));
        return changes;
      },

      fetchPayments: async (projectId) => {
        const payments = await api.payment.list(projectId);
        set((s) => ({
          paymentNodes: [
            ...s.paymentNodes.filter((p) => p.projectId !== projectId),
            ...payments,
          ],
        }));
        return payments;
      },

      fetchFinanceOverview: async (projectId) => {
        try {
          const overview = await api.payment.financeOverview(projectId);
          set((s) => ({
            financeOverviews: { ...s.financeOverviews, [projectId]: overview },
          }));
          return overview;
        } catch {
          return undefined;
        }
      },

      fetchProgressOverview: async (projectId) => {
        try {
          const overview = await api.progress.overview(projectId);
          set((s) => ({
            progressOverviews: { ...s.progressOverviews, [projectId]: overview },
          }));
          return overview;
        } catch {
          return undefined;
        }
      },

      createProject: async (data) => {
        const project = await api.projects.create(data);
        set((s) => ({ projects: [...s.projects, project] }));
        return project;
      },

      submitApplyData: async (projectId, applyData) => {
        const updated = await api.projects.apply(projectId, {
          apply_reason: applyData.reason,
          survey_report_json: applyData.surveyReport,
          reason: applyData.reason,
          ...applyData,
        });
        set((s) => ({
          projects: s.projects.map((p) => (p.id === projectId ? updated : p)),
        }));
      },

      updateProjectBudget: async (projectId, budget) => {
        const updated = await api.projects.saveBudget(projectId, {
          estimated_budget: budget.estimatedBudget,
          estimated_days: budget.estimatedDays,
          budget_breakdown_json: budget.breakdown,
        });
        set((s) => ({
          projects: s.projects.map((p) => (p.id === projectId ? updated : p)),
        }));
      },

      updateProjectStatus: async (projectId, status) => {
        const updated = await api.projects.updateStatus(projectId, status);
        set((s) => ({
          projects: s.projects.map((p) => (p.id === projectId ? updated : p)),
        }));
      },

      addDesignPlan: async (projectId, data) => {
        const plan = await api.design.create(projectId, data);
        set((s) => ({ designPlans: [...s.designPlans, plan] }));
      },

      approveDesignPlan: async (planId) => {
        const result = await api.design.approve(planId);
        set((s) => ({
          designPlans: s.designPlans.map((d) =>
            d.id === planId
              ? { ...d, approved: result.approved, approvedAt: result.approvedAt }
              : d
          ),
        }));
      },

      addDailyReport: async (processId, report) => {
        const result = await api.daily.create(processId, report);
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (w.id !== processId) return w;
            const newReports = [result, ...(w.dailyReports || [])];
            return {
              ...w,
              progress: result.cumulativeProgress ?? w.progress,
              dailyReports: newReports,
            };
          }),
        }));
      },

      startProcess: async (processId) => {
        const updated = await api.processes.start(processId);
        set((s) => ({
          workProcesses: s.workProcesses.map((w) =>
            w.id === processId ? { ...w, ...updated, dailyReports: w.dailyReports } : w
          ),
        }));
      },

      completeProcess: async (processId) => {
        const result = await api.processes.complete(processId);
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (w.id === processId) {
              return { ...w, ...result, dailyReports: w.dailyReports };
            }
            if (result.unlockedIds?.includes(w.id)) {
              return { ...w, status: "pending" as const };
            }
            return w;
          }),
        }));
      },

      submitAcceptance: async (processId, acceptance) => {
        const result = await api.acceptance.create(processId, acceptance);
        set((s) => {
          const process = s.workProcesses.find((w) => w.id === processId);
          const projectId = process?.projectId;
          const newWorkProcesses = s.workProcesses.map((w) => {
            if (w.id !== processId) return w;
            const locked = acceptance.result === "unqualified";
            return {
              ...w,
              acceptance: result,
              status: locked ? "locked" : w.status,
            };
          });
          const newProjects = s.projects.map((p) => {
            if (projectId && p.id !== projectId) return p;
            if (result.updatedBudget) {
              return { ...p, budget: result.updatedBudget };
            }
            return p;
          });
          const newPayments = result.paymentNode
            ? [...s.paymentNodes, result.paymentNode]
            : s.paymentNodes;
          return {
            workProcesses: newWorkProcesses,
            projects: newProjects,
            paymentNodes: newPayments,
          };
        });
      },

      rectifyProcess: async (rectificationId, planFile) => {
        await api.acceptance.rectify(rectificationId, {
          rectificationPlan: planFile,
        });
        set((s) => ({
          workProcesses: s.workProcesses.map((w) => {
            if (
              !w.acceptance?.rectificationNotice ||
              w.acceptance.rectificationNotice.id !== rectificationId
            )
              return w;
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
        }));
      },

      submitMaterialChange: async (data) => {
        const change = await api.material.create(data.projectId, {
          originalMaterial: data.originalMaterial,
          newMaterial: data.newMaterial,
          originalPrice: data.originalPrice,
          newPrice: data.newPrice,
          quantity: data.quantity,
          reason: data.reason,
        });
        set((s) => ({ materialChanges: [...s.materialChanges, change] }));
      },

      reviewMaterialChange: async (changeId, approved, _reviewerId, rejectReason) => {
        const updated = await api.material.review(changeId, {
          approved,
          rejectReason,
        });
        set((s) => ({
          materialChanges: s.materialChanges.map((m) =>
            m.id === changeId ? updated : m
          ),
        }));
      },

      createPaymentNode: async (projectId) => {
        await api.payment.generate(projectId);
        const payments = await api.payment.list(projectId);
        set((s) => ({
          paymentNodes: [
            ...s.paymentNodes.filter((p) => p.projectId !== projectId),
            ...payments,
          ],
        }));
      },

      confirmPayment: async (paymentId) => {
        const updated = await api.payment.confirm(paymentId);
        set((s) => ({
          paymentNodes: s.paymentNodes.map((p) =>
            p.id === paymentId ? updated : p
          ),
        }));
      },

      markPaymentPaid: async (paymentId, voucher) => {
        const updated = await api.payment.markPaid(paymentId, {
          voucher_file_id: voucher?.id,
        });
        set((s) => {
          const payment = s.paymentNodes.find((p) => p.id === paymentId);
          if (!payment) return s;
          return {
            paymentNodes: s.paymentNodes.map((p) =>
              p.id === paymentId ? { ...updated, voucher } : p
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
        });
      },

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

      pushWarning: async (projectId, data) => {
        await api.progress.pushWarning(projectId, data);
      },
    }),
    {
      name: "heritage-project-storage",
      partialize: (state) => ({
        projects: state.projects,
        designPlans: state.designPlans,
        workProcesses: state.workProcesses,
        materialChanges: state.materialChanges,
        paymentNodes: state.paymentNodes,
      }),
    }
  )
);
