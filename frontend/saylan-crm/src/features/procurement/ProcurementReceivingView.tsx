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
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  CompactFilterDropdown,
  DocumentPreviewData,
  DocumentPreviewModal,
  QuickChatModal,
  QuickChatTarget,
} from "@/features/procurement/ProcurementActionModals";
import {
  useConfirmHandoverMutation,
  useCreateDiscrepancyActMutation,
  useCreateReceivingActMutation,
  useProcurementReceivingQuery,
  useSendProcurementChatMutation,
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
  const cleanLabel = label.replace(/^[✓⚠]\s*/, "");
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
  if (tone === "red") {
    return (
      <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#FEE2E2]">
        <AlertTriangle size={11} color="#B91C1C" />
        <Text className="text-[11px] font-semibold text-[#B91C1C]">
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

export function ProcurementReceivingView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementReceivingTab>("all");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedActId, setSelectedActId] = useState<string>("ACT-2026-084");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newPoCode, setNewPoCode] = useState("#PO-2026-109");
  const [newSupplier, setNewSupplier] = useState("MDF-Turkmen HJ");
  const [newProduct, setNewProduct] = useState("");
  const [newProductError, setNewProductError] = useState("");
  const [newQty, setNewQty] = useState("60 list");
  const [newWarehouse, setNewWarehouse] = useState("Baş Sklad");
  const [newQualityNote, setNewQualityNote] = useState(
    "Hil barlagy: Şikes ýok, gowy"
  );

  const [discrepancyModalOpen, setDiscrepancyModalOpen] = useState(false);
  const [discQtyText, setDiscQtyText] = useState("2 sany kem");
  const [discReason, setDiscReason] =
    useState<CreateDiscrepancyActPayload["reasonType"]>("Kem geldi");
  const [discNotes, setDiscNotes] = useState("");

  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [chatTarget, setChatTarget] = useState<QuickChatTarget | null>(null);

  const { data, isLoading, isError, refetch } = useProcurementReceivingQuery({
    status: activeTab,
    warehouse: warehouseFilter,
  });
  const createActMutation = useCreateReceivingActMutation();
  const confirmHandoverMutation = useConfirmHandoverMutation();
  const discrepancyMutation = useCreateDiscrepancyActMutation();
  const sendChatMutation = useSendProcurementChatMutation();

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

  const openActPreview = (item: ProcurementReceivingItem) => {
    setPreviewDoc({
      title: `Kabul Ediş Akty ${item.actCode}`,
      fileName: item.attachmentFileName,
      meta: `${item.poCode} | ${item.receivedAtLabel}`,
      lines: [
        { label: "Üpjünçi", value: item.supplierName },
        { label: "Sklad", value: item.warehouseFullLabel.replace(" — ", ": ") },
        { label: "Haryt", value: item.productFull },
        { label: "Barlanylan mukdar", value: item.verifiedQtyDetail },
        { label: "Kabul ýagdaýy", value: item.conditionText.replace(/^[✓⚠]\s*/, "") },
      ],
    });
  };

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
      setNewProductError("Gelen harydyň adyny giriziň");
      return;
    }
    setNewProductError("");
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

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Kabul ediş we sklad maglumatlary ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Kabul ediş we sklad maglumatlaryny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, warehouses } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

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
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Kabul ediş & Sklad
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Satyn Alnan Harytlary Kabul Ediş we Sklad
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Üpjünçilerden gelen harytlary kabul etmek, mukdary barlamak we Sklada
            (Myrat B.) tabşyrmak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button requires="procurement.receiving:export"
            label="Kabul ediş hasabaty (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button requires="procurement.receiving:edit"
            label="Täze kabul ediş (Akt)"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Package size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Kabul edilen ýükler
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.receivedBatchesCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.receivedBatchesSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Truck size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Kabul edilýän (Şu gün)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.receivingTodayCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.receivingTodaySub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Scale size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Swerka & Takyklyk
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.accuracyHeadline}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.accuracySub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Warehouse size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Sklad statusy
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.warehouseTitle.replace(" — ", ": ")}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.warehouseSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Kabul Edilýän we Kabul Edilen Harytlar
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
                placeholder="Sargyt #PO, kabul ediş #ACT, üpjünçi ýa-da haryt boýunça gözleg..."
                placeholderTextColor="#64748B"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <CompactFilterDropdown
              valueLabel={
                warehouseFilter === "all" ? "Ähli skladlar" : warehouseFilter
              }
              options={[
                { value: "all", label: "Ähli skladlar" },
                ...warehouses.map((w) => ({ value: w, label: w })),
              ]}
              activeValue={warehouseFilter}
              isOpen={warehouseDropdownOpen}
              onToggle={() => setWarehouseDropdownOpen((p) => !p)}
              onSelect={(v) => {
                setWarehouseFilter(v);
                setWarehouseDropdownOpen(false);
              }}
              accessibilityLabel="Sklad boýunça süzgüç"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[116px] text-[12px] font-semibold text-slate-600">
                  Kabul ediş / Sargyt
                </Text>
                <Text className="flex-1 min-w-[160px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi & Haryt
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Gelen mukdar
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Skladçy
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                  Sene / Sagt
                </Text>
                <Text className="w-[114px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Kabul ediş tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça kabul ediş akty ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
                      setWarehouseFilter("all");
                      setActiveTab("all");
                    }}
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
                      accessibilityLabel={`${item.actCode} ${item.supplierName}`}
                      accessibilityState={{ selected: isSelected }}
                      className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-2.5 min-h-[44px] lg:min-h-[36px] relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[116px] pr-2">
                        <Text className="text-[12.5px] font-bold text-slate-ink">
                          {item.actCode}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {item.poCode}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[160px] pr-2">
                        <Text
                          className="text-[12.5px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {item.supplierName}
                        </Text>
                        <Text
                          className="text-[11px] text-slate-600"
                          numberOfLines={1}
                        >
                          {item.productShort}
                        </Text>
                      </View>

                      <Text className="w-[100px] pr-2 text-[12px] font-medium text-slate-ink">
                        {item.receivedQtyText}
                      </Text>

                      <View className="w-[96px] pr-2">
                        <Text className="text-[12px] font-medium text-slate-ink">
                          {item.warehouseKeeperName}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          ({item.warehouseShortLabel})
                        </Text>
                      </View>

                      <Text className="w-[90px] text-[11.5px] text-slate-700">
                        {item.receivedAtLabel}
                      </Text>

                      <View className="w-[114px] items-start">
                        {renderStatusPill(item.statusLabel, item.statusTone)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[36] gap-3.5" : "gap-3.5"}`}>
          {selectedItem && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Kabul Ediş Jikme-jikligi: {selectedItem.actCode}
                </Text>
                {renderStatusPill(
                  selectedItem.statusLabel,
                  selectedItem.statusTone
                )}
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Sargyt / Üpjünçi:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.poCode} • {selectedItem.supplierName}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">Sklad:</Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.warehouseFullLabel.replace(" — ", ": ")}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Gelen haryt:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.productFull}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Barlanylan mukdar:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.verifiedQtyDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Kabul ýagdaýy:
                  </Text>
                  <View className="flex-row items-center justify-end gap-1 flex-1">
                    {selectedItem.conditionOk ? (
                      <Check size={12} color="#15803D" />
                    ) : (
                      <AlertTriangle size={12} color="#B91C1C" />
                    )}
                    <Text
                      className={`text-[12px] font-semibold text-right ${
                        selectedItem.conditionOk
                          ? "text-[#15803D]"
                          : "text-[#B91C1C]"
                      }`}
                    >
                      {selectedItem.conditionText.replace(/^[✓⚠]\s*/, "")}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">Resminama:</Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedItem.documentStatusText}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => openActPreview(selectedItem)}
                accessibilityRole="button"
                accessibilityLabel={`${selectedItem.attachmentFileName} açmak`}
                className="flex-row items-center justify-between bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] mt-3"
              >
                <View className="flex-row items-center gap-2 flex-1 pr-2">
                  <Paperclip size={14} color="#475569" />
                  <Text
                    className="text-[12px] font-medium text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {selectedItem.attachmentFileName} •{" "}
                    {selectedItem.attachmentSizeText}
                  </Text>
                </View>
                <Download size={15} color="#475569" />
              </Pressable>

              <View className="gap-2 mt-3">
                <Button requires="procurement.receiving:approve"
                  label={
                    selectedItem.handoverConfirmed
                      ? "Sklada kabul edildi (Logo Tiger)"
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
                      onPress={() => openActPreview(selectedItem)}
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Skladçy Myrat B."
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        setChatTarget({
                          recipientName: selectedItem.warehouseKeeperName,
                          recipientRole: selectedItem.warehouseShortLabel,
                          contextRef: selectedItem.actCode,
                        })
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          {selectedItem && (
            <Card className="rounded-[12px] p-4">
              <Text className="text-[16px] font-bold text-slate-ink">
                Swerka we Tapawut Hasaby
              </Text>

              <View className="gap-2 mt-2.5">
                <View className="flex-row items-center gap-2">
                  <CheckCircle2
                    size={15}
                    color={selectedItem.conditionOk ? "#475569" : "#B91C1C"}
                  />
                  <Text className="text-[12px] font-medium text-slate-700 flex-1">
                    {selectedItem.qtyCheckSummary}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <Star
                    size={15}
                    color={selectedItem.conditionOk ? "#475569" : "#D97706"}
                  />
                  <Text className="text-[12px] font-medium text-slate-700 flex-1">
                    {selectedItem.qualityCheckSummary}
                  </Text>
                </View>
              </View>

              <View className="mt-3">
                <Button requires="procurement.receiving:edit"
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

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownloaded={(fileName) =>
          showToast(`${fileName} göçürilip alyndy`, "success")
        }
      />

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
        title="Täze kabul ediş (Akt #ACT)"
        subtitle="Üpjünçiden gelen partiýany bellige alyň we sklada tabşyryň"
        onClose={() => {
          setNewProductError("");
          setCreateModalOpen(false);
        }}
      >
        <View className="gap-3">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sargyt #PO
              </Text>
              <TextInput
                value={newPoCode}
                onChangeText={setNewPoCode}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Gelen mukdar
              </Text>
              <TextInput
                value={newQty}
                onChangeText={setNewQty}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material
            </Text>
            <TextInput
              value={newProduct}
              onChangeText={(v) => {
                setNewProduct(v);
                if (newProductError) setNewProductError("");
              }}
              placeholder="Mysal: MDF 18mm & Furnitura"
              placeholderTextColor="#64748B"
              className={`border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC] ${
                newProductError ? "border-[#DC2626]" : "border-[#CBD5E1]"
              }`}
            />
            {newProductError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C]">
                {newProductError}
              </Text>
            ) : null}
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
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setNewProductError("");
                  setCreateModalOpen(false);
                }}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.receiving:edit"
                label="Akty döret"
                loading={createActMutation.isPending}
                onPress={handleCreateAct}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={discrepancyModalOpen && Boolean(selectedItem)}
        title={`Tapawut Akty: ${selectedItem?.actCode ?? ""}`}
        subtitle={`${selectedItem?.poCode ?? ""} • ${selectedItem?.supplierName ?? ""}`}
        onClose={() => setDiscrepancyModalOpen(false)}
      >
        <View className="gap-3">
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
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`flex-1 min-h-[44px] lg:min-h-[36px] rounded-[10px] border items-center justify-center ${
                      active
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#CBD5E1]"
                    }`}
                  >
                    <Text
                      className={`text-[11.5px] font-semibold ${
                        active ? "text-[#991B1B]" : "text-slate-700"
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
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
              placeholderTextColor="#64748B"
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setDiscrepancyModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.receiving:edit"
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
