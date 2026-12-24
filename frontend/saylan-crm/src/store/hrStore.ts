import { create } from "zustand";

export type HrDashboardTab = "all" | "present" | "late" | "leave";

interface HrFilterState {
  dashboardTab: HrDashboardTab;
  dashboardSearch: string;
  setDashboardTab: (tab: HrDashboardTab) => void;
  setDashboardSearch: (search: string) => void;
  resetDashboardFilters: () => void;
}

export const useHrStore = create<HrFilterState>((set) => ({
  dashboardTab: "all",
  dashboardSearch: "",
  setDashboardTab: (dashboardTab) => set({ dashboardTab }),
  setDashboardSearch: (dashboardSearch) => set({ dashboardSearch }),
  resetDashboardFilters: () => set({ dashboardTab: "all", dashboardSearch: "" }),
}));
