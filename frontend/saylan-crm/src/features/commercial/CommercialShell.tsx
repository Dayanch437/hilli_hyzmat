import React from "react";
import { router } from "expo-router";
import {
  BarChart3,
  Briefcase,
  ClipboardCheck,
  Database,
  Home,
  Tag,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useCommercialDashboardQuery } from "@/hooks/useCommercialQueries";
import { usePurchaseApprovalsQuery } from "@/hooks/useBossQueries";
import { useAuthStore } from "@/store/authStore";

export type CommercialNavKey =
  | "dashboard"
  | "sellers"
  | "logo-tiger-operator"
  | "sales-pricing"
  | "customers"
  | "purchase-orders"
  | "reports"
  | "settings"
  | "profile";

const COMMERCIAL_ROUTES: Record<CommercialNavKey, string> = {
  dashboard: "/commercial/dashboard",
  sellers: "/commercial/sellers",
  "logo-tiger-operator": "/commercial/logo-tiger-operator",
  "sales-pricing": "/commercial/sales-pricing",
  customers: "/commercial/customers",
  "purchase-orders": "/commercial/purchase-orders",
  reports: "/commercial/reports",
  settings: "/commercial/settings",
  profile: "/commercial/profile",
};

const COMMERCIAL_TITLES: Record<CommercialNavKey, string> = {
  dashboard: "Kommersiýa Paneli",
  sellers: "Satyjylar & Meýilnama",
  "logo-tiger-operator": "Logo Tiger Operatory",
  "sales-pricing": "Satuwlar & Bahalar",
  customers: "Müşderiler & CRM",
  "purchase-orders": "Satyn alyş buýruklary",
  reports: "Kommersiýa Hasabaty",
  settings: "Sazlamalar",
  profile: "Şahsy Profil",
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
  const { data: dashboard } = useCommercialDashboardQuery();
  const { data: purchaseOrders } = usePurchaseApprovalsQuery("commercial");

  const resolvedBadgeCount =
    salesPricingBadgeCount ?? dashboard?.kpi.pendingApprovalsCount ?? 0;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "sellers",
      label: "Satyjylar",
      icon: (color) => <Users size={18} color={color} />,
    },
    {
      key: "logo-tiger-operator",
      label: "Logo Tiger",
      icon: (color) => <Database size={18} color={color} />,
    },
    {
      key: "sales-pricing",
      label: "Bahalar",
      icon: (color) => <Tag size={18} color={color} />,
      badgeCount: resolvedBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "customers",
      label: "Müşderiler",
      icon: (color) => <Briefcase size={18} color={color} />,
    },
    {
      key: "purchase-orders",
      label: "Buýruklar",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
      badgeCount: purchaseOrders?.pendingCount,
      badgeVariant: "solid",
    },
    {
      key: "reports",
      label: "Hasabatlar",
      icon: (color) => <BarChart3 size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = COMMERCIAL_ROUTES[key as CommercialNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={COMMERCIAL_TITLES[activeNav]}
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Satyjy, sargyt ýa-da faktura gözle..."
      useProfileDropdown
      profileDisplayName="Aman G."
      profileRoleLabel="Kommersiýa Dir."
      profileFullName="Aman Geldiýew"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde"}
    >
      {children}
    </AppShell>
  );
}
