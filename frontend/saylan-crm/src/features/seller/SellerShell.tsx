import React from "react";
import { router } from "expo-router";
import {
  Award,
  ClipboardCheck,
  Home,
  MessageSquareText,
  Package,
  ShoppingCart,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { useSellerDirectivesQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";

export type SellerNavKey =
  | "dashboard"
  | "directives"
  | "checklist"
  | "sales"
  | "inventory"
  | "bonuses"
  | "settings"
  | "profile";

const SELLER_ROUTES: Record<SellerNavKey, string> = {
  dashboard: "/seller/dashboard",
  directives: "/seller/directives",
  checklist: "/seller/checklist",
  sales: "/seller/sales",
  inventory: "/seller/inventory",
  bonuses: "/seller/bonuses",
  settings: "/seller/settings",
  profile: "/seller/profile",
};

interface SellerShellProps {
  activeNav: SellerNavKey;
  children: React.ReactNode;
}

export function SellerShell({ activeNav, children }: SellerShellProps) {
  const user = useAuthStore((s) => s.user);
  const { data: sellerDirectives } = useSellerDirectivesQuery();

  const openDirectivesCount = (sellerDirectives?.items || []).filter(
    (d) => d.status !== "Tamamlandy"
  ).length;

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Esasy (Satyjy)",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "directives",
      label: "Başlygyň görkezmeleri",
      icon: (color) => <MessageSquareText size={18} color={color} />,
      badgeCount: openDirectivesCount,
      badgeVariant: "solid",
    },
    {
      key: "checklist",
      label: "Gündelik iş (Check-list)",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
    },
    {
      key: "sales",
      label: "Satuwlar & Zakazlar",
      icon: (color) => <ShoppingCart size={18} color={color} />,
    },
    {
      key: "inventory",
      label: "Sklad & Bahalar",
      icon: (color) => <Package size={18} color={color} />,
    },
    {
      key: "bonuses",
      label: "Meniň bonuslarym",
      icon: (color) => <Award size={18} color={color} />,
    },
  ];

  const handleSelectNav = (key: string) => {
    const target = SELLER_ROUTES[key as SellerNavKey];
    if (target && key !== activeNav) {
      router.push(target as never);
    }
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav === "profile" ? "settings" : activeNav}
      onSelectNav={handleSelectNav}
      panelTitle="Satyjy Paneli"
      hasSettingsView
      hasProfileView
      statusPillText={user?.statusText || "Işde (08:55-den bäri)"}
    >
      {children}
    </AppShell>
  );
}
