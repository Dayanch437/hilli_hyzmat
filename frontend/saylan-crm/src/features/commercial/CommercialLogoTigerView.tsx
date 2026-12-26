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
  Check,
  CheckCircle2,
  ChevronDown,
  Database,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Search,
  Tag,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useApproveLogoTigerPriceListMutation,
  useCommercialLogoTigerQuery,
  useCreateCommercialDirectiveMutation,
  useRejectLogoTigerPriceListMutation,
  useSyncCommercialLogoTigerMutation,
} from "@/hooks/useCommercialQueries";
import { exportCsv } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { CommercialLogoTigerOpStatus } from "@/types/commercial";

type LogoTigerTabKey = "all" | "invoices" | "pricing" | "pending";

function renderOpStatusBadge(status: CommercialLogoTigerOpStatus) {
  if (status === "Garaşylýar") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Garaşylýar
        </Text>
      </View>
    );
  }
  if (status === "Ret edildi") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
          Ret edildi
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        {status}
      </Text>
    </View>
  );
}

export function CommercialLogoTigerView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCommercialLogoTigerQuery();
  const syncMutation = useSyncCommercialLogoTigerMutation();
  const approveMutation = useApproveLogoTigerPriceListMutation();
  const rejectMutation = useRejectLogoTigerPriceListMutation();
  const directiveMutation = useCreateCommercialDirectiveMutation();

  const [activeTab, setActiveTab] = useState<LogoTigerTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("all");
  const [operatorMenuOpen, setOperatorMenuOpen] = useState(false);
  const [selectedOpId, setSelectedOpId] = useState("lt-2026-418");

  // Modals
  const [directiveModalOpen, setDirectiveModalOpen] = useState(false);
  const [directiveOperator, setDirectiveOperator] = useState("Röwşen A.");
  const [directiveText, setDirectiveText] = useState("");
  const [logsModalOpen, setLogsModalOpen] = useState(false);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const operations = data?.operations ?? [];

  const selectedOp = useMemo(() => {
    return (
      operations.find((o) => o.id === selectedOpId) ?? operations[0] ?? null
    );
  }, [operations, selectedOpId]);

  const filteredOperations = useMemo(() => {
    let list = operations;
    if (activeTab === "invoices") {
      list = list.filter((o) => o.category === "invoice");
    } else if (activeTab === "pricing") {
      list = list.filter((o) => o.category === "pricing");
    } else if (activeTab === "pending") {
      list = list.filter((o) => o.isPendingApproval);
    }

    if (operatorFilter !== "all") {
      list = list.filter((o) => o.operatorName === operatorFilter);
    }

    if (!effectiveSearch) return list;
    return list.filter(
      (o) =>
        o.docCode.toLowerCase().includes(effectiveSearch) ||
        o.operatorName.toLowerCase().includes(effectiveSearch) ||
        o.typeLabel.toLowerCase().includes(effectiveSearch) ||
        o.summary.toLowerCase().includes(effectiveSearch)
    );
  }, [operations, activeTab, operatorFilter, effectiveSearch]);

  const handleSyncErp = async () => {
    try {
      const res = await syncMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("ERP sinkronizasiýasynda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleApproveSelected = async () => {
    if (!selectedOp) return;
    try {
      const res = await approveMutation.mutateAsync(selectedOp.id);
      showToast(res.message, "success");
    } catch {
      showToast("Tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleRejectSelected = async () => {
    if (!selectedOp) return;
    try {
      const res = await rejectMutation.mutateAsync(selectedOp.id);
      showToast(res.message, "info");
    } catch {
      showToast("Ret etmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendOperatorDirective = async () => {
    if (!directiveText.trim()) {
      showToast("Görkezme tekstini giriziň", "error");
      return;
    }
    try {
      const res = await directiveMutation.mutateAsync({
        recipientId: directiveOperator === "Röwşen A." ? "op-rowsen" : "op-selbi",
        recipientName: directiveOperator,
        title: directiveText.trim(),
      });
      setDirectiveModalOpen(false);
      setDirectiveText("");
      showToast(res.message, "success");
    } catch {
      showToast("Görkezme ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Logo Tiger ERP gözegçiligi ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts, operators, logs, apiBannerText } = data;

  const tabs: { key: LogoTigerTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli amallar", count: counts.all },
    { key: "invoices", label: "Fakturalar", count: counts.invoices },
    { key: "pricing", label: "Bahalar & SKU", count: counts.pricing },
    { key: "pending", label: "Tassyklama garaşýan", count: counts.pending },
  ];

  const operatorOptions = [
    { value: "all", label: "Ähli operatorlar" },
    ...operators.map((op) => ({ value: op.name, label: op.name })),
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Logo Tiger Operatory
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Logo Tiger Operatory we ERP Gözegçiligi
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Fakturalaryň, nakladnoýlaryň, bahalar listiniň we Logo Tiger ERP
            operatorlarynyň gündelik iş gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.logo-tiger-operator:export"
            label="Logo Tiger hasabaty (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() => exportCsv("tiger-amallar", ["Resminama","Operator","Görnüşi","Beýany","Wagt","Status"], filteredOperations.map((r) => [r.docCode, r.operatorName, r.typeLabel, r.summary, r.time, r.status]))}
          />
          <Button requires="commercial.logo-tiger-operator:edit"
            label="ERP Sinkronizasiýa"
            icon={<RefreshCw size={15} color="#FFFFFF" />}
            loading={syncMutation.isPending}
            onPress={handleSyncErp}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Operatorlar (Aktiw)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeOperatorsCount} / {kpi.totalOperatorsCount} işde
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.operatorsSubtext}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Geçirilen fakturalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.invoicesCount} faktura
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dekabr • 100% Logo Tiger deň
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Tag size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Täzelenen bahalar / SKU
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.updatedSkuCount} haryt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Tassyklama garaşýan: {kpi.pendingListsCount} list
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              ERP tapawut / Säwlik
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.erpErrorsCount} säwlik
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Soňky barlag: {kpi.lastCheckTime}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Logo Tiger Amallary we Operatorlar Sanawy
          </Text>

          {/* Underline Tabs */}
          <View className="flex-row flex-wrap gap-5 border-b border-[#E2E8F0] mt-3">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  className={`pb-2.5 border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Search Bar + Operator Filter */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4 relative z-20">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Faktura #, operator, sargyt # ýa-da SKU boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setOperatorMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-ink">
                  {operatorOptions.find((o) => o.value === operatorFilter)
                    ?.label ?? "Ähli operatorlar"}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {operatorMenuOpen && (
                <View className="absolute right-0 top-[44px] w-[175px] bg-white border border-[#E2E8F0] rounded-[10px] py-1 shadow-sm z-30">
                  {operatorOptions.map((opt) => (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        setOperatorFilter(opt.value);
                        setOperatorMenuOpen(false);
                      }}
                      className={`px-3 py-2 flex-row items-center justify-between ${
                        operatorFilter === opt.value ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          operatorFilter === opt.value
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                      {operatorFilter === opt.value && (
                        <Check size={13} color="#991B1B" />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Selectable Operations Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[690px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="w-[122px] text-[12px] font-semibold text-slate-600">
                  Amal / Faktura #
                </Text>
                <Text className="w-[122px] text-[12px] font-semibold text-slate-600">
                  Operator
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600">
                  Görnüşi
                </Text>
                <Text className="flex-1 min-w-[175px] text-[12px] font-semibold text-slate-600">
                  Maglumat / Sargyt
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Wagt
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredOperations.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Amal tapylmady"
                    description="Gözleg şertine laýyk gelýän Logo Tiger amaly ýok."
                  />
                </View>
              ) : (
                filteredOperations.map((op) => {
                  const isSelected = selectedOp?.id === op.id;
                  return (
                    <Pressable
                      key={op.id}
                      onPress={() => setSelectedOpId(op.id)}
                      className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 ${
                        isSelected
                          ? "bg-[#FEF2F2]/80 border-l-[3px] border-l-[#991B1B]"
                          : "bg-white"
                      }`}
                    >
                      <Text className="w-[122px] text-[12.5px] font-bold text-slate-ink">
                        {op.docCode}
                      </Text>

                      <View className="w-[122px] flex-row items-center gap-2 pr-2">
                        <Avatar name={op.operatorName} size="sm" />
                        <Text
                          className="text-[12.5px] font-medium text-slate-ink flex-1"
                          numberOfLines={1}
                        >
                          {op.operatorName}
                        </Text>
                      </View>

                      <Text
                        className="w-[104px] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {op.typeLabel}
                      </Text>

                      <Text
                        className="flex-1 min-w-[175px] text-[12.5px] text-slate-800 pr-2"
                        numberOfLines={1}
                      >
                        {op.summary}
                      </Text>

                      <Text className="w-[92px] text-[12px] text-slate-muted">
                        {op.time}
                      </Text>

                      <View className="w-[104px] items-start">
                        {renderOpStatusBadge(op.status)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Selected Operation / Pending Approval */}
          {selectedOp && (
            <Card className="rounded-[12px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                {selectedOp.isPendingApproval
                  ? `Tassyklama Garaşýan — ${selectedOp.docCode}`
                  : `Saýlanan Amal — ${selectedOp.docCode}`}
              </Text>

              <View className="flex-row items-center gap-3 mt-3.5">
                <Avatar name={selectedOp.operatorName} size="lg" />
                <View className="flex-1 gap-1">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {selectedOp.operatorName} ({selectedOp.operatorCode})
                  </Text>
                  <View className="self-start px-2.5 py-0.5 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA]">
                    <Text className="text-[11px] font-semibold text-[#991B1B]">
                      {selectedOp.operatorRole}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Key-value details */}
              <View className="mt-4 gap-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Amal görnüşi
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOp.detailTypeLabel}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Üýtgeýän haryt
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOp.detailScopeLabel}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Logo Tiger bazasy
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOp.databaseLabel}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">Status</Text>
                  <Text
                    className={`text-[12.5px] font-semibold text-right ${
                      selectedOp.isPendingApproval
                        ? "text-[#D97706]"
                        : selectedOp.status === "Ret edildi"
                        ? "text-[#B91C1C]"
                        : "text-[#15803D]"
                    }`}
                  >
                    {selectedOp.detailStatusLabel}
                  </Text>
                </View>
              </View>

              {/* Action Buttons */}
              {selectedOp.isPendingApproval ? (
                <View className="flex-row gap-2.5 mt-4">
                  <View className="flex-[65]">
                    <Button requires="commercial.logo-tiger-operator:approve"
                      label="Tassyklap Aktiwleşdir"
                      icon={<Check size={15} color="#FFFFFF" />}
                      loading={approveMutation.isPending}
                      onPress={handleApproveSelected}
                      fullWidth
                    />
                  </View>
                  <View className="flex-[35]">
                    <Button requires="commercial.logo-tiger-operator:approve"
                      label="Ret et"
                      variant="secondary"
                      loading={rejectMutation.isPending}
                      onPress={handleRejectSelected}
                      fullWidth
                    />
                  </View>
                </View>
              ) : (
                <View className="mt-4 px-3 py-2.5 rounded-[8px] bg-[#ECFDF5] border border-[#D1FAE5] flex-row items-center gap-2">
                  <CheckCircle2 size={15} color="#15803D" />
                  <Text className="text-[12px] font-semibold text-[#15803D] flex-1">
                    {selectedOp.status} • Logo Tiger v3 bilen deňeşdirilen
                  </Text>
                </View>
              )}
            </Card>
          )}

          {/* Card 2: Operators & ERP Connection */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Operatorlar & ERP Baglanyşyk
            </Text>

            <View className="mt-3.5 px-3 py-2.5 rounded-[8px] bg-[#ECFDF5] border border-[#D1FAE5] flex-row items-center gap-2">
              <Check size={14} color="#15803D" />
              <Text className="text-[12.5px] font-semibold text-[#15803D] flex-1">
                {apiBannerText}
              </Text>
            </View>

            <View className="mt-3.5 gap-2.5">
              {operators.map((op) => (
                <View
                  key={op.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text
                    className="text-[12px] text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    <Text className="font-bold text-slate-ink">{op.name}</Text>{" "}
                    — {op.specialty}
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {op.metricsText}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-4 gap-2.5">
              <Button requires="commercial.sellers:edit"
                label="Operatora görkezme ugrat"
                variant="secondary"
                onPress={() => setDirectiveModalOpen(true)}
                fullWidth
              />
              <Button
                label="ERP loglaryny we taryhyny gör"
                variant="secondary"
                onPress={() => setLogsModalOpen(true)}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal 1: Send Operator Directive */}
      <ModalSheet
        visible={directiveModalOpen}
        title="Logo Tiger Operatoryna Görkezme"
        subtitle="Faktura, nakladnoý ýa-da bahalar listi boýunça tabşyryk ibermek"
        onClose={() => setDirectiveModalOpen(false)}
      >
        <View className="gap-4">
          <View className="flex-row gap-2">
            {operators.map((op) => (
              <Pressable
                key={op.id}
                onPress={() => setDirectiveOperator(op.name)}
                className={`px-3 py-1.5 rounded-[8px] border ${
                  directiveOperator === op.name
                    ? "bg-[#FEF2F2] border-[#991B1B]"
                    : "bg-white border-[#E2E8F0]"
                }`}
              >
                <Text
                  className={`text-[12.5px] font-semibold ${
                    directiveOperator === op.name
                      ? "text-[#991B1B]"
                      : "text-slate-700"
                  }`}
                >
                  {op.name} ({op.code})
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            value={directiveText}
            onChangeText={setDirectiveText}
            multiline
            numberOfLines={3}
            placeholder="Mysal: Täze ýyl aksiýa bahalaryny 16:00-a çenli kataloga girizmeli..."
            placeholderTextColor="#94A3B8"
            className="border border-[#E2E8F0] rounded-[8px] px-3 py-2.5 text-[14px] text-slate-ink bg-white min-h-[82px]"
          />

          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setDirectiveModalOpen(false)}
            />
            <Button requires="commercial.sellers:edit"
              label="Görkezme ugrat"
              loading={directiveMutation.isPending}
              onPress={handleSendOperatorDirective}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 2: ERP Logs */}
      <ModalSheet
        visible={logsModalOpen}
        title="Logo Tiger ERP Loglary we Taryhy"
        subtitle="01 — Baş Söwda (v3) • 192.168.1.50"
        onClose={() => setLogsModalOpen(false)}
      >
        <View className="gap-2.5">
          {logs.map((log) => (
            <View
              key={log.id}
              className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-1"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-[12px] font-bold text-slate-ink">
                  {log.actor}
                </Text>
                <Text className="text-[11px] text-slate-muted">{log.time}</Text>
              </View>
              <Text className="text-[12.5px] text-slate-700">{log.action}</Text>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
