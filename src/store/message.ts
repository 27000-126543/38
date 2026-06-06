import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Message, ApprovalTask, MessageType } from "../types";
import { mockMessages, mockApprovals } from "../mock/data";
import { generateId } from "../utils";

interface MessageState {
  messages: Message[];
  approvals: ApprovalTask[];
  pushMessage: (
    data: Omit<Message, "id" | "read" | "createdAt"> & {
      createdAt?: string;
    }
  ) => void;
  markMessageRead: (id: string) => void;
  markAllRead: (userId: string) => void;
  unreadCount: (userId: string) => number;
  getMessagesByUser: (userId: string) => Message[];

  addApproval: (data: Omit<ApprovalTask, "id" | "status" | "escalationLevel">) => void;
  resolveApproval: (taskId: string, approved: boolean) => void;
  escalateOverdue: () => ApprovalTask[];
  getApprovalsByApprover: (approverId: string) => ApprovalTask[];
  pendingApprovalsCount: (approverId: string) => number;
}

export const useMessageStore = create<MessageState>()(
  persist(
    (set, get) => ({
      messages: mockMessages,
      approvals: mockApprovals,

      pushMessage: (data) => {
        const msg: Message = {
          id: generateId("m"),
          read: false,
          createdAt: data.createdAt || new Date().toISOString(),
          ...data,
        } as Message;
        set((s) => ({ messages: [msg, ...s.messages] }));
      },

      markMessageRead: (id) =>
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === id ? { ...m, read: true } : m
          ),
        })),

      markAllRead: (userId) =>
        set((s) => ({
          messages: s.messages.map((m) =>
            m.toUserId === userId ? { ...m, read: true } : m
          ),
        })),

      unreadCount: (userId) =>
        get().messages.filter((m) => m.toUserId === userId && !m.read).length,

      getMessagesByUser: (userId) =>
        get()
          .messages.filter((m) => m.toUserId === userId)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          ),

      addApproval: (data) => {
        const task: ApprovalTask = {
          id: generateId("a"),
          status: "pending",
          escalationLevel: 0,
          ...data,
        };
        set((s) => ({ approvals: [task, ...s.approvals] }));
      },

      resolveApproval: (taskId, approved) =>
        set((s) => ({
          approvals: s.approvals.map((a) =>
            a.id === taskId
              ? { ...a, status: approved ? "approved" : "rejected" }
              : a
          ),
        })),

      escalateOverdue: () => {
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
    }),
    {
      name: "heritage-message-storage",
      partialize: (state) => ({
        messages: state.messages,
        approvals: state.approvals,
      }),
    }
  )
);

export type { MessageType };
