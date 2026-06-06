import type {
  User,
  Project,
  DesignPlan,
  WorkProcess,
  MaterialChange,
  PaymentNode,
  Message,
  ApprovalTask,
  DailyReport,
  AcceptanceRecord,
  ProjectApplyData,
  ProjectBudget,
  RectificationNotice,
} from "../types";

export interface ApiResponse<T> {
  code: number;
  data: T;
  msg?: string;
  message?: string;
}

export interface FinanceOverview {
  totalBudget: number;
  budgetUsed: number;
  totalPaid: number;
  totalPending: number;
  usageRate: number;
  nodeStats: {
    total: number;
    pending: number;
    confirmed: number;
    paid: number;
  };
}

export interface ApprovalsStats {
  pending: number;
  escalated: number;
  approved: number;
  rejected: number;
}

export interface GeneratePaymentsResult {
  generated: number;
  payments: Array<{ id: string; processId: string; processName: string; amount: number }>;
}

export interface ProgressOverview {
  projectId: string;
  projectName: string;
  status: string;
  overallPlannedProgress: number;
  overallActualProgress: number;
  overallDeviationRate: number;
  warningCount: number;
  processes: Array<{
    id: string;
    name: string;
    isKeyProcess: boolean;
    status: string;
    order: number;
    plannedStart: string;
    plannedEnd: string;
    actualStart?: string;
    actualEnd?: string;
    plannedProgress: number;
    actualProgress: number;
    deviationRate: number;
    warning: boolean;
  }>;
}

export interface ProjectsStats {
  total: number;
  constructing: number;
  totalBudget: number;
  pendingApprovals: number;
}

const BASE_URL = "/api";

function getUserId(): string {
  try {
    return localStorage.getItem("userId") || "";
  } catch {
    return "";
  }
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const userId = getUserId();
  if (userId) {
    headers["X-User-Id"] = userId;
  }

  const url = `${BASE_URL}${path}`;
  const options: RequestInit = {
    method,
    headers,
  };

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);
  const json = (await res.json()) as ApiResponse<T>;

  if (json.code !== 0) {
    throw new Error(json.msg || json.message || `请求失败: ${json.code}`);
  }

  return json.data;
}

export const api = {
  auth: {
    login: (role: User["role"], username?: string, password?: string) =>
      request<{ user: User; token: string }>("POST", "/auth/login", {
        role,
        username,
        password,
      }),
    me: () => request<User>("GET", "/auth/me"),
  },
  users: {
    list: () => request<User[]>("GET", "/users"),
    get: (id: string) => request<User>("GET", `/users/${id}`),
  },
  projects: {
    list: (params?: { status?: string; level?: string; keyword?: string; sortBy?: string }) => {
      const query = new URLSearchParams();
      if (params?.status) query.set("status", params.status);
      if (params?.level) query.set("level", params.level);
      if (params?.keyword) query.set("keyword", params.keyword);
      if (params?.sortBy) query.set("sortBy", params.sortBy);
      const qs = query.toString();
      return request<Project[]>("GET", `/projects${qs ? `?${qs}` : ""}`);
    },
    stats: () => request<ProjectsStats>("GET", "/projects/stats"),
    get: (id: string) => request<Project>("GET", `/projects/${id}`),
    create: (data: Partial<Project>) => request<Project>("POST", "/projects", data),
    update: (id: string, data: Partial<Project>) =>
      request<Project>("PUT", `/projects/${id}`, data),
    updateStatus: (id: string, status: Project["status"]) =>
      request<Project>("PUT", `/projects/${id}/status`, { status }),
    apply: (id: string, data: Partial<ProjectApplyData> & { apply_reason?: string; survey_report_json?: unknown }) =>
      request<Project>("POST", `/projects/${id}/apply`, data),
    saveBudget: (id: string, data: { estimated_budget: number; estimated_days: number; budget_breakdown_json?: ProjectBudget["breakdown"] }) =>
      request<Project>("POST", `/projects/${id}/budget`, data),
  },
  design: {
    list: (projectId: string) =>
      request<DesignPlan[]>("GET", `/projects/${projectId}/design-plans`),
    create: (
      projectId: string,
      data: {
        name?: string;
        document?: unknown;
        drawings?: unknown[];
        structuralChanges?: boolean;
        description?: string;
      }
    ) => request<DesignPlan>("POST", `/projects/${projectId}/design-plans`, data),
    approve: (id: string) =>
      request<{ approved: boolean; approvedAt: string }>("PUT", `/design-plans/${id}/approve`),
  },
  processes: {
    list: (projectId: string) =>
      request<WorkProcess[]>("GET", `/projects/${projectId}/processes`),
    create: (
      projectId: string,
      data:
        | Partial<WorkProcess>
        | Partial<WorkProcess>[]
    ) =>
      request<WorkProcess | WorkProcess[]>(
        "POST",
        `/projects/${projectId}/processes`,
        data
      ),
    start: (id: string) => request<WorkProcess>("PUT", `/processes/${id}/start`),
    complete: (id: string) =>
      request<WorkProcess & { unlockedIds?: string[] }>("PUT", `/processes/${id}/complete`),
    dailyReports: (id: string) =>
      request<DailyReport[]>("GET", `/processes/${id}/daily-reports`),
  },
  daily: {
    create: (
      processId: string,
      data: {
        date?: string;
        progress: number;
        photos?: unknown[];
        remark?: string;
        weather?: string;
        workers?: number;
      }
    ) =>
      request<
        DailyReport & {
          cumulativeProgress: number;
          deviationRate: number;
          warningTriggered: boolean;
        }
      >("POST", `/processes/${processId}/daily-reports`, data),
  },
  progress: {
    overview: (projectId: string) =>
      request<ProgressOverview>("GET", `/projects/${projectId}/progress-overview`),
    pushWarning: (
      projectId: string,
      data: { processIds?: string[]; message?: string }
    ) =>
      request<{ pushedCount: number; messageIds: string[] }>(
        "POST",
        `/projects/${projectId}/push-warning`,
        data
      ),
  },
  acceptance: {
    create: (
      processId: string,
      data: {
        inspectorId?: string;
        standards?: AcceptanceRecord["standards"];
        result?: AcceptanceRecord["result"];
        remark?: string;
        inspectionReport?: unknown;
      }
    ) =>
      request<
        AcceptanceRecord & {
          rectificationNotice?: RectificationNotice;
          paymentNode?: PaymentNode;
          updatedBudget?: ProjectBudget;
        }
      >("POST", `/processes/${processId}/acceptance`, data),
    rectify: (
      id: string,
      data: { rectificationPlan?: unknown }
    ) =>
      request<{
        id: string;
        status: string;
        rectificationPlan?: unknown;
        rectifiedAt: string;
      }>("POST", `/acceptance/${id}/rectify`, data),
    reInspect: (
      id: string,
      data: {
        inspectorId?: string;
        standards?: AcceptanceRecord["standards"];
        result?: AcceptanceRecord["result"];
        remark?: string;
        inspectionReport?: unknown;
      }
    ) =>
      request<{
        acceptanceId: string;
        rectificationId: string;
        result: AcceptanceRecord["result"];
        standards: AcceptanceRecord["standards"];
        inspectedAt: string;
        paymentNode?: PaymentNode;
      }>("POST", `/acceptance/${id}/re-inspect`, data),
  },
  material: {
    list: (projectId: string) =>
      request<MaterialChange[]>("GET", `/projects/${projectId}/material-changes`),
    create: (
      projectId: string,
      data: {
        originalMaterial: string;
        newMaterial: string;
        originalPrice: number;
        newPrice: number;
        quantity: number;
        reason?: string;
      }
    ) =>
      request<MaterialChange>("POST", `/projects/${projectId}/material-changes`, {
        originalMaterial: data.originalMaterial,
        newMaterial: data.newMaterial,
        originalPrice: data.originalPrice,
        newPrice: data.newPrice,
        quantity: data.quantity,
        reason: data.reason,
      }),
    review: (
      id: string,
      data: { approved: boolean; rejectReason?: string }
    ) => request<MaterialChange>("PUT", `/material-changes/${id}/review`, data),
  },
  payment: {
    list: (projectId: string) =>
      request<PaymentNode[]>("GET", `/projects/${projectId}/payments`),
    generate: (projectId: string) =>
      request<GeneratePaymentsResult>(
        "POST",
        `/projects/${projectId}/payments/generate`
      ),
    confirm: (id: string) =>
      request<PaymentNode>("PUT", `/payments/${id}/confirm`),
    markPaid: (id: string, data?: { voucher_file_id?: string }) =>
      request<PaymentNode>("PUT", `/payments/${id}/paid`, data || {}),
    financeOverview: (projectId: string) =>
      request<FinanceOverview>("GET", `/projects/${projectId}/finance-overview`),
  },
  messages: {
    list: (params?: { userId?: string; type?: string; unread?: boolean }) => {
      const query = new URLSearchParams();
      if (params?.userId) query.set("userId", params.userId);
      if (params?.type) query.set("type", params.type);
      if (params?.unread) query.set("unread", "1");
      const qs = query.toString();
      return request<Message[]>("GET", `/messages${qs ? `?${qs}` : ""}`);
    },
    markRead: (id: string) => request<Message>("PUT", `/messages/${id}/read`),
    markAllRead: (userId: string) =>
      request<{ success: boolean }>(
        "PUT",
        `/messages/read-all?userId=${encodeURIComponent(userId)}`
      ),
    unreadCount: (userId: string) =>
      request<{ count: number }>(
        "GET",
        `/messages/unread-count?userId=${encodeURIComponent(userId)}`
      ),
    scanOverdue: () =>
      request<{ escalated: number }>("GET", "/messages/scan-overdue"),
  },
  approvals: {
    list: (params?: { approverId?: string; status?: string }) => {
      const query = new URLSearchParams();
      if (params?.approverId) query.set("approverId", params.approverId);
      if (params?.status) query.set("status", params.status);
      const qs = query.toString();
      return request<ApprovalTask[]>("GET", `/approvals${qs ? `?${qs}` : ""}`);
    },
    stats: (approverId?: string) => {
      const query = new URLSearchParams();
      if (approverId) query.set("approverId", approverId);
      const qs = query.toString();
      return request<ApprovalsStats>(
        "GET",
        `/approvals/stats${qs ? `?${qs}` : ""}`
      );
    },
    review: (id: string, data: { approved: boolean; rejectReason?: string }) =>
      request<ApprovalTask>("PUT", `/approvals/${id}`, data),
  },
  request,
};

export default api;
