import React, { useEffect, useRef, useState } from "react";
import {
  Archive,
  Clock,
  FileBarChart2,
  Gift,
  Home,
  MessageSquareText,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { BossAttendanceView } from "@/features/boss/BossAttendanceView";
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
import { useUiStore } from "@/store/uiStore";
import { Directive } from "@/types/crm";

const BOSS_TITLES: Record<string, string> = {
  overview: "Başlyk Paneli",
  directives: "Görkezmeler",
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
  const { data: initialDirectives } = useDirectivesQuery();
  const { data: attendance } = useAttendanceQuery();
  const showToast = useUiStore((s) => s.showToast);

  const [directives, setDirectives] = useState<Directive[]>([]);
  const directivesInitRef = useRef(false);

  useEffect(() => {
    if (initialDirectives && !directivesInitRef.current) {
      directivesInitRef.current = true;
      setDirectives(initialDirectives);
    }
  }, [initialDirectives]);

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
          onCreateDirective={(d) => setDirectives((prev) => [d, ...prev])}
        />
      )}
      {activeNav === "directives" && (
        <BossDirectivesView
          directives={directives}
          onCreateDirective={(d) => setDirectives((prev) => [d, ...prev])}
          onMarkComplete={(id) => {
            setDirectives((prev) =>
              prev.map((d) =>
                d.id === id ? { ...d, status: "Tamamlandy" } : d
              )
            );
            showToast("Görkezme tamamlandy bellendi", "success");
          }}
        />
      )}
      {activeNav === "attendance" && (
        <BossAttendanceView records={attendance || []} />
      )}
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
