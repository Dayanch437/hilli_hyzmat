import React from "react";
import { router } from "expo-router";
import {
  CreditCard,
  Database,
  FileBarChart2,
  Home,
  Receipt,
  Users,
  Wallet,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useAccountantDashboardQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";

export type AccountantNavKey =
  | "dashboard"
  | "accounts"
  | "sales-revenue"
  | "expenses"
  | "payroll"
  | "tiger-sync"
  | "reports-tax"
  | "settings"
  | "profile";

const ACCOUNTANT_ROUTES: Record<AccountantNavKey, string> = {
  dashboard: "/accountant/dashboard",
  accounts: "/accountant/accounts",
  "sales-revenue": "/accountant/sales-revenue",
  expenses: "/accountant/expenses",
  payroll: "/accountant/payroll",
  "tiger-sync": "/accountant/tiger-sync",
  "reports-tax": "/accountant/reports-tax",
  settings: "/accountant/settings",
  profile: "/accountant/profile",
};

interface AccountantShellProps {
  activeNav: AccountantNavKey;
  panelTitle?: string;
  panelSubtitle?: string;
  activeNavStyle?: "solid" | "soft";
  children: React.ReactNode;
}

export function AccountantShell({
  activeNav,
  panelTitle = "",
  panelSubtitle,
  activeNavStyle = "solid",
  children,
}: AccountantShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useAccountantDashboardQuery();

  const tigerBadgeCount = dashboard?.kpi.tiger_badge_count ?? 0;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Buhgalter)",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "accounts",
      label: "Maliýe & Hasaplar",
      icon: (color) => <Wallet size={18} color={color} />,
    },
    {
      key: "sales-revenue",
      label: "Satuwlar & Gelir",
      icon: (color) => <Receipt size={18} color={color} />,
    },
    {
      key: "expenses",
      label: "Çykdajylar & Tölegler",
      icon: (color) => <CreditCard size={18} color={color} />,
    },
    {
      key: "payroll",
      label: "Aýlyk & Bonuslar",
      icon: (color) => <Users size={18} color={color} />,
    },
    {
      key: "tiger-sync",
      label: "Logo Tiger Swerka",
      icon: (color) => <Database size={18} color={color} />,
      badgeCount: tigerBadgeCount,
      badgeVariant: tigerBadgeCount > 0 ? "solid" : "neutral",
      showZeroBadge: true,
    },
    {
      key: "reports-tax",
      label: "Hasabatlar & Salgyt",
      icon: (color) => <FileBarChart2 size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = ACCOUNTANT_ROUTES[key as AccountantNavKey];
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
      showSearch
      searchPlaceholder="Maliýe, sargyt, kontragent boýunça gözleg..."
      useProfileDropdown
      profileDisplayName="Aýjemal G."
      profileRoleLabel="Buhgalter"
      profileFullName="Aýjemal Gurbanowa"
      activeNavStyle={activeNavStyle}
      statusPillText={user?.statusText || "Işde (09:00-dan bäri)"}
    >
      {children}
    </AppShell>
  );
}
