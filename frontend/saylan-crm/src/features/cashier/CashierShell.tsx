import React from "react";
import { router } from "expo-router";
import {
  Award,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  LayoutGrid,
  Receipt,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useCashierDashboardQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";

export type CashierNavKey =
  | "dashboard"
  | "pending-payments"
  | "tiger-sync"
  | "z-report"
  | "checklist"
  | "bonuses"
  | "settings"
  | "profile";

const CASHIER_ROUTES: Record<CashierNavKey, string> = {
  dashboard: "/cashier/dashboard",
  "pending-payments": "/cashier/pending-payments",
  "tiger-sync": "/cashier/tiger-sync",
  "z-report": "/cashier/z-report",
  checklist: "/cashier/checklist",
  bonuses: "/cashier/bonuses",
  settings: "/cashier/settings",
  profile: "/cashier/profile",
};

interface CashierShellProps {
  activeNav: CashierNavKey;
  panelTitle?: string;
  panelSubtitle?: string;
  activeNavStyle?: "solid" | "soft";
  children: React.ReactNode;
}

export function CashierShell({
  activeNav,
  panelTitle = "",
  panelSubtitle,
  activeNavStyle = "solid",
  children,
}: CashierShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useCashierDashboardQuery();

  const pendingCount = dashboard?.kpi.pending_count ?? 4;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Kassir)",
      icon: (color) => <LayoutGrid size={18} color={color} />,
    },
    {
      key: "pending-payments",
      label: "Garaşylýan tölegler",
      icon: (color) => <Receipt size={18} color={color} />,
      badgeCount: pendingCount,
      badgeVariant: "solid",
    },
    {
      key: "tiger-sync",
      label: "Logo Tiger Swerka",
      icon: (color) => <Database size={18} color={color} />,
    },
    {
      key: "z-report",
      label: "Kassa & Z-Atçot",
      icon: (color) => <FileSpreadsheet size={18} color={color} />,
    },
    {
      key: "checklist",
      label: "Kassa Check-list",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
    {
      key: "bonuses",
      label: "Meniň bonuslarym",
      icon: (color) => <Award size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = CASHIER_ROUTES[key as CashierNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={panelTitle}
      panelSubtitle={panelSubtitle}
      hasSettingsView
      hasProfileView
      useProfileDropdown
      profileFullName="Aýna Meredowa"
      activeNavStyle={activeNavStyle}
      statusPillText={user?.statusText || "Işde (08:50-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
