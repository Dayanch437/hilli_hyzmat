import React from "react";
import { router } from "expo-router";
import {
  ClipboardCheck,
  FileSpreadsheet,
  Globe,
  Package,
  ReceiptText,
  UserCheck,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useLogisticsDashboardQuery } from "@/hooks/useLogisticsQueries";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

export type LogisticsNavKey =
  | "dashboard"
  | "orders"
  | "invoices"
  | "reconciliation"
  | "valuation"
  | "customs"
  | "settings"
  | "profile";

const IMPLEMENTED_ROUTES: Partial<Record<LogisticsNavKey, string>> = {
  dashboard: "/logistics/dashboard",
  orders: "/logistics/orders",
  invoices: "/logistics/invoices",
  reconciliation: "/logistics/reconciliation",
  valuation: "/logistics/valuation",
  customs: "/logistics/customs",
  settings: "/logistics/settings",
  profile: "/logistics/profile",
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
  const showToast = useUiStore((s) => s.showToast);
  const { data: dashboard } = useLogisticsDashboardQuery();

  const resolvedBadgeCount =
    invoicesBadgeCount ?? dashboard?.kpi.pendingInvoicesBadgeCount ?? 3;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Logistika)",
      icon: (color) => <Globe size={18} color={color} />,
    },
    {
      key: "orders",
      label: "Daşary ýurt sargytlary",
      icon: (color) => <Package size={18} color={color} />,
    },
    {
      key: "invoices",
      label: "Invoice & Packing List",
      icon: (color) => <FileSpreadsheet size={18} color={color} />,
      badgeCount: resolvedBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "reconciliation",
      label: "Ýük Swerkasy (Barlag)",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
    {
      key: "valuation",
      label: "Başlyga Bahalandyrma",
      icon: (color) => <UserCheck size={18} color={color} />,
    },
    {
      key: "customs",
      label: "Gümrük & Çykdajylar",
      icon: (color) => <ReceiptText size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const navKey = key as LogisticsNavKey;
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
      searchPlaceholder="Invoice #, konteýner, üpjünçi ýa-da haryt boýunça gözleg..."
      useProfileDropdown
      profileDisplayName="Begenç A."
      profileRoleLabel="Logistikaçy"
      profileFullName="Begenç Amanow"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde (08:45-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
