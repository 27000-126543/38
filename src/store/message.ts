import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Message, ApprovalTask, MessageType } from "../types";
import { api, type ApprovalsStats } from "../services/api";

interface MessageState {
  messages: Message[];
  approvals: ApprovalTask[];
  approvalStats: Record<string, ApprovalsStats>;
  unreadCounts: Record<string, number>;

  pushMessage: (
    data: Omit<Message, "id" | "read" | "createdAt"> & {
      createdAt?: string;
    }
  ) => void;
  markMessageRead: (id: string) => Promise<void>;
  markAllRead: (userId: string) => Promise<void>;
  unreadCount: (userId: string) => number;
  getMessagesByUser: (userId: string) => Message[];

  addApproval: (data: Omit<ApprovalTask, "id" | "status" | "escalationLevel">) => void;
  resolveApproval: (taskId: string, approved: boolean, rejectReason?: string) => Promise<void>;
  escalateOverdue: () => Promise<ApprovalTask[]>;
  getApprovalsByApprover: (approverId: string) => ApprovalTask[];
  pendingApprovalsCount: (approverId: string) => number;

  fetchMessages: (params?: { userId?: string; type?: string; unread?: boolean }) => Promise<Message[]>;
  fetchApprovals: (approverId?: string, params?: { status?: string }) => Promise<ApprovalTask[]>;
  fetchApprovalStats: (approverId?: string) => Promise<ApprovalsStats | undefined>;
  fetchUnreadCount: (userId: string) => Promise<number>;
  scanOverdue: () => Promise<{ escalated: number }>;
}

export const useMessageStore = create<MessageState>()(
  persist(
    (set, get) => ({
      messages: [],
      approvals: [],
      approvalStats: {},
      unreadCounts: {},

      pushMessage: (data) => {
        const msg: Message = {
          id: `m-${Date.now()}`,
          read: false,
          createdAt: data.createdAt || new Date().toISOString(),
          ...data,
        } as Message;
        set((s) => ({ messages: [msg, ...s.messages] }));
      },

      markMessageRead: async (id) => {
        try {
          const updated = await api.messages.markRead(id);
          set((s) => ({
            messages: s.messages.map((m) =>
              m.id === id ? { ...m, ...updated, read: true } : m
            ),
          }));
        } catch {
          set((s) => ({
            messages: s.messages.map((m) =>
              m.id === id ? { ...m, read: true } : m
            ),
          }));
        }
      },

      markAllRead: async (userId) => {
        try {
          await api.messages.markAllRead(userId);
        } catch {
          // 忽略 API 错误，继续本地更新
        }
        set((s) => ({
          messages: s.messages.map((m) =>
            m.toUserId === userId ? { ...m, read: true } : m
          ),
          unreadCounts: { ...s.unreadCounts, [userId]: 0 },
        }));
      },

      unreadCount: (userId) => {
        const cached = get().unreadCounts[userId];
        if (cached !== undefined) return cached;
        return get().messages.filter((m) => m.toUserId === userId && !m.read).length;
      },

      getMessagesByUser: (userId) =>
        get()
          .messages.filter((m) => m.toUserId === userId)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          ),

      addApproval: (data) => {
        const task: ApprovalTask = {
          id: `a-${Date.now()}`,
          status: "pending",
          escalationLevel: 0,
          ...data,
        };
        set((s) => ({ approvals: [task, ...s.approvals] }));
      },

      resolveApproval: async (taskId, approved, rejectReason) => {
        const updated = await api.approvals.review(taskId, { approved, rejectReason });
        set((s) => ({
          approvals: s.approvals.map((a) =>
            a.id === taskId ? { ...a, ...updated, status: approved ? "approved" : "rejected" } : a
          ),
        }));
      },

      escalateOverdue: async () => {
        try {
          await api.messages.scanOverdue();
          const now = Date.now();
          const overdue = get().approvals.filter(
            (a) =>
              a.status === "pending" && new Date(a.deadline).getTime() < now
          );
          const escalated = overdue.map((a) => ({
            ...a,
            status: "escalated" as const,
            escalationLevel: a.escalationLevel + 1,
          }));
          set((s) => ({
            approvals: s.approvals.map((a) => {
              const found = escalated.find((e) => e.id === a.id);
              return found || a;
            }),
          }));
          return escalated;
        } catch {
          return [];
        }
      },

      getApprovalsByApprover: (approverId) =>
        get()
          .approvals.filter((a) => a.approverId === approverId)
          .sort(
            (a, b) =>
              new Date(b.submittedAt).getTime() -
              new Date(a.submittedAt).getTime()
          ),

      pendingApprovalsCount: (approverId) =>
        get().approvals.filter(
          (a) => a.approverId === approverId && a.status === "pending"
        ).length,

      fetchMessages: async (params) => {
        const messages = await api.messages.list(params);
        if (params?.userId) {
          set((s) => ({
            messages: [
              ...s.messages.filter((m) => m.toUserId !== params.userId),
              ...messages,
            ],
          }));
        } else {
          set({ messages });
        }
        return messages;
      },

      fetchApprovals: async (approverId, params) => {
        const approvals = await api.approvals.list({ approverId, status: params?.status });
        if (approverId) {
          set((s) => ({
            approvals: [
              ...s.approvals.filter((a) => a.approverId !== approverId),
              ...approvals,
            ],
          }));
        } else {
          set({ approvals });
        }
        return approvals;
      },

      fetchApprovalStats: async (approverId) => {
        try {
          const stats = await api.approvals.stats(approverId);
          const key = approverId || "all";
          set((s) => ({
            approvalStats: { ...s.approvalStats, [key]: stats },
          }));
          return stats;
        } catch {
          return undefined;
        }
      },

      fetchUnreadCount: async (userId) => {
        try {
          const result = await api.messages.unreadCount(userId);
          set((s) => ({
            unreadCounts: { ...s.unreadCounts, [userId]: result.count },
          }));
          return result.count;
        } catch {
          return get().unreadCounts[userId] || 0;
        }
      },

      scanOverdue: async () => {
        try {
          const result = await api.messages.scanOverdue();
          return result;
        } catch {
          return { escalated: 0 };
        }
      },
    }),
    {
      name: "heritage-message-storage",
      partialize: (state) => ({
        messages: state.messages,
        approvals: state.approvals,
        unreadCounts: state.unreadCounts,
      }),
    }
  )
);

export type { MessageType };
