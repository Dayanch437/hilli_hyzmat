import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Calendar,
  Check,
  ChevronDown,
  Clock,
  FileArchive,
  FileText,
  HeartPulse,
  Plus,
  Search,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useApproveHrLeaveMutation,
  useCreateHrLeaveOrderMutation,
  useHrEmployeesQuery,
  useHrLeaveDocumentsQuery,
  useUploadHrDocumentMutation,
} from "@/hooks/useHrQueries";
import { printDocument, notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { HrLeaveCategory, HrLeaveRequest } from "@/types/crm";

type LeaveTab = "pending" | "approved" | "sick" | "order";

const LEAVE_TYPE_FILTERS = [
  "Ähli rugsatlar",
  "Zähmet rugsat",
  "Resminama",
  "Kesel haty",
] as const;

export function HrLeaveDocumentsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrLeaveDocumentsQuery();
  const { data: employeesData } = useHrEmployeesQuery();
  const actionMutation = useApproveHrLeaveMutation();
  const createMutation = useCreateHrLeaveOrderMutation();
  const uploadMutation = useUploadHrDocumentMutation();

  const [activeTab, setActiveTab] = useState<LeaveTab>("pending");
  const [localSearch, setLocalSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>(LEAVE_TYPE_FILTERS[0]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("Zähmet rugsady buýrugy № 45 (PDF)");
  const [previewReq, setPreviewReq] = useState<HrLeaveRequest | null>(null);

  const [employeeId, setEmployeeId] = useState("hr-emp-1");
  const [requestType, setRequestType] = useState("Zähmet rugsat (Arza)");
  const [durationLabel, setDurationLabel] = useState("3 gün");
  const [periodLabel, setPeriodLabel] = useState("25 Dek – 28 Dek");
  const [reason, setReason] = useState("Şahsy sebäp");
  const [category, setCategory] = useState<HrLeaveCategory>("pending");

  const requests = data?.requests ?? [];
  const balances = data?.balances ?? [];
  const templates = data?.templates ?? [];
  const kpi = data?.kpi;
  const tabCounts = data?.tabCounts;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (activeTab === "approved" && req.status !== "Tassyklanan") {
        return false;
      }
      if (activeTab === "sick" && req.category !== "sick") return false;
      if (activeTab === "order" && req.category !== "order") return false;
      if (typeFilter === "Zähmet rugsat" && !req.requestType.toLowerCase().includes("rugsat")) {
        return false;
      }
      if (typeFilter === "Resminama" && !req.requestType.toLowerCase().includes("nusga")) {
        return false;
      }
      if (typeFilter === "Kesel haty" && req.category !== "sick") {
        return false;
      }
      if (!effectiveSearch) return true;
      return (
        req.employeeName.toLowerCase().includes(effectiveSearch) ||
        req.employeeCode.toLowerCase().includes(effectiveSearch) ||
        req.requestType.toLowerCase().includes(effectiveSearch) ||
        req.reason.toLowerCase().includes(effectiveSearch)
      );
    });
  }, [requests, activeTab, typeFilter, effectiveSearch]);

  const handleAction = async (id: string, action: "approve" | "reject") => {
    try {
      const res = await actionMutation.mutateAsync({ id, action });
      showToast(res.message, action === "approve" ? "success" : "info");
    } catch {
      showToast("Amaly ýerine ýetirmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreate = async () => {
    try {
      const res = await createMutation.mutateAsync({
        employeeId,
        requestType,
        durationLabel,
        periodLabel,
        reason,
        category,
      });
      setCreateModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Buýruk döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi || !tabCounts) {
    return (
      <View className="py-12">
        <LoadingState label="Rugsatlar we resminamalar ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: LeaveTab; label: string; count: number }[] = [
    { key: "pending", label: "Arzalar (Garaşýan)", count: tabCounts.pending },
    { key: "approved", label: "Tassyklananlar", count: tabCounts.approved },
    { key: "sick", label: "Kesel hatlary", count: tabCounts.sick },
    { key: "order", label: "Buýruklar", count: tabCounts.orders },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Rugsat & Resminamalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Rugsatlar we Resminamalar Dolandyryşy (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Işgärleriň rugsat arzalary, zähmet rugsatlary, kesel hatlary,
            buýruklar we kadr resminamalary.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button requires="hr.leave-documents:export"
            label="Resminama arhiwi (PDF)"
            variant="secondary"
            size="sm"
            icon={<FileArchive size={15} color="#475569" />}
            onPress={() => printDocument("Kadr resminamalary", [{ table: { headers: ["Işgär","Görnüşi","Möhlet","Döwür","Sebäp","Status"], rows: filteredRequests.map((r) => [r.employeeName, r.requestType, r.durationLabel, r.periodLabel, r.reason, r.status]) } }])}
          />
          <Button requires="hr.leave-documents:edit"
            label="Täze rugsat / Buýruk döret"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Garaşýan arzalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.pendingCount} arza
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Tassyklama garaşýan rugsatlar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Zähmet rugsadynda
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.onLeaveCount} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.onLeaveDetail}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <HeartPulse size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Kesel haty (Bolniçnyý)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.sickLeaveCount} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu gün aktiw kesel haty ýok
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu aýky buýruklar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.monthlyOrdersCount} buýruk
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Kadrlar boýunça resmileşdirilen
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
            Rugsat Arzalary we Kadr Buýruklary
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

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3">
            <View className="flex-1 min-w-[200px] flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Işgär ady, arza görnüşi ýa-da ID boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 text-[14px] text-slate-ink"
              />
            </View>
            <Pressable
              onPress={() =>
                setTypeFilter((prev) => {
                  const idx = LEAVE_TYPE_FILTERS.indexOf(
                    prev as (typeof LEAVE_TYPE_FILTERS)[number]
                  );
                  return LEAVE_TYPE_FILTERS[
                    (idx + 1) % LEAVE_TYPE_FILTERS.length
                  ];
                })
              }
              className="flex-row items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white active:bg-slate-50"
            >
              <Text className="text-[12.5px] font-medium text-slate-700">
                {typeFilter}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 720, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.35] text-[12px] font-semibold text-slate-600">
                  Işgär / ID
                </Text>
                <Text className="flex-[1.1] text-[12px] font-semibold text-slate-600">
                  Arza / Resminama
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Möhleti
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Döwri
                </Text>
                <Text className="flex-[1.05] text-[12px] font-semibold text-slate-600">
                  Sebäbi / Düşündiriş
                </Text>
                <Text className="w-[155px] text-[12px] font-semibold text-slate-600 text-right">
                  Hereket
                </Text>
              </View>

              {filteredRequests.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Bu bölümde arza tapylmady" />
                </View>
              ) : (
                filteredRequests.map((req) => (
                  <View
                    key={req.id}
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <View className="flex-[1.35] flex-row items-center gap-2.5 pr-2">
                      <Avatar name={req.employeeName} size="sm" />
                      <View className="flex-1">
                        <Text
                          className="text-[14px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {req.employeeName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted">
                          {req.employeeCode}
                        </Text>
                      </View>
                    </View>
                    <Text
                      className="flex-[1.1] text-[12.5px] text-slate-700 pr-2"
                      numberOfLines={2}
                    >
                      {req.requestType}
                    </Text>
                    <Text className="w-[70px] text-[12.5px] font-medium text-slate-700">
                      {req.durationLabel}
                    </Text>
                    <Text className="w-[100px] text-[12.5px] text-slate-600 pr-1">
                      {req.periodLabel}
                    </Text>
                    <Text
                      className="flex-[1.05] text-[12.5px] text-slate-600 pr-2"
                      numberOfLines={2}
                    >
                      {req.reason}
                    </Text>
                    <View className="w-[155px] flex-row items-center justify-end gap-1.5">
                      {req.status === "Garaşýar" ? (
                        <>
                          <ActionPressable requires="hr.leave-documents:approve"
                            onPress={() => handleAction(req.id, "approve")}
                            className="px-2.5 py-1.5 rounded-[7px] bg-[#10B981] active:opacity-90"
                          >
                            <Text className="text-[12px] font-semibold text-white">
                              Tassykla
                            </Text>
                          </ActionPressable>
                          <ActionPressable requires="hr.leave-documents:approve"
                            onPress={() => handleAction(req.id, "reject")}
                            className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                          >
                            <Text className="text-[12px] font-medium text-slate-700">
                              Ret et
                            </Text>
                          </ActionPressable>
                        </>
                      ) : req.status === "Rugsatda" ? (
                        <>
                          <View className="px-2 py-1 rounded-[6px] bg-[#DBEAFE]">
                            <Text className="text-[11px] font-semibold text-[#1D4ED8]">
                              Rugsatda
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => setPreviewReq(req)}
                            className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white"
                          >
                            <Text className="text-[12px] font-medium text-slate-700">
                              Buýruk
                            </Text>
                          </Pressable>
                        </>
                      ) : (
                        <>
                          <View className="flex-row items-center gap-1">
                            <Check size={13} color="#15803D" />
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              {req.status}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => setPreviewReq(req)}
                            className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white"
                          >
                            <Text className="text-[12px] font-medium text-slate-700">
                              Gör
                            </Text>
                          </Pressable>
                        </>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 34 } : undefined}>
          {/* Leave Balances */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Zähmet Rugsatlarynyň Galyndylary
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5 mb-3">
              Işgärleriň ýyllyk rugsat gün galyndysy
            </Text>
            <View className="gap-2.5 mb-4">
              {balances.map((b) => (
                <View
                  key={b.employeeId}
                  className="flex-row items-center justify-between border-b border-dotted border-slate-200 pb-1.5"
                >
                  <Text className="text-[14px] text-slate-700">
                    • {b.employeeName}
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {b.remainingDays} gün galdy
                  </Text>
                </View>
              ))}
            </View>
            <Button requires="hr.leave-documents:export"
              label="Rugsat hasabatyny ýükle (PDF)"
              variant="secondary"
              onPress={() => printDocument("Zähmet rugsatlarynyň galyndysy", [{ table: { headers: ["Işgär","Galan gün"], rows: balances.map((r) => [r.employeeName, r.remainingDays]) } }])}
              fullWidth
            />
          </Card>

          {/* Templates Card */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Resminama Şablonlary & Buýruklar
            </Text>
            <View className="gap-2.5 mb-4">
              {templates.map((tpl) => (
                <Pressable
                  key={tpl.id}
                  onPress={() => notConnected(tpl.title)}
                  className="flex-row items-center gap-2 py-1 active:opacity-75"
                >
                  <FileText size={15} color="#64748B" />
                  <Text className="text-[14px] text-slate-700 flex-1">
                    {tpl.title}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Button requires="hr.leave-documents:edit"
              label="Resminama ýükle / Skanerle"
              icon={<Plus size={15} color="#FFFFFF" />}
              onPress={() => setUploadModalOpen(true)}
              fullWidth
            />
          </Card>
        </View>
      </View>

      {/* Create Modal */}
      <ModalSheet
        visible={createModalOpen}
        title="Täze rugsat / Buýruk döret"
        subtitle="Işgär üçin rugsat arzasyny ýa-da kadr buýrugyny resmileşdiriň"
        onClose={() => setCreateModalOpen(false)}
      >
        <View className="gap-3">
          <View className="flex-row flex-wrap gap-2">
            {(employeesData?.employees ?? []).slice(0, 6).map((emp) => (
              <Pressable
                key={emp.id}
                onPress={() => setEmployeeId(emp.id)}
                className={`px-2.5 py-1.5 rounded-[8px] border ${
                  employeeId === emp.id
                    ? "bg-[#FEF2F2] border-brand"
                    : "bg-white border-slate-border"
                }`}
              >
                <Text
                  className={`text-[12px] font-medium ${
                    employeeId === emp.id ? "text-brand" : "text-slate-700"
                  }`}
                >
                  {emp.shortName}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={requestType}
            onChangeText={setRequestType}
            placeholder="Arza / Buýruk görnüşi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-3">
            <TextInput
              value={durationLabel}
              onChangeText={setDurationLabel}
              placeholder="Möhleti (3 gün)"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
            <TextInput
              value={periodLabel}
              onChangeText={setPeriodLabel}
              placeholder="Döwri"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
          </View>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Sebäbi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-2">
            {(
              [
                ["pending", "Arza"],
                ["order", "Buýruk"],
                ["sick", "Kesel haty"],
              ] as [HrLeaveCategory, string][]
            ).map(([k, lbl]) => (
              <Pressable
                key={k}
                onPress={() => setCategory(k)}
                className={`px-3 py-1.5 rounded-[8px] border ${
                  category === k
                    ? "bg-[#FEF2F2] border-brand"
                    : "bg-white border-slate-border"
                }`}
              >
                <Text
                  className={`text-[12px] font-medium ${
                    category === k ? "text-brand" : "text-slate-700"
                  }`}
                >
                  {lbl}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button requires="hr.leave-documents:edit"
            label="Döret we hasaba al"
            onPress={handleCreate}
            loading={createMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Upload / Scan Document Modal */}
      <ModalSheet
        visible={uploadModalOpen}
        title="Resminama ýükle / Skanerle"
        subtitle="Kadr resminamasyny ýa-da skanerlenen buýrugy arhiwe goşuň"
        onClose={() => setUploadModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={uploadTitle}
            onChangeText={setUploadTitle}
            placeholder="Resminama ady (PDF / Skan)"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button requires="hr.leave-documents:edit"
            label="Ýükle we arhiwe geçir"
            loading={uploadMutation.isPending}
            onPress={async () => {
              try {
                const res = await uploadMutation.mutateAsync({
                  title: uploadTitle,
                });
                setUploadModalOpen(false);
                showToast(res.message, "success");
              } catch {
                showToast("Resminamany ýüklemekde näsazlyk ýüze çykdy", "error");
              }
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Preview Modal */}
      <ModalSheet
        visible={Boolean(previewReq)}
        title={previewReq?.requestType || "Resminama"}
        subtitle={`${previewReq?.employeeName} (${previewReq?.employeeCode})`}
        onClose={() => setPreviewReq(null)}
      >
        {previewReq ? (
          <View className="gap-3">
            <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-slate-border gap-2">
              <Text className="text-[14px] text-slate-700">
                Möhleti: <Text className="font-bold">{previewReq.durationLabel}</Text>
              </Text>
              <Text className="text-[14px] text-slate-700">
                Döwri: <Text className="font-bold">{previewReq.periodLabel}</Text>
              </Text>
              <Text className="text-[14px] text-slate-700">
                Sebäbi: <Text className="font-bold">{previewReq.reason}</Text>
              </Text>
              <Text className="text-[14px] text-slate-700">
                Status: <Text className="font-bold">{previewReq.status}</Text>
              </Text>
            </View>
            <Button
              requires="hr.leave-documents:export"
              label="PDF görnüşinde çap et"
              onPress={() => {
                printDocument(previewReq.requestType, [{ facts: [
                  ["Işgär", `${previewReq.employeeName} (${previewReq.employeeCode})`],
                  ["Möhleti", previewReq.durationLabel],
                  ["Döwri", previewReq.periodLabel],
                  ["Sebäbi", previewReq.reason],
                  ["Status", previewReq.status],
                ] }]);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
