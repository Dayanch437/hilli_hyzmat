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

export type WarehouseNavKey =
  | "dashboard"
  | "inventory"
  | "movements"
  | "loading"
  | "logo-tiger"
  | "audit"
  | "settings"
  | "profile";

const WAREHOUSE_ROUTES: Record<WarehouseNavKey, string> = {
  dashboard: "/warehouse/dashboard",
  inventory: "/warehouse/inventory",
  movements: "/warehouse/movements",
  loading: "/warehouse/loading",
  "logo-tiger": "/warehouse/logo-tiger",
  audit: "/warehouse/audit",
  settings: "/warehouse/settings",
  profile: "/warehouse/profile",
};

const WAREHOUSE_TITLES: Record<WarehouseNavKey, string> = {
  dashboard: "Sklad Paneli",
  inventory: "Harytlar & Galyndy",
  movements: "Giriş & Çykyş",
  loading: "Sargyt ýüklemek",
  "logo-tiger": "Logo Tiger Sklad",
  audit: "Inwentarizasiýa",
  settings: "Sazlamalar",
  profile: "Şahsy Profil",
};

interface WarehouseShellProps {
  activeNav: WarehouseNavKey;
  children: React.ReactNode;
}

export function WarehouseShell({ activeNav, children }: WarehouseShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useWarehouseDashboardQuery();

  const loadingBadgeCount = dashboard?.kpi.pendingLoadingCount ?? 4;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "inventory",
      label: "Harytlar",
      icon: (color) => <Package size={18} color={color} />,
    },
    {
      key: "movements",
      label: "Giriş & Çykyş",
      icon: (color) => <ArrowLeftRight size={18} color={color} />,
    },
    {
      key: "loading",
      label: "Ýüklemek",
      icon: (color) => <Truck size={18} color={color} />,
      badgeCount: loadingBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "logo-tiger",
      label: "Logo Tiger",
      icon: (color) => <Database size={18} color={color} />,
    },
    {
      key: "audit",
      label: "Inwentarizasiýa",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = WAREHOUSE_ROUTES[key as WarehouseNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={WAREHOUSE_TITLES[activeNav]}
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Haryt, SKU ýa-da sargyt gözle..."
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
