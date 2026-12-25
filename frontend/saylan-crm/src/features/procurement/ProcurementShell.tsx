import React from "react";
import { router } from "expo-router";
import {
  Archive,
  Briefcase,
  FileText,
  ShoppingCart,
  Store,
  Warehouse,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useProcurementDashboardQuery } from "@/hooks/useProcurementQueries";
import { useAuthStore } from "@/store/authStore";

export type ProcurementNavKey =
  | "dashboard"
  | "requests"
  | "orders"
  | "suppliers"
  | "payments"
  | "receiving"
  | "settings"
  | "profile";

const PROCUREMENT_ROUTES: Record<ProcurementNavKey, string> = {
  dashboard: "/procurement/dashboard",
  requests: "/procurement/requests",
  orders: "/procurement/orders",
  suppliers: "/procurement/suppliers",
  payments: "/procurement/payments",
  receiving: "/procurement/receiving",
  settings: "/procurement/settings",
  profile: "/procurement/profile",
};

const PROCUREMENT_TITLES: Record<ProcurementNavKey, string> = {
  dashboard: "Üpjünçilik we Satyn Alyş Paneli",
  requests: "Sklad talaplary",
  orders: "Satyn alyş sargytlary",
  suppliers: "Üpjünçiler & Bahalar",
  payments: "Töleg & Hasap-faktura",
  receiving: "Kabul ediş & Sklad",
  settings: "Sazlamalar",
  profile: "Şahsy profil",
};

interface ProcurementShellProps {
  activeNav: ProcurementNavKey;
  children: React.ReactNode;
}

export function ProcurementShell({
  activeNav,
  children,
}: ProcurementShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useProcurementDashboardQuery();

  const requestsBadgeCount = dashboard?.kpi.requestsCount ?? 4;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Üpjünçilik)",
      icon: (color) => <Briefcase size={18} color={color} />,
    },
    {
      key: "requests",
      label: "Sklad talaplary",
      icon: (color) => <Archive size={18} color={color} />,
      badgeCount: requestsBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "orders",
      label: "Satyn alyş sargytlary",
      icon: (color) => <ShoppingCart size={18} color={color} />,
    },
    {
      key: "suppliers",
      label: "Üpjünçiler & Bahalar",
      icon: (color) => <Store size={18} color={color} />,
    },
    {
      key: "payments",
      label: "Töleg & Hasap-faktura",
      icon: (color) => <FileText size={18} color={color} />,
    },
    {
      key: "receiving",
      label: "Kabul ediş & Sklad",
      icon: (color) => <Warehouse size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = PROCUREMENT_ROUTES[key as ProcurementNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={PROCUREMENT_TITLES[activeNav]}
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Sargyt #, üpjünçi, furnitura, haryt ýa-da SKU boýunça gözleg..."
      useProfileDropdown
      profileDisplayName="Guwanç M."
      profileRoleLabel="Üpjünçilik"
      profileFullName="Guwanç Mämmedow"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde (08:30-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
