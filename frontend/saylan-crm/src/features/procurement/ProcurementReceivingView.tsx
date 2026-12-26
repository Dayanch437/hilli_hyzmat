import React, { useMemo, useState } from "react";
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
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Package,
  Paperclip,
  Plus,
  Scale,
  Search,
  Star,
  Truck,
  Warehouse,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useConfirmHandoverMutation,
  useCreateDiscrepancyActMutation,
  useCreateReceivingActMutation,
  useProcurementReceivingQuery,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import {
  CreateDiscrepancyActPayload,
  ProcurementReceivingItem,
  ProcurementReceivingTab,
} from "@/types/procurement";

function renderStatusPill(
  label: string,
  tone: "yellow" | "green" | "red"
) {
  if (tone === "green") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          {label}
        </Text>
      </View>
    );
  }
  if (tone === "red") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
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

export function ProcurementReceivingView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementReceivingTab>("all");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedActId, setSelectedActId] = useState<string>("ACT-2026-084");

  // New Receiving Act modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newPoCode, setNewPoCode] = useState("#PO-2026-109");
  const [newSupplier, setNewSupplier] = useState("MDF-Turkmen HJ");
  const [newProduct, setNewProduct] = useState("");
  const [newQty, setNewQty] = useState("60 list");
  const [newWarehouse, setNewWarehouse] = useState("Baş Sklad");
  const [newQualityNote, setNewQualityNote] = useState(
    "Hil barlagy: Şikes ýok, gowy"
  );

  // Discrepancy Act modal state
  const [discrepancyModalOpen, setDiscrepancyModalOpen] = useState(false);
  const [discQtyText, setDiscQtyText] = useState("2 sany kem");
  const [discReason, setDiscReason] =
    useState<CreateDiscrepancyActPayload["reasonType"]>("Kem geldi");
  const [discNotes, setDiscNotes] = useState("");

  const { data, isLoading } = useProcurementReceivingQuery({
    status: activeTab,
    warehouse: warehouseFilter,
  });
  const createActMutation = useCreateReceivingActMutation();
  const confirmHandoverMutation = useConfirmHandoverMutation();
  const discrepancyMutation = useCreateDiscrepancyActMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (i) =>
        i.actCode.toLowerCase().includes(effectiveSearch) ||
        i.poCode.toLowerCase().includes(effectiveSearch) ||
        i.supplierName.toLowerCase().includes(effectiveSearch) ||
        i.productShort.toLowerCase().includes(effectiveSearch) ||
        i.warehouseKeeperName.toLowerCase().includes(effectiveSearch) ||
        i.statusLabel.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.items, effectiveSearch]);

  const selectedItem: ProcurementReceivingItem | null = useMemo(() => {
    const items = data?.items ?? [];
    if (items.length === 0) return null;
    return (
      items.find((i) => i.id === selectedActId) ??
      filteredItems[0] ??
      items[0]
    );
  }, [data?.items, filteredItems, selectedActId]);

  const handleExportExcel = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && data) {
      const headers = [
        "Kabul ediş #",
        "Sargyt #",
        "Üpjünçi",
        "Haryt",
        "Gelen mukdar",
        "Skladçy",
        "Sene / Sagt",
        "Status",
      ];
      const rows = data.items.map((i) =>
        [
          i.actCode,
          i.poCode,
          i.supplierName,
          i.productShort,
          i.receivedQtyText,
          `${i.warehouseKeeperName} (${i.warehouseShortLabel})`,
          i.receivedAtLabel,
          i.statusLabel,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kabul-edis-sklad-hasabaty.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Kabul ediş we sklad hasabaty (Excel / CSV) ýüklenildi", "success");
  };

  const handleConfirmHandover = async () => {
    if (!selectedItem) return;
    try {
      const res = await confirmHandoverMutation.mutateAsync(selectedItem.id);
      showToast(res.message, "success");
    } catch {
      showToast("Sklada kabul edişi tassyklamak başartmady", "error");
    }
  };

  const handleCreateAct = async () => {
    if (!newProduct.trim()) {
      showToast("Gelen harydyň adyny giriziň", "error");
      return;
    }
    try {
      const res = await createActMutation.mutateAsync({
        poCode: newPoCode,
        supplierName: newSupplier,
        productShort: newProduct,
        receivedQtyText: newQty,
        warehouseShortLabel: newWarehouse,
        qualityNote: newQualityNote,
      });
      setSelectedActId(res.item.id);
      setCreateModalOpen(false);
      setNewProduct("");
      showToast(res.message, "success");
    } catch {
      showToast("Kabul ediş aktyny döretmek başartmady", "error");
    }
  };

  const handleCreateDiscrepancy = async () => {
    if (!selectedItem) return;
    try {
      const res = await discrepancyMutation.mutateAsync({
        actId: selectedItem.id,
        payload: {
          shortageQtyText: discQtyText,
          reasonType: discReason,
          notes: discNotes,
        },
      });
      setDiscrepancyModalOpen(false);
      setDiscNotes("");
      showToast(res.message, "warning");
    } catch {
      showToast("Tapawut aktyny döretmek başartmady", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Kabul ediş we sklad maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, warehouses } = data;

  const tabs: { key: ProcurementReceivingTab; label: string; count: number }[] =
    [
      { key: "all", label: "Ähli kabul edişler", count: tabCounts.all },
      { key: "receiving", label: "Kabul edilýän", count: tabCounts.receiving },
      { key: "received", label: "Kabul edilen", count: tabCounts.received },
      {
        key: "discrepancy",
        label: "Tapawutly",
        count: tabCounts.discrepancy,
      },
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
              Kabul ediş & Sklad
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Satyn Alnan Harytlary Kabul Ediş we Sklad
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Üpjünçilerden gelen mebel, material we furnituralary kabul etmek,
            hakyky mukdary barlamak we Sklada (Myrat B.) tabşyrmak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Kabul ediş hasabaty (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze kabul ediş (Akt)"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Kabul edilen ýükler
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.receivedBatchesCount} partiýa
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.receivedBatchesSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Kabul edilýän (Şu gün)
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.receivingTodayCount} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.receivingTodaySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Scale size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Swerka & Takyklyk
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.accuracyHeadline}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.accuracySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Warehouse size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Sklad statusy
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.warehouseTitle}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.warehouseSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Receiving List */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Kabul Edilýän we Kabul Edilen Harytlar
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

          {/* Search + Warehouse Dropdown */}
          <View className="flex-row flex-wrap items-start gap-2.5 mt-4">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Sargyt #PO, kabul ediş #ACT, üpjünçi ýa-da haryt boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="w-[155px]">
              <Pressable
                onPress={() => setWarehouseDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
                  numberOfLines={1}
                >
                  {warehouseFilter === "all" ? "Ähli skladlar" : warehouseFilter}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {warehouseDropdownOpen && (
                <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {["all", ...warehouses].map((w, idx, arr) => {
                    const active = warehouseFilter === w;
                    return (
                      <Pressable
                        key={w}
                        onPress={() => {
                          setWarehouseFilter(w);
                          setWarehouseDropdownOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < arr.length - 1 ? "border-b border-[#F1F5F9]" : ""
                        } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
                      >
                        <Text
                          className={`text-[12px] ${
                            active
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {w === "all" ? "Ähli skladlar" : w}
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
                <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                  Kabul ediş / Sargyt
                </Text>
                <Text className="flex-1 min-w-[165px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi & Haryt
                </Text>
                <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                  Gelen mukdar
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Skladçy
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Sene / Sagt
                </Text>
                <Text className="w-[116px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Kabul ediş tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça kabul ediş akty ýok."
                  />
                </View>
              ) : (
                filteredItems.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setSelectedActId(item.id)}
                      accessibilityRole="button"
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[120px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {item.actCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {item.poCode}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[165px] pr-2">
                        <Text
                          className="text-[13px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {item.supplierName}
                        </Text>
                        <Text
                          className="text-[11.5px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          {item.productShort}
                        </Text>
                      </View>

                      <Text className="w-[105px] pr-2 text-[12.5px] font-medium text-slate-ink">
                        {item.receivedQtyText}
                      </Text>

                      <View className="w-[100px] pr-2">
                        <Text className="text-[12.5px] font-medium text-slate-ink">
                          {item.warehouseKeeperName}
                        </Text>
                        <Text className="text-[11px] text-slate-muted">
                          ({item.warehouseShortLabel})
                        </Text>
                      </View>

                      <Text className="w-[96px] text-[12px] text-slate-700">
                        {item.receivedAtLabel}
                      </Text>

                      <View className="w-[116px] items-start">
                        {renderStatusPill(item.statusLabel, item.statusTone)}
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
          {/* Card 1: Receiving Act Details */}
          {selectedItem && (
            <Card className="rounded-[12px]">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                  Kabul Ediş Jikme-jikligi — {selectedItem.actCode}
                </Text>
                {renderStatusPill(
                  selectedItem.statusLabel,
                  selectedItem.statusTone
                )}
              </View>

              <View className="gap-2.5 mt-3.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Sargyt / Üpjünçi:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.poCode} • {selectedItem.supplierName}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">Sklad:</Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.warehouseFullLabel}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Gelen haryt:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.productFull}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Barlanylan mukdar:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.verifiedQtyDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Kabul ýagdaýy:
                  </Text>
                  <Text
                    className={`text-[12.5px] font-semibold text-right flex-1 ${
                      selectedItem.conditionOk
                        ? "text-[#15803D]"
                        : "text-[#B91C1C]"
                    }`}
                  >
                    {selectedItem.conditionText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Resminama:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.documentStatusText}
                  </Text>
                </View>
              </View>

              {/* Downloadable PDF attachment */}
              <Pressable
                onPress={() =>
                  showToast(
                    `${selectedItem.attachmentFileName} göçürilip alyndy`,
                    "success"
                  )
                }
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 py-2.5 mt-3.5"
              >
                <View className="flex-row items-center gap-2 flex-1 pr-2">
                  <Paperclip size={14} color="#64748B" />
                  <Text
                    className="text-[12px] font-medium text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {selectedItem.attachmentFileName} •{" "}
                    {selectedItem.attachmentSizeText}
                  </Text>
                </View>
                <Download size={15} color="#64748B" />
              </Pressable>

              {/* Action Buttons */}
              <View className="gap-2.5 mt-4">
                <Button
                  label={
                    selectedItem.handoverConfirmed
                      ? "Sklada kabul edildi (Logo Tiger ✓)"
                      : "Sklada kabul edişi tassyklap gutar"
                  }
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={confirmHandoverMutation.isPending}
                  disabled={selectedItem.handoverConfirmed}
                  onPress={handleConfirmHandover}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="Kabul akty (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          `${selectedItem.attachmentFileName} PDF görnüşinde açyldy`,
                          "success"
                        )
                      }
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Skladçy Myrat B. bilen habarlaş"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          "Işgärler çatynda Skladçy Myrat B. (01 Baş Sklad) bilen habarlaşma açyldy",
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

          {/* Card 2: Reconciliation & Discrepancy Account */}
          {selectedItem && (
            <Card className="rounded-[12px]">
              <Text className="text-[15.5px] font-bold text-slate-ink">
                Swerka we Tapawut Hasaby
              </Text>

              <View className="gap-2.5 mt-3">
                <View className="flex-row items-center gap-2">
                  <CheckCircle2
                    size={15}
                    color={selectedItem.conditionOk ? "#475569" : "#B91C1C"}
                  />
                  <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                    {selectedItem.qtyCheckSummary}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <Star
                    size={15}
                    color={selectedItem.conditionOk ? "#475569" : "#D97706"}
                  />
                  <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                    {selectedItem.qualityCheckSummary}
                  </Text>
                </View>
              </View>

              <View className="mt-4">
                <Button
                  label="Tapawut ýüze çyksa akty döret"
                  variant="secondary"
                  icon={<AlertTriangle size={14} color="#334155" />}
                  onPress={() => setDiscrepancyModalOpen(true)}
                  fullWidth
                />
              </View>
            </Card>
          )}
        </View>
      </View>

      {/* New Receiving Act Modal */}
      <ModalSheet
        visible={createModalOpen}
        title="Täze kabul ediş (Akt #ACT)"
        subtitle="Üpjünçiden gelen partiýany bellige alyň we sklada tabşyryň"
        onClose={() => setCreateModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sargyt #PO
              </Text>
              <TextInput
                value={newPoCode}
                onChangeText={setNewPoCode}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Gelen mukdar
              </Text>
              <TextInput
                value={newQty}
                onChangeText={setNewQty}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi
            </Text>
            <TextInput
              value={newSupplier}
              onChangeText={setNewSupplier}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material
            </Text>
            <TextInput
              value={newProduct}
              onChangeText={setNewProduct}
              placeholder="Mysal: MDF 18mm & Furnitura"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Kabul edýän sklad
            </Text>
            <View className="flex-row gap-2">
              {["Baş Sklad", "Sklad #02"].map((w) => {
                const active = newWarehouse === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => setNewWarehouse(w)}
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
                      {w}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Hil barlagy belligi
            </Text>
            <TextInput
              value={newQualityNote}
              onChangeText={setNewQualityNote}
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
                label="Akty döret"
                loading={createActMutation.isPending}
                onPress={handleCreateAct}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      {/* Discrepancy Act Modal */}
      <ModalSheet
        visible={discrepancyModalOpen && Boolean(selectedItem)}
        title={`Tapawut Akty — ${selectedItem?.actCode ?? ""}`}
        subtitle={`${selectedItem?.poCode ?? ""} • ${selectedItem?.supplierName ?? ""}`}
        onClose={() => setDiscrepancyModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Tapawut görnüşi
            </Text>
            <View className="flex-row gap-2">
              {(
                [
                  "Kem geldi",
                  "Şikesli / Zeperli",
                  "Nädogry haryt",
                ] as CreateDiscrepancyActPayload["reasonType"][]
              ).map((r) => {
                const active = discReason === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setDiscReason(r)}
                    className={`flex-1 py-2 rounded-[10px] border items-center ${
                      active
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[11.5px] font-semibold ${
                        active ? "text-[#991B1B]" : "text-slate-600"
                      }`}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Kem ýa-da zaýalanan mukdar
            </Text>
            <TextInput
              value={discQtyText}
              onChangeText={setDiscQtyText}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Goşmaça düşündiriş
            </Text>
            <TextInput
              value={discNotes}
              onChangeText={setDiscNotes}
              placeholder="Gaplama ýa-da haryt tapawudy barada jikme-jik ýazyň..."
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setDiscrepancyModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Tapawut aktyny döret"
                loading={discrepancyMutation.isPending}
                onPress={handleCreateDiscrepancy}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
