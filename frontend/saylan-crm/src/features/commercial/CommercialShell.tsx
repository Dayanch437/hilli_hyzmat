import React from "react";
import { router } from "expo-router";
import {
  BarChart3,
  Briefcase,
  Database,
  Home,
  Tag,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useCommercialDashboardQuery } from "@/hooks/useCommercialQueries";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

export type CommercialNavKey =
  | "dashboard"
  | "sellers"
  | "logo-tiger-operator"
  | "sales-pricing"
  | "customers"
  | "reports"
  | "settings"
  | "profile";

const IMPLEMENTED_ROUTES: Partial<Record<CommercialNavKey, string>> = {
  dashboard: "/commercial/dashboard",
  sellers: "/commercial/sellers",
  "logo-tiger-operator": "/commercial/logo-tiger-operator",
  "sales-pricing": "/commercial/sales-pricing",
  customers: "/commercial/customers",
  reports: "/commercial/reports",
  settings: "/commercial/settings",
  profile: "/commercial/profile",
};

interface CommercialShellProps {
  activeNav: CommercialNavKey;
  salesPricingBadgeCount?: number;
  children: React.ReactNode;
}

export function CommercialShell({
  activeNav,
  salesPricingBadgeCount,
  children,
}: CommercialShellProps) {
  const user = useAuthStore((s) => s.user);
  const showToast = useUiStore((s) => s.showToast);
  const { data: dashboard } = useCommercialDashboardQuery();

  const resolvedBadgeCount =
    salesPricingBadgeCount ?? dashboard?.kpi.pendingApprovalsCount ?? 3;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Kommersiýa)",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "sellers",
      label: "Satyjylar & Meýilnama",
      icon: (color) => <Users size={18} color={color} />,
    },
    {
      key: "logo-tiger-operator",
      label: "Logo Tiger Operatory",
      icon: (color) => <Database size={18} color={color} />,
    },
    {
      key: "sales-pricing",
      label: "Satuwlar & Bahalar",
      icon: (color) => <Tag size={18} color={color} />,
      badgeCount: resolvedBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "customers",
      label: "Müşderiler & CRM",
      icon: (color) => <Briefcase size={18} color={color} />,
    },
    {
      key: "reports",
      label: "Kommersiýa Hasabaty",
      icon: (color) => <BarChart3 size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const navKey = key as CommercialNavKey;
    if (navKey === activeNav) return;
    const target = IMPLEMENTED_ROUTES[navKey];
    if (target) {
      router.push(target as never);
      return;
    }
    showToast("Bu bölüm indiki tapgyrda goşular", "info");
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle=""
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Satyjy, sargyt, faktura ýa-da Logo Tiger boýunça gözleg..."
      useProfileDropdown
      profileDisplayName="Aman G."
      profileRoleLabel="Kommersiýa Dir."
      profileFullName="Aman Geldiýew"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde (08:40-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
