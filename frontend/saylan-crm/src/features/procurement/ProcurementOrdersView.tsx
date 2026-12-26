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
  ChevronDown,
  FileSpreadsheet,
  FileText,
  PiggyBank,
  Plus,
  Search,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateProcurementOrderMutation,
  useProcurementOrdersQuery,
  useSendOrderWhatsappMutation,
  useSubmitProcurementApprovalMutation,
  useUpdateOrderQuotesMutation,
} from "@/hooks/useProcurementQueries";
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

const PIPELINE_STEPS = [
  { step: 1, label: "Talap" },
  { step: 2, label: "Baha" },
  { step: 3, label: "Tassyklama" },
  { step: 4, label: "Sklad" },
] as const;

function OrderPipelineStepper({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  return (
    <View className="mt-4 pt-3.5 border-t border-[#F1F5F9]">
      <View className="flex-row items-center">
        {PIPELINE_STEPS.map((item, idx) => {
          const isCompleted = item.step < currentStep;
          const isActive = item.step === currentStep;
          return (
            <React.Fragment key={item.step}>
              <View className="items-center">
                <View
                  className={`w-3 h-3 rounded-full ${
                    isActive
                      ? "bg-[#991B1B]"
                      : isCompleted
                      ? "bg-[#94A3B8]"
                      : "bg-[#CBD5E1]"
                  }`}
                />
              </View>
              {idx < PIPELINE_STEPS.length - 1 && (
                <View
                  className={`flex-1 h-[1.5px] ${
                    item.step < currentStep ? "bg-[#94A3B8]" : "bg-[#E2E8F0]"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>

      <View className="flex-row items-center justify-between mt-1.5">
        {PIPELINE_STEPS.map((item) => {
          const isCompleted = item.step < currentStep;
          const isActive = item.step === currentStep;
          return (
            <Text
              key={item.step}
              className={`text-[11.5px] ${
                isActive
                  ? "font-bold text-[#991B1B]"
                  : isCompleted
                  ? "font-medium text-slate-500"
                  : "font-medium text-slate-400"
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

export function ProcurementOrdersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<ProcurementOrdersListTab>("all");
  const [selectedSupplier, setSelectedSupplier] = useState<string>("all");
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("PO-2026-108");
  const [actModalOpen, setActModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Create PO form state
  const [newReqCode, setNewReqCode] = useState("Sklad #TL-43");
  const [newMaterial, setNewMaterial] = useState("");
  const [newSupplier, setNewSupplier] = useState("MDF-Turkmen HJ");
  const [newQuantity, setNewQuantity] = useState("60 list");
  const [newTotalTmt, setNewTotalTmt] = useState("24000");
  const [newPaymentMethod, setNewPaymentMethod] = useState("Pul geçirim");

  const { data, isLoading } = useProcurementOrdersQuery({
    status: activeTab,
    supplier: selectedSupplier,
  });
  const submitApprovalMutation = useSubmitProcurementApprovalMutation();
  const sendWhatsappMutation = useSendOrderWhatsappMutation();
  const updateQuotesMutation = useUpdateOrderQuotesMutation();
  const createOrderMutation = useCreateProcurementOrderMutation();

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
      router.push("/procurement/payments" as never);
    } catch {
      showToast("Tassyklama ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendWhatsapp = async () => {
    if (!selectedOrder) return;
    try {
      const res = await sendWhatsappMutation.mutateAsync(selectedOrder.id);
      showToast(res.message, "success");
    } catch {
      showToast("WhatsApp arkaly ibermekde näsazlyk ýüze çykdy", "error");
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
      showToast("Harydyň ýa-da materialyň adyny giriziň", "error");
      return;
    }
    try {
      const res = await createOrderMutation.mutateAsync({
        requestCode: newReqCode,
        materialName: newMaterial,
        supplierName: newSupplier,
        quantityText: newQuantity,
        totalPriceTmt: Number(newTotalTmt.replace(/\s/g, "")) || 12000,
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

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Satyn alyş sargytlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, suppliers, minQuotesRequired, maxOrderLimitTmt } = data;

  const tabs: { key: ProcurementOrdersListTab; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: tabCounts.all },
    { key: "approval", label: "Tassyklama", count: tabCounts.approval },
    { key: "in_transit", label: "Ýolda", count: tabCounts.in_transit },
    { key: "arrived", label: "Sklada geldi", count: tabCounts.arrived },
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
              Satyn alyş sargytlary
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Satyn Alyş Sargytlary (PO Dolandyryşy)
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Üpjünçilere berlen satyn alyş sargytlary, baha deňeşdirmesi,
            tassyklama ýagdaýy we eltip beriş gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Sargyt sanawy (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze satyn alyş sargydy"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setCreateModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi sargytlar (Dekabr)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.totalOrdersCount} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalOrdersSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Tassyklama garaşýan
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingApprovalCount} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.pendingApprovalSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Ýolda (Eltip berilýär)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.inTransitCount} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.inTransitSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <PiggyBank size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Tygşytlanan serişde
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.savingsTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.savingsSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Purchase Orders List */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Satyn Alyş Sargytlarynyň Sanawy (PO)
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

          {/* Search + Supplier Dropdown */}
          <View className="flex-row flex-wrap items-start gap-2.5 mt-4">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Sargyt #PO, üpjünçi, material ýa-da sklad talaby boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="w-[180px]">
              <Pressable
                onPress={() => setSupplierDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
                  numberOfLines={1}
                >
                  {selectedSupplier === "all"
                    ? "Ähli üpjünçiler"
                    : selectedSupplier}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {supplierDropdownOpen && (
                <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {["all", ...suppliers].map((sup, idx, arr) => {
                    const active = selectedSupplier === sup;
                    return (
                      <Pressable
                        key={sup}
                        onPress={() => {
                          setSelectedSupplier(sup);
                          setSupplierDropdownOpen(false);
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
                          {sup === "all" ? "Ähli üpjünçiler" : sup}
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
                <Text className="w-[116px] text-[12px] font-semibold text-slate-600">
                  Sargyt # / Sene
                </Text>
                <Text className="flex-1 min-w-[185px] text-[12px] font-semibold text-slate-600">
                  Haryt / Material
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Mukdar
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Jemi baha
                </Text>
                <Text className="w-[118px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredOrders.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Sargyt tapylmady"
                    description="Saýlanan filtr ýa-da gözleg boýunça satyn alyş sargydy ýok."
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
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[116px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {order.poCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {order.orderDate}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[185px] pr-2">
                        <Text
                          className="text-[13px] font-semibold text-slate-ink"
                          numberOfLines={1}
                        >
                          {order.materialName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {order.shortRequestCode}
                        </Text>
                      </View>

                      <Text
                        className="w-[125px] pr-2 text-[12.5px] text-slate-700"
                        numberOfLines={1}
                      >
                        {order.supplierName}
                      </Text>

                      <Text className="w-[82px] text-[12.5px] text-slate-700">
                        {order.quantityText}
                      </Text>

                      <Text className="w-[96px] text-[13px] font-semibold text-slate-ink">
                        {formatTmt(order.totalPriceTmt)}
                      </Text>

                      <View className="w-[118px] items-start">
                        {renderStatusPill(order.status, order.statusTone)}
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
          {/* Card 1: PO Detail + 4-Step Stepper */}
          {selectedOrder && (
            <Card className="rounded-[12px]">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                  Sargyt Jikme-jikligi — {selectedOrder.poCode}
                </Text>
                {renderStatusPill(selectedOrder.status, selectedOrder.statusTone)}
              </View>

              <View className="gap-2 mt-3.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Üpjünçi:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.supplierName} ({selectedOrder.supplierPhone})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Esasy talap:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.requestCode} (Myrat B.)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Haryt & Mukdar:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.detailItemSummary}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jemi baha:
                  </Text>
                  <Text className="text-[13px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedOrder.totalPriceTmt)} (
                    {selectedOrder.paymentMethodLabel})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Garaşylýan eltip beriş:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.expectedDeliveryText}
                  </Text>
                </View>
              </View>

              {/* 4-Step Pipeline Stepper */}
              <OrderPipelineStepper currentStep={selectedOrder.pipelineStep} />

              {/* Action Buttons */}
              <View className="gap-2.5 mt-4">
                <Button
                  label="Töleg & Başlyk tassyklamasyna ugrat"
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={submitApprovalMutation.isPending}
                  onPress={handleSubmitApproval}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="PO blanky çap et (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          `${selectedOrder.poCode} PO blanky PDF görnüşinde taýýarlandy`,
                          "success"
                        )
                      }
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Üpjünçä iber (WhatsApp)"
                      variant="secondary"
                      size="sm"
                      loading={sendWhatsappMutation.isPending}
                      onPress={handleSendWhatsapp}
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          {/* Card 2: Price Comparison (3 Quotes) */}
          {selectedOrder && (
            <Card className="rounded-[12px]">
              <Text className="text-[15.5px] font-bold text-slate-ink">
                Baha Deňeşdirmesi ({selectedOrder.quotes.length} Teklip —{" "}
                {selectedOrder.poCode})
              </Text>

              <View className="gap-2 mt-3">
                {selectedOrder.quotes.map((quote) => {
                  const isBest = Boolean(quote.isRecommended);
                  const diff = quote.diffFromBestTmt ?? 0;
                  return (
                    <Pressable
                      key={quote.id}
                      onPress={() => {
                        if (!isBest) {
                          handleSelectQuote(quote.id);
                        }
                      }}
                      accessibilityRole="button"
                      className={`rounded-[8px] px-3 py-2 ${
                        isBest
                          ? "bg-[#ECFDF5] border border-[#BBF7D0]"
                          : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          isBest
                            ? "font-semibold text-[#15803D]"
                            : "font-medium text-slate-700"
                        }`}
                      >
                        {isBest ? "✓ " : ""}
                        {quote.supplierName} — {formatTmt(quote.totalPriceTmt)}{" "}
                        {isBest
                          ? `(Iň amatly • ${quote.savingsPctText || "-6.5%"})`
                          : diff > 0
                          ? `(+${formatTmt(diff)})`
                          : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View className="mt-3.5">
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

      {/* Quote Comparison Act Modal */}
      <ModalSheet
        visible={actModalOpen && Boolean(selectedOrder)}
        title={`Baha Deňeşdirme Akty — ${selectedOrder?.poCode ?? ""}`}
        subtitle={`Minimum teklip düzgüni: ${minQuotesRequired} teklip • Saýlanan: ${selectedOrder?.supplierName ?? ""}`}
        onClose={() => setActModalOpen(false)}
      >
        <View className="gap-3">
          {selectedOrder?.quotes.map((q) => (
            <View
              key={q.id}
              className={`rounded-[12px] border p-3.5 ${
                q.isRecommended
                  ? "bg-[#F0FDF4] border-[#86EFAC]"
                  : "bg-[#F8FAFC] border-[#E2E8F0]"
              }`}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] font-bold text-slate-ink">
                  {q.isRecommended ? "✓ " : ""}
                  {q.supplierName}
                </Text>
                <Text className="text-[14.5px] font-bold text-slate-ink">
                  {formatTmt(q.totalPriceTmt)}
                </Text>
              </View>
              <View className="flex-row items-center gap-4 mt-1.5">
                <Text className="text-[12px] text-slate-600">
                  Birlik: {formatTmt(q.unitPriceTmt)}
                </Text>
                <Text className="text-[12px] text-slate-600">
                  Möhlet: {q.deliveryDays}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Star size={12} color="#D97706" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    {q.rating.toFixed(1)}
                  </Text>
                </View>
              </View>
            </View>
          ))}

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setActModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="PDF göçürip al"
                onPress={() => {
                  setActModalOpen(false);
                  showToast(
                    `${selectedOrder?.poCode} baha deňeşdirme akty (PDF) ýüklenildi`,
                    "success"
                  );
                }}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      {/* Create PO Modal */}
      <ModalSheet
        visible={createModalOpen}
        title="Täze satyn alyş sargydy (#PO)"
        subtitle={`Düzgün: iň az ${minQuotesRequired} teklip • >${formatTmt(maxOrderLimitTmt)} Başlyk tassyklamaly`}
        onClose={() => setCreateModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material ady
            </Text>
            <TextInput
              value={newMaterial}
              onChangeText={setNewMaterial}
              placeholder="Mysal: MDF Plita 18mm & Furnitura"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Sklad talap #
              </Text>
              <TextInput
                value={newReqCode}
                onChangeText={setNewReqCode}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Mukdar
              </Text>
              <TextInput
                value={newQuantity}
                onChangeText={setNewQuantity}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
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
                  className={`flex-1 py-2 rounded-[10px] border items-center ${
                    active
                      ? "bg-[#FEF2F2] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[13px] font-semibold ${
                      active ? "text-[#991B1B]" : "text-slate-600"
                    }`}
                  >
                    {method}
                  </Text>
                </Pressable>
              );
            })}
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
                label="PO döret"
                loading={createOrderMutation.isPending}
                onPress={handleCreateOrder}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
