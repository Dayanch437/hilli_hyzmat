import React from "react";
import { router } from "expo-router";
import {
  BarChart2,
  Briefcase,
  CalendarClock,
  FileText,
  Home,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useHrDashboardQuery } from "@/hooks/useHrQueries";
import { useAuthStore } from "@/store/authStore";

export type HrNavKey =
  | "dashboard"
  | "employees"
  | "attendance"
  | "leave-documents"
  | "recruitment"
  | "payroll-kpi"
  | "settings"
  | "profile";

const HR_ROUTES: Record<HrNavKey, string> = {
  dashboard: "/hr/dashboard",
  employees: "/hr/employees",
  attendance: "/hr/attendance",
  "leave-documents": "/hr/leave-documents",
  recruitment: "/hr/recruitment",
  "payroll-kpi": "/hr/payroll-kpi",
  settings: "/hr/settings",
  profile: "/hr/profile",
};

const HR_TITLES: Record<HrNavKey, string> = {
  dashboard: "Kadrlar Paneli (HR)",
  employees: "Işgärler bazasy",
  attendance: "Gelip-gitmek & Tabel",
  "leave-documents": "Rugsat & Resminamalar",
  recruitment: "Işe almak (Wakansiýa)",
  "payroll-kpi": "Aýlyk & KPI hasabaty",
  settings: "Sazlamalar",
  profile: "Şahsy Profil",
};

interface HrShellProps {
  activeNav: HrNavKey;
  children: React.ReactNode;
}

export function HrShell({ activeNav, children }: HrShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useHrDashboardQuery();

  const openVacanciesBadge = dashboard?.kpi.openVacancies ?? 2;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "employees",
      label: "Işgärler",
      icon: (color) => <Users size={18} color={color} />,
    },
    {
      key: "attendance",
      label: "Tabel",
      icon: (color) => <CalendarClock size={18} color={color} />,
    },
    {
      key: "leave-documents",
      label: "Rugsatlar",
      icon: (color) => <FileText size={18} color={color} />,
    },
    {
      key: "recruitment",
      label: "Wakansiýalar",
      icon: (color) => <Briefcase size={18} color={color} />,
      badgeCount: openVacanciesBadge,
      badgeVariant: "solid",
    },
    {
      key: "payroll-kpi",
      label: "Aýlyk & KPI",
      icon: (color) => <BarChart2 size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = HR_ROUTES[key as HrNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={handleSelectNav}
      panelTitle={HR_TITLES[activeNav]}
      hasSettingsView
      hasProfileView
      showSearch
      searchPlaceholder="Işgär, ID ýa-da resminama gözle..."
      useProfileDropdown
      profileDisplayName="Gözel M."
      profileRoleLabel="Otdel Kadr"
      profileFullName="Gözel Mämmedowa"
      activeNavStyle="solid"
      statusPillText={user?.statusText || "Işde (08:50-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
