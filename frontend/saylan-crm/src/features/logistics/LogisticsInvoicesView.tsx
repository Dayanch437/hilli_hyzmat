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
  Banknote,
  Check,
  ChevronDown,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Plus,
  Scale,
  Search,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useLogisticsInvoicesQuery,
  useUploadInvoiceExcelMutation,
} from "@/hooks/useLogisticsQueries";
import { useUiStore } from "@/store/uiStore";
import {
  LogisticsInvoiceDocItem,
  LogisticsInvoiceStatusKey,
} from "@/types/logistics";

type InvoiceTabKey = "all" | "ready" | "mismatch" | "approved";

function formatUsdSpaced(amount: number): string {
  return `$${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

function formatNumSpaced(num: number): string {
  return Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function renderStatusPill(statusKey: LogisticsInvoiceStatusKey, label: string) {
  if (statusKey === "mismatch") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2] self-start">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
          {label}
        </Text>
      </View>
    );
  }
  if (statusKey === "pending_upload") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] self-start">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          {label}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        {label}
      </Text>
    </View>
  );
}

export function LogisticsInvoicesView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<InvoiceTabKey>("all");
  const [supplierFilter, setSupplierFilter] = useState<string>("all");
  const [supplierMenuOpen, setSupplierMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("INV-TR-208");

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Upload form
  const [uploadTargetId, setUploadTargetId] = useState("INV-TR-209");
  const [invoiceFileName, setInvoiceFileName] = useState(
    "INV-TR-209_Bellona.pdf"
  );
  const [packingFileName, setPackingFileName] = useState(
    "PackingList_TR-209.xlsx"
  );
  const [actualLoadedInput, setActualLoadedInput] = useState("35");

  const { data, isLoading } = useLogisticsInvoicesQuery({
    status: activeTab === "all" ? undefined : activeTab,
    supplier: supplierFilter === "all" ? undefined : supplierFilter,
  });

  const uploadMutation = useUploadInvoiceExcelMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = data?.items ?? [];
    if (!effectiveSearch) return list;
    return list.filter(
      (item) =>
        item.invoiceNo.toLowerCase().includes(effectiveSearch) ||
        item.supplierName.toLowerCase().includes(effectiveSearch) ||
        item.containerNo.toLowerCase().includes(effectiveSearch) ||
        item.invoicePdfName.toLowerCase().includes(effectiveSearch) ||
        (item.packingListFileName ?? "")
          .toLowerCase()
          .includes(effectiveSearch)
    );
  }, [data?.items, effectiveSearch]);

  const selectedDoc: LogisticsInvoiceDocItem | null = useMemo(() => {
    const items = data?.items ?? [];
    return (
      items.find((d) => d.id === selectedId) ??
      filteredItems[0] ??
      items[0] ??
      null
    );
  }, [data?.items, selectedId, filteredItems]);

  const openUploadFor = (doc?: LogisticsInvoiceDocItem | null) => {
    const target = doc ?? selectedDoc;
    if (target) {
      setUploadTargetId(target.id);
      setInvoiceFileName(target.invoicePdfName);
      setPackingFileName(
        target.packingListFileName ?? `PackingList_${target.id}.xlsx`
      );
      setActualLoadedInput(
        String(target.packingListQty ?? target.invoiceQty)
      );
    }
    setUploadModalOpen(true);
  };

  const handleUploadSubmit = async () => {
    if (!invoiceFileName.trim() || !packingFileName.trim()) {
      showToast("Invoice PDF we Packing List Excel faýllaryny giriziň", "error");
      return;
    }
    try {
      const parsedQty = actualLoadedInput.trim()
        ? Number(actualLoadedInput)
        : undefined;
      const res = await uploadMutation.mutateAsync({
        batchId: uploadTargetId,
        invoiceFileName: invoiceFileName.trim(),
        packingListFileName: packingFileName.trim(),
        actualLoadedQty: parsedQty,
      });
      setSelectedId(res.batch.id);
      setUploadModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Resminamalary ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Invoice we Packing List resminamalary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts, suppliers } = data;

  const tabs: { key: InvoiceTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: counts.all },
    {
      key: "ready",
      label: "Swerkä taýýar",
      count: counts.readyForReconciliation,
    },
    { key: "mismatch", label: "Tapawut bar", count: counts.mismatch },
    { key: "approved", label: "Tassyklanan", count: counts.approved },
  ];

  return (
    <View className="gap-5">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Invoice & Packing List
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Invoice we Packing List Dolandyryşy
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Zawodlaryň Invoice fakturalaryny, Packing List (hakyky ýüklenen
            sanaw) faýllaryny ýüklemek we swerka taýýarlamak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Excel şablony ýükle"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() =>
              showToast(
                "Saylan_PackingList_Shablon.xlsx üstünlikli ýüklenip alyndy",
                "success"
              )
            }
          />
          <Button
            label="Täze Invoice / Packing List ýükle"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => openUploadFor(selectedDoc)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw Invoice-ler
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2">
            {kpi.activeInvoicesCount} resminama
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.activeInvoicesSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileSpreadsheet size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Packing List ýüklenen
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2">
            {kpi.packingListUploaded} / {kpi.packingListTotal} ýük
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.packingListSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Banknote size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Jemi Invoice bahasy
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.totalInvoiceValueUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.totalInvoiceValueSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Scale size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Deňeşdirme ýagdaýy
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2">
            {kpi.matchedCount} gabat geldi
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.matchedSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Invoices & Packing Lists Table */}
        <Card
          className={
            isWide
              ? "flex-[64] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Invoice we Packing List Resminamalary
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
            </ScrollView>

            {/* Search + Supplier Dropdown */}
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2.5 z-20">
              <View className="flex-1 min-w-[210px] flex-row items-center gap-2 px-3.5 h-10 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                <Search size={15} color="#94A3B8" />
                <TextInput
                  value={localSearch}
                  onChangeText={setLocalSearch}
                  placeholder="Invoice #, zawod, TIR / Konteýner ýa-da faýl boýunça gözleg..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 text-[13px] text-slate-ink outline-none"
                />
              </View>

              <View className="relative">
                <Pressable
                  onPress={() => setSupplierMenuOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-10 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white flex-row items-center gap-2"
                >
                  <Text className="text-[13px] font-medium text-slate-ink">
                    {supplierFilter === "all"
                      ? "Ähli üpjünçiler"
                      : supplierFilter}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {supplierMenuOpen ? (
                  <View className="absolute right-0 top-11 w-48 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-md z-30">
                    <Pressable
                      onPress={() => {
                        setSupplierFilter("all");
                        setSupplierMenuOpen(false);
                      }}
                      className={`px-3.5 py-2 ${
                        supplierFilter === "all" ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          supplierFilter === "all"
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        Ähli üpjünçiler
                      </Text>
                    </Pressable>
                    {suppliers.map((sup) => (
                      <Pressable
                        key={sup}
                        onPress={() => {
                          setSupplierFilter(sup);
                          setSupplierMenuOpen(false);
                        }}
                        className={`px-3.5 py-2 ${
                          supplierFilter === sup ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            supplierFilter === sup
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {sup}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Table */}
          {filteredItems.length === 0 ? (
            <View className="px-5 pb-6">
              <EmptyState
                title="Resminama tapylmady"
                description="Saýlanan filtr ýa-da gözleg boýunça Invoice tapylmady."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[700px] flex-1">
                {/* Table Header */}
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                    Invoice # / Sene
                  </Text>
                  <Text className="flex-1 min-w-[145px] text-[12px] font-semibold text-slate-600">
                    Zawod / Konteýner
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Invoice PDF
                  </Text>
                  <Text className="w-[115px] text-[12px] font-semibold text-slate-600">
                    Packing List
                  </Text>
                  <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                    Jemi baha
                  </Text>
                  <Text className="w-[115px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {/* Table Rows */}
                {filteredItems.map((doc, idx) => {
                  const isSelected = selectedDoc?.id === doc.id;
                  return (
                    <Pressable
                      key={doc.id}
                      onPress={() => setSelectedId(doc.id)}
                      accessibilityRole="button"
                      className={`flex-row items-center px-5 py-3.5 ${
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
                      <View className="w-[125px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {doc.invoiceNo}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {doc.date}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[145px] pr-2">
                        <Text
                          className="text-[13px] font-medium text-slate-ink"
                          numberOfLines={1}
                        >
                          {doc.supplierName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {doc.containerNo}
                        </Text>
                      </View>

                      <View className="w-[100px] pr-2">
                        <View className="px-2 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
                          <Text className="text-[11.5px] font-semibold text-[#15803D]">
                            PDF ✓ ({doc.invoiceQty})
                          </Text>
                        </View>
                      </View>

                      <View className="w-[115px] pr-2">
                        {doc.packingListState === "match" ? (
                          <View className="px-2 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              Excel ✓ ({doc.packingListQty})
                            </Text>
                          </View>
                        ) : doc.packingListState === "mismatch" ? (
                          <View className="px-2 py-1 rounded-[6px] bg-[#FEE2E2] self-start">
                            <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
                              Excel ⚠ ({doc.packingListQty})
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2 py-1 rounded-[6px] bg-[#F1F5F9] self-start">
                            <Text className="text-[11.5px] font-semibold text-[#475569]">
                              Garaşylýar
                            </Text>
                          </View>
                        )}
                      </View>

                      <View className="w-[90px] pr-2">
                        <Text className="text-[13px] font-semibold text-slate-ink">
                          {formatUsdSpaced(doc.totalUsd)}
                        </Text>
                      </View>

                      <View className="w-[115px]">
                        {renderStatusPill(doc.statusKey, doc.statusLabel)}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={isWide ? "flex-[36] gap-4" : "gap-4"}>
          {/* Card 1: Document Detail */}
          {selectedDoc ? (
            <Card className="rounded-[12px] gap-4">
              <View className="flex-row items-center justify-between gap-2 flex-wrap">
                <Text className="text-[15px] font-bold text-slate-ink">
                  Resminama Jikme-jikligi — {selectedDoc.invoiceNo}
                </Text>
                {renderStatusPill(
                  selectedDoc.statusKey,
                  selectedDoc.statusLabel
                )}
              </View>

              <View className="gap-2.5">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Zawod / Ýurt
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedDoc.supplierName} ({selectedDoc.country})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Konteýner / TIR
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedDoc.containerNo.replace(/^TIR\s+/, "")} •{" "}
                    {selectedDoc.invoiceQty} mebel toplumy
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Invoice bahasy
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatUsdSpaced(selectedDoc.totalUsd)} (USD)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Agram / Göwrüm
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatNumSpaced(selectedDoc.weightKg)} kg •{" "}
                    {selectedDoc.volumeM3} m³
                  </Text>
                </View>
              </View>

              {/* Downloadable Attachments */}
              <View className="gap-2">
                <Pressable
                  onPress={() =>
                    showToast(
                      `${selectedDoc.invoicePdfName} ýüklenip alynýar...`,
                      "info"
                    )
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between px-3 py-2.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
                >
                  <View className="flex-row items-center gap-2 flex-1 pr-2">
                    <Paperclip size={14} color="#64748B" />
                    <Text
                      className="text-[12.5px] font-medium text-slate-ink"
                      numberOfLines={1}
                    >
                      {selectedDoc.invoicePdfName}{" "}
                      <Text className="text-slate-muted font-normal">
                        • {selectedDoc.invoicePdfSize}
                      </Text>
                    </Text>
                  </View>
                  <Download size={15} color="#64748B" />
                </Pressable>

                {selectedDoc.packingListFileName ? (
                  <Pressable
                    onPress={() =>
                      showToast(
                        `${selectedDoc.packingListFileName} ýüklenip alynýar...`,
                        "info"
                      )
                    }
                    accessibilityRole="button"
                    className="flex-row items-center justify-between px-3 py-2.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    <View className="flex-row items-center gap-2 flex-1 pr-2">
                      <Paperclip size={14} color="#64748B" />
                      <Text
                        className="text-[12.5px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {selectedDoc.packingListFileName}{" "}
                        <Text className="text-slate-muted font-normal">
                          • {selectedDoc.packingListFileSize}
                        </Text>
                      </Text>
                    </View>
                    <Download size={15} color="#64748B" />
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => openUploadFor(selectedDoc)}
                    accessibilityRole="button"
                    className="flex-row items-center justify-between px-3 py-2.5 rounded-[10px] border border-dashed border-[#CBD5E1] bg-[#FEFCE8]"
                  >
                    <Text className="text-[12px] font-medium text-[#B45309]">
                      Packing List (Excel) heniz ýüklenmedi
                    </Text>
                    <Text className="text-[12px] font-semibold text-[#991B1B]">
                      + Ýükle
                    </Text>
                  </Pressable>
                )}
              </View>

              <View className="gap-2.5 pt-1">
                <Button
                  label="Ýük Swerkasyna geçir"
                  icon={<Check size={15} color="#FFFFFF" />}
                  fullWidth
                  onPress={() =>
                    router.push(
                      `/logistics/reconciliation?batch=${encodeURIComponent(
                        selectedDoc.id
                      )}` as never
                    )
                  }
                />
                <Button
                  label="PDF / Excel açyp gör"
                  variant="secondary"
                  fullWidth
                  onPress={() => setPreviewModalOpen(true)}
                />
              </View>
            </Card>
          ) : null}

          {/* Card 2: Quick File Upload (Drag & Drop) */}
          <Card className="rounded-[12px] gap-3.5">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Çalt Faýl Ýüklemek (Drag & Drop)
            </Text>

            <Pressable
              onPress={() => openUploadFor(selectedDoc)}
              accessibilityRole="button"
              className="border border-dashed border-[#CBD5E1] bg-[#F8FAFC] rounded-[10px] py-6 px-4 items-center justify-center gap-1.5"
            >
              <CloudUpload size={26} color="#64748B" />
              <Text className="text-[12.5px] font-semibold text-slate-ink text-center mt-1">
                Invoice (PDF) ýa-da Packing List (Excel) şu ýere taşlaň
              </Text>
              <Text className="text-[11.5px] text-slate-muted text-center">
                .PDF, .XLSX, .CSV • Awtomatiki sanaw okaýar
              </Text>
            </Pressable>

            <Button
              label="Faýl saýla we ýükle"
              icon={<Plus size={15} color="#FFFFFF" />}
              fullWidth
              onPress={() => openUploadFor(selectedDoc)}
            />
          </Card>
        </View>
      </View>

      {/* Modal: Upload Invoice & Packing List */}
      <ModalSheet
        visible={uploadModalOpen}
        title="Invoice & Packing List ýükle"
        subtitle="Excel/CSV Packing List sanawy awtomatiki okalyp Ýük Swerkasyna geçirilýär"
        onClose={() => setUploadModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Invoice partiýasy
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {data.items.slice(0, 5).map((doc) => {
                const active = uploadTargetId === doc.id;
                return (
                  <Pressable
                    key={doc.id}
                    onPress={() => {
                      setUploadTargetId(doc.id);
                      setInvoiceFileName(doc.invoicePdfName);
                      setPackingFileName(
                        doc.packingListFileName ?? `PackingList_${doc.id}.xlsx`
                      );
                      setActualLoadedInput(
                        String(doc.packingListQty ?? doc.invoiceQty)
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
                      {doc.invoiceNo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Invoice PDF faýly
            </Text>
            <TextInput
              value={invoiceFileName}
              onChangeText={setInvoiceFileName}
              placeholder="INV-TR-209_Bellona.pdf"
              className="h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-slate-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Packing List (Excel / CSV)
            </Text>
            <TextInput
              value={packingFileName}
              onChangeText={setPackingFileName}
              placeholder="PackingList_TR-209.xlsx"
              className="h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-slate-ink"
            />
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Packing List boýunça hakyky ýüklenen sany (toplum)
            </Text>
            <TextInput
              value={actualLoadedInput}
              onChangeText={setActualLoadedInput}
              keyboardType="numeric"
              placeholder="35"
              className="h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-slate-ink"
            />
          </View>

          <View className="flex-row justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setUploadModalOpen(false)}
            />
            <Button
              label="Ýükle we Sanawy Oka"
              loading={uploadMutation.isPending}
              onPress={handleUploadSubmit}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal: Parsed PDF / Excel Preview */}
      <ModalSheet
        visible={previewModalOpen}
        title={
          selectedDoc
            ? `Resminama Mazmuny — ${selectedDoc.invoiceNo}`
            : "Resminama Mazmuny"
        }
        subtitle="Invoice PDF we Packing List (Excel) boýunça awtomatiki okalan pozisiýalar"
        onClose={() => setPreviewModalOpen(false)}
      >
        {selectedDoc ? (
          <View className="gap-3">
            <View className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] flex-row justify-between flex-wrap gap-2">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                {selectedDoc.supplierName} ({selectedDoc.country})
              </Text>
              <Text className="text-[12.5px] font-semibold text-[#991B1B]">
                Jemi: {formatUsdSpaced(selectedDoc.totalUsd)}
              </Text>
            </View>

            <View className="border border-[#E2E8F0] rounded-[10px] overflow-hidden">
              <View className="flex-row bg-[#F8FAFC] px-3 py-2 border-b border-[#E2E8F0]">
                <Text className="flex-1 text-[11.5px] font-semibold text-slate-600">
                  Haryt / SKU
                </Text>
                <Text className="w-16 text-[11.5px] font-semibold text-slate-600 text-right">
                  Invoice
                </Text>
                <Text className="w-16 text-[11.5px] font-semibold text-slate-600 text-right">
                  Packing
                </Text>
              </View>
              {selectedDoc.parsedLineItems.map((line, i) => {
                const diff = line.packingListQty - line.invoiceQty;
                return (
                  <View
                    key={line.sku}
                    className={`flex-row items-center px-3 py-2.5 ${
                      i < selectedDoc.parsedLineItems.length - 1
                        ? "border-b border-[#E2E8F0]"
                        : ""
                    }`}
                  >
                    <View className="flex-1 pr-2">
                      <Text className="text-[12.5px] font-medium text-slate-ink">
                        {line.productName}
                      </Text>
                      <Text className="text-[11px] text-slate-muted">
                        {line.sku} • {formatUsdSpaced(line.unitPriceUsd)} / sany
                      </Text>
                    </View>
                    <Text className="w-16 text-[12.5px] text-slate-ink text-right">
                      {line.invoiceQty}
                    </Text>
                    <Text
                      className={`w-16 text-[12.5px] font-semibold text-right ${
                        diff < 0
                          ? "text-[#DC2626]"
                          : diff === 0
                          ? "text-[#15803D]"
                          : "text-slate-muted"
                      }`}
                    >
                      {selectedDoc.packingListFileName
                        ? line.packingListQty
                        : "—"}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View className="flex-row justify-end gap-2.5 pt-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setPreviewModalOpen(false)}
              />
              <Button
                label="Ýük Swerkasyna geçir"
                onPress={() => {
                  setPreviewModalOpen(false);
                  router.push(
                    `/logistics/reconciliation?batch=${encodeURIComponent(
                      selectedDoc.id
                    )}` as never
                  );
                }}
              />
            </View>
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
