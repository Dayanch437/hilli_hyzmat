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
  Inbox,
  Plus,
  Search,
  ShoppingCart,
  Star,
  Users,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useBroadcastRfqMutation,
  useCreateProcurementOrderMutation,
  useProcurementDashboardQuery,
  useSubmitProcurementApprovalMutation,
} from "@/hooks/useProcurementQueries";
import { APPROVAL_STAGES } from "@/features/approvals/PurchaseApprovalsPanel";
import { apiErrorText, parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  ProcurementDashboardTab,
  ProcurementOrderItem,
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
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          {cleanLabel}
        </Text>
      </View>
    );
  }
  if (tone === "green") {
    return (
      <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#DCFCE7]">
        <Check size={11} color="#15803D" />
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          {cleanLabel}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF3C7]">
      <Text className="text-[11.5px] font-semibold text-[#B45309]">
        {cleanLabel}
      </Text>
    </View>
  );
}

export function ProcurementDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, isError, refetch } = useProcurementDashboardQuery();
  const submitApprovalMutation = useSubmitProcurementApprovalMutation();
  const broadcastRfqMutation = useBroadcastRfqMutation();
  const createOrderMutation = useCreateProcurementOrderMutation();

  const [activeTab, setActiveTab] = useState<ProcurementDashboardTab>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("PO-2026-108");
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);

  const [newReqCode, setNewReqCode] = useState("Sklad #TL-43");
  const [newMaterial, setNewMaterial] = useState("");
  const [newSupplier, setNewSupplier] = useState("MDF-Turkmen HJ");
  const [newQuantity, setNewQuantity] = useState("60 list");
  const [newTotalTmt, setNewTotalTmt] = useState("24000");
  const [newPaymentMethod, setNewPaymentMethod] = useState("Pul geçirim");
  const [materialError, setMaterialError] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const items = data?.orders ?? [];
    const byTab =
      activeTab === "all"
        ? items
        : items.filter((item) => item.tabCategories.includes(activeTab));

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (item) =>
        item.poCode.toLowerCase().includes(effectiveSearch) ||
        item.requestCode.toLowerCase().includes(effectiveSearch) ||
        item.materialName.toLowerCase().includes(effectiveSearch) ||
        item.supplierName.toLowerCase().includes(effectiveSearch) ||
        item.status.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.orders, activeTab, effectiveSearch]);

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
        "Talap #",
        "Haryt / Material",
        "Üpjünçi",
        "Mukdar",
        "Jemi baha (TMT)",
        "Status",
      ];
      const rows = data.orders.map((o) =>
        [
          o.poCode,
          o.requestCode,
          o.materialName,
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
      a.download = "upjuncilik-satyn-alys-hasabat.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Üpjünçilik hasabaty (Excel / CSV) ýüklenildi", "success");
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

  const handleBroadcastRfq = async () => {
    try {
      const res = await broadcastRfqMutation.mutateAsync({
        requestIds: data?.urgentRequests.map((r) => r.id),
        note: "Skladdan gelen gyssagly talaplar boýunça baha soragy (RFQ)",
      });
      showToast(res.message, "success");
    } catch {
      showToast("Baha soragyny ibermekde näsazlyk ýüze çykdy", "error");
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
      setCreateOrderModalOpen(false);
      setNewMaterial("");
      showToast(res.message, "success");
    } catch {
      showToast("Satyn alyş sargydyny döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Üpjünçilik we satyn alyş paneli ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Üpjünçilik paneliniň maglumatlaryny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, urgentRequests } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  const tabs: { key: ProcurementDashboardTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli sargytlar", count: tabCounts.all },
    { key: "requests", label: "Sklad talaplary", count: tabCounts.requests },
    { key: "quotes", label: "Baha deňeşdirme", count: tabCounts.quotes },
    { key: "payments", label: "Tölege ugradylan", count: tabCounts.payments },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Üpjünçilik & Satyn Alyş (Snabženets)
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Üpjünçilik we Satyn Alyş: Esasy Panel
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Sklad talaplary, üpjünçilerden satyn alyşlar, baha deňeşdirmesi we
            töleg tassyklamasy.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button requires="procurement.dashboard:export"
            label="Hasabat ýükle (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button requires="procurement.orders:edit"
            label="Täze satyn alyş sargydy"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateOrderModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Inbox size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Skladdan gelen talaplar
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.requestsCount} talap
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.requestsSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw satyn alyşlar
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.activeOrdersCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.activeOrdersSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Wallet size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Şu aýky satyn alyş
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmt(kpi.monthlySpendTmt)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            Býudžet: {formatTmt(kpi.monthlyBudgetTmt)} • {kpi.budgetPct}%
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Users size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw üpjünçiler
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.activeSuppliersCount} üpjünçi
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.activeSuppliersSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[65] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Aktiw Satyn Alyş Sargytlary we Talaplar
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

          <View className="flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] mt-3">
            <Search size={15} color="#64748B" />
            <TextInput
              value={localSearch}
              onChangeText={setLocalSearch}
              placeholder="Sargyt #, üpjünçi, haryt ýa-da talap belgisi boýunça gözleg..."
              placeholderTextColor="#64748B"
              className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[115px] text-[12px] font-semibold text-slate-600">
                  Sargyt / Talap #
                </Text>
                <Text className="flex-1 min-w-[170px] text-[12px] font-semibold text-slate-600">
                  Haryt / Material
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi
                </Text>
                <Text className="w-[78px] text-[12px] font-semibold text-slate-600">
                  Mukdar
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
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
                    description="Gözleg ýa-da filtr şertine laýyk gelýän satyn alyş sargydy ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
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

                      <View className="w-[115px] pr-2">
                        <Text className="text-[12.5px] font-bold text-slate-ink">
                          {order.poCode}
                        </Text>
                        <Text className="text-[11px] text-slate-600">
                          {order.requestCode}
                        </Text>
                      </View>

                      <Text
                        className="flex-1 min-w-[170px] pr-2 text-[12.5px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {order.materialName}
                      </Text>

                      <Text
                        className="w-[125px] pr-2 text-[12px] text-slate-700"
                        numberOfLines={1}
                      >
                        {order.supplierName}
                      </Text>

                      <Text className="w-[78px] text-[12px] text-slate-700">
                        {order.quantityText}
                      </Text>

                      <Text className="w-[96px] text-[12.5px] font-semibold text-slate-ink">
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

        <View className={`crm-stack ${isWide ? "flex-[35] gap-3.5" : "gap-3.5"}`}>
          {selectedOrder && (
            <Card className="rounded-[12px] p-4">
              <Text className="text-[16px] font-bold text-slate-ink">
                Saýlanan Sargyt: {selectedOrder.poCode}
              </Text>

              <View className="gap-2 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Talap iberen:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedOrder.requestedBy}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Saýlanan üpjünçi:
                  </Text>
                  <Text className="text-[12px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedOrder.selectedSupplierNote}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Baha deňeşdirmesi:
                  </Text>
                  <Text className="text-[12px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedOrder.priceComparisonText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Jemi töleg:
                  </Text>
                  <Text className="text-[12.5px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedOrder.totalPriceTmt)} (
                    {selectedOrder.paymentMethodLabel})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Tassyklama:
                  </Text>
                  <View
                    className={`px-2 py-0.5 rounded-[6px] ${
                      selectedOrder.statusTone === "green"
                        ? "bg-[#DCFCE7]"
                        : "bg-[#FEF3C7]"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-semibold ${
                        selectedOrder.statusTone === "green"
                          ? "text-[#15803D]"
                          : "text-[#B45309]"
                      }`}
                    >
                      {selectedOrder.approvalStatusLabel}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="gap-2 mt-3.5">
                {selectedOrder.approvalStage ? (
                  <Text className="text-[12.5px] text-slate-600">
                    {APPROVAL_STAGES[selectedOrder.approvalStage].label}
                    {selectedOrder.approvalNote
                      ? `. Sebäbi: ${selectedOrder.approvalNote}`
                      : ""}
                  </Text>
                ) : null}
                {!selectedOrder.approvalSubmitted ? (
                  <Button requires="procurement.orders:edit"
                    label={
                      selectedOrder.approvalStage
                        ? "Başlyga täzeden ugrat"
                        : "Başlyga tassyklama ugrat"
                    }
                    icon={<Check size={15} color="#FFFFFF" />}
                    loading={submitApprovalMutation.isPending}
                    onPress={handleSubmitApproval}
                    fullWidth
                  />
                ) : null}
                <Button
                  label="3 üpjünçiniň bahasyny deňeşdir"
                  variant="secondary"
                  onPress={() => setCompareModalOpen(true)}
                  fullWidth
                />
              </View>
            </Card>
          )}

          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Skladdan Gelen Gyssagly Talaplar
            </Text>

            <View className="mt-2">
              {urgentRequests.map((req, idx) => (
                <View
                  key={req.id}
                  className={`crm-row flex-row items-center justify-between py-2.5 ${
                    idx < urgentRequests.length - 1
                      ? "border-b border-[#E2E8F0]"
                      : ""
                  }`}
                >
                  <View className="flex-row items-center gap-2 flex-1 pr-2">
                    <View className="w-2 h-2 rounded-full bg-[#DC2626]" />
                    <Text
                      className="text-[12.5px] font-medium text-slate-ink flex-1"
                      numberOfLines={1}
                    >
                      {req.productName}: {req.remainingText}
                    </Text>
                  </View>

                  <View className="px-2 py-0.5 rounded-[6px] bg-[#FEE2E2]">
                    <Text className="text-[11px] font-semibold text-[#B91C1C]">
                      {req.rfqSent ? "RFQ iberildi" : req.badgeText}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <View className="gap-2 mt-3">
              <Button
                label="Talapdan satyn alyş döret"
                icon={<Plus size={15} color="#FFFFFF" />}
                onPress={() => router.push("/procurement/requests" as never)}
                fullWidth
              />
              <Button requires="procurement.suppliers:edit"
                label="Üpjünçilere baha soragy iber"
                variant="secondary"
                loading={broadcastRfqMutation.isPending}
                onPress={handleBroadcastRfq}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={compareModalOpen && Boolean(selectedOrder)}
        title={`Baha Deňeşdirmesi: ${selectedOrder?.poCode ?? ""}`}
        subtitle={`${selectedOrder?.materialName ?? ""} (${selectedOrder?.quantityText ?? ""}) • Min. 3 üpjünçi teklibi`}
        onClose={() => setCompareModalOpen(false)}
      >
        <View className="gap-2.5">
          {selectedOrder?.quotes.map((quote) => (
            <View
              key={quote.id}
              className={`rounded-[10px] border p-3 ${
                quote.isRecommended
                  ? "bg-[#F0FDF4] border-[#86EFAC]"
                  : "bg-[#F8FAFC] border-[#E2E8F0]"
              }`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2 flex-1">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {quote.supplierName}
                  </Text>
                  {quote.isRecommended && (
                    <View className="px-2 py-0.5 rounded-[6px] bg-[#DCFCE7]">
                      <Text className="text-[11px] font-semibold text-[#15803D]">
                        Iň amatly
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-[14px] font-bold text-slate-ink">
                  {formatTmt(quote.totalPriceTmt)}
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-4 mt-1.5">
                <Text className="text-[12px] text-slate-600">
                  Birlik bahasy: {formatTmt(quote.unitPriceTmt)}
                </Text>
                <Text className="text-[12px] text-slate-600">
                  Eltip berme: {quote.deliveryDays}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Star size={12} color="#D97706" fill="#D97706" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    {quote.rating.toFixed(1)}
                  </Text>
                </View>
              </View>

              {quote.note ? (
                <Text className="text-[12px] text-slate-600 mt-1">
                  {quote.note}
                </Text>
              ) : null}
            </View>
          ))}

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setCompareModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Sargytlar sahypasyna geç"
                onPress={() => {
                  setCompareModalOpen(false);
                  router.push("/procurement/orders" as never);
                }}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={createOrderModalOpen}
        title="Täze satyn alyş sargydy (#PO)"
        subtitle="Sklad talabyna baglanan täze satyn alyş sargydyny dörediň"
        onClose={() => {
          setMaterialError("");
          setCreateOrderModalOpen(false);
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
              placeholder="Mysal: MDF Plita 18mm (Ak matowy)"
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
                Sklad talap belgisi
              </Text>
              <TextInput
                value={newReqCode}
                onChangeText={setNewReqCode}
                placeholder="Sklad #TL-43"
                placeholderTextColor="#64748B"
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
                placeholder="60 list"
                placeholderTextColor="#64748B"
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Üpjünçi
              </Text>
              <TextInput
                value={newSupplier}
                onChangeText={setNewSupplier}
                placeholder="MDF-Turkmen HJ"
                placeholderTextColor="#64748B"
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
                placeholder="24000"
                placeholderTextColor="#64748B"
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Töleg görnüşi
            </Text>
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
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setMaterialError("");
                  setCreateOrderModalOpen(false);
                }}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.orders:edit"
                label="Sargydy döret"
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
