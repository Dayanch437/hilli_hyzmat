import React from "react";
import { router } from "expo-router";
import {
  ClipboardCheck,
  FileSpreadsheet,
  Globe,
  Package,
  ReceiptText,
  Truck,
  UserCheck,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useLogisticsDashboardQuery } from "@/hooks/useLogisticsQueries";
import { useAuthStore } from "@/store/authStore";

export type LogisticsNavKey =
  | "dashboard"
  | "dispatch"
  | "orders"
  | "invoices"
  | "reconciliation"
  | "valuation"
  | "customs"
  | "settings"
  | "profile";

const LOGISTICS_ROUTES: Record<LogisticsNavKey, string> = {
  dashboard: "/logistics/dashboard",
  dispatch: "/logistics/dispatch",
  orders: "/logistics/orders",
  invoices: "/logistics/invoices",
  reconciliation: "/logistics/reconciliation",
  valuation: "/logistics/valuation",
  customs: "/logistics/customs",
  settings: "/logistics/settings",
  profile: "/logistics/profile",
};

const LOGISTICS_TITLES: Record<LogisticsNavKey, string> = {
  dashboard: "Logistika Paneli",
  dispatch: "Şäheriçi Dostawka",
  orders: "Daşary ýurt sargytlary",
  invoices: "Invoice & Packing List",
  reconciliation: "Ýük Swerkasy",
  valuation: "Başlyga Bahalandyrma",
  customs: "Gümrük & Çykdajylar",
  settings: "Sazlamalar",
  profile: "Şahsy Profil",
};

interface LogisticsShellProps {
  activeNav: LogisticsNavKey;
  invoicesBadgeCount?: number;
  children: React.ReactNode;
}

export function LogisticsShell({
  activeNav,
  invoicesBadgeCount,
  children,
}: LogisticsShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useLogisticsDashboardQuery();

  const resolvedBadgeCount =
    invoicesBadgeCount ?? dashboard?.kpi.pendingInvoicesBadgeCount;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy",
      icon: (color) => <Globe size={18} color={color} />,
    },
    {
      key: "dispatch",
      label: "Dostawka",
      icon: (color) => <Truck size={18} color={color} />,
    },
    {
      key: "orders",
      label: "Sargytlar",
      icon: (color) => <Package size={18} color={color} />,
    },
    {
      key: "invoices",
      label: "Inwoýslar",
      icon: (color) => <FileSpreadsheet size={18} color={color} />,
      badgeCount: resolvedBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "reconciliation",
      label: "Swerka",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
    {
      key: "valuation",
      label: "Bahalandyrma",
      icon: (color) => <UserCheck size={18} color={color} />,
    },
    {
      key: "customs",
      label: "Gümrük",
      icon: (color) => <ReceiptText size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = LOGISTICS_ROUTES[key as LogisticsNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={LOGISTICS_TITLES[activeNav]}
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Invoice #, konteýner ýa-da haryt gözle..."
      useProfileDropdown
      activeNavStyle="solid"
      statusPillText={user?.statusText}
    >
      {children}
    </AppShell>
  );
}
