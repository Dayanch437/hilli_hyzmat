import { Platform } from "react-native";
import { create } from "zustand";
import { apiClient } from "@/lib/api";

export type ToastType = "success" | "warning" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export type NotificationKind = "chat" | "task" | "order" | "approval" | string;

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  kind?: NotificationKind;
  target?: string;
  createdAt?: string;
}

export function playNotificationBeep(): void {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  } catch {
    // Ignore autoplay restrictions
  }
}

interface UiState {
  toasts: ToastItem[];
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  searchQuery: string;
  notifications: NotificationItem[];
  requestedChatChannelId: string | null;
  /** Live connection is open: timers slow down or stop. */
  wsConnected: boolean;
  setWsConnected: (connected: boolean) => void;
  showToast: (message: string, type?: ToastType) => void;
  dismissToast: (id: string) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setSearchQuery: (query: string) => void;
  setNotifications: (items: NotificationItem[]) => void;
  prependNotification: (item: NotificationItem) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  requestOpenChatChannel: (channelId: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  toasts: [],
  sidebarOpen: false,
  sidebarCollapsed: false,
  searchQuery: "",
  notifications: [],
  requestedChatChannelId: null,
  wsConnected: false,
  setWsConnected: (connected) => set({ wsConnected: connected }),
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
  setNotifications: (items) => set({ notifications: items }),
  prependNotification: (item) =>
    // One chat keeps one notification: a newer message replaces it and moves it to the top
    set((state) => ({
      notifications: [
        item,
        ...state.notifications.filter((n) => n.id !== item.id),
      ].slice(0, 50),
    })),
  markNotificationRead: (id) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n
      ),
    }));
    apiClient.post(`/notifications/${encodeURIComponent(id)}/read`).catch(() => {});
  },
  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, unread: false })),
    }));
    apiClient.post("/notifications/read-all").catch(() => {});
  },
  requestOpenChatChannel: (channelId) => set({ requestedChatChannelId: channelId }),
}));
