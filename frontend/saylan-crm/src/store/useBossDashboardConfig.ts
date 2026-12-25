import { create } from "zustand";

export type BossChartType = "bar" | "line" | "pie";

export interface BossDashboardWidgets {
  salesChart: boolean;
  gpsMap: boolean;
  attendanceTable: boolean;
  directivesBox: boolean;
  profitKpi: boolean;
  hrVacancies: boolean;
}

export interface BossDashboardConfigPayload {
  chartType: BossChartType;
  widgets: BossDashboardWidgets;
}

interface BossDashboardConfigState extends BossDashboardConfigPayload {
  setChartType: (chartType: BossChartType) => void;
  toggleWidget: (key: keyof BossDashboardWidgets) => void;
  setConfig: (config: BossDashboardConfigPayload) => void;
}

export const CHART_TYPE_LABELS: Record<BossChartType, string> = {
  bar: "Sütün (Bar)",
  line: "Çyzyk (Line)",
  pie: "Tegelek (Pie)",
};

export const useBossDashboardConfig = create<BossDashboardConfigState>((set) => ({
  chartType: "bar",
  widgets: {
    salesChart: true,
    gpsMap: true,
    attendanceTable: true,
    directivesBox: true,
    profitKpi: true,
    hrVacancies: false,
  },

  setChartType: (chartType) => set({ chartType }),

  toggleWidget: (key) =>
    set((state) => ({
      widgets: {
        ...state.widgets,
        [key]: !state.widgets[key],
      },
    })),

  setConfig: (config) =>
    set({
      chartType: config.chartType,
      widgets: { ...config.widgets },
    }),
}));
