import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  ShoppingCart,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  CompactFilterDropdown,
  QuickChatModal,
  QuickChatTarget,
} from "@/features/procurement/ProcurementActionModals";
import {
  useBroadcastRfqMutation,
  useConvertRequestToPoMutation,
  useCreateWarehouseRequestMutation,
  useMergeUrgentRequestsMutation,
  useProcurementRequestsQuery,
  useSendProcurementChatMutation,
} from "@/hooks/useProcurementQueries";
import { parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  ProcurementRequestUrgency,
  ProcurementRequestsTab,
  WarehouseRequisitionItem,
} from "@/types/procurement";

function formatTmt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function renderUrgencyPill(urgency: ProcurementRequestUrgency) {
  if (urgency === "Gyssagly") {
    return (
      <View className="px-2 py-0.5 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11px] font-semibold text-[#B91C1C]">
          Gyssagly
        </Text>
      </View>
    );
  }
  if (urgency === "Orta") {
    return (
      <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11px] font-semibold text-[#B45309]">Orta</Text>
      </View>
    );
  }
  return (
    <View className="px-2 py-0.5 rounded-[6px] bg-[#F1F5F9]">
      <Text className="text-[11px] font-semibold text-slate-700">Adaty</Text>
    </View>
  );
}

function renderStatusPill(
  label: string,
  tone: "yellow" | "blue" | "green"
) {
  const cleanLabel = label.replace(/^[✓⚠]\s*/, "");
  if (tone === "blue") {
    return (
      <View className="px-2 py-0.5 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11px] font-semibold text-[#1D4ED8]">
          {cleanLabel}
        </Text>
      </View>
    );
  }
  if (tone === "green") {
    return (
      <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#DCFCE7]">
        <Check size={11} color="#15803D" />
        <Text className="text-[11px] font-semibold text-[#15803D]">
          {cleanLabel}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF3C7]">
      <Text className="text-[11px] font-semibold text-[#B45309]">
        {cleanLabel}
      </Text>
    </View>
  );
}

const URGENCY_OPTIONS = [
  { value: "all", label: "Ähli derejeler" },
  { value: "Gyssagly", label: "Gyssagly" },
  { value: "Orta", label: "Orta" },
  { value: "Adaty", label: "Adaty" },
];

export function ProcurementRequestsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementRequestsTab>("all");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("all");
  const [urgencyDropdownOpen, setUrgencyDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedReqId, setSelectedReqId] = useState<string>("TL-2026-44");
  const [quickSupplier, setQuickSupplier] = useState<string>(
    "MDF-Turkmen / Ýerli Üpjünçi"
  );
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<QuickChatTarget | null>(null);

  const [newProduct, setNewProduct] = useState("");
  const [newSku, setNewSku] = useState("SKU-");
  const [newCategory, setNewCategory] = useState("Ýumşak mebel");
  const [newQty, setNewQty] = useState("6 toplum");
  const [newUrgency, setNewUrgency] =
    useState<ProcurementRequestUrgency>("Gyssagly");
  const [newEstCost, setNewEstCost] = useState("32000");
  const [newNote, setNewNote] = useState("");
  const [productError, setProductError] = useState("");

  const { data, isLoading, isError, refetch } = useProcurementRequestsQuery({
    urgency: urgencyFilter,
    status: activeTab,
  });
  const createReqMutation = useCreateWarehouseRequestMutation();
  const convertToPoMutation = useConvertRequestToPoMutation();
  const mergeUrgentMutation = useMergeUrgentRequestsMutation();
  const broadcastRfqMutation = useBroadcastRfqMutation();
  const sendChatMutation = useSendProcurementChatMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRequests = useMemo(() => {
    const items = data?.requests ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.requestCode.toLowerCase().includes(effectiveSearch) ||
        item.productName.toLowerCase().includes(effectiveSearch) ||
        item.skuCategoryText.toLowerCase().includes(effectiveSearch) ||
        item.requestedBy.toLowerCase().includes(effectiveSearch) ||
        item.statusLabel.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.requests, effectiveSearch]);

  const selectedRequest: WarehouseRequisitionItem | null = useMemo(() => {
    const items = data?.requests ?? [];
    if (items.length === 0) return null;
    return (
      items.find((r) => r.id === selectedReqId) ??
      filteredRequests[0] ??
      items[0]
    );
  }, [data?.requests, filteredRequests, selectedReqId]);

  const handleExportExcel = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && data) {
      const headers = [
        "Talap #",
        "Sene",
        "Haryt / Material",
        "SKU / Kategoriýa",
        "Galyndy / Limit",
        "Gerek mukdar",
        "Dereje",
        "Status",
      ];
      const rows = data.requests.map((r) =>
        [
          r.requestCode,
          r.createdAtLabel,
          r.productName,
          r.skuCategoryText,
          r.stockLimitText,
          r.requestedQtyText,
          r.urgency,
          r.statusLabel,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sklad-talaplary-sanawy.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Sklad talaplarynyň sanawy (Excel / CSV) ýüklenildi", "success");
  };

  const handleConvertToPo = async () => {
    if (!selectedRequest) return;
    if (selectedRequest.isConverted) {
      router.push("/procurement/orders" as never);
      return;
    }
    try {
      const res = await convertToPoMutation.mutateAsync(selectedRequest.id);
      showToast(res.message, "success");
      router.push("/procurement/orders" as never);
    } catch {
      showToast("Satyn alyş sargydyna öwürmek başartmady", "error");
    }
  };

  const handleAskQuote = async () => {
    if (!selectedRequest) return;
    try {
      const res = await broadcastRfqMutation.mutateAsync({
        requestIds: [selectedRequest.id],
        note: `${selectedRequest.requestCode}: ${selectedRequest.productName} boýunça baha soragy`,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Baha soragyny ibermek başartmady", "error");
    }
  };

  const handleMergeUrgent = async () => {
    try {
      const res = await mergeUrgentMutation.mutateAsync({
        supplierName: quickSupplier,
      });
      showToast(res.message, res.mergedCount > 0 ? "success" : "info");
      if (res.mergedCount > 0) {
        router.push("/procurement/orders" as never);
      }
    } catch {
      showToast("Gyssagly talaplary birleşdirmek başartmady", "error");
    }
  };

  const handleCreateRequest = async () => {
    if (!newProduct.trim()) {
      setProductError("Harydyň ýa-da materialyň adyny giriziň");
      return;
    }
    setProductError("");
    const estimatedCostTmt = parseAmount(newEstCost);
    if (estimatedCostTmt === null) {
      showToast("Dogry möçber giriziň", "error");
      return;
    }
    try {
      const res = await createReqMutation.mutateAsync({
        productName: newProduct,
        skuCode: newSku,
        category: newCategory,
        requestedQtyText: newQty,
        urgency: newUrgency,
        estimatedCostTmt: estimatedCostTmt,
        warehouseNote: newNote,
      });
      setSelectedReqId(res.request.id);
      setCreateModalOpen(false);
      setNewProduct("");
      setNewNote("");
      showToast(res.message, "success");
    } catch {
      showToast("Täze talap döretmek başartmady", "error");
    }
  };

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Skladdan gelen talaplar ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Sklad talaplarynyň sanawyny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, urgentUnconvertedCount, quickSuppliers } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  const tabs: { key: ProcurementRequestsTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "urgent", label: "Gyssagly", count: tabCounts.urgent },
    { key: "new", label: "Täze", count: tabCounts.new },
    { key: "converted", label: "Sargyda geçen", count: tabCounts.converted },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Sklad talaplary
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Skladdan Gelen Talaplar we Zerurlyklar
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Ammar müdiriniň (Myrat B.) az galan mebel we material talaplaryny
            satyn alşa öwürmek.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button requires="procurement.requests:export"
            label="Talap sanawy (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button requires="procurement.requests:edit"
            label="Täze talap döret"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Bell size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Täze talaplar
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.newRequestsCount} talap
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.newRequestsSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Gyssagly (Limitden pes)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.urgentItemsCount} haryt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.urgentItemsSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <ClipboardCheck size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Satyn alşa geçirilen
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.convertedCount} talap
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.convertedSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Wallet size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Meýilleşdirilen býudžet
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.plannedBudgetTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.plannedBudgetSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Sklad Talaplarynyň Sanawy
          </Text>

          <View className="flex-row flex-wrap gap-4 border-b border-[#E2E8F0] mt-2">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  className={`min-h-[44px] lg:min-h-[36px] justify-center border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-600"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row flex-wrap items-start gap-2.5 mt-3">
            <View className="flex-1 min-w-[200px] flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px]">
              <Search size={15} color="#64748B" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Talap #, mebel / material, SKU ýa-da skladçy boýunça gözleg..."
                placeholderTextColor="#64748B"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <CompactFilterDropdown
              valueLabel={
                urgencyFilter === "all" ? "Ähli derejeler" : urgencyFilter
              }
              options={URGENCY_OPTIONS}
              activeValue={urgencyFilter}
              isOpen={urgencyDropdownOpen}
              onToggle={() => setUrgencyDropdownOpen((p) => !p)}
              onSelect={(v) => {
                setUrgencyFilter(v);
                setUrgencyDropdownOpen(false);
              }}
              accessibilityLabel="Dereje boýunça süzgüç"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[106px] text-[12px] font-semibold text-slate-600">
                  Talap # / Sene
                </Text>
                <Text className="flex-1 min-w-[175px] text-[12px] font-semibold text-slate-600">
                  Haryt / Material
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                  Galyndy / Limit
                </Text>
                <Text className="w-[84px] text-[12px] font-semibold text-slate-600">
                  Gerek mukdar
                </Text>
                <Text className="w-[78px] text-[12px] font-semibold text-slate-600">
                  Dereje
                </Text>
                <Text className="w-[112px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRequests.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Talap tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça sklad talaby ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
                      setUrgencyFilter("all");
                      setActiveTab("all");
                    }}
                  />
                </View>
              ) : (
                filteredRequests.map((req) => {
                  const isSelected = selectedRequest?.id === req.id;
                  return (
                    <Pressable
                      key={req.id}
                      onPress={() => setSelectedReqId(req.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${req.requestCode} ${req.productName}`}
                      accessibilityState={{ selected: isSelected }}
                      className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-2.5 min-h-[44px] lg:min-h-[36px] relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[106px] pr-2">
                        <Text className="text-[12.5px] font-bold text-slate-ink">
                          {req.requestCode}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {req.createdAtLabel}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[175px] pr-2">
                        <Text
                          className="text-[12.5px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {req.productName}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {req.skuCategoryText}
                        </Text>
                      </View>

                      <Text
                        className={`w-[90px] text-[12px] font-semibold ${
                          req.stockCritical
                            ? "text-[#B91C1C]"
                            : "text-slate-700"
                        }`}
                      >
                        {req.stockLimitText}
                      </Text>

                      <Text className="w-[84px] text-[12px] font-medium text-slate-ink">
                        {req.requestedQtyText}
                      </Text>

                      <View className="w-[78px] items-start">
                        {renderUrgencyPill(req.urgency)}
                      </View>

                      <View className="w-[112px] items-start">
                        {renderStatusPill(req.statusLabel, req.statusTone)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[36] gap-3.5" : "gap-3.5"}`}>
          {selectedRequest && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Talap Jikme-jikligi: {selectedRequest.requestCode}
                </Text>
                {renderUrgencyPill(selectedRequest.urgency)}
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Talap iberen:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedRequest.requestedBy}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Haryt / SKU:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedRequest.productName} ({selectedRequest.skuCode})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Häzirki galyndy:
                  </Text>
                  <Text
                    className={`text-[12px] font-semibold text-right flex-1 ${
                      selectedRequest.stockCritical
                        ? "text-[#B91C1C]"
                        : "text-slate-ink"
                    }`}
                  >
                    {selectedRequest.currentStockDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Soralýan mukdar:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedRequest.requestedQtyText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Çak edilýän baha:
                  </Text>
                  <Text className="text-[12.5px] font-bold text-slate-ink text-right flex-1">
                    {selectedRequest.estimatedCostText}
                  </Text>
                </View>
              </View>

              <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-2.5 mt-3">
                <View className="flex-row items-center gap-1.5">
                  <FileText size={13} color="#475569" />
                  <Text className="text-[11.5px] font-bold text-slate-700">
                    Skladçy belligi:
                  </Text>
                </View>
                <Text className="text-[12px] text-slate-700 mt-0.5 leading-[17px]">
                  {selectedRequest.warehouseNote}
                </Text>
              </View>

              <View className="gap-2 mt-3">
                <Button requires="procurement.orders:edit"
                  label={
                    selectedRequest.isConverted
                      ? `Sargydy gör (${selectedRequest.convertedPoCode || "#PO"})`
                      : "Satyn alyş sargydyny döret (#PO)"
                  }
                  icon={<ShoppingCart size={15} color="#FFFFFF" />}
                  loading={convertToPoMutation.isPending}
                  onPress={handleConvertToPo}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button requires="procurement.suppliers:edit"
                      label="Üpjünçä baha sora"
                      variant="secondary"
                      size="sm"
                      loading={broadcastRfqMutation.isPending}
                      onPress={handleAskQuote}
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Myrat B. bilen çat"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        setChatTarget({
                          recipientName: "Myrat B.",
                          recipientRole: "Skladçy (01 Baş Sklad)",
                          contextRef: selectedRequest.requestCode,
                        })
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Awtomatiki Sklad Baglanyşygy
            </Text>

            <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#BBF7D0] rounded-[10px] px-3 py-2 mt-2.5">
              <CheckCircle2 size={15} color="#15803D" />
              <Text className="text-[12px] font-semibold text-[#15803D] flex-1">
                01 Baş Mebel Sklady bilen göni baglanyşyk aktiw
              </Text>
            </View>

            <View className="mt-3 gap-1">
              <Text className="text-[12px] font-medium text-slate-700">
                Çalt sargyt üpjünçisi
              </Text>
              <CompactFilterDropdown
                valueLabel={quickSupplier}
                options={quickSuppliers.map((s) => ({ value: s, label: s }))}
                activeValue={quickSupplier}
                isOpen={quickSupplierOpen}
                onToggle={() => setQuickSupplierOpen((p) => !p)}
                onSelect={(v) => {
                  setQuickSupplier(v);
                  setQuickSupplierOpen(false);
                }}
                accessibilityLabel="Çalt sargyt üpjünçisini saýla"
              />
            </View>

            <View className="mt-3">
              <Button requires="procurement.requests:edit"
                label={`Ähli gyssagly talaplary birleşdirip sargyt et (${urgentUnconvertedCount})`}
                variant="secondary"
                loading={mergeUrgentMutation.isPending}
                disabled={urgentUnconvertedCount === 0}
                onPress={handleMergeUrgent}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      <QuickChatModal
        target={chatTarget}
        sending={sendChatMutation.isPending}
        onClose={() => setChatTarget(null)}
        onSend={async (msg) => {
          if (!chatTarget) return;
          try {
            const res = await sendChatMutation.mutateAsync({
              recipientName: chatTarget.recipientName,
              contextRef: chatTarget.contextRef,
              message: msg,
            });
            setChatTarget(null);
            showToast(res.message, "success");
          } catch {
            showToast("Habary ibermek başartmady", "error");
          }
        }}
      />

      <ModalSheet
        visible={createModalOpen}
        title="Täze sklad talaby döret"
        subtitle="Az galan haryt ýa-da material üçin täze talap (#TL) goşuň"
        onClose={() => {
          setProductError("");
          setCreateModalOpen(false);
        }}
      >
        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material ady
            </Text>
            <TextInput
              value={newProduct}
              onChangeText={(v) => {
                setNewProduct(v);
                if (productError) setProductError("");
              }}
              placeholder="Mysal: Ugolok Diwan Loft (Çal)"
              placeholderTextColor="#64748B"
              className={`border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC] ${
                productError ? "border-[#DC2626]" : "border-[#CBD5E1]"
              }`}
            />
            {productError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C]">
                {productError}
              </Text>
            ) : null}
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                SKU kody
              </Text>
              <TextInput
                value={newSku}
                onChangeText={setNewSku}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Kategoriýa
              </Text>
              <TextInput
                value={newCategory}
                onChangeText={setNewCategory}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Gerek mukdar
              </Text>
              <TextInput
                value={newQty}
                onChangeText={setNewQty}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Çak edilýän baha (TMT)
              </Text>
              <TextInput
                value={newEstCost}
                onChangeText={setNewEstCost}
                keyboardType="numeric"
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Derejesi
            </Text>
            <View className="flex-row gap-2">
              {(["Gyssagly", "Orta", "Adaty"] as ProcurementRequestUrgency[]).map(
                (lvl) => {
                  const active = newUrgency === lvl;
                  return (
                    <Pressable
                      key={lvl}
                      onPress={() => setNewUrgency(lvl)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`flex-1 min-h-[44px] lg:min-h-[36px] rounded-[10px] border items-center justify-center ${
                        active
                          ? "bg-[#FEF2F2] border-[#991B1B]"
                          : "bg-[#F8FAFC] border-[#CBD5E1]"
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] font-semibold ${
                          active ? "text-[#991B1B]" : "text-slate-700"
                        }`}
                      >
                        {lvl}
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Skladçy belligi
            </Text>
            <TextInput
              value={newNote}
              onChangeText={setNewNote}
              placeholder="Gyssaglylyk sebäbini ýazyň..."
              placeholderTextColor="#64748B"
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setProductError("");
                  setCreateModalOpen(false);
                }}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.requests:edit"
                label="Talaby döret"
                loading={createReqMutation.isPending}
                onPress={handleCreateRequest}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
