import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  AlertTriangle,
  ChevronRight,
  Download,
  MessageCircle,
  Search,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useUiStore } from "@/store/uiStore";
import { AttendanceRecord } from "@/types/crm";

type PeriodTab = "today" | "yesterday" | "week" | "month" | "late";
type DeptFilter = "all" | "Satyjy" | "Kassir" | "Eltip beriji";

interface BossAttendanceViewProps {
  records: AttendanceRecord[];
}

export function BossAttendanceView({ records }: BossAttendanceViewProps) {
  const showToast = useUiStore((s) => s.showToast);

  const [periodTab, setPeriodTab] = useState<PeriodTab>("today");
  const [deptFilter, setDeptFilter] = useState<DeptFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workHoursRange, setWorkHoursRange] = useState("08:30 - 19:00");
  const [graceMinutes, setGraceMinutes] = useState("15 minut");

  const lateRecords = records.filter((r) => r.status === "Gijikdi");
  const onTimeCount = records.filter((r) => r.status === "Wagtynda").length;
  const presentCount = records.filter((r) => r.status !== "Ýok").length;
  const lateCount = lateRecords.length;
  const lateNames =
    lateRecords.map((r) => r.employeeName).join(", ") || "Gijiken ýok";

  const filteredRecords = records.filter((row) => {
    if (periodTab === "late" && row.status !== "Gijikdi") return false;
    if (deptFilter !== "all" && row.role !== deptFilter) return false;
    const q = searchText.trim().toLowerCase();
    if (q) {
      return (
        row.employeeName.toLowerCase().includes(q) ||
        row.role.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // SVG radial ring math (94.2%)
  const attendancePct = 94.2;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - attendancePct / 100);

  const periodTabs: { key: PeriodTab; label: string }[] = [
    { key: "today", label: "Şu gün (17 Dekabr)" },
    { key: "yesterday", label: "Düýn" },
    { key: "week", label: "Geçen hepde" },
    { key: "month", label: "Aýlyk hasabat" },
    { key: "late", label: `Gijikenler (${lateCount})` },
  ];

  const deptFilters: { key: DeptFilter; label: string }[] = [
    { key: "all", label: "Ähli bölümler" },
    { key: "Satyjy", label: "Satyjylar" },
    { key: "Kassir", label: "Kassirler" },
    { key: "Eltip beriji", label: "Eltip berijiler" },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Gelip-gitmek</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Gündelik Gatnaşyk & Iş wagtlar
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Gelip-gitmek we Iş wagtynyň gözegçiligi
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Işgärleriň dükana gelip-gitmek wagtlary, gijikmeler, iş sagatlary we gatnaşyk hasabaty.
        </Text>
      </View>

      {/* Top Row: 4 Summary Stats */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[190px]">
          <Text className="text-[13px] font-medium text-slate-600">
            Işdäki işgärler
          </Text>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {presentCount} / {records.length}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu gün dükanda bar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <Text className="text-[13px] font-medium text-slate-600">
            Wagtynda gelenler
          </Text>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {onTimeCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            08:30-a çenli geldi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Gijikenler
            </Text>
            <View className="bg-[#FDE8E8] p-1.5 rounded-[7px]">
              <AlertTriangle size={14} color="#EF4444" />
            </View>
          </View>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {lateCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1" numberOfLines={1}>
            {lateNames}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <Text className="text-[13px] font-medium text-slate-600">
            Jemi iş sagady
          </Text>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            64.5 sagat
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu günki jemi zähmet
          </Text>
        </Card>
      </View>

      {/* Main Content: Left Attendance Table (68%) + Right Analytics Card (32%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Table Card */}
        <Card className="w-full lg:flex-[68]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3">
            Gündelik gatnaşyk hasabaty (Şu gün, 17 Dekabr)
          </Text>

          {/* Period Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-4"
            contentContainerStyle={{ gap: 20 }}
          >
            {periodTabs.map((t) => {
              const active = t.key === periodTab;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setPeriodTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`pb-2.5 border-b-2 ${
                    active ? "border-brand" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      active
                        ? "font-semibold text-brand"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Search Bar + Department Filters */}
          <View className="flex-row flex-wrap items-center gap-2.5 mb-4">
            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-3 h-10 flex-1 min-w-[200px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Işgär boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            <View className="flex-row flex-wrap gap-1.5">
              {deptFilters.map((f) => {
                const active = f.key === deptFilter;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setDeptFilter(f.key)}
                    accessibilityRole="button"
                    className={`px-3 py-2 rounded-[8px] border ${
                      active
                        ? "bg-brand-light border-brand"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-medium ${
                        active ? "text-brand" : "text-slate-600"
                      }`}
                    >
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Attendance Table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[660px] flex-1">
              <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
                <Text className="w-[140px] text-[12px] font-semibold text-slate-600">
                  Işgär
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Wezipe
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Gelen wagty
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Giden wagty
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Iş sagady
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Subutnama
                </Text>
                <Text className="w-[88px] text-right text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRecords.length === 0 ? (
                <EmptyState
                  title="Işgär tapylmady"
                  description="Gözleg sözüni ýa-da bölüm süzgüjini üýtgedip barlaň."
                />
              ) : (
                filteredRecords.map((row) => (
                  <View
                    key={row.id}
                    className="flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <View className="w-[140px] flex-row items-center gap-2.5 pr-2">
                      <Avatar name={row.employeeName} size="sm" />
                      <Text
                        className="text-[13px] font-semibold text-slate-ink"
                        numberOfLines={1}
                      >
                        {row.employeeName}
                      </Text>
                    </View>
                    <Text
                      className="w-[95px] text-[12px] text-slate-600"
                      numberOfLines={1}
                    >
                      {row.role}
                    </Text>
                    <Text className="w-[82px] text-[13px] font-medium text-slate-ink">
                      {row.checkIn}
                    </Text>
                    <Text className="w-[82px] text-[12px] text-slate-muted">
                      {row.checkOut || "--:--"}
                    </Text>
                    <Text className="w-[82px] text-[12px] font-medium text-slate-700">
                      {row.workHours || "—"}
                    </Text>
                    <Text
                      className="w-[125px] text-[12px] text-slate-600"
                      numberOfLines={1}
                    >
                      {row.proof || `QR Skan (${row.checkIn})`}
                    </Text>
                    <View className="w-[88px] items-end">
                      <Badge
                        label={row.status}
                        variant={
                          row.status === "Wagtynda"
                            ? "success"
                            : row.status === "Gijikdi"
                            ? "danger"
                            : "neutral"
                        }
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Analytics & Settings Card */}
        <Card className="w-full lg:flex-[32] gap-5">
          <Text className="text-[17px] font-semibold text-slate-ink">
            Gatnaşyk Analitikasy & Sazlamalar
          </Text>

          {/* Radial Progress Section */}
          <View>
            <Text className="text-[13px] font-medium text-slate-600 mb-3">
              Aýlyk gatnaşyk derejesi
            </Text>
            <View className="flex-row items-center gap-4">
              <View className="w-[78px] h-[78px] items-center justify-center relative">
                <Svg width={78} height={78} viewBox="0 0 78 78">
                  <Circle
                    cx={39}
                    cy={39}
                    r={radius}
                    stroke="#F1F5F9"
                    strokeWidth={7}
                    fill="none"
                  />
                  <Circle
                    cx={39}
                    cy={39}
                    r={radius}
                    stroke="#991B1B"
                    strokeWidth={7}
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    rotation={-90}
                    origin="39, 39"
                    fill="none"
                  />
                </Svg>
                <Text className="absolute text-[13px] font-bold text-slate-ink">
                  {attendancePct}%
                </Text>
              </View>

              <View className="flex-1 gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] text-slate-muted">Jemi gijikme:</Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    4 gezek
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] text-slate-muted">
                    Doly gatnaşyk:
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {attendancePct}%
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Late Alert Section */}
          <View className="gap-2.5 pt-2 border-t border-slate-100">
            <Text className="text-[13px] font-semibold text-slate-ink">
              Gijikme barada duýduryş
            </Text>
            <View className="flex-row items-center gap-2 bg-[#FEF3C7] border border-[#FDE68A] rounded-[10px] px-3 py-2.5">
              <AlertTriangle size={15} color="#D97706" />
              <Text className="text-[12px] font-medium text-[#92400E] flex-1">
                {lateCount} işgär şu gün gijikdi
              </Text>
            </View>
            <Pressable
              onPress={() =>
                showToast(
                  `Gijiken işgärlere (${lateNames}) WhatsApp duýduryşy ugradyldy`,
                  "success"
                )
              }
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-brand/35 bg-brand-light/40 active:bg-brand-light rounded-[10px] min-h-[42px] px-3"
            >
              <MessageCircle size={15} color="#991B1B" />
              <Text className="text-[12px] font-semibold text-brand">
                Gijikenlere duýduryş iber (WhatsApp)
              </Text>
            </Pressable>
          </View>

          {/* Work Hours Settings Section */}
          <View className="gap-2.5 pt-2 border-t border-slate-100">
            <Text className="text-[13px] font-semibold text-slate-ink">
              Iş wagty sazlamalary
            </Text>
            <View className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-[12px] text-slate-muted">
                  Dükanyň iş wagty:
                </Text>
                <Text className="text-[13px] font-semibold text-slate-ink">
                  {workHoursRange}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[12px] text-slate-muted">
                  Razylyk möhleti:
                </Text>
                <Text className="text-[13px] font-semibold text-slate-ink">
                  {graceMinutes}
                </Text>
              </View>
            </View>

            <View className="gap-2 mt-1">
              <Button
                label="Sazlamalary üýtget"
                variant="secondary"
                size="sm"
                onPress={() => setSettingsOpen(true)}
                fullWidth
              />
              <Pressable
                onPress={() =>
                  showToast(
                    "Dekabr 2026 gatnaşyk hasabaty Excel (.xlsx) ýüklendi",
                    "success"
                  )
                }
                accessibilityRole="button"
                className="flex-row items-center justify-center gap-2 border border-brand/40 bg-white active:bg-brand-light rounded-[8px] min-h-[40px] px-3"
              >
                <Download size={14} color="#991B1B" />
                <Text className="text-[12px] font-semibold text-brand">
                  Aýlyk hasabaty Excel ýükle
                </Text>
              </Pressable>
            </View>
          </View>
        </Card>
      </View>

      {/* Edit Work Hours Settings Modal */}
      <ModalSheet
        visible={settingsOpen}
        title="Iş wagty sazlamalary"
        subtitle="Dükanyň gündelik iş tertibi we gijikme çägi"
        onClose={() => setSettingsOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Dükanyň iş wagty
            </Text>
            <TextInput
              value={workHoursRange}
              onChangeText={setWorkHoursRange}
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Razylyk möhleti
            </Text>
            <TextInput
              value={graceMinutes}
              onChangeText={setGraceMinutes}
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>
          <Button
            label="Üýtgeşmeleri ýatda sakla"
            onPress={() => {
              setSettingsOpen(false);
              showToast("Iş wagty sazlamalary täzelendi", "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
