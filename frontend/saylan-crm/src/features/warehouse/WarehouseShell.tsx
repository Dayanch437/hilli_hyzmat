import React from "react";
import { router } from "expo-router";
import {
  ArrowLeftRight,
  ClipboardCheck,
  Database,
  Home,
  Package,
  Truck,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useWarehouseDashboardQuery } from "@/hooks/useWarehouseQueries";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

export type WarehouseNavKey =
  | "dashboard"
  | "inventory"
  | "movements"
  | "loading"
  | "logo-tiger"
  | "audit"
  | "settings"
  | "profile";

const IMPLEMENTED_ROUTES: Partial<Record<WarehouseNavKey, string>> = {
  dashboard: "/warehouse/dashboard",
  inventory: "/warehouse/inventory",
  movements: "/warehouse/movements",
  loading: "/warehouse/loading",
  "logo-tiger": "/warehouse/logo-tiger",
  audit: "/warehouse/audit",
  settings: "/warehouse/settings",
  profile: "/warehouse/profile",
};

interface WarehouseShellProps {
  activeNav: WarehouseNavKey;
  children: React.ReactNode;
}

export function WarehouseShell({ activeNav, children }: WarehouseShellProps) {
  const user = useAuthStore((s) => s.user);
  const showToast = useUiStore((s) => s.showToast);
  const { data: dashboard } = useWarehouseDashboardQuery();

  const loadingBadgeCount = dashboard?.kpi.pendingLoadingCount ?? 4;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Sklad)",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "inventory",
      label: "Harytlar & Galyndy",
      icon: (color) => <Package size={18} color={color} />,
    },
    {
      key: "movements",
      label: "Giriş & Çykyş",
      icon: (color) => <ArrowLeftRight size={18} color={color} />,
    },
    {
      key: "loading",
      label: "Sargyt ýüklemek",
      icon: (color) => <Truck size={18} color={color} />,
      badgeCount: loadingBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "logo-tiger",
      label: "Logo Tiger Sklad",
      icon: (color) => <Database size={18} color={color} />,
    },
    {
      key: "audit",
      label: "Inwentarizasiýa",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const navKey = key as WarehouseNavKey;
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
      searchPlaceholder="Haryt, SKU, sargyt ýa-da sklad boýunça gözleg..."
      useProfileDropdown
      profileDisplayName="Myrat B."
      profileRoleLabel="Skladçy"
      profileFullName="Myrat Berdiýew"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde (08:30-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
