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
  Check,
  FileSpreadsheet,
  FileText,
  PiggyBank,
  Plus,
  Search,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { APPROVAL_STAGES } from "@/features/approvals/PurchaseApprovalsPanel";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  CompactFilterDropdown,
  DocumentPreviewData,
  DocumentPreviewModal,
} from "@/features/procurement/ProcurementActionModals";
import {
  useAddOrderQuoteMutation,
  useCreateProcurementOrderMutation,
  useProcurementOrdersQuery,
  useSendOrderWhatsappMutation,
  useSubmitProcurementApprovalMutation,
  useUpdateOrderQuotesMutation,
} from "@/hooks/useProcurementQueries";
import { apiErrorText, parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  ProcurementOrderItem,
  ProcurementOrdersListTab,
  ProcurementStatusTone,
} from "@/types/procurement";

function formatTmt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function renderStatusPill(label: string, tone: ProcurementStatusTone) {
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

const PIPELINE_STEPS = [
  { step: 1, label: "Talap" },
  { step: 2, label: "Baha" },
  { step: 3, label: "Tassyklama" },
  { step: 4, label: "Sklad" },
] as const;

function OrderPipelineStepper({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  return (
    <View className="mt-3 pt-2.5 border-t border-[#F1F5F9]">
      <View className="flex-row items-center">
        {PIPELINE_STEPS.map((item, idx) => {
          const isCompleted = item.step < currentStep;
          const isActive = item.step === currentStep;
          return (
            <React.Fragment key={item.step}>
              <View
                className={`w-3 h-3 rounded-full ${
                  isActive
                    ? "bg-[#991B1B]"
                    : isCompleted
                    ? "bg-[#64748B]"
                    : "bg-[#CBD5E1]"
                }`}
              />
              {idx < PIPELINE_STEPS.length - 1 && (
                <View
                  className={`flex-1 h-[1.5px] ${
                    item.step < currentStep ? "bg-[#64748B]" : "bg-[#E2E8F0]"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>

      <View className="flex-row items-center justify-between mt-1">
        {PIPELINE_STEPS.map((item) => {
          const isCompleted = item.step < currentStep;
          const isActive = item.step === currentStep;
          return (
            <Text
              key={item.step}
              className={`text-[11px] ${
                isActive
                  ? "font-bold text-[#991B1B]"
                  : isCompleted
                  ? "font-medium text-slate-700"
                  : "font-medium text-slate-500"
              }`}
            >
              {item.label}
              {isCompleted ? " ✓" : ""}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

function supplierMessageText(order: ProcurementOrderItem): string {
  if (order.whatsappStatus === "sent") {
    return ["WhatsApp-da ugradyldy", order.whatsappStatusLabel].filter(Boolean).join(": ");
  }
  if (order.whatsappStatus === "failed") {
    return `WhatsApp-da ugradylmady: ${order.whatsappStatusLabel ?? "sebäbi näbelli"}`;
  }
  if (order.approvalStage !== "accepted" && !order.whatsappStatus) {
    return "Direktor kabul edenden soň üpjünçä WhatsApp-da awtomat ugradylýar.";
  }
  return order.whatsappStatus === "queued"
    ? "WhatsApp-da ugradylýar..."
    : "WhatsApp ýagdaýy serwerden gelmedi.";
}

export function ProcurementOrdersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementOrdersListTab>("all");
  const [selectedSupplier, setSelectedSupplier] = useState<string>("all");
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("PO-2026-108");
  const [actModalOpen, setActModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);

  const [newReqCode, setNewReqCode] = useState("Sklad #TL-43");
  const [newMaterial, setNewMaterial] = useState("");
  const [newSupplier, setNewSupplier] = useState("MDF-Turkmen HJ");
  const [newQuantity, setNewQuantity] = useState("60 list");
  const [newTotalTmt, setNewTotalTmt] = useState("24000");
  const [newPaymentMethod, setNewPaymentMethod] = useState("Pul geçirim");
  const [materialError, setMaterialError] = useState("");

  const { data, isLoading, isError, refetch } = useProcurementOrdersQuery({
    status: activeTab,
    supplier: selectedSupplier,
  });
  const submitApprovalMutation = useSubmitProcurementApprovalMutation();
  const sendWhatsappMutation = useSendOrderWhatsappMutation();
  const updateQuotesMutation = useUpdateOrderQuotesMutation();
  const addQuoteMutation = useAddOrderQuoteMutation();
  const createOrderMutation = useCreateProcurementOrderMutation();

  const [addQuoteOpen, setAddQuoteOpen] = useState(false);
  const [quoteSupplier, setQuoteSupplier] = useState("");
  const [quotePrice, setQuotePrice] = useState("");
  const [quoteDays, setQuoteDays] = useState("3");
  const [quoteNote, setQuoteNote] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const items = data?.orders ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.poCode.toLowerCase().includes(effectiveSearch) ||
        item.requestCode.toLowerCase().includes(effectiveSearch) ||
        item.shortRequestCode.toLowerCase().includes(effectiveSearch) ||
        item.materialName.toLowerCase().includes(effectiveSearch) ||
        item.supplierName.toLowerCase().includes(effectiveSearch) ||
        item.status.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.orders, effectiveSearch]);

  const selectedOrder: ProcurementOrderItem | null = useMemo(() => {
    const items = data?.orders ?? [];
    if (items.length === 0) return null;
    return (
      items.find((o) => o.id === selectedOrderId) ??
      filteredOrders[0] ??
      items[0]
    );
  }, [data?.orders, filteredOrders, selectedOrderId]);

  const handleExportExcel = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && data) {
      const headers = [
        "Sargyt #",
        "Sene",
        "Haryt / Material",
        "Talap #",
        "Üpjünçi",
        "Mukdar",
        "Jemi baha (TMT)",
        "Status",
      ];
      const rows = data.orders.map((o) =>
        [
          o.poCode,
          o.orderDate,
          o.materialName,
          o.shortRequestCode,
          o.supplierName,
          o.quantityText,
          o.totalPriceTmt,
          o.status,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "satyn-alys-sargytlary-po.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Satyn alyş sargytlarynyň sanawy (Excel / CSV) ýüklenildi", "success");
  };

  const handleSubmitApproval = async () => {
    if (!selectedOrder) return;
    try {
      const res = await submitApprovalMutation.mutateAsync(selectedOrder.id);
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Tassyklama ugradyp bolmady"), "error");
    }
  };

  const handleSendWhatsapp = async () => {
    if (!selectedOrder) return;
    try {
      const res = await sendWhatsappMutation.mutateAsync(selectedOrder.id);
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "WhatsApp-da ugradyp bolmady"), "error");
    }
  };

  const handleSelectQuote = async (quoteId: string) => {
    if (!selectedOrder) return;
    try {
      const res = await updateQuotesMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: { recommendedQuoteId: quoteId },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Teklibi täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateOrder = async () => {
    if (!newMaterial.trim()) {
      setMaterialError("Harydyň ýa-da materialyň adyny giriziň");
      return;
    }
    setMaterialError("");
    const totalPriceTmt = parseAmount(newTotalTmt);
    if (totalPriceTmt === null) {
      showToast("Dogry möçber giriziň", "error");
      return;
    }
    try {
      const res = await createOrderMutation.mutateAsync({
        requestCode: newReqCode,
        materialName: newMaterial,
        supplierName: newSupplier,
        quantityText: newQuantity,
        totalPriceTmt: totalPriceTmt,
        paymentMethodLabel: newPaymentMethod,
      });
      setSelectedOrderId(res.order.id);
      setCreateModalOpen(false);
      setNewMaterial("");
      showToast(res.message, "success");
    } catch {
      showToast("Satyn alyş sargydyny döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Satyn alyş sargytlary ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Satyn alyş sargytlaryny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, suppliers, minQuotesRequired } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  const tabs: { key: ProcurementOrdersListTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "approval", label: "Tassyklama", count: tabCounts.approval },
    { key: "in_transit", label: "Ýolda", count: tabCounts.in_transit },
    { key: "arrived", label: "Sklada geldi", count: tabCounts.arrived },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Satyn alyş sargytlary
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Satyn Alyş Sargytlary (PO Dolandyryşy)
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Üpjünçilere berlen satyn alyş sargytlary, baha deňeşdirmesi we eltip
            beriş gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button requires="procurement.orders:export"
            label="Sargyt sanawy (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button requires="procurement.orders:edit"
            label="Täze satyn alyş sargydy"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Jemi sargytlar (Dekabr)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.totalOrdersCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.totalOrdersSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <FileText size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Tassyklama garaşýan
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.pendingApprovalCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.pendingApprovalSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Truck size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ýolda (Eltip berilýär)
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.inTransitCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.inTransitSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <PiggyBank size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Tygşytlanan serişde
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.savingsTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.savingsSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Satyn Alyş Sargytlarynyň Sanawy (PO)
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
                placeholder="Sargyt #PO, üpjünçi, material ýa-da sklad talaby boýunça gözleg..."
                placeholderTextColor="#64748B"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <CompactFilterDropdown
              valueLabel={
                selectedSupplier === "all"
                  ? "Ähli üpjünçiler"
                  : selectedSupplier
              }
              options={[
                { value: "all", label: "Ähli üpjünçiler" },
                ...suppliers.map((s) => ({ value: s, label: s })),
              ]}
              activeValue={selectedSupplier}
              isOpen={supplierDropdownOpen}
              onToggle={() => setSupplierDropdownOpen((p) => !p)}
              onSelect={(v) => {
                setSelectedSupplier(v);
                setSupplierDropdownOpen(false);
              }}
              accessibilityLabel="Üpjünçi boýunça süzgüç"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                  Sargyt # / Sene
                </Text>
                <Text className="flex-1 min-w-[175px] text-[12px] font-semibold text-slate-600">
                  Haryt / Material
                </Text>
                <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi
                </Text>
                <Text className="w-[78px] text-[12px] font-semibold text-slate-600">
                  Mukdar
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Jemi baha
                </Text>
                <Text className="w-[114px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredOrders.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Sargyt tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça satyn alyş sargydy ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
                      setSelectedSupplier("all");
                      setActiveTab("all");
                    }}
                  />
                </View>
              ) : (
                filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <Pressable
                      key={order.id}
                      onPress={() => setSelectedOrderId(order.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`${order.poCode} ${order.materialName}`}
                      accessibilityState={{ selected: isSelected }}
                      className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-2.5 min-h-[44px] lg:min-h-[36px] relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[110px] pr-2">
                        <Text className="text-[12.5px] font-bold text-slate-ink">
                          {order.poCode}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {order.orderDate}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[175px] pr-2">
                        <Text
                          className="text-[12.5px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {order.materialName}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {order.shortRequestCode}
                        </Text>
                      </View>

                      <Text
                        className="w-[120px] pr-2 text-[12px] text-slate-700"
                        numberOfLines={1}
                      >
                        {order.supplierName}
                      </Text>

                      <Text className="w-[78px] text-[12px] text-slate-700">
                        {order.quantityText}
                      </Text>

                      <Text className="w-[92px] text-[12.5px] font-semibold text-slate-ink">
                        {formatTmt(order.totalPriceTmt)}
                      </Text>

                      <View className="w-[114px] items-start">
                        {renderStatusPill(order.status, order.statusTone)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[36] gap-3.5" : "gap-3.5"}`}>
          {selectedOrder && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Sargyt Jikme-jikligi: {selectedOrder.poCode}
                </Text>
                {renderStatusPill(selectedOrder.status, selectedOrder.statusTone)}
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">Üpjünçi:</Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.supplierName} ({selectedOrder.supplierPhone})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Esasy talap:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.requestCode} (Myrat B.)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Haryt & Mukdar:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.detailItemSummary}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">Jemi baha:</Text>
                  <Text className="text-[12.5px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedOrder.totalPriceTmt)} (
                    {selectedOrder.paymentMethodLabel})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Garaşylýan eltip beriş:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.expectedDeliveryText}
                  </Text>
                </View>
              </View>

              <OrderPipelineStepper currentStep={selectedOrder.pipelineStep} />

              <View className="gap-2 mt-3.5">
                {selectedOrder.approvalStage ? (
                  <View className="gap-1.5">
                    <Badge
                      label={APPROVAL_STAGES[selectedOrder.approvalStage].label}
                      variant={APPROVAL_STAGES[selectedOrder.approvalStage].variant}
                    />
                    {selectedOrder.approvalNote ? (
                      <Text className="text-[12px] text-[#B91C1C]">
                        Sebäbi: {selectedOrder.approvalNote}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                <Button requires="procurement.orders:edit"
                  label={
                    selectedOrder.approvalNote
                      ? "Başlyga täzeden ugrat"
                      : "Başlygyň tassyklamasyna ugrat"
                  }
                  disabled={Boolean(selectedOrder.approvalSubmitted)}
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={submitApprovalMutation.isPending}
                  onPress={handleSubmitApproval}
                  fullWidth
                />

                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-600 flex-1 min-w-[160px]">
                    {supplierMessageText(selectedOrder)}
                  </Text>
                  {selectedOrder.approvalStage === "accepted" &&
                  selectedOrder.whatsappStatus !== "queued" ? (
                    <Button
                      requires="procurement.orders:edit"
                      label="Täzeden ugrat"
                      variant="secondary"
                      loading={sendWhatsappMutation.isPending}
                      onPress={handleSendWhatsapp}
                    />
                  ) : null}
                </View>

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button requires="procurement.orders:export"
                      label="PO blanky çap et (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        setPreviewDoc({
                          title: `Satyn Alyş Sargydy ${selectedOrder.poCode}`,
                          fileName: `${selectedOrder.id}_PO_Blank.pdf`,
                          meta: `Sene: ${selectedOrder.orderDate} | ${selectedOrder.requestCode}`,
                          lines: [
                            { label: "Üpjünçi", value: `${selectedOrder.supplierName} (${selectedOrder.supplierPhone})` },
                            { label: "Haryt / Material", value: selectedOrder.detailItemSummary },
                            { label: "Jemi baha", value: `${formatTmt(selectedOrder.totalPriceTmt)} (${selectedOrder.paymentMethodLabel})` },
                            { label: "Eltip beriş", value: selectedOrder.expectedDeliveryText },
                            { label: "Status", value: selectedOrder.status },
                          ],
                        })
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          {selectedOrder && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Baha Deňeşdirmesi ({selectedOrder.quotes.length} Teklip |{" "}
                  {selectedOrder.poCode})
                </Text>
                <Button
                  requires="procurement.orders:edit"
                  label="+ Teklip"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    setQuoteSupplier("");
                    setQuotePrice("");
                    setQuoteDays("3");
                    setQuoteNote("");
                    setAddQuoteOpen(true);
                  }}
                />
              </View>

              <View className="gap-1.5 mt-2.5">
                {selectedOrder.quotes.map((quote) => {
                  const isBest = Boolean(quote.isRecommended);
                  const diff = quote.diffFromBestTmt ?? 0;
                  return (
                    <ActionPressable requires="procurement.orders:edit" whenDenied="disable"
                      key={quote.id}
                      onPress={() => {
                        if (!isBest) handleSelectQuote(quote.id);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isBest }}
                      className={`rounded-[8px] px-3 min-h-[44px] lg:min-h-[36px] justify-center ${
                        isBest
                          ? "bg-[#ECFDF5] border border-[#BBF7D0]"
                          : "bg-white border border-transparent"
                      }`}
                    >
                      <View className="flex-row items-center gap-1.5">
                        {isBest && <Check size={13} color="#15803D" />}
                        <Text
                          className={`text-[12px] flex-1 ${
                            isBest
                              ? "font-semibold text-[#15803D]"
                              : "font-medium text-slate-700"
                          }`}
                        >
                          {quote.supplierName}: {formatTmt(quote.totalPriceTmt)}{" "}
                          {isBest
                            ? `(Iň amatly • ${quote.savingsPctText || "-6.5%"})`
                            : diff > 0
                            ? `(+${formatTmt(diff)})`
                            : ""}
                        </Text>
                      </View>
                    </ActionPressable>
                  );
                })}
              </View>

              <View className="mt-3">
                <Button
                  label="Baha deňeşdirme aktyny gör (PDF)"
                  variant="secondary"
                  onPress={() => setActModalOpen(true)}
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
          showToast(`${fileName} taýýarlandy we ýüklenildi`, "success")
        }
      />

      <ModalSheet
        visible={actModalOpen && Boolean(selectedOrder)}
        title={`Baha Deňeşdirme Akty: ${selectedOrder?.poCode ?? ""}`}
        subtitle={`Minimum teklip düzgüni: ${minQuotesRequired} teklip • Saýlanan: ${selectedOrder?.supplierName ?? ""}`}
        onClose={() => setActModalOpen(false)}
      >
        <View className="gap-2.5">
          {selectedOrder?.quotes.map((q) => (
            <View
              key={q.id}
              className={`rounded-[10px] border p-3 ${
                q.isRecommended
                  ? "bg-[#F0FDF4] border-[#86EFAC]"
                  : "bg-[#F8FAFC] border-[#E2E8F0]"
              }`}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-1.5">
                  {q.isRecommended && <Check size={14} color="#15803D" />}
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {q.supplierName}
                  </Text>
                </View>
                <Text className="text-[14px] font-bold text-slate-ink">
                  {formatTmt(q.totalPriceTmt)}
                </Text>
              </View>
              <View className="flex-row items-center gap-4 mt-1">
                <Text className="text-[12px] text-slate-600">
                  Birlik: {formatTmt(q.unitPriceTmt)}
                </Text>
                <Text className="text-[12px] text-slate-600">
                  Möhlet: {q.deliveryDays}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Star size={12} color="#D97706" fill="#D97706" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    {q.rating.toFixed(1)}
                  </Text>
                </View>
              </View>
            </View>
          ))}

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setActModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.orders:export"
                label="PDF göçürip al"
                onPress={() => {
                  if (!selectedOrder) return;
                  setActModalOpen(false);
                  setPreviewDoc({
                    title: `Baha Deňeşdirme Akty (${selectedOrder.poCode})`,
                    fileName: `Baha_Denesdirme_${selectedOrder.id}.pdf`,
                    meta: `${selectedOrder.materialName} | ${selectedOrder.quantityText}`,
                    lines: selectedOrder.quotes.map((q) => ({
                      label: q.supplierName,
                      value: `${formatTmt(q.totalPriceTmt)} (${q.deliveryDays})`,
                    })),
                  });
                }}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={createModalOpen}
        title="Täze satyn alyş sargydy (#PO)"
        subtitle={`Düzgün: iň az ${minQuotesRequired} teklip, soň Başlyk tassyklaýar`}
        onClose={() => {
          setMaterialError("");
          setCreateModalOpen(false);
        }}
      >
        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material ady
            </Text>
            <TextInput
              value={newMaterial}
              onChangeText={(v) => {
                setNewMaterial(v);
                if (materialError) setMaterialError("");
              }}
              placeholder="Mysal: MDF Plita 18mm & Furnitura"
              placeholderTextColor="#64748B"
              className={`border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC] ${
                materialError ? "border-[#DC2626]" : "border-[#CBD5E1]"
              }`}
            />
            {materialError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C]">
                {materialError}
              </Text>
            ) : null}
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sklad talap #
              </Text>
              <TextInput
                value={newReqCode}
                onChangeText={setNewReqCode}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Mukdar
              </Text>
              <TextInput
                value={newQuantity}
                onChangeText={setNewQuantity}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Saýlanan üpjünçi
              </Text>
              <TextInput
                value={newSupplier}
                onChangeText={setNewSupplier}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Jemi baha (TMT)
              </Text>
              <TextInput
                value={newTotalTmt}
                onChangeText={setNewTotalTmt}
                keyboardType="numeric"
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-2">
            {["Pul geçirim", "Nagt / Kassa"].map((method) => {
              const active = newPaymentMethod === method;
              return (
                <Pressable
                  key={method}
                  onPress={() => setNewPaymentMethod(method)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`flex-1 min-h-[44px] lg:min-h-[36px] rounded-[10px] border items-center justify-center ${
                    active
                      ? "bg-[#FEF2F2] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#CBD5E1]"
                  }`}
                >
                  <Text
                    className={`text-[14px] font-semibold ${
                      active ? "text-[#991B1B]" : "text-slate-700"
                    }`}
                  >
                    {method}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setMaterialError("");
                  setCreateModalOpen(false);
                }}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.orders:edit"
                label="PO döret"
                loading={createOrderMutation.isPending}
                onPress={handleCreateOrder}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={addQuoteOpen}
        title="Üpjünçi teklibini goş"
        subtitle={selectedOrder ? `${selectedOrder.poCode} • ${selectedOrder.materialName}` : ""}
        onClose={() => setAddQuoteOpen(false)}
      >
        <View className="gap-3">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Üpjünçiniň ady
            </Text>
            <TextInput
              value={quoteSupplier}
              onChangeText={setQuoteSupplier}
              placeholder="Meselem: Türkmen Mebel Üpjünçilik"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                Jemi baha (TMT)
              </Text>
              <TextInput
                value={quotePrice}
                onChangeText={setQuotePrice}
                keyboardType="numeric"
                placeholder="42000"
                placeholderTextColor="#94A3B8"
                className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
              />
            </View>
            <View className="w-[120px]">
              <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                Eltip beriş (gün)
              </Text>
              <TextInput
                value={quoteDays}
                onChangeText={setQuoteDays}
                keyboardType="numeric"
                placeholder="3"
                placeholderTextColor="#94A3B8"
                className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
              />
            </View>
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Bellik (hökmany däl)
            </Text>
            <TextInput
              value={quoteNote}
              onChangeText={setQuoteNote}
              placeholder="Töleg şerti ýa-da düşündiriş..."
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>
          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setAddQuoteOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Teklip goş"
                loading={addQuoteMutation.isPending}
                onPress={async () => {
                  const total = parseAmount(quotePrice);
                  if (!selectedOrder || !quoteSupplier.trim() || total === null || total <= 0) {
                    showToast("Üpjünçi adyny we dogry bahany giriziň", "warning");
                    return;
                  }
                  try {
                    await addQuoteMutation.mutateAsync({
                      orderId: selectedOrder.id,
                      payload: {
                        supplierName: quoteSupplier.trim(),
                        totalPriceTmt: total,
                        deliveryDays: Number(quoteDays) || 3,
                        note: quoteNote.trim(),
                      },
                    });
                    showToast("Teklip üstünlikli goşuldy", "success");
                    setAddQuoteOpen(false);
                  } catch (err) {
                    showToast(apiErrorText(err, "Teklip goşulyp bilinmedi"), "error");
                  }
                }}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
