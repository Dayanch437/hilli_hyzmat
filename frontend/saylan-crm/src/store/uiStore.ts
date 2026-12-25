import { create } from "zustand";

export type ToastType = "success" | "warning" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

interface UiState {
  toasts: ToastItem[];
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  searchQuery: string;
  notifications: NotificationItem[];
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setSearchQuery: (query: string) => void;
  markAllNotificationsRead: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  toasts: [],
  sidebarOpen: false,
  sidebarCollapsed: false,
  searchQuery: "",
  notifications: [
    {
      id: "n-1",
      title: "Täze görkezme ugradyldy",
      body: "Logo Tiger swerka 14:00-a çenli tamamlanmaly.",
      time: "10 min öň",
      unread: true,
    },
    {
      id: "n-2",
      title: "Töleg tassyklandy (#1024)",
      body: "Ugolok Diwan Loft — 8 500 TMT kassa geçirildi.",
      time: "28 min öň",
      unread: true,
    },
    {
      id: "n-3",
      title: "Eltip berme tamamlandy (#1026)",
      body: "Aşhana stoly gurnaldy, foto subutnama ýüklendi.",
      time: "1 sag öň",
      unread: false,
    },
  ],
  showToast: (message, type = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, type }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4000);
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSearchQuery: (query) => set({ searchQuery: query }),
  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, unread: false })),
    })),
}));
