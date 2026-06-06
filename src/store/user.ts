import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, UserRole } from "../types";
import { mockUsers } from "../mock/data";

interface UserState {
  currentUser: User | null;
  users: User[];
  selectedRole: UserRole | null;
  login: (role: UserRole) => void;
  logout: () => void;
  setSelectedRole: (role: UserRole | null) => void;
  getUserById: (id: string) => User | undefined;
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      users: mockUsers,
      selectedRole: null,
      login: (role) => {
        const user = get().users.find((u) => u.role === role);
        if (user) set({ currentUser: user, selectedRole: role });
      },
      logout: () => set({ currentUser: null, selectedRole: null }),
      setSelectedRole: (role) => set({ selectedRole: role }),
      getUserById: (id) => get().users.find((u) => u.id === id),
    }),
    {
      name: "heritage-user-storage",
      partialize: (state) => ({
        currentUser: state.currentUser,
        selectedRole: state.selectedRole,
      }),
    }
  )
);
