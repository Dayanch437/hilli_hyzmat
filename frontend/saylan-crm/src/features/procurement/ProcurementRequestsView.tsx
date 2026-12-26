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
  ChevronDown,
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
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useBroadcastRfqMutation,
  useConvertRequestToPoMutation,
  useCreateWarehouseRequestMutation,
  useMergeUrgentRequestsMutation,
  useProcurementRequestsQuery,
} from "@/hooks/useProcurementQueries";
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
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
          Gyssagly
        </Text>
      </View>
    );
  }
  if (urgency === "Orta") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">Orta</Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
      <Text className="text-[11.5px] font-semibold text-slate-600">Adaty</Text>
    </View>
  );
}

function renderStatusPill(
  label: string,
  tone: "yellow" | "blue" | "green"
) {
  if (tone === "blue") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          {label}
        </Text>
      </View>
    );
  }
  if (tone === "green") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          {label}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
      <Text className="text-[11.5px] font-semibold text-[#B45309]">
        {label}
      </Text>
    </View>
  );
}

const URGENCY_FILTERS = ["all", "Gyssagly", "Orta", "Adaty"] as const;

export function ProcurementRequestsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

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

  // Create Request form state
  const [newProduct, setNewProduct] = useState("");
  const [newSku, setNewSku] = useState("SKU-");
  const [newCategory, setNewCategory] = useState("Ýumşak mebel");
  const [newQty, setNewQty] = useState("6 toplum");
  const [newUrgency, setNewUrgency] =
    useState<ProcurementRequestUrgency>("Gyssagly");
  const [newEstCost, setNewEstCost] = useState("32000");
  const [newNote, setNewNote] = useState("");

  const { data, isLoading } = useProcurementRequestsQuery({
    urgency: urgencyFilter,
    status: activeTab,
  });
  const createReqMutation = useCreateWarehouseRequestMutation();
  const convertToPoMutation = useConvertRequestToPoMutation();
  const mergeUrgentMutation = useMergeUrgentRequestsMutation();
  const broadcastRfqMutation = useBroadcastRfqMutation();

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
        note: `${selectedRequest.requestCode} — ${selectedRequest.productName} boýunça baha soragy`,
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
      showToast("Harydyň ýa-da materialyň adyny giriziň", "error");
      return;
    }
    try {
      const res = await createReqMutation.mutateAsync({
        productName: newProduct,
        skuCode: newSku,
        category: newCategory,
        requestedQtyText: newQty,
        urgency: newUrgency,
        estimatedCostTmt: Number(newEstCost.replace(/\s/g, "")) || 18000,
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

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Skladdan gelen talaplar ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, urgentUnconvertedCount, quickSuppliers } = data;

  const tabs: { key: ProcurementRequestsTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "urgent", label: "Gyssagly", count: tabCounts.urgent },
    { key: "new", label: "Täze", count: tabCounts.new },
    { key: "converted", label: "Sargyda geçen", count: tabCounts.converted },
  ];

  return (
    <View className="gap-5">
      {/* Header */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sklad talaplary
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Skladdan Gelen Talaplar we Zerurlyklar
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Ammar müdiriniň (Myrat B.) az galan mebel, material we furnitura
            boýunça iberen talaplaryny barlamak we satyn alşa öwürmek.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Talap sanawy (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze talap döret"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Bell size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Täze talaplar
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.newRequestsCount} talap
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.newRequestsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Gyssagly (Limitden pes)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.urgentItemsCount} haryt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.urgentItemsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ClipboardCheck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Satyn alşa geçirilen
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.convertedCount} talap
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.convertedSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Wallet size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Meýilleşdirilen býudžet
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.plannedBudgetTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.plannedBudgetSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Warehouse Requests List */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Sklad Talaplarynyň Sanawy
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
                    className={`text-[13px] ${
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

          {/* Search + Urgency Dropdown */}
          <View className="flex-row flex-wrap items-start gap-2.5 mt-4">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Talap #, mebel / material, SKU ýa-da skladçy boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="w-[165px]">
              <Pressable
                onPress={() => setUrgencyDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
                  numberOfLines={1}
                >
                  {urgencyFilter === "all" ? "Ähli derejeler" : urgencyFilter}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {urgencyDropdownOpen && (
                <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {URGENCY_FILTERS.map((level, idx) => {
                    const active = urgencyFilter === level;
                    return (
                      <Pressable
                        key={level}
                        onPress={() => {
                          setUrgencyFilter(level);
                          setUrgencyDropdownOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < URGENCY_FILTERS.length - 1
                            ? "border-b border-[#F1F5F9]"
                            : ""
                        } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
                      >
                        <Text
                          className={`text-[12px] ${
                            active
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {level === "all" ? "Ähli derejeler" : level}
                        </Text>
                        {active && <Check size={13} color="#991B1B" />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Selectable Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[680px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                  Talap # / Sene
                </Text>
                <Text className="flex-1 min-w-[185px] text-[12px] font-semibold text-slate-600">
                  Haryt / Material
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Galyndy / Limit
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                  Gerek mukdar
                </Text>
                <Text className="w-[84px] text-[12px] font-semibold text-slate-600">
                  Dereje
                </Text>
                <Text className="w-[116px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRequests.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Talap tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça sklad talaby ýok."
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
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[110px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {req.requestCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {req.createdAtLabel}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[185px] pr-2">
                        <Text
                          className="text-[13px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {req.productName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {req.skuCategoryText}
                        </Text>
                      </View>

                      <Text
                        className={`w-[96px] text-[12.5px] font-semibold ${
                          req.stockCritical
                            ? "text-[#DC2626]"
                            : "text-slate-700"
                        }`}
                      >
                        {req.stockLimitText}
                      </Text>

                      <Text className="w-[90px] text-[12.5px] font-medium text-slate-ink">
                        {req.requestedQtyText}
                      </Text>

                      <View className="w-[84px] items-start">
                        {renderUrgencyPill(req.urgency)}
                      </View>

                      <View className="w-[116px] items-start">
                        {renderStatusPill(req.statusLabel, req.statusTone)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={isWide ? "flex-[36] gap-5" : "gap-5"}>
          {/* Card 1: Request Detail */}
          {selectedRequest && (
            <Card className="rounded-[12px]">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                  Talap Jikme-jikligi — {selectedRequest.requestCode}
                </Text>
                {renderUrgencyPill(selectedRequest.urgency)}
              </View>

              <View className="gap-2 mt-3.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Talap iberen:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedRequest.requestedBy}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Haryt / SKU:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedRequest.productName} ({selectedRequest.skuCode})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Häzirki galyndy:
                  </Text>
                  <Text
                    className={`text-[12.5px] font-semibold text-right flex-1 ${
                      selectedRequest.stockCritical
                        ? "text-[#DC2626]"
                        : "text-slate-ink"
                    }`}
                  >
                    {selectedRequest.currentStockDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Soralýan mukdar:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                    {selectedRequest.requestedQtyText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Çak edilýän baha:
                  </Text>
                  <Text className="text-[13px] font-bold text-slate-ink text-right flex-1">
                    {selectedRequest.estimatedCostText}
                  </Text>
                </View>
              </View>

              {/* Warehouse Manager Note Box */}
              <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-3 mt-3.5">
                <View className="flex-row items-center gap-1.5">
                  <FileText size={13} color="#64748B" />
                  <Text className="text-[12px] font-bold text-slate-700">
                    Skladçy belligi:
                  </Text>
                </View>
                <Text className="text-[12.5px] text-slate-600 mt-1 leading-[18px]">
                  {selectedRequest.warehouseNote}
                </Text>
              </View>

              {/* Action Buttons */}
              <View className="gap-2.5 mt-4">
                <Button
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
                    <Button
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
                        showToast(
                          "Işgärler çatynda Myrat B. (01 Baş Sklad) bilen söhbetdeşlik açyldy",
                          "info"
                        )
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          {/* Card 2: Automatic Warehouse Connection */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Awtomatiki Sklad Baglanyşygy
            </Text>

            <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#BBF7D0] rounded-[10px] px-3 py-2.5 mt-3">
              <CheckCircle2 size={15} color="#16A34A" />
              <Text className="text-[12px] font-semibold text-[#15803D] flex-1">
                01 — Baş Mebel Sklady bilen göni baglanyşyk aktiw
              </Text>
            </View>

            <View className="mt-3.5 gap-1.5">
              <Text className="text-[12px] font-medium text-slate-600">
                Çalt sargyt üpjünçisi
              </Text>
              <Pressable
                onPress={() => setQuickSupplierOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {quickSupplier}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {quickSupplierOpen && (
                <View className="bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {quickSuppliers.map((sup, idx) => {
                    const active = quickSupplier === sup;
                    return (
                      <Pressable
                        key={sup}
                        onPress={() => {
                          setQuickSupplier(sup);
                          setQuickSupplierOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < quickSuppliers.length - 1
                            ? "border-b border-[#F1F5F9]"
                            : ""
                        } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
                      >
                        <Text
                          className={`text-[12px] ${
                            active
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {sup}
                        </Text>
                        {active && <Check size={13} color="#991B1B" />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View className="mt-3.5">
              <Button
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

      {/* Create New Request Modal */}
      <ModalSheet
        visible={createModalOpen}
        title="Täze sklad talaby döret"
        subtitle="Az galan haryt ýa-da material üçin täze talap (#TL) goşuň"
        onClose={() => setCreateModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material ady
            </Text>
            <TextInput
              value={newProduct}
              onChangeText={setNewProduct}
              placeholder="Mysal: Ugolok Diwan Loft (Çal)"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                SKU kody
              </Text>
              <TextInput
                value={newSku}
                onChangeText={setNewSku}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Kategoriýa
              </Text>
              <TextInput
                value={newCategory}
                onChangeText={setNewCategory}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                      className={`flex-1 py-2 rounded-[10px] border items-center ${
                        active
                          ? "bg-[#FEF2F2] border-[#991B1B]"
                          : "bg-[#F8FAFC] border-[#E2E8F0]"
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] font-semibold ${
                          active ? "text-[#991B1B]" : "text-slate-600"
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
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setCreateModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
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
