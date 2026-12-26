import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Briefcase,
  CalendarCheck,
  FileCheck,
  FileSpreadsheet,
  Plus,
  Printer,
  Search,
  Users,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useActionHrLeaveMutation,
  useCreateHrEmployeeMutation,
  useExportHrTabelMutation,
  useHrDashboardQuery,
} from "@/hooks/useHrQueries";
import { HrDashboardTab, useHrStore } from "@/store/hrStore";
import { notConnected } from "@/lib/fileActions";
import { parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { HrAttendanceStatus, HrDepartmentKey } from "@/types/crm";

const FEATURED_DASHBOARD_CODES = [
  "#SK-042",
  "#SYL-014",
  "#SK-055",
  "#SK-018",
  "#SK-031",
];

function renderStatusBadge(status: HrAttendanceStatus) {
  if (status === "Işde") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">Işde</Text>
      </View>
    );
  }
  if (status === "Ýolda") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">Ýolda</Text>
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

export function HrDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrDashboardQuery();
  const leaveActionMutation = useActionHrLeaveMutation();
  const createEmployeeMutation = useCreateHrEmployeeMutation();
  const exportTabelMutation = useExportHrTabelMutation();

  const activeTab = useHrStore((s) => s.dashboardTab);
  const setActiveTab = useHrStore((s) => s.setDashboardTab);
  const localSearch = useHrStore((s) => s.dashboardSearch);
  const setLocalSearch = useHrStore((s) => s.setDashboardSearch);
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [createdPasswordInfo, setCreatedPasswordInfo] = useState<{
    fullName: string;
    phone: string;
    temporaryPassword: string | null;
  } | null>(null);

  const [fullName, setFullName] = useState("");
  const [roleTitle, setRoleTitle] = useState("Satyjy");
  const [department, setDepartment] = useState<HrDepartmentKey>("sales");
  const [phone, setPhone] = useState("+993 65 ");
  const [passport, setPassport] = useState("I-AŞ ");
  const [contractType, setContractType] = useState<"Möhletsiz" | "Synag 3 aý">(
    "Synag 3 aý"
  );
  const [baseSalary, setBaseSalary] = useState("4000");

  const employees = data?.employees ?? [];
  const pendingRequests = data?.pendingRequests ?? [];
  const kpi = data?.kpi;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredEmployees = useMemo(() => {
    const matched = employees.filter((emp) => {
      if (
        activeTab === "present" &&
        emp.dailyStatus !== "Işde" &&
        emp.dailyStatus !== "Ýolda"
      ) {
        return false;
      }
      if (activeTab === "late" && emp.dailyStatus !== "Gijikdi") return false;
      if (activeTab === "leave" && emp.dailyStatus !== "Rugsatda") return false;
      if (!effectiveSearch) return true;
      return (
        emp.fullName.toLowerCase().includes(effectiveSearch) ||
        emp.code.toLowerCase().includes(effectiveSearch) ||
        emp.roleTitle.toLowerCase().includes(effectiveSearch)
      );
    });
    if (activeTab === "all" && !effectiveSearch) {
      const rank = (code: string) => {
        const i = FEATURED_DASHBOARD_CODES.indexOf(code);
        return i === -1 ? 99 : i;
      };
      return [...matched].sort((a, b) => rank(a.code) - rank(b.code));
    }
    return matched;
  }, [employees, activeTab, effectiveSearch]);

  const handleLeaveAction = async (id: string, action: "approve" | "reject") => {
    try {
      const res = await leaveActionMutation.mutateAsync({ id, action });
      showToast(res.message, action === "approve" ? "success" : "info");
    } catch {
      showToast("Amaly ýerine ýetirmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateEmployee = async () => {
    if (!fullName.trim()) {
      showToast("Işgäriň adyny we familiýasyny giriziň", "error");
      return;
    }
    const baseSalaryTmt = parseAmount(baseSalary);
    if (baseSalaryTmt === null) {
      showToast("Dogry möçber giriziň", "error");
      return;
    }
    try {
      const res = await createEmployeeMutation.mutateAsync({
        fullName,
        roleTitle,
        department,
        phone,
        passport,
        contractType,
        baseSalaryTmt: baseSalaryTmt,
      });
      const tempPass = (res as { temporaryPassword?: string | null }).temporaryPassword;
      setHireModalOpen(false);
      setCreatedPasswordInfo({
        fullName,
        phone,
        temporaryPassword: tempPass ?? null,
      });
      setFullName("");
      showToast(res.message, "success");
    } catch {
      showToast("Işgäri kabul etmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Kadrlar bölümi paneli ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: HrDashboardTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli işgärler", count: kpi.totalEmployees },
    { key: "present", label: "Şu gün işde", count: kpi.presentToday },
    { key: "late", label: "Gijikenler", count: kpi.lateCount },
    { key: "leave", label: "Rugsatda", count: kpi.onLeaveCount },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] text-slate-muted">Esasy</Text>
          <Text className="text-[12px] text-slate-400">›</Text>
          <Text className="text-[12px] font-medium text-slate-600">
            Kadrlar bölümi (HR)
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Kadrlar Bölümi (HR) — Esasy Panel
        </Text>
        <Text className="text-[14px] text-slate-muted">
          Işgärler bazasy, gündelik gatnaşyk (tabel), zähmet şertnamalary,
          rugsatlar we işe kabul ediş gözegçiligi.
        </Text>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi işgärler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.totalEmployees} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.permanentCount} hemişelik • {kpi.probationCount} synag
            möhletinde
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CalendarCheck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu günki gatnaşyk
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.presentToday} / {kpi.totalEmployees} işde
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.lateCount} gijikdi • {kpi.onLeaveCount} zähmet rugsadynda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Briefcase size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Açyk wakansiýalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.openVacancies} wezipe
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Satyjy, Ussa • {kpi.totalCandidates} kandidat
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileCheck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Resminama & Şertnama
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.docsCompletionPct}% Doly
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ähli zähmet şertnamalary aktiw
          </Text>
        </Card>
      </View>

      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 65 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Işgärler bazasy we Gündelik Tabel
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
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white mb-3">
            <Search size={15} color="#94A3B8" />
            <TextInput
              value={localSearch}
              onChangeText={setLocalSearch}
              placeholder="Işgär ady, wezipesi ýa-da ID..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 text-[14px] text-slate-ink"
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 580, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-600">
                  Işgär / ID
                </Text>
                <Text className="flex-[1.1] text-[12px] font-semibold text-slate-600">
                  Wezipe
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Gelen wagty
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Şertnama
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600 text-right">
                  Status
                </Text>
              </View>

              {filteredEmployees.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Gözleg boýunça işgär tapylmady" />
                </View>
              ) : (
                filteredEmployees.slice(0, 5).map((emp) => (
                  <Pressable
                    key={emp.id}
                    onPress={() => router.push("/hr/employees" as never)}
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100 active:bg-slate-50"
                  >
                    <View className="flex-[1.5] flex-row items-center gap-2.5 pr-2">
                      <Avatar name={emp.fullName} size="sm" />
                      <View className="flex-1">
                        <Text
                          className="text-[14px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {emp.fullName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted">
                          {emp.code}
                        </Text>
                      </View>
                    </View>
                    <Text
                      className="flex-[1.1] text-[14px] text-slate-700 pr-2"
                      numberOfLines={1}
                    >
                      {emp.roleTitle}
                    </Text>
                    <Text className="w-[95px] text-[14px] font-medium text-slate-700">
                      {emp.checkInTime}
                    </Text>
                    <Text className="w-[100px] text-[14px] text-slate-600">
                      {emp.contractType}
                    </Text>
                    <View className="w-[90px] items-end">
                      {renderStatusBadge(emp.dailyStatus)}
                    </View>
                  </Pressable>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 35 } : undefined}>
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Rugsat we Arza Soraglary ({pendingRequests.length})
            </Text>
            {pendingRequests.length === 0 ? (
              <Text className="text-[14px] text-slate-muted py-4 text-center">
                Garaşýan arza ýok
              </Text>
            ) : (
              <View className="gap-3">
                {pendingRequests.map((req) => (
                  <View
                    key={req.id}
                    className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-slate-border gap-2.5"
                  >
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {req.quickSummary ||
                        `${req.employeeName} — ${req.requestType}`}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      {req.isDocumentRequest ? (
                        <ActionPressable requires="hr.leave-documents:approve"
                          onPress={() => handleLeaveAction(req.id, "approve")}
                          className="px-3.5 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                        >
                          <Text className="text-[12.5px] font-semibold text-slate-ink">
                            Taýýarla
                          </Text>
                        </ActionPressable>
                      ) : (
                        <>
                          <ActionPressable requires="hr.leave-documents:approve"
                            onPress={() => handleLeaveAction(req.id, "approve")}
                            className="px-3.5 py-1.5 rounded-[8px] bg-[#10B981] active:opacity-90"
                          >
                            <Text className="text-[12.5px] font-semibold text-white">
                              Tassykla
                            </Text>
                          </ActionPressable>
                          <ActionPressable requires="hr.leave-documents:approve"
                            onPress={() => handleLeaveAction(req.id, "reject")}
                            className="px-3.5 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                          >
                            <Text className="text-[12.5px] font-medium text-slate-700">
                              Ret et
                            </Text>
                          </ActionPressable>
                        </>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Kadrlar Amallary (Çalt)
            </Text>
            <View className="gap-2.5">
              <Button requires="hr.employees:edit"
                label="Täze işgär kabul et (Resmileşdir)"
                icon={<Plus size={16} color="#FFFFFF" />}
                onPress={() => setHireModalOpen(true)}
                fullWidth
              />
              <Button requires="hr.attendance:export"
                label="Aýlyk tabel hasabatyny döret (Excel/PDF)"
                variant="secondary"
                icon={<FileSpreadsheet size={16} color="#475569" />}
                loading={exportTabelMutation.isPending}
                onPress={async () => {
                  try {
                    const res = await exportTabelMutation.mutateAsync();
                    showToast(`${res.message} (${res.fileName})`, "success");
                  } catch {
                    showToast("Tabel hasabatyny ýüklemekde näsazlyk", "error");
                  }
                }}
                fullWidth
              />
              <Button
                label="Zähmet şertnamasyny çap et"
                variant="secondary"
                icon={<Printer size={16} color="#475569" />}
                onPress={() => notConnected("Zähmet şertnamasynyň şablony")}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={hireModalOpen}
        title="Täze işgär kabul et (Resmileşdir)"
        subtitle="Işgäriň esasy maglumatlaryny we zähmet şertnamasyny giriziň"
        onClose={() => setHireModalOpen(false)}
      >
        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Doly ady we familiýasy
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Mysal: Kemal Orazow"
              className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px] text-slate-ink"
            />
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Wezipe
              </Text>
              <TextInput
                value={roleTitle}
                onChangeText={setRoleTitle}
                className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Esasy aýlyk (TMT)
              </Text>
              <TextInput
                value={baseSalary}
                onChangeText={setBaseSalary}
                keyboardType="numeric"
                className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px] text-slate-ink"
              />
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Telefon belgisi
              </Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Pasport belgisi
              </Text>
              <TextInput
                value={passport}
                onChangeText={setPassport}
                className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px] text-slate-ink"
              />
            </View>
          </View>
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Bölüm we Şertnama görnüşi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  ["sales", "Satyjylar"],
                  ["office", "Kassa & Ofis"],
                  ["delivery", "Eltip beriji / Ussa"],
                ] as [HrDepartmentKey, string][]
              ).map(([key, label]) => (
                <Pressable
                  key={key}
                  onPress={() => setDepartment(key)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    department === key
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      department === key ? "text-brand" : "text-slate-700"
                    }`}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
              {(["Synag 3 aý", "Möhletsiz"] as const).map((ct) => (
                <Pressable
                  key={ct}
                  onPress={() => setContractType(ct)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    contractType === ct
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      contractType === ct ? "text-brand" : "text-slate-700"
                    }`}
                  >
                    {ct}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View className="pt-2">
            <Button requires="hr.employees:edit"
              label="Resmileşdir we bazaga goş"
              onPress={handleCreateEmployee}
              loading={createEmployeeMutation.isPending}
              fullWidth
            />
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(createdPasswordInfo)}
        title="Işgär goşuldy"
        subtitle={createdPasswordInfo?.fullName ?? ""}
        onClose={() => setCreatedPasswordInfo(null)}
      >
        <View className="gap-3">
          {createdPasswordInfo?.temporaryPassword ? (
            <>
              <Text className="text-[13px] text-slate-600">
                Bu wagtlaýyn parol diňe bir gezek görkezilýär. Işgäre beriň:
              </Text>
              <Text selectable className="text-[14px] text-slate-700">
                Telefon: {createdPasswordInfo.phone}
              </Text>
              <Text selectable className="text-[18px] font-bold text-brand">
                Parol: {createdPasswordInfo.temporaryPassword}
              </Text>
            </>
          ) : (
            <Text className="text-[13.5px] text-slate-600">
              Işgär bazaga goşuldy. Başlyk rol we panel berýänçä ulgama giriş
              açyk däl.
            </Text>
          )}
          <Button
            label="Belläp aldym"
            onPress={() => setCreatedPasswordInfo(null)}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
