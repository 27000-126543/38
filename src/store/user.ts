import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, UserRole } from "../types";
import { api } from "../services/api";

interface UserState {
  currentUser: User | null;
  users: User[];
  selectedRole: UserRole | null;
  token: string | null;
  login: (role: UserRole) => Promise<void>;
  logout: () => void;
  setSelectedRole: (role: UserRole | null) => void;
  getUserById: (id: string) => User | undefined;
  fetchUsers: () => Promise<void>;
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      users: [],
      selectedRole: null,
      token: null,
      login: async (role) => {
        const result = await api.auth.login(role, role, "123456");
        localStorage.setItem("token", result.token);
        localStorage.setItem("userId", result.user.id);
        set({ currentUser: result.user, token: result.token, selectedRole: role });
      },
      logout: () => {
        localStorage.removeItem("token");
        localStorage.removeItem("userId");
        set({ currentUser: null, token: null, selectedRole: null });
      },
      setSelectedRole: (role) => set({ selectedRole: role }),
      getUserById: (id) => {
        const found = get().users.find((u) => u.id === id);
        if (found) return found;
        if (get().currentUser?.id === id) return get().currentUser;
        return undefined;
      },
      fetchUsers: async () => {
        const users = await api.users.list();
        set({ users });
      },
    }),
    {
      name: "heritage-user-storage",
      partialize: (state) => ({
        currentUser: state.currentUser,
        selectedRole: state.selectedRole,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) {
          localStorage.setItem("token", state.token);
        }
        if (state?.currentUser?.id) {
          localStorage.setItem("userId", state.currentUser.id);
        }
      },
    }
  )
);
