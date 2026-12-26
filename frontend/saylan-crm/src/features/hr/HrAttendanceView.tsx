import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  Clock,
  Download,
  Hourglass,
  MessageCircle,
  Plus,
  Search,
  Settings,
  UserCheck,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAddHrAttendanceMutation,
  useApproveHrAttendanceMutation,
  useExportHrTabelMutation,
  useHrAttendanceQuery,
  useNotifyLateHrEmployeesMutation,
  useUpdateHrScheduleMutation,
} from "@/hooks/useHrQueries";
import { recentDayLabels } from "@/lib/dates";
import { useUiStore } from "@/store/uiStore";
import { HrTabelStatus } from "@/types/crm";

type AttendanceTab = "today" | "monthly" | "late" | "leave";

const ATTENDANCE_DATES = recentDayLabels(3);

function renderTabelBadge(status: HrTabelStatus) {
  if (status === "Wagtynda") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          Wagtynda
        </Text>
      </View>
    );
  }
  if (status === "Ýolda") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          Ýolda
        </Text>
      </View>
    );
  }
  if (status === "Gijikdi") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Gijikdi
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
      <Text className="text-[11.5px] font-semibold text-[#475569]">
        Rugsatda
      </Text>
    </View>
  );
}

export function HrAttendanceView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [selectedDate, setSelectedDate] = useState(ATTENDANCE_DATES[0]);
  const { data, isLoading, refetch } = useHrAttendanceQuery(selectedDate);
  const addMarkMutation = useAddHrAttendanceMutation();
  const approveMutation = useApproveHrAttendanceMutation();
  const notifyLateMutation = useNotifyLateHrEmployeesMutation();
  const exportTabelMutation = useExportHrTabelMutation();
  const scheduleMutation = useUpdateHrScheduleMutation();

  const [activeTab, setActiveTab] = useState<AttendanceTab>("today");
  const [localSearch, setLocalSearch] = useState("");
  const [markModalOpen, setMarkModalOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);

  const [markEmployeeId, setMarkEmployeeId] = useState("hr-emp-5");
  const [markInTime, setMarkInTime] = useState("08:55");
  const [markOutTime, setMarkOutTime] = useState("19:00");
  const [markStatus, setMarkStatus] = useState<HrTabelStatus>("Wagtynda");

  const [workStartRange, setWorkStartRange] = useState("08:30 – 09:00");
  const [gracePeriod, setGracePeriod] = useState("15 minut");
  const [trackingMethod, setTrackingMethod] = useState("QR Skan + GPS / Foto");

  const records = data?.records ?? [];
  const kpi = data?.kpi;
  const summary = data?.summary;
  const schedule = data?.schedule;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (activeTab === "late" && r.tabelStatus !== "Gijikdi") return false;
      if (activeTab === "leave" && r.tabelStatus !== "Rugsatda") return false;
      if (!effectiveSearch) return true;
      return (
        r.fullName.toLowerCase().includes(effectiveSearch) ||
        r.code.toLowerCase().includes(effectiveSearch) ||
        r.roleTitle.toLowerCase().includes(effectiveSearch)
      );
    });
  }, [records, activeTab, effectiveSearch]);

  const handleAddMark = async () => {
    try {
      const res = await addMarkMutation.mutateAsync({
        employeeId: markEmployeeId,
        checkInTime: markInTime,
        checkOutTime: markOutTime,
        attendanceMethod: "HR El bilen",
        tabelStatus: markStatus,
      });
      setMarkModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Gatnaşyk bellik goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleApproveTabel = async () => {
    try {
      const res = await approveMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Tabeli tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSaveSchedule = async () => {
    try {
      const res = await scheduleMutation.mutateAsync({
        workStartRange,
        gracePeriod,
        trackingMethod,
      });
      setScheduleModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Tertibi üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi || !summary || !schedule) {
    return (
      <View className="py-12">
        <LoadingState label="Gelip-gitmek we tabel ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: AttendanceTab; label: string }[] = [
    { key: "today", label: `Şu gün (${kpi.totalEmployees})` },
    { key: "monthly", label: "Aýlyk tabel" },
    { key: "late", label: `Gijikenler (${kpi.lateCount})` },
    {
      key: "leave",
      label: `Rugsatda (${
        records.filter((r) => r.tabelStatus === "Rugsatda").length
      })`,
    },
  ];

  // Donut SVG math
  const radius = 44;
  const strokeWidth = 9;
  const circumference = 2 * Math.PI * radius;
  const progressOffset =
    circumference - (summary.attendanceRatePct / 100) * circumference;

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Gelip-gitmek & Tabel
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Gelip-gitmek we Aýlyk Tabel (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Işgärleriň gündelik gatnaşygy, iş sagatlarynyň hasaby, gijikmeler we
            aýlyk tabel dolandyryşy.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button requires="hr.attendance:export"
            label="Tabeli ýükle (Excel/PDF)"
            variant="secondary"
            size="sm"
            icon={<Download size={15} color="#475569" />}
            loading={exportTabelMutation.isPending}
            onPress={async () => {
              try {
                const res = await exportTabelMutation.mutateAsync();
                showToast(`${res.message} (${res.fileName})`, "success");
              } catch {
                showToast("Tabeli ýüklemekde näsazlyk ýüze çykdy", "error");
              }
            }}
          />
          <Button requires="hr.attendance:edit"
            label="Gatnaşyk bellik goş"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setMarkModalOpen(true)}
          />
        </View>
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserCheck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu gün işde
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.presentToday} / {kpi.totalEmployees} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.attendancePct}% gatnaşyk • {kpi.lateCount} gijikdi, 1 rugsatda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Wagtynda gelenler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.onTimeCount} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            08:30 – 09:00 aralygynda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertCircle size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Gijikenler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.lateCount} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.lateHighlight}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Hourglass size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi iş sagady (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.totalMonthlyHours.toLocaleString("ru-RU")} sagat
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Meýilnama: {kpi.plannedMonthlyHours.toLocaleString("ru-RU")} sagat
          </Text>
        </Card>
      </View>

      {/* Main Split: 66% / 34% */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Table */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 66 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Gündelik gatnaşyk we Tabel sanawy ({data.monthLabel})
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3"
          >
            <View className="flex-row items-center gap-3 lg:gap-4">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    className={`pb-2.5 border-b-2 ${
                      isActive ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-[14px] ${
                        isActive
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3">
            <View className="flex-1 min-w-[200px] flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Işgär ady ýa-da ID boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 text-[14px] text-slate-ink"
              />
            </View>
            <Pressable
              onPress={() =>
                setSelectedDate((prev) => {
                  const idx = ATTENDANCE_DATES.indexOf(prev);
                  return ATTENDANCE_DATES[(idx + 1) % ATTENDANCE_DATES.length];
                })
              }
              className="flex-row items-center gap-2 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white active:bg-slate-50"
            >
              <Calendar size={14} color="#64748B" />
              <Text className="text-[12.5px] font-medium text-slate-700">
                {data.dateLabel}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 660, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-600">
                  Işgär / ID
                </Text>
                <Text className="flex-[1.05] text-[12px] font-semibold text-slate-600">
                  Wezipe
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Gelen
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Giden
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Iş sagady
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Usul
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600 text-right">
                  Status
                </Text>
              </View>

              {filteredRecords.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Gatnaşyk ýazgysy tapylmady" />
                </View>
              ) : (
                filteredRecords.map((rec) => (
                  <View
                    key={rec.id}
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <View className="flex-[1.5] flex-row items-center gap-2.5 pr-2">
                      <Avatar name={rec.fullName} size="sm" />
                      <View className="flex-1">
                        <Text
                          className="text-[14px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {rec.fullName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted">
                          {rec.code}
                        </Text>
                      </View>
                    </View>
                    <Text
                      className="flex-[1.05] text-[12.5px] text-slate-700 pr-2"
                      numberOfLines={1}
                    >
                      {rec.roleTitle}
                    </Text>
                    <Text className="w-[70px] text-[14px] font-medium text-slate-700">
                      {rec.checkInTime}
                    </Text>
                    <Text className="w-[70px] text-[14px] text-slate-500">
                      {rec.checkOutTime}
                    </Text>
                    <Text className="w-[82px] text-[14px] text-slate-700">
                      {activeTab === "monthly" ? "165 sag" : rec.workHours}
                    </Text>
                    <Text className="w-[95px] text-[12.5px] text-slate-600">
                      {rec.attendanceMethod}
                    </Text>
                    <View className="w-[90px] items-end">
                      {renderTabelBadge(rec.tabelStatus)}
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 34 } : undefined}>
          {/* Monthly Summary Donut Card */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-4">
              Aýlyk Tabel Jemlemesi (Dekabr)
            </Text>

            <View className="flex-row flex-wrap items-center gap-3 lg:gap-4 mb-5">
              <View className="w-[104px] h-[104px] items-center justify-center">
                <Svg width={104} height={104} viewBox="0 0 104 104">
                  <Circle
                    cx={52}
                    cy={52}
                    r={radius}
                    stroke="#E2E8F0"
                    strokeWidth={strokeWidth}
                    fill="none"
                  />
                  <Circle
                    cx={52}
                    cy={52}
                    r={radius}
                    stroke="#991B1B"
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={progressOffset}
                    strokeLinecap="round"
                    rotation="-90"
                    origin="52, 52"
                    fill="none"
                  />
                </Svg>
                <View className="absolute items-center justify-center">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {summary.attendanceRatePct}%
                  </Text>
                </View>
              </View>

              <View className="flex-1 min-w-[150px] gap-2.5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-2 h-2 rounded-full bg-brand" />
                    <Text className="text-[14px] text-slate-600">
                      Iş günleri:
                    </Text>
                  </View>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {summary.workDays} gün
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-2 h-2 rounded-full bg-brand/60" />
                    <Text className="text-[14px] text-slate-600">
                      Jemi gijikme:
                    </Text>
                  </View>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {summary.totalLateEvents} gezek
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-2 h-2 rounded-full bg-slate-300" />
                    <Text className="text-[14px] text-slate-600">
                      Rugsat / Kesel:
                    </Text>
                  </View>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {summary.leaveOrSickDays} gün
                  </Text>
                </View>
              </View>
            </View>

            <View className="gap-2.5">
              <Button requires="hr.attendance:approve"
                label={
                  summary.approvedForAccountant
                    ? "Tabel Buhgaltere tassyklanyldy ✓"
                    : "Aýlyk tabeli tassykla (Buhgaltere)"
                }
                onPress={handleApproveTabel}
                loading={approveMutation.isPending}
                fullWidth
              />
              <ActionPressable requires="hr.attendance:edit"
                onPress={async () => {
                  try {
                    const res = await notifyLateMutation.mutateAsync();
                    showToast(res.message, "success");
                  } catch {
                    showToast("Duýduryş ibermekde näsazlyk ýüze çykdy", "error");
                  }
                }}
                disabled={notifyLateMutation.isPending}
                className="flex-row items-center justify-center gap-2 py-1.5 min-h-[44px] lg:min-h-[36px] px-4 rounded-[10px] border border-[#10B981] bg-white active:bg-emerald-50"
              >
                <MessageCircle size={15} color="#10B981" />
                <Text className="text-[14px] font-semibold text-[#10B981]">
                  Gijikenlere duýduryş iber (WhatsApp)
                </Text>
              </ActionPressable>
            </View>
          </Card>

          {/* Work Schedule & QR Settings Card */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Iş tertibi we QR Sazlamalary
            </Text>
            <View className="gap-2.5 mb-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  Iş başlangyjy:
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {schedule.workStartRange}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  Razylyk möhleti:
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {schedule.gracePeriod}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  Bellige alyş:
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {schedule.trackingMethod}
                </Text>
              </View>
            </View>
            <Button requires="hr.attendance:edit"
              label="Tertibi üýtget"
              variant="secondary"
              icon={<Settings size={15} color="#475569" />}
              onPress={() => {
                setWorkStartRange(schedule.workStartRange);
                setGracePeriod(schedule.gracePeriod);
                setTrackingMethod(schedule.trackingMethod);
                setScheduleModalOpen(true);
              }}
              fullWidth
            />
          </Card>
        </View>
      </View>

      {/* Add Attendance Mark Modal */}
      <ModalSheet
        visible={markModalOpen}
        title="Gatnaşyk bellik goş"
        subtitle="Işgäriň gelen/giden wagtyny el bilen bellige alyň"
        onClose={() => setMarkModalOpen(false)}
      >
        <View className="gap-3">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Işgär saýlaň
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {records.slice(0, 6).map((emp) => (
                <Pressable
                  key={emp.id}
                  onPress={() => setMarkEmployeeId(emp.id)}
                  className={`px-2.5 py-1.5 rounded-[8px] border ${
                    markEmployeeId === emp.id
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      markEmployeeId === emp.id ? "text-brand" : "text-slate-700"
                    }`}
                  >
                    {emp.shortName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View className="flex-row gap-3">
            <TextInput
              value={markInTime}
              onChangeText={setMarkInTime}
              placeholder="Gelen (08:55)"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
            <TextInput
              value={markOutTime}
              onChangeText={setMarkOutTime}
              placeholder="Giden (19:00)"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
          </View>
          <View className="flex-row flex-wrap gap-2">
            {(["Wagtynda", "Ýolda", "Gijikdi", "Rugsatda"] as HrTabelStatus[]).map(
              (st) => (
                <Pressable
                  key={st}
                  onPress={() => setMarkStatus(st)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    markStatus === st
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      markStatus === st ? "text-brand" : "text-slate-700"
                    }`}
                  >
                    {st}
                  </Text>
                </Pressable>
              )
            )}
          </View>
          <Button requires="hr.attendance:edit"
            label="Belligi ýatda sakla"
            onPress={handleAddMark}
            loading={addMarkMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Edit Schedule Modal */}
      <ModalSheet
        visible={scheduleModalOpen}
        title="Iş tertibini üýtget"
        subtitle="QR skan we gijikme düzgünlerini sazlaň"
        onClose={() => setScheduleModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={workStartRange}
            onChangeText={setWorkStartRange}
            placeholder="Iş başlangyjy"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={gracePeriod}
            onChangeText={setGracePeriod}
            placeholder="Razylyk möhleti"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={trackingMethod}
            onChangeText={setTrackingMethod}
            placeholder="Bellige alyş usuly"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button requires="hr.attendance:edit"
            label="Sazlamany ýatda sakla"
            onPress={handleSaveSchedule}
            loading={scheduleMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
