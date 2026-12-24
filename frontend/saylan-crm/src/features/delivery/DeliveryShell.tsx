import React from "react";
import { router } from "expo-router";
import {
  Award,
  Camera,
  ClipboardList,
  Home,
  Map,
  Wrench,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useDeliveryDashboardQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";

export type DeliveryNavKey =
  | "dashboard"
  | "orders"
  | "route"
  | "photos"
  | "vehicle-tools"
  | "bonuses"
  | "settings"
  | "profile";

const DELIVERY_ROUTES: Record<DeliveryNavKey, string> = {
  dashboard: "/delivery/dashboard",
  orders: "/delivery/orders",
  route: "/delivery/route",
  photos: "/delivery/photos",
  "vehicle-tools": "/delivery/vehicle-tools",
  bonuses: "/delivery/bonuses",
  settings: "/delivery/settings",
  profile: "/delivery/profile",
};

interface DeliveryShellProps {
  activeNav: DeliveryNavKey;
  panelTitle?: string;
  panelSubtitle?: string;
  activeNavStyle?: "solid" | "soft";
  children: React.ReactNode;
}

export function DeliveryShell({
  activeNav,
  panelTitle = "",
  panelSubtitle,
  activeNavStyle = "soft",
  children,
}: DeliveryShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useDeliveryDashboardQuery();

  const ordersBadgeCount = dashboard?.kpi.ordersBadgeCount ?? 2;
  const photosBadgeCount = dashboard?.kpi.photosBadgeCount ?? 3;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Eltip beriji)",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "orders",
      label: "Şu günki sargytlar",
      icon: (color) => <ClipboardList size={18} color={color} />,
      badgeCount: ordersBadgeCount,
      badgeVariant: "solid",
    },
    {
      key: "route",
      label: "Marşrut & Karta",
      icon: (color) => <Map size={18} color={color} />,
    },
    {
      key: "photos",
      label: "Foto subutnamalar",
      icon: (color) => <Camera size={18} color={color} />,
      badgeCount: photosBadgeCount,
      badgeVariant: "neutral",
    },
    {
      key: "vehicle-tools",
      label: "Ulag & Gurallar",
      icon: (color) => <Wrench size={18} color={color} />,
    },
    {
      key: "bonuses",
      label: "Meniň bonuslarym",
      icon: (color) => <Award size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = DELIVERY_ROUTES[key as DeliveryNavKey];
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
      showSearch={false}
      useProfileDropdown
      profileDisplayName="Serdar N."
      profileRoleLabel="Eltip beriji / Ussa"
      profileFullName="Serdar Nurmyradow"
      activeNavStyle={activeNavStyle}
      statusPillText={user?.statusText || "Ýolda / Işde (08:45-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
