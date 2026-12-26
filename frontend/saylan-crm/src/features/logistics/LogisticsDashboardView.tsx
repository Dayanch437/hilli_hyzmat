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
  AlertTriangle,
  Check,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  PackageCheck,
  Plus,
  Search,
  Truck,
  UserCheck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { FileField } from "@/components/ui/FileField";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateImportBatchMutation,
  useLogisticsDashboardQuery,
  useNotifyWarehouseMutation,
  useSubmitLogisticsValuationMutation,
  useUploadInvoiceExcelMutation,
} from "@/hooks/useLogisticsQueries";
import { parseAmount, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  LogisticsBatchItem,
  LogisticsBatchStatus,
} from "@/types/logistics";

type DashboardTabKey = "all" | "in_transit" | "reconciliation" | "valuation";

function formatUsdSpaced(amount: number): string {
  const abs = Math.abs(Math.round(amount))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return amount < 0 ? `-$${abs}` : `$${abs}`;
}

function renderStatusBadge(status: LogisticsBatchStatus) {
  switch (status) {
    case "Bahalandyrma":
      return (
        <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] self-start">
          <Text className="text-[11.5px] font-semibold text-[#B45309]">
            Bahalandyrma
          </Text>
        </View>
      );
    case "Tapawut bar":
      return (
        <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2] self-start">
          <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
            Tapawut bar
          </Text>
        </View>
      );
    case "Gümrükde":
      return (
        <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE] self-start">
          <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
            Gümrükde
          </Text>
        </View>
      );
    case "Bahalandyryldy ✓":
      return (
        <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
          <Text className="text-[11.5px] font-semibold text-[#15803D]">
            Bahalandyryldy ✓
          </Text>
        </View>
      );
    default:
      return (
        <View className="px-2.5 py-1 rounded-[6px] bg-[#EFF6FF] self-start">
          <Text className="text-[11.5px] font-semibold text-[#2563EB]">
            Ýolda
          </Text>
        </View>
      );
  }
}

function renderValuationPill(batch: LogisticsBatchItem) {
  if (batch.valuationState === "approved") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          {batch.valuationStatusLabel}
        </Text>
      </View>
    );
  }
  if (batch.valuationState === "blocked_shortage") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
          {batch.valuationStatusLabel}
        </Text>
      </View>
    );
  }
  if (batch.valuationState === "in_transit") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          {batch.valuationStatusLabel}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
      <Text className="text-[11.5px] font-semibold text-[#B45309]">
        {batch.valuationStatusLabel}
      </Text>
    </View>
  );
}

export function LogisticsDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useLogisticsDashboardQuery();
  const submitValuationMutation = useSubmitLogisticsValuationMutation();
  const notifyWarehouseMutation = useNotifyWarehouseMutation();
  const createBatchMutation = useCreateImportBatchMutation();
  const uploadInvoiceMutation = useUploadInvoiceExcelMutation();

  const [activeTab, setActiveTab] = useState<DashboardTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState<string>("INV-TR-208");

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [shortageActModalOpen, setShortageActModalOpen] = useState(false);

  const [newInvoiceNo, setNewInvoiceNo] = useState("");
  const [newContainerNo, setNewContainerNo] = useState("");
  const [newCountry, setNewCountry] = useState("Türkiýe");
  const [newFactory, setNewFactory] = useState("Istikbal Mebel");
  const [newTransport, setNewTransport] = useState<"TIR" | "Deňiz">("TIR");
  const [newQty, setNewQty] = useState("");
  const [newInvoiceUsd, setNewInvoiceUsd] = useState("");
  const [newCustomsUsd, setNewCustomsUsd] = useState("");

  const [uploadTargetId, setUploadTargetId] = useState("INV-TR-209");
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [packingFile, setPackingFile] = useState<File | null>(null);
  const [actualLoadedInput, setActualLoadedInput] = useState("35");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredBatches = useMemo(() => {
    const list = data?.batches ?? [];
    const byTab =
      activeTab === "in_transit"
        ? list.filter((b) => b.inTransit)
        : activeTab === "reconciliation"
        ? list.filter((b) => b.pendingReconciliation)
        : activeTab === "valuation"
        ? list.filter((b) => b.inValuation)
        : list;

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (b) =>
        b.invoiceNo.toLowerCase().includes(effectiveSearch) ||
        b.containerNo.toLowerCase().includes(effectiveSearch) ||
        b.factoryName.toLowerCase().includes(effectiveSearch) ||
        b.country.toLowerCase().includes(effectiveSearch) ||
        b.status.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.batches, activeTab, effectiveSearch]);

  const selectedBatch = useMemo(() => {
    const all = data?.batches ?? [];
    return (
      all.find((b) => b.id === selectedBatchId) ??
      filteredBatches[0] ??
      all[0] ??
      null
    );
  }, [data?.batches, selectedBatchId, filteredBatches]);

  const shortageBatchForAct = useMemo(() => {
    if (selectedBatch?.reconciliationKind === "shortage") return selectedBatch;
    return (
      data?.batches.find((b) => b.reconciliationKind === "shortage") ??
      selectedBatch
    );
  }, [data?.batches, selectedBatch]);

  const handleSubmitValuation = async () => {
    if (!selectedBatch) return;
    if (selectedBatch.reconciliationKind === "pending") {
      showToast(
        "Ilki Invoice we Packing List swerkasyny tamamlaň",
        "warning"
      );
      return;
    }
    try {
      const res = await submitValuationMutation.mutateAsync(selectedBatch.id);
      showToast(res.message, "success");
    } catch {
      showToast("Başlyga bahalandyrma ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleNotifyWarehouse = async () => {
    if (!selectedBatch) return;
    try {
      const res = await notifyWarehouseMutation.mutateAsync(selectedBatch.id);
      showToast(res.message, "success");
    } catch {
      showToast("Skladça habar ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateBatch = async () => {
    if (!newInvoiceNo.trim() || !newFactory.trim()) {
      showToast("Invoice belgisini we zawod adyny giriziň", "error");
      return;
    }
    const invoiceQty = parseAmount(newQty);
    const invoiceTotalUsd = parseAmount(newInvoiceUsd);
    const customsLogisticsUsd = parseAmount(newCustomsUsd);
    if (
      !newContainerNo.trim() ||
      !newCountry.trim() ||
      invoiceQty === null ||
      invoiceTotalUsd === null ||
      customsLogisticsUsd === null
    ) {
      showToast("Konteýner, ýurt, san we möçberleri dogry giriziň", "error");
      return;
    }
    try {
      const res = await createBatchMutation.mutateAsync({
        invoiceNo: newInvoiceNo.trim(),
        containerNo: newContainerNo.trim(),
        country: newCountry.trim(),
        factoryName: newFactory.trim(),
        transportMode: newTransport,
        invoiceQty,
        invoiceTotalUsd,
        customsLogisticsUsd,
      });
      setSelectedBatchId(res.batch.id);
      setCreateModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Import ýüküni goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUploadInvoiceExcel = async () => {
    if (!invoiceFile || !packingFile) {
      showToast("Invoice we Packing List faýllaryny saýlaň", "error");
      return;
    }
    try {
      const parsedQty = actualLoadedInput.trim()
        ? Number(actualLoadedInput)
        : undefined;
      const res = await uploadInvoiceMutation.mutateAsync({
        batchId: uploadTargetId,
        invoiceFileName: invoiceFile.name,
        packingListFileName: packingFile.name,
        invoiceFile,
        packingListFile: packingFile,
        actualLoadedQty: parsedQty,
      });
      setSelectedBatchId(res.batch.id);
      setUploadModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Faýllary ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Logistika we import paneli ýüklenýär..." />
      </View>
    );
  }

  const { kpi, batches } = data;

  const tabs: { key: DashboardTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli ýükler", count: batches.length },
    {
      key: "in_transit",
      label: "Ýolda",
      count: batches.filter((b) => b.inTransit).length,
    },
    {
      key: "reconciliation",
      label: "Swerka garaşýan",
      count: batches.filter((b) => b.pendingReconciliation).length,
    },
    {
      key: "valuation",
      label: "Bahalandyrma",
      count: batches.filter((b) => b.inValuation).length,
    },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Logistika & Import (Logistikaçy)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Logistika we Import Dolandyryşy — Esasy Panel
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Daşary ýurtdan gelýän ýükler, Invoice we hakyky ýüklenen sanaw
            (Packing List) swerkasy, Başlyga bahalandyrma ibermek.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="logistics.invoices:edit"
            label="Invoice / Excel ýükle"
            variant="secondary"
            icon={<FileText size={15} color="#1E293B" />}
            onPress={() => {
              if (selectedBatch) {
                setUploadTargetId(selectedBatch.id);
                setActualLoadedInput(
                  String(selectedBatch.actualLoadedQty ?? selectedBatch.invoiceQty)
                );
              }
              setUploadModalOpen(true);
            }}
          />
          <Button requires="logistics.dashboard:edit"
            label="Täze import ýüki goş"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ýoldaky ýükler (Import)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.inTransitContainers} konteýner
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.inTransitSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileSpreadsheet size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Invoice & Spisok Swerkasy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.pendingReconciliationCount} garaşýar
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.pendingReconciliationSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserCheck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Başlyk bahalandyrmasynda
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.bossValuationCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.bossValuationSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <PackageCheck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Şu aý kabul edilen
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.receivedThisMonthCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.receivedThisMonthSub}
          </Text>
        </Card>
      </View>

      <View
        className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}
      >
        <Card
          className={
            isWide
              ? "flex-[65] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Daşary Ýurt Ýükleri we Invoice Swerkasy
            </Text>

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

            <View className="mt-3.5 flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Invoice #, TIR / Konteýner, zawod ýa-da ýurt boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
              />
            </View>
          </View>

          {filteredBatches.length === 0 ? (
            <View className="px-5 pb-6">
              <EmptyState
                title="Ýük tapylmady"
                description="Gözleg ýa-da filtr şertlerine laýyk import partiýasy ýok."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[680px] flex-1">
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="w-[140px] text-[12px] font-semibold text-slate-600">
                    Invoice / Konteýner
                  </Text>
                  <Text className="flex-1 min-w-[165px] text-[12px] font-semibold text-slate-600">
                    Ýurt / Zawod
                  </Text>
                  <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                    Invoice sany
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Hakyky ýüklenen
                  </Text>
                  <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                    Swerka
                  </Text>
                  <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredBatches.map((batch, idx) => {
                  const isSelected = selectedBatch?.id === batch.id;
                  return (
                    <Pressable
                      key={batch.id}
                      onPress={() => setSelectedBatchId(batch.id)}
                      accessibilityRole="button"
                      className={`crm-row flex-row items-center px-5 py-3.5 ${
                        idx < filteredBatches.length - 1
                          ? "border-b border-[#E2E8F0]"
                          : ""
                      } ${isSelected ? "bg-[#FEF2F2]" : "bg-white"}`}
                      style={
                        isSelected
                          ? { borderLeftWidth: 3, borderLeftColor: "#991B1B" }
                          : { borderLeftWidth: 3, borderLeftColor: "transparent" }
                      }
                    >
                      <View className="w-[140px] pr-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {batch.invoiceNo}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {batch.containerNo}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[165px] pr-2">
                        <Text
                          className="text-[14px] font-medium text-slate-ink"
                          numberOfLines={1}
                        >
                          {batch.country} • {batch.factoryName}
                        </Text>
                      </View>

                      <View className="w-[95px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {batch.invoiceQty} toplum
                        </Text>
                      </View>

                      <View className="w-[110px] pr-2">
                        <Text
                          className={`text-[14px] ${
                            batch.actualLoadedQty === null
                              ? "text-slate-muted"
                              : "text-slate-ink font-medium"
                          }`}
                        >
                          {batch.actualLoadedQty === null
                            ? "Garaşylýar"
                            : `${batch.actualLoadedQty} toplum`}
                        </Text>
                      </View>

                      <View className="w-[95px] pr-2">
                        {batch.reconciliationKind === "match" ? (
                          <View className="flex-row items-center gap-1">
                            <Check size={13} color="#15803D" />
                            <Text className="text-[12.5px] font-semibold text-[#15803D]">
                              {batch.reconciliationLabel}
                            </Text>
                          </View>
                        ) : batch.reconciliationKind === "shortage" ? (
                          <View className="flex-row items-center gap-1">
                            <AlertTriangle size={13} color="#DC2626" />
                            <Text className="text-[12.5px] font-semibold text-[#DC2626]">
                              {batch.reconciliationLabel}
                            </Text>
                          </View>
                        ) : (
                          <Text className="text-[12.5px] font-semibold text-[#2563EB]">
                            {batch.reconciliationLabel}
                          </Text>
                        )}
                      </View>

                      <View className="w-[125px]">
                        {renderStatusBadge(batch.status)}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[35] gap-4" : "gap-4"}`}>
          {selectedBatch ? (
            <Card className="rounded-[12px] gap-4">
              <Text className="text-[16px] font-bold text-slate-ink leading-snug">
                Swerka we Başlyga Bahalandyrma — {selectedBatch.invoiceNo}
              </Text>

              <View className="gap-2.5">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Zawod / Ýurt:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedBatch.factoryName} ({selectedBatch.country})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Invoice jemi:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatUsdSpaced(selectedBatch.invoiceTotalUsd)} (
                    {selectedBatch.invoiceQty} toplum)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Hakyky ýüklenen:
                  </Text>
                  {selectedBatch.reconciliationKind === "match" ? (
                    <Text className="text-[12.5px] font-semibold text-[#15803D] text-right">
                      {selectedBatch.actualLoadedQty} toplum (✓ 100% gabat geldi)
                    </Text>
                  ) : selectedBatch.reconciliationKind === "shortage" ? (
                    <Text className="text-[12.5px] font-semibold text-[#DC2626] text-right">
                      {selectedBatch.actualLoadedQty} toplum (⚠{" "}
                      {selectedBatch.shortageDiffQty} kem /{" "}
                      {formatUsdSpaced(selectedBatch.shortageDiffUsd)})
                    </Text>
                  ) : (
                    <Text className="text-[12.5px] font-semibold text-[#2563EB] text-right">
                      Garaşylýar ({selectedBatch.transportMode})
                    </Text>
                  )}
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Ýol & Gümrük çykdajysy:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatUsdSpaced(selectedBatch.customsLogisticsUsd)} (Jemi:{" "}
                    {formatUsdSpaced(selectedBatch.landedTotalUsd)})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3 pt-0.5">
                  <Text className="text-[12.5px] text-slate-muted">
                    Bahalandyrma:
                  </Text>
                  {renderValuationPill(selectedBatch)}
                </View>
              </View>

              <View className="gap-2.5 pt-1">
                <Button requires="logistics.valuation:edit"
                  label="Başlyga bahalandyrmaga ugrat"
                  icon={<Check size={15} color="#FFFFFF" />}
                  fullWidth
                  loading={submitValuationMutation.isPending}
                  onPress={handleSubmitValuation}
                />
                <Button
                  label="Invoice & Packing List deňeşdir"
                  variant="secondary"
                  icon={<FileSpreadsheet size={15} color="#1E293B" />}
                  fullWidth
                  onPress={() =>
                    router.push(
                      `/logistics/reconciliation?batch=${encodeURIComponent(
                        selectedBatch.id
                      )}` as never
                    )
                  }
                />
              </View>
            </Card>
          ) : null}

          <Card className="rounded-[12px] gap-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Logistika Çalt Amallary
            </Text>

            <View className="gap-2.5">
              <Button requires="logistics.invoices:edit"
                label="Täze Invoice & Packing List ýükle"
                icon={<Plus size={15} color="#FFFFFF" />}
                fullWidth
                onPress={() => {
                  if (selectedBatch) {
                    setUploadTargetId(selectedBatch.id);
                    setActualLoadedInput(
                      String(
                        selectedBatch.actualLoadedQty ?? selectedBatch.invoiceQty
                      )
                    );
                  }
                  setUploadModalOpen(true);
                }}
              />
              <Button requires="logistics.reconciliation:edit"
                label="Swerka tapawut aktyny döret (PDF)"
                variant="secondary"
                icon={<FileText size={15} color="#1E293B" />}
                fullWidth
                onPress={() => setShortageActModalOpen(true)}
              />
              <Button requires="logistics.reconciliation:edit"
                label="Skladça kabul ediş habaryny iber"
                variant="secondary"
                icon={<MessageSquare size={15} color="#1E293B" />}
                fullWidth
                loading={notifyWarehouseMutation.isPending}
                onPress={handleNotifyWarehouse}
              />
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={uploadModalOpen}
        title="Invoice & Packing List ýükle"
        subtitle="Zawod Invoice (PDF) we hakyky ýüklenen sanawy (Excel/CSV) partiýa birikdiriň"
        onClose={() => setUploadModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Import partiýasyny saýlaň
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {batches.slice(0, 4).map((b) => {
                const active = uploadTargetId === b.id;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => {
                      setUploadTargetId(b.id);
                      setActualLoadedInput(
                        String(b.actualLoadedQty ?? b.invoiceQty)
                      );
                    }}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-[#991B1B] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        active ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {b.invoiceNo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <FileField
            label="Zawod Invoice faýly (PDF)"
            accept=".pdf"
            file={invoiceFile}
            onChange={setInvoiceFile}
          />

          <FileField
            label="Packing List (Excel / CSV)"
            accept=".xlsx,.xls,.csv"
            file={packingFile}
            onChange={setPackingFile}
          />

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Hakyky ýüklenen toplum sany
            </Text>
            <TextInput
              value={actualLoadedInput}
              onChangeText={setActualLoadedInput}
              keyboardType="numeric"
              placeholder="35"
              className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
            />
          </View>

          <View className="flex-row flex-wrap justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setUploadModalOpen(false)}
            />
            <Button requires="logistics.invoices:edit"
              label="Ýükle we Swerka et"
              loading={uploadInvoiceMutation.isPending}
              onPress={handleUploadInvoiceExcel}
            />
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={createModalOpen}
        title="Täze import ýüki goş"
        subtitle="Daşary ýurt sargydy we konteýner/TIR maglumatyny hasaba alyň"
        onClose={() => setCreateModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Invoice #
              </Text>
              <TextInput
                value={newInvoiceNo}
                onChangeText={setNewInvoiceNo}
                placeholder="INV-TR-212"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                TIR / Konteýner
              </Text>
              <TextInput
                value={newContainerNo}
                onChangeText={setNewContainerNo}
                placeholder="TIR 34-TR-905"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Ýurt
              </Text>
              <TextInput
                value={newCountry}
                onChangeText={setNewCountry}
                placeholder="Türkiýe"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Zawod / Üpjünçi
              </Text>
              <TextInput
                value={newFactory}
                onChangeText={setNewFactory}
                placeholder="Istikbal Mebel"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Ulag görnüşi
            </Text>
            <View className="flex-row gap-2">
              {(["TIR", "Deňiz"] as const).map((mode) => (
                <Pressable
                  key={mode}
                  onPress={() => setNewTransport(mode)}
                  className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
                    newTransport === mode
                      ? "bg-[#991B1B] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] font-semibold ${
                      newTransport === mode ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {mode}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Invoice sany (toplum)
              </Text>
              <TextInput
                value={newQty}
                onChangeText={setNewQty}
                keyboardType="numeric"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Invoice jemi ($)
              </Text>
              <TextInput
                value={newInvoiceUsd}
                onChangeText={setNewInvoiceUsd}
                keyboardType="numeric"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Gümrük & Ýol ($)
              </Text>
              <TextInput
                value={newCustomsUsd}
                onChangeText={setNewCustomsUsd}
                keyboardType="numeric"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
          </View>

          <View className="flex-row flex-wrap justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setCreateModalOpen(false)}
            />
            <Button requires="logistics.dashboard:edit"
              label="Import ýüküni goş"
              loading={createBatchMutation.isPending}
              onPress={handleCreateBatch}
            />
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={shortageActModalOpen}
        title="Swerka Tapawut Akty (PDF)"
        subtitle="Zawoda resmi nägilelik (claim) we hakyky kabul edilen mukdar esasy"
        onClose={() => setShortageActModalOpen(false)}
      >
        {shortageBatchForAct ? (
          <View className="gap-3.5">
            <View className="p-3.5 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] gap-1.5">
              <Text className="text-[14px] font-bold text-[#991B1B]">
                {shortageBatchForAct.invoiceNo} •{" "}
                {shortageBatchForAct.factoryName} ({shortageBatchForAct.country})
              </Text>
              <Text className="text-[12.5px] text-slate-700">
                Konteýner: {shortageBatchForAct.containerNo} | Invoice:{" "}
                {shortageBatchForAct.invoiceQty} toplum | Hakyky:{" "}
                {shortageBatchForAct.actualLoadedQty ?? "Garaşylýar"} toplum
              </Text>
              <Text className="text-[12.5px] font-semibold text-[#DC2626]">
                Tapawut: {shortageBatchForAct.reconciliationLabel} (
                {formatUsdSpaced(shortageBatchForAct.shortageDiffUsd)})
              </Text>
            </View>

            <Text className="text-[12.5px] text-slate-600 leading-5">
              Akty çap edip üpjünçä iberip bolýar. Hasap-hesibi hakyky sana
              geçirmek Swerka bölüminde edilýär.
            </Text>

            <View className="flex-row flex-wrap justify-end gap-2.5 pt-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setShortageActModalOpen(false)}
              />
              <Button
                requires="logistics.reconciliation:edit"
                label="Akty çap et (PDF)"
                icon={<FileText size={15} color="#FFFFFF" />}
                onPress={() => {
                  printDocument(`Tapawut akty ${shortageBatchForAct.invoiceNo}`, [{ facts: [
                    ["Zawod", `${shortageBatchForAct.factoryName} (${shortageBatchForAct.country})`],
                    ["Konteýner", shortageBatchForAct.containerNo],
                    ["Inwoýs boýunça", shortageBatchForAct.invoiceQty],
                    ["Hakyky ýüklenen", shortageBatchForAct.actualLoadedQty],
                    ["Tapawut", shortageBatchForAct.reconciliationLabel],
                    ["Tapawut (USD)", formatUsdSpaced(shortageBatchForAct.shortageDiffUsd)],
                  ] }]);
                }}
              />
            </View>
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
