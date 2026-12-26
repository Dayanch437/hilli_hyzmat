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
  Calendar,
  Check,
  ChevronDown,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  Paperclip,
  Plus,
  Search,
  UploadCloud,
  UserCheck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useProcurementPaymentsQuery,
  useRemindApproversMutation,
  useUploadPaymentInvoiceMutation,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import {
  PaymentMethodType,
  ProcurementPaymentItem,
  ProcurementPaymentsTab,
} from "@/types/procurement";

function formatTmt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

const PAYMENT_METHOD_FILTERS: ("all" | PaymentMethodType)[] = [
  "all",
  "Pul geçirim",
  "Nagt / Kassa",
  "50% Awans",
];

function ApprovalChainInline({
  stage,
}: {
  stage: ProcurementPaymentItem["approvalStage"];
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-end gap-1 flex-1">
      <Text className="text-[12px] font-medium text-slate-700">Üpjünçilik</Text>
      <Text className="text-[12px] font-bold text-[#16A34A]">✓</Text>
      <Text className="text-[12px] text-slate-400">→</Text>
      <Text
        className={`text-[12px] ${
          stage === "boss"
            ? "font-bold text-slate-ink"
            : "font-medium text-slate-700"
        }`}
      >
        Başlyk
      </Text>
      {stage === "boss" ? (
        <View className="w-2 h-2 rounded-full bg-[#DC2626]" />
      ) : (
        <Text className="text-[12px] font-bold text-[#16A34A]">✓</Text>
      )}
      <Text className="text-[12px] text-slate-400">→</Text>
      <Text
        className={`text-[12px] ${
          stage === "accountant"
            ? "font-bold text-slate-ink"
            : "font-medium text-slate-600"
        }`}
      >
        Buhgalter
      </Text>
      {stage === "accountant" ? (
        <View className="w-2 h-2 rounded-full bg-[#D97706]" />
      ) : stage === "paid" ? (
        <Text className="text-[12px] font-bold text-[#16A34A]">✓</Text>
      ) : null}
    </View>
  );
}

export function ProcurementPaymentsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementPaymentsTab>("all");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethodType>(
    "all"
  );
  const [methodDropdownOpen, setMethodDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedPaymentId, setSelectedPaymentId] =
    useState<string>("HF-2026-312");

  // Quick upload card state
  const [selectedQuickPo, setSelectedQuickPo] = useState<string>("#PO-2026-105");
  const [quickPoDropdownOpen, setQuickPoDropdownOpen] = useState(false);
  const [quickFileName, setQuickFileName] = useState<string>("");

  // Upload Modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [modalPoCode, setModalPoCode] = useState("#PO-2026-105");
  const [modalSupplier, setModalSupplier] = useState("Furnitura-Mebel");
  const [modalAmount, setModalAmount] = useState("26500");
  const [modalMethod, setModalMethod] =
    useState<PaymentMethodType>("Pul geçirim");
  const [modalFile, setModalFile] = useState("HF-2026-313_Faktura.pdf");

  const { data, isLoading } = useProcurementPaymentsQuery({
    status: activeTab,
    method: methodFilter,
  });
  const uploadMutation = useUploadPaymentInvoiceMutation();
  const remindMutation = useRemindApproversMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredPayments = useMemo(() => {
    const items = data?.payments ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (p) =>
        p.invoiceCode.toLowerCase().includes(effectiveSearch) ||
        p.poShortLabel.toLowerCase().includes(effectiveSearch) ||
        p.poFullCode.toLowerCase().includes(effectiveSearch) ||
        p.supplierName.toLowerCase().includes(effectiveSearch) ||
        p.paymentMethod.toLowerCase().includes(effectiveSearch) ||
        p.statusLabel.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.payments, effectiveSearch]);

  const selectedPayment: ProcurementPaymentItem | null = useMemo(() => {
    const items = data?.payments ?? [];
    if (items.length === 0) return null;
    return (
      items.find((p) => p.id === selectedPaymentId) ??
      filteredPayments[0] ??
      items[0]
    );
  }, [data?.payments, filteredPayments, selectedPaymentId]);

  const currentQuickPoOption = useMemo(() => {
    const opts = data?.quickUploadPoOptions ?? [];
    return opts.find((o) => o.poCode === selectedQuickPo) ?? opts[0];
  }, [data?.quickUploadPoOptions, selectedQuickPo]);

  const handleExportExcel = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && data) {
      const headers = [
        "Faktura #",
        "Sargyt #",
        "Üpjünçi",
        "Töleg görnüşi",
        "Jemi möçber (TMT)",
        "Möhlet",
        "Status",
      ];
      const rows = data.payments.map((p) =>
        [
          p.invoiceCode,
          p.poFullCode,
          p.supplierName,
          p.paymentMethod,
          p.amountTmt,
          p.dueDate,
          p.statusLabel,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "toleg-hasap-faktura-sanawy.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Töleg we hasap-faktura sanawy (Excel / CSV) ýüklenildi", "success");
  };

  const handleRemindApprovers = async () => {
    if (!selectedPayment) return;
    try {
      const res = await remindMutation.mutateAsync(selectedPayment.id);
      showToast(res.message, "success");
    } catch {
      showToast("Ýatlatma ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleQuickUpload = async () => {
    if (!currentQuickPoOption) return;
    const file =
      quickFileName ||
      `HF_${currentQuickPoOption.poCode.replace("#", "")}_${currentQuickPoOption.supplierName.replace(/\s+/g, "-")}.pdf`;
    try {
      const res = await uploadMutation.mutateAsync({
        poCode: currentQuickPoOption.poCode,
        supplierName: currentQuickPoOption.supplierName,
        amountTmt: currentQuickPoOption.amountTmt,
        paymentMethod: "Pul geçirim",
        fileName: file,
      });
      setSelectedPaymentId(res.payment.id);
      setQuickFileName("");
      showToast(res.message, "success");
    } catch {
      showToast("Hasap-fakturany ýüklemek başartmady", "error");
    }
  };

  const handleModalUpload = async () => {
    if (!modalSupplier.trim()) {
      showToast("Üpjünçiniň adyny giriziň", "error");
      return;
    }
    try {
      const res = await uploadMutation.mutateAsync({
        poCode: modalPoCode,
        supplierName: modalSupplier,
        amountTmt: Number(modalAmount.replace(/\s/g, "")) || 15000,
        paymentMethod: modalMethod,
        fileName: modalFile,
      });
      setSelectedPaymentId(res.payment.id);
      setUploadModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Hasap-fakturany ýüklemek başartmady", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Tölegler we hasap-fakturalar ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, quickUploadPoOptions, maxOrderLimitTmt } = data;

  const tabs: { key: ProcurementPaymentsTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "approval", label: "Tassyklama", count: tabCounts.approval },
    { key: "paid", label: "Tölenen", count: tabCounts.paid },
    { key: "pending", label: "Garaşylýar", count: tabCounts.pending },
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
              Töleg & Hasap-faktura
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Tölegler we Hasap-Faktura Dolandyryşy
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Üpjünçilere töleg soraglary, hasap-fakturalar, Buhgalteriýa we
            Başlyk tassyklamasy, pul geçirim gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Töleg sanawy (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze töleg / Faktura ýükle"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setUploadModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CreditCard size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi tölenen (Dekabr)
            </Text>
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.totalPaidTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalPaidSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserCheck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Tassyklama garaşýan
            </Text>
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.pendingApprovalTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.pendingApprovalSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Öňünden töleg (Awans)
            </Text>
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.advancePaymentTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.advancePaymentSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Möhleti ýakynlaşan
            </Text>
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.dueSoonCount} faktura
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.dueSoonSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Invoices & Payments List */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Üpjünçi Hasap-Fakturalary we Töleg Sanawy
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

          {/* Search + Payment Method Dropdown */}
          <View className="flex-row flex-wrap items-start gap-2.5 mt-4">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Faktura #, sargyt #PO, üpjünçi ýa-da töleg görnüşi boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="w-[185px]">
              <Pressable
                onPress={() => setMethodDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
                  numberOfLines={1}
                >
                  {methodFilter === "all"
                    ? "Ähli töleg görnüşleri"
                    : methodFilter}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {methodDropdownOpen && (
                <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {PAYMENT_METHOD_FILTERS.map((m, idx) => {
                    const active = methodFilter === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          setMethodFilter(m);
                          setMethodDropdownOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < PAYMENT_METHOD_FILTERS.length - 1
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
                          {m === "all" ? "Ähli töleg görnüşleri" : m}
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
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Faktura # / Sargyt
                </Text>
                <Text className="flex-1 min-w-[140px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi
                </Text>
                <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                  Töleg görnüşi
                </Text>
                <Text className="w-[102px] text-[12px] font-semibold text-slate-600">
                  Jemi möçber
                </Text>
                <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                  Möhlet
                </Text>
                <Text className="w-[116px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredPayments.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Faktura tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça hasap-faktura ýok."
                  />
                </View>
              ) : (
                filteredPayments.map((pay) => {
                  const isSelected = selectedPayment?.id === pay.id;
                  return (
                    <Pressable
                      key={pay.id}
                      onPress={() => setSelectedPaymentId(pay.id)}
                      accessibilityRole="button"
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[125px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {pay.invoiceCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {pay.poShortLabel}
                        </Text>
                      </View>

                      <Text
                        className="flex-1 min-w-[140px] pr-2 text-[13px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {pay.supplierName}
                      </Text>

                      <Text className="w-[105px] text-[12.5px] text-slate-700">
                        {pay.paymentMethod}
                      </Text>

                      <Text className="w-[102px] text-[13px] font-semibold text-slate-ink">
                        {formatTmt(pay.amountTmt)}
                      </Text>

                      <Text className="w-[88px] text-[12.5px] text-slate-700">
                        {pay.dueDate}
                      </Text>

                      <View className="w-[116px] items-start">
                        <View
                          className={`px-2.5 py-1 rounded-[6px] ${
                            pay.statusTone === "green"
                              ? "bg-[#DCFCE7]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              pay.statusTone === "green"
                                ? "text-[#15803D]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {pay.statusLabel}
                          </Text>
                        </View>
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
          {/* Card 1: Invoice Detail */}
          {selectedPayment && (
            <Card className="rounded-[12px]">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                  Faktura Jikme-jikligi — {selectedPayment.invoiceCode}
                </Text>
                <View
                  className={`px-2.5 py-1 rounded-[6px] ${
                    selectedPayment.statusTone === "green"
                      ? "bg-[#DCFCE7]"
                      : "bg-[#FEF3C7]"
                  }`}
                >
                  <Text
                    className={`text-[11.5px] font-semibold ${
                      selectedPayment.statusTone === "green"
                        ? "text-[#15803D]"
                        : "text-[#B45309]"
                    }`}
                  >
                    {selectedPayment.statusLabel}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5 mt-3.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Üpjünçi:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.supplierName} (Bank hasaby{" "}
                    <Text className="text-[#16A34A] font-bold">✓</Text>)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Sargyt / Talap:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.poFullCode} ({selectedPayment.requestCode})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Töleg usuly:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.paymentMethodDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jemi töleg:
                  </Text>
                  <Text className="text-[13px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedPayment.amountTmt)} (
                    {selectedPayment.amountSubLabel})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Tassyklama zynjyry:
                  </Text>
                  <ApprovalChainInline stage={selectedPayment.approvalStage} />
                </View>
              </View>

              {/* Downloadable PDF attachment */}
              <Pressable
                onPress={() =>
                  showToast(
                    `${selectedPayment.attachmentFileName} göçürilip alyndy`,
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
                    {selectedPayment.attachmentFileName} •{" "}
                    {selectedPayment.attachmentSizeText}
                  </Text>
                </View>
                <Download size={15} color="#64748B" />
              </Pressable>

              {/* Action Buttons */}
              <View className="gap-2.5 mt-4">
                <Button
                  label="Buhgaltere we Başlyga ýatlatma ugrat"
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={remindMutation.isPending}
                  onPress={handleRemindApprovers}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="Fakturany gör (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          `${selectedPayment.attachmentFileName} PDF görnüşinde açyldy`,
                          "success"
                        )
                      }
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Buhgalter bilen çat"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          "Işgärler çatynda Baş Buhgalter (Maral O.) bilen söhbetdeşlik açyldy",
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

          {/* Card 2: Quick Invoice Upload */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Çalt Hasap-Faktura Ýüklemek
            </Text>

            <View className="mt-3 gap-1.5">
              <Text className="text-[12px] font-medium text-slate-600">
                Sargyt saýla (#PO)
              </Text>
              <Pressable
                onPress={() => setQuickPoDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {currentQuickPoOption?.label ||
                    "#PO-2026-105 — Furnitura-Mebel (26 500 TMT)"}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {quickPoDropdownOpen && (
                <View className="bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {quickUploadPoOptions.map((opt, idx) => {
                    const active = opt.poCode === selectedQuickPo;
                    return (
                      <Pressable
                        key={opt.poCode}
                        onPress={() => {
                          setSelectedQuickPo(opt.poCode);
                          setQuickPoDropdownOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < quickUploadPoOptions.length - 1
                            ? "border-b border-[#F1F5F9]"
                            : ""
                        } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
                      >
                        <Text
                          className={`text-[12px] flex-1 pr-2 ${
                            active
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                          numberOfLines={1}
                        >
                          {opt.label}
                        </Text>
                        {active && <Check size={13} color="#991B1B" />}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Dashed Dropzone */}
            <Pressable
              onPress={() => {
                const picked = `HF_${(currentQuickPoOption?.poCode || "#PO-105").replace("#", "")}_Scan.pdf`;
                setQuickFileName(picked);
                showToast(`Faýl saýlandy: ${picked}`, "info");
              }}
              accessibilityRole="button"
              className="mt-3.5 border border-dashed border-[#CBD5E1] bg-[#F8FAFC] rounded-[10px] px-3.5 py-4 flex-row items-center gap-3"
            >
              <UploadCloud size={22} color="#64748B" />
              <View className="flex-1">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  {quickFileName
                    ? `✓ ${quickFileName}`
                    : "Hasap-faktura (PDF / Surat) ýa-da Töleg çeki taşlaň"}
                </Text>
                <Text className="text-[11.5px] text-slate-muted mt-0.5">
                  .PDF, .JPG, .PNG • Maks. 5MB
                </Text>
              </View>
            </Pressable>

            <View className="mt-3.5">
              <Button
                label="Fakturany ýükle we Tölege iber"
                icon={<Plus size={15} color="#FFFFFF" />}
                loading={uploadMutation.isPending}
                onPress={handleQuickUpload}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Upload Payment / Invoice Modal */}
      <ModalSheet
        visible={uploadModalOpen}
        title="Täze töleg / Hasap-faktura ýükle"
        subtitle={`>${formatTmt(maxOrderLimitTmt)} üçin Başlyk (Döwran S.) tassyklamasy hökmany`}
        onClose={() => setUploadModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sargyt #PO
              </Text>
              <TextInput
                value={modalPoCode}
                onChangeText={setModalPoCode}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Möçber (TMT)
              </Text>
              <TextInput
                value={modalAmount}
                onChangeText={setModalAmount}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi
            </Text>
            <TextInput
              value={modalSupplier}
              onChangeText={setModalSupplier}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Töleg görnüşi
            </Text>
            <View className="flex-row gap-2">
              {(["Pul geçirim", "Nagt / Kassa", "50% Awans"] as PaymentMethodType[]).map(
                (m) => {
                  const active = modalMethod === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setModalMethod(m)}
                      className={`flex-1 py-2 rounded-[10px] border items-center ${
                        active
                          ? "bg-[#FEF2F2] border-[#991B1B]"
                          : "bg-[#F8FAFC] border-[#E2E8F0]"
                      }`}
                    >
                      <Text
                        className={`text-[12px] font-semibold ${
                          active ? "text-[#991B1B]" : "text-slate-600"
                        }`}
                      >
                        {m}
                      </Text>
                    </Pressable>
                  );
                }
              )}
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Faktura faýly (PDF / JPG)
            </Text>
            <TextInput
              value={modalFile}
              onChangeText={setModalFile}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setUploadModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Ýükle we Tölege iber"
                loading={uploadMutation.isPending}
                onPress={handleModalUpload}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
