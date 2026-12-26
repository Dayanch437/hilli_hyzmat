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
  ChevronDown,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAddCustomsExpenseMutation,
  useConfirmCustomsPaymentMutation,
  useLogisticsCustomsQuery,
} from "@/hooks/useLogisticsQueries";
import { exportCsv, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  LogisticsCustomsExpenseCategory,
  LogisticsCustomsRecord,
} from "@/types/logistics";

type CustomsTabKey = "all" | "in_customs" | "paid" | "expenses";

const EXPENSE_CATEGORIES: LogisticsCustomsExpenseCategory[] = [
  "Gümrük paç / salgyt",
  "Ulag (TIR reýs)",
  "Broker & Terminal",
  "Gümrük ammar & barlag",
];

function formatUsdSpaced(amount: number): string {
  return `$${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

function formatTmtSpaced(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function renderCustomsStatusPill(
  statusKey: LogisticsCustomsRecord["statusKey"],
  label: string
) {
  if (statusKey === "in_customs" || statusKey === "inspecting") {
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

export function LogisticsCustomsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<CustomsTabKey>("all");
  const [batchFilter, setBatchFilter] = useState<string>("all");
  const [batchFilterOpen, setBatchFilterOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("DEK-2026-042");

  // Quick Add Expense Card state
  const [quickRecordId, setQuickRecordId] = useState<string>("DEK-2026-042");
  const [quickBatchOpen, setQuickBatchOpen] = useState(false);
  const [quickCategory, setQuickCategory] =
    useState<LogisticsCustomsExpenseCategory>("Gümrük paç / salgyt");
  const [quickCategoryOpen, setQuickCategoryOpen] = useState(false);
  const [quickAmountText, setQuickAmountText] = useState("$340");

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const { data, isLoading, refetch } = useLogisticsCustomsQuery();
  const addExpenseMutation = useAddCustomsExpenseMutation();
  const confirmPaymentMutation = useConfirmCustomsPaymentMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = data?.items ?? [];
    const byTab =
      activeTab === "in_customs"
        ? list.filter(
            (r) => r.statusKey === "in_customs" || r.statusKey === "inspecting"
          )
        : activeTab === "paid"
        ? list.filter(
            (r) => r.statusKey === "cleared" || r.statusKey === "received"
          )
        : activeTab === "expenses"
        ? list.filter((r) => r.isExpenseEntry)
        : list;

    const byBatch =
      batchFilter === "all"
        ? byTab
        : byTab.filter((r) => r.id === batchFilter);

    if (!effectiveSearch) return byBatch;
    return byBatch.filter(
      (r) =>
        r.declarationNo.toLowerCase().includes(effectiveSearch) ||
        r.invoiceNo.toLowerCase().includes(effectiveSearch) ||
        r.supplierFull.toLowerCase().includes(effectiveSearch) ||
        r.transportLabel.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.items, activeTab, batchFilter, effectiveSearch]);

  const selectedRecord: LogisticsCustomsRecord | null = useMemo(() => {
    const all = data?.items ?? [];
    return (
      all.find((r) => r.id === selectedId) ??
      filteredItems[0] ??
      all[0] ??
      null
    );
  }, [data?.items, selectedId, filteredItems]);

  const handleConfirmPayment = async () => {
    if (!selectedRecord) return;
    try {
      const res = await confirmPaymentMutation.mutateAsync(selectedRecord.id);
      showToast(res.message, "success");
    } catch {
      showToast("Gümrük tölegini tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleAddExpense = async () => {
    const parsedAmount = parseInt(quickAmountText.replace(/[^\d]/g, ""), 10);
    if (!parsedAmount || parsedAmount <= 0) {
      showToast("Dogry çykdajy mukdaryny ($) giriziň", "error");
      return;
    }
    try {
      const res = await addExpenseMutation.mutateAsync({
        recordId: quickRecordId,
        category: quickCategory,
        amountUsd: parsedAmount,
      });
      setAddModalOpen(false);
      setSelectedId(quickRecordId);
      showToast(res.message, "success");
    } catch {
      showToast("Çykdajy goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Gümrük resmileşdirişi we çykdajylar ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts, batchOptions } = data;
  const activeQuickBatchLabel =
    batchOptions.find((b) => b.id === quickRecordId)?.label ??
    batchOptions[0]?.label ??
    "#INV-TR-208 (Istikbal Mebel)";

  const tabs: { key: CustomsTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli resmileşdirmeler", count: counts.all },
    { key: "in_customs", label: "Gümrükde", count: counts.inCustoms },
    { key: "paid", label: "Tölenen", count: counts.paid },
    { key: "expenses", label: "Çykdajylar", count: counts.expenses },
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
              Gümrük & Çykdajylar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Gümrük Resmileşdirişi we Import Çykdajylary
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Import ýükleriň gümrük tölegleri, paçlar, deklarasiýalar,
            ulag-logistika çykdajylary we goşmaça harajatlar hasaby.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="logistics.customs:export"
            label="Çykdajy hasabaty (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() => exportCsv("gumruk-cykdajylar", ["Deklarasiýa","Invoice","Üpjünçi","Gümrük (USD)","Ýol (USD)","Goşmaça (USD)","Jemi (USD)","Jemi (TMT)","Status"], filteredItems.map((r) => [r.declarationNo, r.invoiceNo, r.supplierFull, r.customsDutyUsd, r.transportUsd, r.extraFeesUsd, r.totalUsd, r.totalTmt, r.statusLabel]))}
          />
          <Button requires="logistics.customs:edit"
            label="Täze çykdajy / töleg goş"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setAddModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ShieldCheck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Gümrükde ýükler
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.inCustomsCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.inCustomsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Wallet size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Jemi çykdajy (Dekabr)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.totalExpensesUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.totalExpensesSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CreditCard size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Tölenen gümrük paçlary
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.paidDutyUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.paidDutySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ulag & Logistika
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.transportLogisticsUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.transportLogisticsSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Customs Declarations & Expense Ledger */}
        <Card
          className={
            isWide
              ? "flex-[64] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Gümrük Deklarasiýalary we Çykdajy Hasaby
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

            {/* Search + Batch Filter Dropdown */}
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2.5 z-20">
              <View className="flex-1 min-w-[210px] flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                <Search size={15} color="#94A3B8" />
                <TextInput
                  value={localSearch}
                  onChangeText={setLocalSearch}
                  placeholder="Deklarasiýa #, invoice, TIR ýa-da çykdajy görnüşi..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                />
              </View>

              <View className="relative">
                <Pressable
                  onPress={() => setBatchFilterOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white flex-row items-center gap-2"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {batchFilter === "all"
                      ? "Ähli partiýalar"
                      : batchOptions.find((b) => b.id === batchFilter)?.label ??
                        "Ähli partiýalar"}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {batchFilterOpen ? (
                  <View className="absolute right-0 top-11 w-60 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-md z-30">
                    <Pressable
                      onPress={() => {
                        setBatchFilter("all");
                        setBatchFilterOpen(false);
                      }}
                      className={`px-3.5 py-2 ${
                        batchFilter === "all" ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          batchFilter === "all"
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        Ähli partiýalar
                      </Text>
                    </Pressable>
                    {batchOptions.map((opt) => (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          setBatchFilter(opt.id);
                          setBatchFilterOpen(false);
                        }}
                        className={`px-3.5 py-2 ${
                          batchFilter === opt.id ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            batchFilter === opt.id
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {opt.label}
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
                title="Ýazgy tapylmady"
                description="Gözleg ýa-da filtr şertlerine laýyk gümrük resmileşdirmesi ýok."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[740px] flex-1">
                {/* Table Header */}
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="w-[140px] text-[12px] font-semibold text-slate-600">
                    Deklarasiýa / Invoice
                  </Text>
                  <Text className="flex-1 min-w-[140px] text-[12px] font-semibold text-slate-600">
                    Zawod & Ulag
                  </Text>
                  <Text className="w-[80px] text-[12px] font-semibold text-slate-600">
                    Gümrük paç
                  </Text>
                  <Text className="w-[80px] text-[12px] font-semibold text-slate-600">
                    Ulag & Ýol
                  </Text>
                  <Text className="w-[85px] text-[12px] font-semibold text-slate-600">
                    Goşmaça çykdajy
                  </Text>
                  <Text className="w-[85px] text-[12px] font-semibold text-slate-600">
                    Jemi çykdajy
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {/* Table Rows */}
                {filteredItems.map((rec, idx) => {
                  const isSelected = selectedRecord?.id === rec.id;
                  return (
                    <Pressable
                      key={rec.id}
                      onPress={() => {
                        setSelectedId(rec.id);
                        if (rec.invoiceNo) setQuickRecordId(rec.id);
                      }}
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
                      <View className="w-[140px] pr-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {rec.declarationNo}
                        </Text>
                        {rec.invoiceNo ? (
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {rec.invoiceNo}
                          </Text>
                        ) : null}
                      </View>

                      <View className="flex-1 min-w-[140px] pr-2">
                        <Text
                          className="text-[14px] font-medium text-slate-ink"
                          numberOfLines={2}
                        >
                          {rec.transportLabel
                            ? `${rec.supplierShort} • ${rec.transportLabel}`
                            : rec.supplierShort}
                        </Text>
                      </View>

                      <View className="w-[80px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {rec.customsDutyUsd !== null
                            ? formatUsdSpaced(rec.customsDutyUsd)
                            : "—"}
                        </Text>
                      </View>

                      <View className="w-[80px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {formatUsdSpaced(rec.transportUsd)}
                        </Text>
                      </View>

                      <View className="w-[85px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {formatUsdSpaced(rec.extraFeesUsd)}
                        </Text>
                      </View>

                      <View className="w-[85px] pr-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {formatUsdSpaced(rec.totalUsd)}
                        </Text>
                      </View>

                      <View className="w-[110px]">
                        {renderCustomsStatusPill(
                          rec.statusKey,
                          rec.statusLabel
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
          {/* Card 1: Expense Breakdown & Payment Confirmation */}
          {selectedRecord ? (
            <Card className="rounded-[12px] gap-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1 leading-snug">
                  Çykdajy Jikme-jikligi —{" "}
                  {selectedRecord.invoiceNo || selectedRecord.declarationNo}
                </Text>
                {renderCustomsStatusPill(
                  selectedRecord.statusKey,
                  selectedRecord.statusLabel
                )}
              </View>

              <View className="gap-2">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Invoice / Zawod
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedRecord.supplierFull}
                    {selectedRecord.invoiceNo
                      ? ` (${selectedRecord.invoiceNo})`
                      : ""}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    TIR / Ulag
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedRecord.driverLabel}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Gümrük deklarasiýasy
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedRecord.declarationNo}
                  </Text>
                </View>
              </View>

              {/* Breakdown Sub-list */}
              <View className="border-y border-[#E2E8F0] py-2.5 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-muted mb-0.5">
                  Çykdajy bölekleri
                </Text>
                {selectedRecord.breakdown.map((b) => (
                  <View
                    key={b.label}
                    className="flex-row items-center justify-between pl-2"
                  >
                    <Text className="text-[12.5px] text-slate-600">
                      {b.label}
                    </Text>
                    <Text className="text-[12.5px] font-semibold text-slate-ink">
                      {formatUsdSpaced(b.amountUsd)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Totals */}
              <View className="gap-1.5">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] font-medium text-slate-muted">
                    Jemi çykdajy
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink text-right">
                    {formatUsdSpaced(selectedRecord.totalUsd)} (
                    {formatTmtSpaced(selectedRecord.totalTmt)})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Tölendi
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatUsdSpaced(selectedRecord.paidUsd)} (Garaşylýan:{" "}
                    {formatUsdSpaced(selectedRecord.pendingUsd)})
                  </Text>
                </View>
              </View>

              <View className="gap-2.5 pt-0.5">
                <Button requires="logistics.customs:approve"
                  label="Gümrük tölegini tassykla"
                  icon={<Check size={15} color="#FFFFFF" />}
                  fullWidth
                  loading={confirmPaymentMutation.isPending}
                  onPress={handleConfirmPayment}
                />
                <Button requires="logistics.customs:export"
                  label="Deklarasiýa & Çek (PDF)"
                  variant="secondary"
                  icon={<FileText size={15} color="#1E293B" />}
                  fullWidth
                  onPress={() => setPdfModalOpen(true)}
                />
              </View>
            </Card>
          ) : null}

          {/* Card 2: Quick Add Expense */}
          <Card className="rounded-[12px] gap-3.5">
            <Text className="text-[16px] font-bold text-slate-ink">
              Täze Çykdajy Goşmak
            </Text>

            {/* Batch / Invoice Dropdown */}
            <View className="gap-1.5 z-20">
              <Text className="text-[12px] font-medium text-slate-600">
                Partiýa / Invoice
              </Text>
              <Pressable
                onPress={() => {
                  setQuickBatchOpen((prev) => !prev);
                  setQuickCategoryOpen(false);
                }}
                accessibilityRole="button"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {activeQuickBatchLabel}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {quickBatchOpen ? (
                <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                  {batchOptions.map((opt) => (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        setQuickRecordId(opt.id);
                        setQuickBatchOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        opt.id === quickRecordId ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          opt.id === quickRecordId
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Side-by-side Category & Amount */}
            <View className="flex-row gap-2.5 z-10">
              <View className="flex-[1.3] gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Çykdajy görnüşi
                </Text>
                <Pressable
                  onPress={() => {
                    setQuickCategoryOpen((prev) => !prev);
                    setQuickBatchOpen(false);
                  }}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
                >
                  <Text
                    className="text-[12.5px] font-medium text-slate-ink flex-1 pr-1"
                    numberOfLines={1}
                  >
                    {quickCategory}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Mukdar ($)
                </Text>
                <TextInput
                  value={quickAmountText}
                  onChangeText={setQuickAmountText}
                  placeholder="$340"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] font-medium text-slate-ink"
                />
              </View>
            </View>

            {quickCategoryOpen ? (
              <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => {
                      setQuickCategory(cat);
                      setQuickCategoryOpen(false);
                    }}
                    className={`px-3 py-2 ${
                      cat === quickCategory ? "bg-[#FEF2F2]" : ""
                    }`}
                  >
                    <Text
                      className={`text-[12.5px] ${
                        cat === quickCategory
                          ? "font-semibold text-[#991B1B]"
                          : "text-slate-700"
                      }`}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Button requires="logistics.customs:edit"
              label="Çykdajyny goş"
              icon={<Plus size={15} color="#FFFFFF" />}
              fullWidth
              loading={addExpenseMutation.isPending}
              onPress={handleAddExpense}
            />
          </Card>
        </View>
      </View>

      {/* Modal: Add Expense / Payment */}
      <ModalSheet
        visible={addModalOpen}
        title="Täze çykdajy / gümrük tölegi goş"
        subtitle="Goşulan çykdajy awtomatiki öz bahasyna (Landed Cost) we Buhgalteriýa hasabyna geçiriler"
        onClose={() => setAddModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Partiýa / Invoice
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {batchOptions.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => setQuickRecordId(opt.id)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    quickRecordId === opt.id
                      ? "bg-[#991B1B] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      quickRecordId === opt.id ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Çykdajy görnüşi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setQuickCategory(cat)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    quickCategory === cat
                      ? "bg-[#991B1B] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      quickCategory === cat ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Mukdar (USD)
            </Text>
            <TextInput
              value={quickAmountText}
              onChangeText={setQuickAmountText}
              placeholder="$340"
              className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
            />
          </View>

          <View className="flex-row flex-wrap justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setAddModalOpen(false)}
            />
            <Button requires="logistics.customs:edit"
              label="Çykdajyny goş"
              loading={addExpenseMutation.isPending}
              onPress={handleAddExpense}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal: Declaration & Receipt PDF */}
      <ModalSheet
        visible={pdfModalOpen}
        title={
          selectedRecord
            ? `Deklarasiýa & Çek (PDF) — ${selectedRecord.declarationNo}`
            : "Deklarasiýa & Çek (PDF)"
        }
        subtitle="Gümrük töleg kwitansiýasy we çykdajy hasabaty"
        onClose={() => setPdfModalOpen(false)}
      >
        {selectedRecord ? (
          <View className="gap-3.5">
            <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-1.5">
              <Text className="text-[14px] font-bold text-slate-ink">
                {selectedRecord.supplierFull} {selectedRecord.invoiceNo}
              </Text>
              <Text className="text-[12.5px] text-slate-600">
                Deklarasiýa: {selectedRecord.declarationNo} | Ulag:{" "}
                {selectedRecord.driverLabel}
              </Text>
              <Text className="text-[14px] font-bold text-[#991B1B]">
                Jemi: {formatUsdSpaced(selectedRecord.totalUsd)} (
                {formatTmtSpaced(selectedRecord.totalTmt)})
              </Text>
            </View>

            <View className="flex-row flex-wrap justify-end gap-2.5">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setPdfModalOpen(false)}
              />
              <Button
                requires="logistics.customs:export"
                label="PDF çap et"
                icon={<FileText size={15} color="#FFFFFF" />}
                onPress={() => {
                  printDocument(`Deklarasiýa ${selectedRecord.declarationNo}`, [{ facts: [
                    ["Üpjünçi", selectedRecord.supplierFull],
                    ["Inwoýs", selectedRecord.invoiceNo],
                    ["Ulag", selectedRecord.driverLabel],
                    ["Gümrük (USD)", selectedRecord.customsDutyUsd],
                    ["Ýol (USD)", selectedRecord.transportUsd],
                    ["Goşmaça (USD)", selectedRecord.extraFeesUsd],
                    ["Jemi", `${formatUsdSpaced(selectedRecord.totalUsd)} (${formatTmtSpaced(selectedRecord.totalTmt)})`],
                    ["Status", selectedRecord.statusLabel],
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
