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
  useProcurementPaymentsQuery,
  useRemindApproversMutation,
  useSendProcurementChatMutation,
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

const PAYMENT_METHOD_OPTIONS = [
  { value: "all", label: "Ähli töleg görnüşleri" },
  { value: "Pul geçirim", label: "Pul geçirim" },
  { value: "Nagt / Kassa", label: "Nagt / Kassa" },
  { value: "50% Awans", label: "50% Awans" },
];

function ApprovalChainInline({
  stage,
}: {
  stage: ProcurementPaymentItem["approvalStage"];
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-end gap-1 flex-1">
      <Text className="text-[11.5px] font-medium text-slate-700">Üpjünçilik</Text>
      <Check size={12} color="#15803D" />
      <Text className="text-[11.5px] text-slate-500">›</Text>
      <Text
        className={`text-[11.5px] ${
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
        <Check size={12} color="#15803D" />
      )}
      <Text className="text-[11.5px] text-slate-500">›</Text>
      <Text
        className={`text-[11.5px] ${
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
        <Check size={12} color="#15803D" />
      ) : null}
    </View>
  );
}

export function ProcurementPaymentsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;
  const isTablet = width >= 768 && width < 1080;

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

  const [selectedQuickPo, setSelectedQuickPo] = useState<string>("#PO-2026-105");
  const [quickPoDropdownOpen, setQuickPoDropdownOpen] = useState(false);
  const [quickFileName, setQuickFileName] = useState<string>("");

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [modalPoCode, setModalPoCode] = useState("#PO-2026-105");
  const [modalSupplier, setModalSupplier] = useState("Furnitura-Mebel");
  const [modalSupplierError, setModalSupplierError] = useState("");
  const [modalAmount, setModalAmount] = useState("26500");
  const [modalMethod, setModalMethod] =
    useState<PaymentMethodType>("Pul geçirim");
  const [modalFile, setModalFile] = useState("HF-2026-313_Faktura.pdf");

  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [chatTarget, setChatTarget] = useState<QuickChatTarget | null>(null);

  const { data, isLoading, isError, refetch } = useProcurementPaymentsQuery({
    status: activeTab,
    method: methodFilter,
  });
  const uploadMutation = useUploadPaymentInvoiceMutation();
  const remindMutation = useRemindApproversMutation();
  const sendChatMutation = useSendProcurementChatMutation();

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

  const openInvoicePreview = (pay: ProcurementPaymentItem) => {
    setPreviewDoc({
      title: `Hasap-Faktura ${pay.invoiceCode}`,
      fileName: pay.attachmentFileName,
      meta: `${pay.poFullCode} | Möhlet: ${pay.dueDate}`,
      lines: [
        { label: "Üpjünçi", value: pay.supplierName },
        { label: "Sargyt / Talap", value: `${pay.poFullCode} (${pay.requestCode})` },
        { label: "Töleg usuly", value: pay.paymentMethodDetail },
        { label: "Jemi möçber", value: `${formatTmt(pay.amountTmt)} (${pay.amountSubLabel})` },
        { label: "Status", value: pay.statusLabel.replace(/^[✓⚠]\s*/, "") },
      ],
    });
  };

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
      setModalSupplierError("Üpjünçiniň adyny giriziň");
      return;
    }
    setModalSupplierError("");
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

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Tölegler we hasap-fakturalar ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Töleg we hasap-faktura sanawyny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, quickUploadPoOptions, maxOrderLimitTmt } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  const tabs: { key: ProcurementPaymentsTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "approval", label: "Tassyklama", count: tabCounts.approval },
    { key: "paid", label: "Tölenen", count: tabCounts.paid },
    { key: "pending", label: "Garaşylýar", count: tabCounts.pending },
  ];

  return (
    <View className="gap-3.5">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Töleg & Hasap-faktura
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[18px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Tölegler we Hasap-Faktura Dolandyryşy
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Üpjünçilere töleg soraglary, hasap-fakturalar we Başlyk / Buhgalter
            tassyklamasy.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button
            label="Töleg sanawy (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze töleg / Faktura ýükle"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setUploadModalOpen(true)}
          />
        </View>
      </View>

      <View className="flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-3.5`}>
          <View className="flex-row items-center gap-2">
            <CreditCard size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Jemi tölenen (Dekabr)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.totalPaidTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.totalPaidSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-3.5`}>
          <View className="flex-row items-center gap-2">
            <UserCheck size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Tassyklama garaşýan
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.pendingApprovalTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.pendingApprovalSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-3.5`}>
          <View className="flex-row items-center gap-2">
            <Clock size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Öňünden töleg (Awans)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.advancePaymentTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.advancePaymentSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-3.5`}>
          <View className="flex-row items-center gap-2">
            <Calendar size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Möhleti ýakynlaşan
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.dueSoonCount} faktura
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.dueSoonSub}
          </Text>
        </Card>
      </View>

      <View className={isWide ? "flex-row items-start gap-4" : "gap-3.5"}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[15px] font-bold text-slate-ink">
            Üpjünçi Hasap-Fakturalary we Töleg Sanawy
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
                  className={`min-h-[40px] justify-center border-b-2 ${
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
            <View className="flex-1 min-w-[200px] flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px]">
              <Search size={15} color="#64748B" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Faktura #, sargyt #PO, üpjünçi ýa-da töleg görnüşi boýunça gözleg..."
                placeholderTextColor="#64748B"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <CompactFilterDropdown
              valueLabel={
                methodFilter === "all" ? "Ähli töleg görnüşleri" : methodFilter
              }
              options={PAYMENT_METHOD_OPTIONS}
              activeValue={methodFilter}
              isOpen={methodDropdownOpen}
              onToggle={() => setMethodDropdownOpen((p) => !p)}
              onSelect={(v) => {
                setMethodFilter(v as "all" | PaymentMethodType);
                setMethodDropdownOpen(false);
              }}
              accessibilityLabel="Töleg görnüşi boýunça süzgüç"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                  Faktura # / Sargyt
                </Text>
                <Text className="flex-1 min-w-[130px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Töleg görnüşi
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Jemi möçber
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Möhlet
                </Text>
                <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredPayments.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Faktura tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça hasap-faktura ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
                      setMethodFilter("all");
                      setActiveTab("all");
                    }}
                  />
                </View>
              ) : (
                filteredPayments.map((pay) => {
                  const isSelected = selectedPayment?.id === pay.id;
                  const cleanStatus = pay.statusLabel.replace(/^[✓⚠]\s*/, "");
                  return (
                    <Pressable
                      key={pay.id}
                      onPress={() => setSelectedPaymentId(pay.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${pay.invoiceCode} ${pay.supplierName}`}
                      accessibilityState={{ selected: isSelected }}
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-2.5 min-h-[48px] relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[120px] pr-2">
                        <Text className="text-[12.5px] font-bold text-slate-ink">
                          {pay.invoiceCode}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {pay.poShortLabel}
                        </Text>
                      </View>

                      <Text
                        className="flex-1 min-w-[130px] pr-2 text-[12.5px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {pay.supplierName}
                      </Text>

                      <Text className="w-[100px] text-[12px] text-slate-700">
                        {pay.paymentMethod}
                      </Text>

                      <Text className="w-[96px] text-[12.5px] font-semibold text-slate-ink">
                        {formatTmt(pay.amountTmt)}
                      </Text>

                      <Text className="w-[82px] text-[12px] text-slate-700">
                        {pay.dueDate}
                      </Text>

                      <View className="w-[110px] items-start">
                        <View
                          className={`flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] ${
                            pay.statusTone === "green"
                              ? "bg-[#DCFCE7]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          {pay.statusTone === "green" && (
                            <Check size={11} color="#15803D" />
                          )}
                          <Text
                            className={`text-[11px] font-semibold ${
                              pay.statusTone === "green"
                                ? "text-[#15803D]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {cleanStatus}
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

        <View className={isWide ? "flex-[36] gap-3.5" : "gap-3.5"}>
          {selectedPayment && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15px] font-bold text-slate-ink flex-1">
                  Faktura Jikme-jikligi: {selectedPayment.invoiceCode}
                </Text>
                <View
                  className={`flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] ${
                    selectedPayment.statusTone === "green"
                      ? "bg-[#DCFCE7]"
                      : "bg-[#FEF3C7]"
                  }`}
                >
                  {selectedPayment.statusTone === "green" && (
                    <Check size={11} color="#15803D" />
                  )}
                  <Text
                    className={`text-[11px] font-semibold ${
                      selectedPayment.statusTone === "green"
                        ? "text-[#15803D]"
                        : "text-[#B45309]"
                    }`}
                  >
                    {selectedPayment.statusLabel.replace(/^[✓⚠]\s*/, "")}
                  </Text>
                </View>
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">Üpjünçi:</Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.supplierName} (Bank hasaby tassyklanan)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Sargyt / Talap:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.poFullCode} ({selectedPayment.requestCode})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Töleg usuly:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedPayment.paymentMethodDetail}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Jemi töleg:
                  </Text>
                  <Text className="text-[12.5px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedPayment.amountTmt)} (
                    {selectedPayment.amountSubLabel})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Tassyklama zynjyry:
                  </Text>
                  <ApprovalChainInline stage={selectedPayment.approvalStage} />
                </View>
              </View>

              <Pressable
                onPress={() => openInvoicePreview(selectedPayment)}
                accessibilityRole="button"
                accessibilityLabel={`${selectedPayment.attachmentFileName} açmak`}
                className="flex-row items-center justify-between bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] mt-3"
              >
                <View className="flex-row items-center gap-2 flex-1 pr-2">
                  <Paperclip size={14} color="#475569" />
                  <Text
                    className="text-[12px] font-medium text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {selectedPayment.attachmentFileName} •{" "}
                    {selectedPayment.attachmentSizeText}
                  </Text>
                </View>
                <Download size={15} color="#475569" />
              </Pressable>

              <View className="gap-2 mt-3">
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
                      onPress={() => openInvoicePreview(selectedPayment)}
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Buhgalter bilen çat"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        setChatTarget({
                          recipientName: "Maral O.",
                          recipientRole: "Baş Buhgalter",
                          contextRef: selectedPayment.invoiceCode,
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
            <Text className="text-[15px] font-bold text-slate-ink">
              Çalt Hasap-Faktura Ýüklemek
            </Text>

            <View className="mt-2.5 gap-1">
              <Text className="text-[12px] font-medium text-slate-700">
                Sargyt saýla (#PO)
              </Text>
              <CompactFilterDropdown
                valueLabel={
                  (currentQuickPoOption?.label || "#PO-2026-105").replace(
                    " — ",
                    ": "
                  )
                }
                options={quickUploadPoOptions.map((o) => ({
                  value: o.poCode,
                  label: o.label.replace(" — ", ": "),
                }))}
                activeValue={selectedQuickPo}
                isOpen={quickPoDropdownOpen}
                onToggle={() => setQuickPoDropdownOpen((p) => !p)}
                onSelect={(v) => {
                  setSelectedQuickPo(v);
                  setQuickPoDropdownOpen(false);
                }}
                accessibilityLabel="Sargyt saýla"
              />
            </View>

            <Pressable
              onPress={() => {
                const picked = `HF_${(currentQuickPoOption?.poCode || "#PO-105").replace("#", "")}_Scan.pdf`;
                setQuickFileName(picked);
                showToast(`Faýl saýlandy: ${picked}`, "info");
              }}
              accessibilityRole="button"
              accessibilityLabel="Hasap-faktura faýlyny saýla"
              className="mt-3 border border-dashed border-[#94A3B8] bg-[#F8FAFC] rounded-[10px] px-3 py-3 flex-row items-center gap-3 min-h-[56px]"
            >
              <UploadCloud size={20} color="#475569" />
              <View className="flex-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  {quickFileName
                    ? `Saýlandy: ${quickFileName}`
                    : "Hasap-faktura (PDF / Surat) ýa-da Töleg çeki taşlaň"}
                </Text>
                <Text className="text-[11px] text-slate-600 mt-0.5">
                  .PDF, .JPG, .PNG • Maks. 5MB
                </Text>
              </View>
            </Pressable>

            <View className="mt-3">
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
        visible={uploadModalOpen}
        title="Täze töleg / Hasap-faktura ýükle"
        subtitle={`>${formatTmt(maxOrderLimitTmt)} üçin Başlyk (Döwran S.) tassyklamasy hökmany`}
        onClose={() => {
          setModalSupplierError("");
          setUploadModalOpen(false);
        }}
      >
        <View className="gap-3">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sargyt #PO
              </Text>
              <TextInput
                value={modalPoCode}
                onChangeText={setModalPoCode}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi
            </Text>
            <TextInput
              value={modalSupplier}
              onChangeText={(v) => {
                setModalSupplier(v);
                if (modalSupplierError) setModalSupplierError("");
              }}
              className={`border rounded-[10px] px-3 min-h-[44px] text-[13.5px] text-slate-ink bg-[#F8FAFC] ${
                modalSupplierError ? "border-[#DC2626]" : "border-[#CBD5E1]"
              }`}
            />
            {modalSupplierError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C]">
                {modalSupplierError}
              </Text>
            ) : null}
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
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`flex-1 min-h-[44px] rounded-[10px] border items-center justify-center ${
                        active
                          ? "bg-[#FEF2F2] border-[#991B1B]"
                          : "bg-[#F8FAFC] border-[#CBD5E1]"
                      }`}
                    >
                      <Text
                        className={`text-[12px] font-semibold ${
                          active ? "text-[#991B1B]" : "text-slate-700"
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
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setModalSupplierError("");
                  setUploadModalOpen(false);
                }}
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
