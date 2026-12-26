import React, { useState } from "react";
import {
  Archive,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  Gift,
  Home,
  MessageSquareText,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { BossApprovalsView } from "@/features/boss/BossApprovalsView";
import { BossAttendanceView } from "@/features/boss/BossAttendanceView";
import { ErrorState } from "@/components/ui/DataState";
import { BossBonusesView } from "@/features/boss/BossBonusesView";
import { BossDirectivesView } from "@/features/boss/BossDirectivesView";
import { BossManagementView } from "@/features/boss/BossManagementView";
import { BossMonthlyReportView } from "@/features/boss/BossMonthlyReportView";
import { BossOverview } from "@/features/boss/BossOverview";
import { BossProfileView } from "@/features/boss/BossProfileView";
import { BossSalesArchiveView } from "@/features/boss/BossSalesArchiveView";
import { BossSettingsView } from "@/features/boss/BossSettingsView";
import {
  useAttendanceQuery,
  useDirectivesQuery,
} from "@/hooks/useCrmQueries";
import {
  useBossValuationsQuery,
  useCompleteBossDirectiveMutation,
  usePurchaseApprovalsQuery,
} from "@/hooks/useBossQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

const BOSS_TITLES: Record<string, string> = {
  overview: "Başlyk Paneli",
  directives: "Görkezmeler",
  approvals: "Tassyklamalar",
  attendance: "Gelip-gitmek",
  employees: "Işgärler & Dolandyryş",
  sales: "Satuw & Arhiw",
  bonuses: "Bonuslar",
  reports: "Aýlyk Atçot",
  settings: "Sazlamalar",
  profile: "Şahsy Profil",
};

export default function BossDashboardScreen({
  initialNav = "overview",
}: {
  initialNav?: string;
} = {}) {
  const [activeNav, setActiveNav] = useState(initialNav);
  const {
    data: directiveList,
    isError: directivesFailed,
    refetch: refetchDirectives,
  } = useDirectivesQuery();
  const { data: attendance } = useAttendanceQuery();
  const showToast = useUiStore((s) => s.showToast);

  const { data: purchaseOrders } = usePurchaseApprovalsQuery("boss");
  const { data: valuations } = useBossValuationsQuery();
  const completeMutation = useCompleteBossDirectiveMutation();
  const directives = directiveList ?? [];

  const openDirectivesCount = directives.filter(
    (d) => d.status !== "Tamamlandy"
  ).length;
  const lateAttendanceCount = (attendance || []).filter(
    (a) => a.status === "Gijikdi"
  ).length;

  const navItems: NavItem[] = [
    {
      key: "overview",
      label: "Esasy",
      icon: (color) => <Home size={18} color={color} />,
    },
    {
      key: "directives",
      label: "Görkezmeler",
      icon: (color) => <MessageSquareText size={18} color={color} />,
      badgeCount: openDirectivesCount,
    },
    {
      key: "approvals",
      label: "Tassyklamalar",
      icon: (color) => <ClipboardCheck size={18} color={color} />,
      badgeCount:
        (purchaseOrders?.pendingCount ?? 0) + (valuations?.pendingCount ?? 0),
    },
    {
      key: "attendance",
      label: "Gelip-gitmek",
      icon: (color) => <Clock size={18} color={color} />,
      badgeCount: lateAttendanceCount,
    },
    {
      key: "employees",
      label: "Işgärler & Dolandyryş",
      icon: (color) => <Users size={18} color={color} />,
    },
    {
      key: "sales",
      label: "Satuw & Arhiw",
      icon: (color) => <Archive size={18} color={color} />,
    },
    {
      key: "bonuses",
      label: "Bonuslar",
      icon: (color) => <Gift size={18} color={color} />,
    },
    {
      key: "reports",
      label: "Aýlyk Atçot",
      icon: (color) => <FileBarChart2 size={18} color={color} />,
    },
  ];

  return (
    <AppShell
      navItems={navItems}
      activeKey={activeNav}
      onSelectNav={setActiveNav}
      panelTitle={BOSS_TITLES[activeNav] || "Başlyk Paneli"}
      searchPlaceholder={
        activeNav === "employees"
          ? "Işgär, rol ýa-da bölüm gözle..."
          : "Gözleg..."
      }
      hasSettingsView
      hasProfileView
      showSearch
    >
      {activeNav === "overview" && (
        <BossOverview
        />
      )}
      {activeNav === "directives" && directivesFailed && (
        <ErrorState onRetry={() => refetchDirectives()} />
      )}
      {activeNav === "directives" && !directivesFailed && (
        <BossDirectivesView
          directives={directives}
          onMarkComplete={async (id) => {
            try {
              const res = await completeMutation.mutateAsync(id);
              showToast(res.message, "success");
            } catch (err) {
              showToast(apiErrorText(err, "Görkezmäni belläp bolmady"), "error");
            }
          }}
        />
      )}
      {activeNav === "approvals" && <BossApprovalsView />}
      {activeNav === "attendance" && <BossAttendanceView />}
      {activeNav === "employees" && <BossManagementView />}
      {activeNav === "sales" && <BossSalesArchiveView />}
      {activeNav === "bonuses" && <BossBonusesView />}
      {activeNav === "reports" && <BossMonthlyReportView />}
      {activeNav === "settings" && (
        <BossSettingsView onManageRoles={() => setActiveNav("employees")} />
      )}
      {activeNav === "profile" && <BossProfileView />}
    </AppShell>
  );
}
