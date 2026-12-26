import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  AlertTriangle,
  Archive,
  Armchair,
  BedDouble,
  Check,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Package,
  Search,
  Table2,
  Warehouse,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useFinalizeReconciliationMutation,
  useGenerateDiscrepancyActMutation,
  useLogisticsReconciliationQuery,
  useNotifyWarehouseMutation,
  useUpdateReconciliationItemMutation,
} from "@/hooks/useLogisticsQueries";
import { useUiStore } from "@/store/uiStore";
import { printDocument } from "@/lib/fileActions";
import { LogisticsReconciliationLineItem } from "@/types/logistics";

type ReconciliationTabKey = "all" | "mismatched" | "matched" | "other_batches";

const RESOLUTION_OPTIONS = [
  "Zawod hasabyndan aýyr (-$1 066)",
  "Indiki konteýner bilen iberilsin",
  "Kredit nota (Credit Note) talap et",
  "Gabat geldi (Tapawut ýok)",
];

function formatUsdSpaced(amount: number): string {
  const abs = Math.abs(Math.round(amount))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return amount < 0 ? `-$${abs}` : `$${abs}`;
}

function renderCategoryThumb(
  kind: LogisticsReconciliationLineItem["categoryIcon"]
) {
  const iconProps = { size: 17, color: "#64748B" };
  let icon = <Armchair {...iconProps} />;
  if (kind === "bed") icon = <BedDouble {...iconProps} />;
  else if (kind === "table") icon = <Table2 {...iconProps} />;
  else if (kind === "wardrobe") icon = <Warehouse {...iconProps} />;
  else if (kind === "cabinet") icon = <Archive {...iconProps} />;

  return (
    <View className="w-9 h-9 rounded-[8px] bg-[#F1F5F9] border border-[#E2E8F0] items-center justify-center shrink-0">
      {icon}
    </View>
  );
}

export function LogisticsReconciliationView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const params = useLocalSearchParams<{ batch?: string }>();
  const initialBatch =
    typeof params.batch === "string" && params.batch.trim()
      ? params.batch.replace(/^#/, "").trim()
      : "INV-CN-114";

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeBatchId, setActiveBatchId] = useState<string>(initialBatch);
  const [activeTab, setActiveTab] = useState<ReconciliationTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [batchMenuOpen, setBatchMenuOpen] = useState(false);
  const [selectedSku, setSelectedSku] = useState<string>("CN-402");

  // Right-side form states
  const [resolutionText, setResolutionText] = useState(RESOLUTION_OPTIONS[0]);
  const [resolutionMenuOpen, setResolutionMenuOpen] = useState(false);
  const [useActualQtyBase, setUseActualQtyBase] = useState(true);
  const [actModalOpen, setActModalOpen] = useState(false);

  const { data, isLoading, refetch } = useLogisticsReconciliationQuery(activeBatchId);
  const updateItemMutation = useUpdateReconciliationItemMutation();
  const generateActMutation = useGenerateDiscrepancyActMutation();
  const finalizeMutation = useFinalizeReconciliationMutation();
  const notifyWarehouseMutation = useNotifyWarehouseMutation();

  // Sync batch if URL query param changes
  useEffect(() => {
    if (typeof params.batch === "string" && params.batch.trim()) {
      setActiveBatchId(params.batch.replace(/^#/, "").trim());
    }
  }, [params.batch]);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const byTab =
      activeTab === "mismatched"
        ? items.filter((i) => i.diffQty !== 0)
        : activeTab === "matched"
        ? items.filter((i) => i.diffQty === 0)
        : items;

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (i) =>
        i.name.toLowerCase().includes(effectiveSearch) ||
        i.sku.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.items, activeTab, effectiveSearch]);

  const selectedItem: LogisticsReconciliationLineItem | null = useMemo(() => {
    const items = data?.items ?? [];
    return (
      items.find((i) => i.sku === selectedSku) ??
      filteredItems[0] ??
      items[0] ??
      null
    );
  }, [data?.items, selectedSku, filteredItems]);

  useEffect(() => {
    if (selectedItem) {
      setResolutionText(selectedItem.resolution);
    }
  }, [selectedItem?.sku]);

  const handleConfirmAct = async () => {
    if (!data || !selectedItem) return;
    try {
      const res = await updateItemMutation.mutateAsync({
        batchId: data.batch.id,
        sku: selectedItem.sku,
        payload: {
          resolution: resolutionText,
          actConfirmed: true,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Akty tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleGenerateDiscrepancyAct = async () => {
    if (!data) return;
    try {
      const res = await generateActMutation.mutateAsync(data.batch.id);
      setActModalOpen(true);
      showToast(res.message, "success");
    } catch {
      showToast("Tapawut aktyny döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleFinalizeToValuation = async () => {
    if (!data) return;
    try {
      const res = await finalizeMutation.mutateAsync({
        batchId: data.batch.id,
        useActualQtyBase,
      });
      showToast(res.message, "success");
      router.push(
        `/logistics/valuation?batch=${encodeURIComponent(data.batch.id)}` as never
      );
    } catch {
      showToast("Swerkany tamamlamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleNotifyWarehouse = async () => {
    if (!data) return;
    try {
      const res = await notifyWarehouseMutation.mutateAsync(data.batch.id);
      showToast(res.message, "success");
    } catch {
      showToast("Skladça habar ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Ýük swerkasy we haryt sanawy ýüklenýär..." />
      </View>
    );
  }

  const { batch, availableBatches, items } = data;
  const mismatchedCount = items.filter((i) => i.diffQty !== 0).length;
  const matchedCount = items.filter((i) => i.diffQty === 0).length;

  const tabs: { key: ReconciliationTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli harytlar", count: items.length },
    { key: "mismatched", label: "Tapawutlylar", count: mismatchedCount },
    { key: "matched", label: "Gabat gelenler", count: matchedCount },
    { key: "other_batches", label: "Beýleki partiýalar", count: 6 },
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
              Ýük Swerkasy (Barlag)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Ýük Swerkasy we Hakyky Sanaw Barlagy
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Zawod Invoice resminamasy bilen hakyky ýüklenen sanawyň (Packing
            List) haryt-haryt deňeşdirmesi we tapawut akty.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="logistics.reconciliation:edit"
            label="Tapawut akty (PDF)"
            variant="secondary"
            icon={<FileText size={15} color="#1E293B" />}
            loading={generateActMutation.isPending}
            onPress={handleGenerateDiscrepancyAct}
          />
          <Button requires="logistics.reconciliation:approve"
            label="Swerkany tassykla & Başlyga iber"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={finalizeMutation.isPending}
            onPress={handleFinalizeToValuation}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Barlanýan partiýa
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {batch.invoiceNo}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {batch.country} • {batch.supplierName} • {batch.containerNo}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Invoice boýunça
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {batch.invoiceQtyTotal} toplum
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {items.length} görnüş mebel • {formatUsdSpaced(batch.invoiceTotalUsd)}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ClipboardCheck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Hakyky ýüklenen
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {batch.actualLoadedQtyTotal} toplum
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            Packing List boýunça barlandy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertTriangle
              size={16}
              color={batch.diffQtyTotal < 0 ? "#DC2626" : "#15803D"}
            />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Tapawut (Kem / Artyk)
            </Text>
          </View>
          <Text
            className={`text-[20px] font-bold mt-2 ${
              batch.diffQtyTotal < 0 ? "text-[#DC2626]" : "text-[#15803D]"
            }`}
          >
            {batch.diffQtyTotal < 0
              ? `${batch.diffQtyTotal} sany kem`
              : "0 (Deň)"}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {batch.diffQtyTotal < 0
              ? `Zawoda arza • ${formatUsdSpaced(batch.diffUsdTotal)} tapawut`
              : "100% Invoice bilen gabat geldi"}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Item-by-Item Reconciliation Table */}
        <Card
          className={
            isWide
              ? "flex-[64] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Haryt-Haryt Swerka Tablisasy — {batch.invoiceNo}
            </Text>

            {/* Underline Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3 border-b border-[#E2E8F0]"
              contentContainerStyle={{ gap: 20 }}
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isActive }}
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
            </ScrollView>

            {/* Search + Batch Dropdown */}
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2.5 z-20">
              <View className="flex-1 min-w-[210px] flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                <Search size={15} color="#94A3B8" />
                <TextInput
                  value={localSearch}
                  onChangeText={setLocalSearch}
                  placeholder="Haryt ady, SKU ýa-da korobka # boýunça gözleg..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                />
              </View>

              <View className="relative">
                <Pressable
                  onPress={() => setBatchMenuOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white flex-row items-center gap-2"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {batch.label}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {batchMenuOpen ? (
                  <View className="absolute right-0 top-11 w-60 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-md z-30">
                    {availableBatches.map((b) => (
                      <Pressable
                        key={b.id}
                        onPress={() => {
                          setActiveBatchId(b.id);
                          setActiveTab("all");
                          setBatchMenuOpen(false);
                        }}
                        className={`px-3.5 py-2 ${
                          b.id === batch.id ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            b.id === batch.id
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {b.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Tab Content: Either Other Batches Switcher or Item-by-Item Table */}
          {activeTab === "other_batches" ? (
            <View className="px-5 pb-5 gap-2.5">
              {availableBatches.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    setActiveBatchId(b.id);
                    setActiveTab("all");
                  }}
                  className={`flex-row items-center justify-between p-3.5 rounded-[10px] border ${
                    b.id === batch.id
                      ? "bg-[#FEF2F2] border-[#FECACA]"
                      : "bg-white border-[#E2E8F0]"
                  }`}
                >
                  <View>
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {b.label}
                    </Text>
                    <Text className="text-[12px] text-slate-muted mt-0.5">
                      {b.country} • {b.containerNo} • Invoice:{" "}
                      {b.invoiceQtyTotal} / Hakyky: {b.actualLoadedQtyTotal}
                    </Text>
                  </View>
                  <View
                    className={`px-2.5 py-1 rounded-[6px] ${
                      b.diffQtyTotal < 0 ? "bg-[#FEE2E2]" : "bg-[#DCFCE7]"
                    }`}
                  >
                    <Text
                      className={`text-[11.5px] font-semibold ${
                        b.diffQtyTotal < 0 ? "text-[#B91C1C]" : "text-[#15803D]"
                      }`}
                    >
                      {b.statusLabel}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : filteredItems.length === 0 ? (
            <View className="px-5 pb-6">
              <EmptyState
                title="Haryt tapylmady"
                description="Gözleg ýa-da filtr şertlerine laýyk pozisiýa ýok."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[680px] flex-1">
                {/* Table Header */}
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="flex-1 min-w-[200px] text-[12px] font-semibold text-slate-600">
                    Mebel / SKU
                  </Text>
                  <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                    Invoice sany
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Hakyky ýüklenen
                  </Text>
                  <Text className="w-[75px] text-[12px] font-semibold text-slate-600">
                    Tapawut
                  </Text>
                  <Text className="w-[85px] text-[12px] font-semibold text-slate-600">
                    Baha (USD)
                  </Text>
                  <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {/* Table Rows */}
                {filteredItems.map((item, idx) => {
                  const isSelected = selectedItem?.sku === item.sku;
                  const isShortage = item.diffQty < 0;
                  return (
                    <Pressable
                      key={item.sku}
                      onPress={() => setSelectedSku(item.sku)}
                      accessibilityRole="button"
                      className={`crm-row flex-row items-center px-5 py-3.5 ${
                        idx < filteredItems.length - 1
                          ? "border-b border-[#E2E8F0]"
                          : ""
                      } ${isSelected ? "bg-[#FEF2F2]" : "bg-white"}`}
                      style={
                        isSelected
                          ? { borderLeftWidth: 3, borderLeftColor: "#991B1B" }
                          : { borderLeftWidth: 3, borderLeftColor: "transparent" }
                      }
                    >
                      <View className="flex-1 min-w-[200px] flex-row items-center gap-3 pr-2">
                        {renderCategoryThumb(item.categoryIcon)}
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {item.sku}
                          </Text>
                        </View>
                      </View>

                      <View className="w-[95px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {item.invoiceQty} toplum
                        </Text>
                      </View>

                      <View className="w-[105px] pr-2">
                        <Text className="text-[14px] font-medium text-slate-ink">
                          {item.actualLoadedQty} toplum
                        </Text>
                      </View>

                      <View className="w-[75px] pr-2">
                        <Text
                          className={`text-[14px] font-semibold ${
                            isShortage ? "text-[#DC2626]" : "text-slate-600"
                          }`}
                        >
                          {isShortage ? `${item.diffQty} kem` : "0"}
                        </Text>
                      </View>

                      <View className="w-[85px] pr-2">
                        <Text className="text-[14px] font-semibold text-slate-ink">
                          {formatUsdSpaced(item.totalUsd)}
                        </Text>
                      </View>

                      <View className="w-[120px]">
                        {isShortage ? (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2] flex-row items-center gap-1 self-start">
                            <AlertTriangle size={12} color="#B91C1C" />
                            <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
                              Tapawut bar
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7] flex-row items-center gap-1 self-start">
                            <Check size={12} color="#15803D" />
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              Deň
                            </Text>
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={`crm-stack ${isWide ? "flex-[36] gap-4" : "gap-4"}`}>
          {/* Card 1: Discrepancy Inspection */}
          {selectedItem ? (
            <Card className="rounded-[12px] gap-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1 leading-snug">
                  Tapawut Barlagy — {selectedItem.shortTitle}
                </Text>
                <View
                  className={`px-2.5 py-1 rounded-[6px] shrink-0 ${
                    selectedItem.diffQty < 0 ? "bg-[#FEE2E2]" : "bg-[#DCFCE7]"
                  }`}
                >
                  <Text
                    className={`text-[11.5px] font-semibold ${
                      selectedItem.diffQty < 0
                        ? "text-[#B91C1C]"
                        : "text-[#15803D]"
                    }`}
                  >
                    {selectedItem.diffQty < 0
                      ? `${selectedItem.diffQty} sany kem`
                      : "✓ Deň"}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Invoice mukdary
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedItem.invoiceQty} toplum (
                    {formatUsdSpaced(selectedItem.unitPriceUsd)} / sany)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Hakyky ýüklenen
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedItem.actualLoadedQty} toplum (
                    {selectedItem.actualNote})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Maddy tapawut
                  </Text>
                  <Text
                    className={`text-[12.5px] font-semibold text-right ${
                      selectedItem.diffUsd < 0
                        ? "text-[#DC2626]"
                        : "text-[#15803D]"
                    }`}
                  >
                    {selectedItem.diffUsd < 0
                      ? `${formatUsdSpaced(selectedItem.diffUsd)} (Tölegden aýyrmaly)`
                      : "$0 (Tapawut ýok)"}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Swerka belligi
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right">
                    {selectedItem.auditNote}
                  </Text>
                </View>
              </View>

              {/* Resolution Dropdown */}
              <View className="gap-1.5 z-20">
                <Text className="text-[12px] font-medium text-slate-600">
                  Çözgüt / Status
                </Text>
                <Pressable
                  onPress={() => setResolutionMenuOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
                >
                  <Text
                    className="text-[12.5px] font-medium text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {resolutionText}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {resolutionMenuOpen ? (
                  <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                    {RESOLUTION_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setResolutionText(opt);
                          setResolutionMenuOpen(false);
                        }}
                        className={`px-3 py-2 ${
                          opt === resolutionText ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            opt === resolutionText
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {opt}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>

              {/* Side-by-side Action Buttons */}
              <View className="flex-row gap-2.5 pt-0.5">
                <View className="flex-1">
                  <Button requires="logistics.reconciliation:edit"
                    label="Akty tassykla"
                    icon={<Check size={14} color="#FFFFFF" />}
                    fullWidth
                    loading={updateItemMutation.isPending}
                    onPress={handleConfirmAct}
                  />
                </View>
                <View className="flex-1">
                  <Button requires="logistics.reconciliation:edit"
                    label="Zawoda arza (PDF)"
                    variant="secondary"
                    fullWidth
                    loading={generateActMutation.isPending}
                    onPress={handleGenerateDiscrepancyAct}
                  />
                </View>
              </View>
            </Card>
          ) : null}

          {/* Card 2: Finalize & Route Batch */}
          <Card className="rounded-[12px] gap-3.5">
            <Text className="text-[16px] font-bold text-slate-ink">
              Partiýany Tamamlamak we Geçirmek
            </Text>

            {/* Soft Amber Status Banner */}
            <View className="px-3.5 py-2.5 rounded-[8px] bg-[#FEFCE8] border border-[#FDE68A]">
              <Text className="text-[12.5px] font-medium text-[#92400E]">
                {matchedCount} / {items.length} haryt deň •{" "}
                {mismatchedCount > 0
                  ? `${mismatchedCount} tapawut akty taýýar`
                  : "100% swerka taýýar"}
              </Text>
            </View>

            {/* Checkbox: Use Actual Received Qty */}
            <Pressable
              onPress={() => setUseActualQtyBase((prev) => !prev)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: useActualQtyBase }}
              className="flex-row items-center gap-2.5 py-0.5"
            >
              <View
                className={`w-[18px] h-[18px] rounded-[4px] items-center justify-center border ${
                  useActualQtyBase
                    ? "bg-[#991B1B] border-[#991B1B]"
                    : "bg-white border-[#CBD5E1]"
                }`}
              >
                {useActualQtyBase ? (
                  <Check size={12} color="#FFFFFF" strokeWidth={3} />
                ) : null}
              </View>
              <Text className="text-[12.5px] font-medium text-slate-ink flex-1">
                Hakyky mukdar ({batch.actualLoadedQtyTotal} toplum) boýunça
                hasaba al
              </Text>
            </Pressable>

            <View className="gap-2.5 pt-0.5">
              <Button requires="logistics.reconciliation:approve"
                label="Başlyga bahalandyrmaga ugrat"
                icon={<Check size={15} color="#FFFFFF" />}
                fullWidth
                loading={finalizeMutation.isPending}
                onPress={handleFinalizeToValuation}
              />
              <Button requires="logistics.reconciliation:edit"
                label="Skladça (Myrat B.) kabul sanawyny iber"
                variant="secondary"
                fullWidth
                loading={notifyWarehouseMutation.isPending}
                onPress={handleNotifyWarehouse}
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: Shortage Act PDF Preview */}
      <ModalSheet
        visible={actModalOpen}
        title={`Tapawut Akty (PDF) — ${batch.invoiceNo}`}
        subtitle="Zawoda resmi nägilelik (Shortage Claim) we hasap-hesip düzedişi"
        onClose={() => setActModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="p-3.5 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] gap-1.5">
            <Text className="text-[14px] font-bold text-[#991B1B]">
              {batch.supplierName} ({batch.country}) • {batch.containerNo}
            </Text>
            <Text className="text-[12.5px] text-slate-700">
              Invoice: {batch.invoiceQtyTotal} toplum | Hakyky ýüklenen:{" "}
              {batch.actualLoadedQtyTotal} toplum
            </Text>
            <Text className="text-[12.5px] font-semibold text-[#DC2626]">
              Tapawut: {batch.diffQtyTotal} sany (
              {formatUsdSpaced(batch.diffUsdTotal)})
            </Text>
          </View>

          <Text className="text-[12.5px] text-slate-600 leading-5">
            Aktda her haryt boýunça inwoýs we hakyky sanlar görkezilýär.
          </Text>

          <View className="flex-row flex-wrap justify-end gap-2.5">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setActModalOpen(false)}
            />
            <Button
              requires="logistics.reconciliation:edit"
              label="PDF çap et"
              icon={<FileText size={15} color="#FFFFFF" />}
              onPress={() => {
                printDocument(`Tapawut akty ${batch.invoiceNo}`, [{ facts: [
                  ["Üpjünçi", `${batch.supplierName} (${batch.country})`],
                  ["Konteýner", batch.containerNo],
                  ["Inwoýs boýunça", batch.invoiceQtyTotal],
                  ["Hakyky ýüklenen", batch.actualLoadedQtyTotal],
                  ["Tapawut (sany)", batch.diffQtyTotal],
                  ["Tapawut (USD)", formatUsdSpaced(batch.diffUsdTotal)],
                ] }, { table: { headers: ["SKU", "Haryt", "Inwoýs", "Hakyky"], rows: (data?.items ?? []).map((i) => [i.sku, i.name, i.invoiceQty, i.actualLoadedQty]) } }]);
              }}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
