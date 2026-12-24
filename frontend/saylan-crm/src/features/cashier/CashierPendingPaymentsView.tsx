import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Landmark,
  Search,
  Timer,
  Users,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierPendingPaymentsQuery,
  useConfirmCashierPaymentMutation,
  useRejectCashierPaymentMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  CashierPaymentMethodChoice,
  CashierPendingPaymentItem,
} from "@/types/crm";

function inferPaymentMethodChoice(
  order?: CashierPendingPaymentItem
): CashierPaymentMethodChoice {
  if (!order) return "Nagt";
  if (order.paymentMethod === "Nagt") return "Nagt";
  if (order.paymentMethod === "Karta terminal") return "Karta terminal";
  return "Bank geçirim";
}

export function CashierPendingPaymentsView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierPendingPaymentsQuery();
  const confirmMutation = useConfirmCashierPaymentMutation();
  const rejectMutation = useRejectCashierPaymentMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const [sourceTab, setSourceTab] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<CashierPaymentMethodChoice>("Nagt");
  const [syncLogoTiger, setSyncLogoTiger] = useState(true);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const items = data?.items ?? [];

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((order) => {
      if (sourceTab !== "all" && order.source !== sourceTab) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.productName.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.sellerName.toLowerCase().includes(q)
      );
    });
  }, [items, sourceTab, searchQuery]);

  // Keep a valid selected order whenever the list changes
  useEffect(() => {
    if (filteredItems.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillExists = filteredItems.some((item) => item.id === selectedId);
    if (!stillExists) {
      const first = filteredItems[0];
      setSelectedId(first.id);
      setPaymentMethod(inferPaymentMethodChoice(first));
    }
  }, [filteredItems, selectedId]);

  const selectedOrder = useMemo(
    () => filteredItems.find((item) => item.id === selectedId) ?? filteredItems[0],
    [filteredItems, selectedId]
  );

  const handleSelectOrder = (order: CashierPendingPaymentItem) => {
    setSelectedId(order.id);
    setPaymentMethod(inferPaymentMethodChoice(order));
  };

  const handleConfirm = async () => {
    if (!selectedOrder) return;
    try {
      const res = await confirmMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: {
          payment_method: paymentMethod,
          sync_logo_tiger: syncLogoTiger,
        },
      });
      showToast(
        `${selectedOrder.code} tölegi (${paymentMethod}) tassyklandy, çek ${res.receipt.code} çap edildi${
          syncLogoTiger ? " we Logo Tiger-a geçirildi" : ""
        }`,
        "success"
      );
    } catch {
      showToast("Tölegi tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleReject = async () => {
    if (!selectedOrder) return;
    try {
      await rejectMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: { reason: rejectReason.trim() || "Kassir tarapyndan yza gaýtaryldy" },
      });
      setRejectReason("");
      setRejectModalOpen(false);
      showToast(`Sargyt ${selectedOrder.code} yza gaýtaryldy`, "warning");
    } catch {
      showToast("Sargydy yza gaýtarmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Garaşylýan tölegler ýüklenýär..." />;
  }

  const summary = data?.summary ?? {
    pending_count: 4,
    pending_total_tmt: 18500,
    seller_count: 3,
    seller_total_tmt: 12800,
    seller_names_label: "Merdan, Jemal",
    web_count: 1,
    web_total_tmt: 5700,
    avg_wait_minutes: 6,
  };

  const paymentChoices: {
    key: CashierPaymentMethodChoice;
    label: string;
    icon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      key: "Nagt",
      label: "Nagt",
      icon: (active) =>
        active ? (
          <CheckCircle2 size={16} color="#991B1B" />
        ) : (
          <Banknote size={16} color="#64748B" />
        ),
    },
    {
      key: "Karta terminal",
      label: "Karta terminal",
      icon: (active) => (
        <CreditCard size={16} color={active ? "#991B1B" : "#64748B"} />
      ),
    },
    {
      key: "Bank geçirim",
      label: "Bank geçirim",
      icon: (active) => (
        <Landmark size={16} color={active ? "#991B1B" : "#64748B"} />
      ),
    },
  ];

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Garaşylýan tölegler"
          value={`${summary.pending_count} sany`}
          subtitle={`Jemi ${formatTmt(summary.pending_total_tmt)}`}
          icon={<Clock size={18} color="#64748B" />}
        />
        <KpiCard
          title="Satyjylardan gelen"
          value={`${summary.seller_count} sargyt`}
          subtitle={`${formatTmt(summary.seller_total_tmt)} • ${summary.seller_names_label}`}
          icon={<Users size={18} color="#64748B" />}
        />
        <KpiCard
          title="Web-saýtdan (AI)"
          value={`${summary.web_count} sargyt`}
          subtitle={`${formatTmt(summary.web_total_tmt)} • Onlaýn bron`}
          icon={<Globe size={18} color="#64748B" />}
        />
        <KpiCard
          title="Ortaça garaşma wagty"
          value={`${summary.avg_wait_minutes} min`}
          subtitle="Çalt tassyklama tertibi"
          icon={<Timer size={18} color="#64748B" />}
        />
      </View>

      {/* Row 2: Split View (Left 52% / Right 48%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Card: Pending Orders Queue */}
        <Card className="w-full lg:flex-[52]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Garaşylýan sargytlaryň sanawy
          </Text>

          {/* Search Input */}
          <View className="flex-row items-center bg-white border border-slate-border rounded-[10px] px-3 h-10 mb-3.5">
            <Search size={16} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Sargyt #, müşderi ýa-da satyjy boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
            />
          </View>

          {/* Filter Tabs */}
          <StatusTabs
            activeKey={sourceTab}
            onChange={setSourceTab}
            tabs={[
              { key: "all", label: "Hemmesi", count: items.length },
              {
                key: "Satyjydan",
                label: "Satyjydan",
                count: items.filter((i) => i.source === "Satyjydan").length,
              },
              {
                key: "Web-saýtdan",
                label: "Web-saýtdan",
                count: items.filter((i) => i.source === "Web-saýtdan").length,
              },
            ]}
          />

          {/* Selectable Order Cards */}
          <View className="mt-4 gap-3">
            {filteredItems.length === 0 ? (
              <EmptyState
                title="Garaşylýan sargyt tapylmady"
                description="Gözleg şertini üýtgediň ýa-da ähli tölegler tassyklandy."
              />
            ) : (
              filteredItems.map((order) => {
                const isSelected = selectedOrder?.id === order.id;
                const isCardMethod = order.paymentMethod !== "Nagt";
                return (
                  <Pressable
                    key={order.id}
                    onPress={() => handleSelectOrder(order)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    className={`rounded-[12px] p-4 border ${
                      isSelected
                        ? "border-brand bg-[#FDF2F2]"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-1">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          Sargyt {order.code} • {order.productName}
                        </Text>
                        <Text className="text-[12px] text-slate-muted mt-1">
                          {order.sourceLabel} • Müşderi: {order.customerName}
                        </Text>
                        {order.isCurrent ? (
                          <View className="self-start mt-2 bg-[#FEE2E2] px-2.5 py-0.5 rounded-[6px]">
                            <Text className="text-[11px] font-semibold text-brand">
                              Häzirki
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View className="items-end">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {formatTmt(order.amountTmt)}
                        </Text>
                        <View
                          className={`mt-1.5 px-2.5 py-0.5 rounded-[6px] ${
                            isCardMethod ? "bg-[#EFF6FF]" : "bg-slate-100"
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-semibold ${
                              isCardMethod ? "text-[#1D4ED8]" : "text-slate-600"
                            }`}
                          >
                            {order.paymentMethod}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        {/* Right Card: Payment Acceptance Detail Panel */}
        <Card className="w-full lg:flex-[48]">
          {!selectedOrder ? (
            <EmptyState
              title="Sargyt saýlanmady"
              description="Tölegi kabul etmek üçin çep tarapdaky sanawdan sargyt saýlaň."
            />
          ) : (
            <View>
              {/* Header + Yellow Pending Badge */}
              <View className="flex-row items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
                <Text className="text-[17px] font-semibold text-slate-ink">
                  Tölegi kabul etmek — Sargyt {selectedOrder.code}
                </Text>
                <View className="flex-row items-center gap-1.5 bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-1 rounded-[8px]">
                  <AlertTriangle size={13} color="#B45309" />
                  <Text className="text-[12px] font-semibold text-[#B45309]">
                    Tassyklama garaşýar
                  </Text>
                </View>
              </View>

              {/* Order Metadata */}
              <View className="gap-2 my-4">
                <View className="flex-row items-center gap-1.5 flex-wrap">
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    Müşderi:
                  </Text>
                  <Text className="text-[13px] text-slate-600">
                    {selectedOrder.customerName} ({selectedOrder.customerPhone})
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5 flex-wrap">
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedOrder.source === "Web-saýtdan" ? "Çeşme:" : "Satyjy:"}
                  </Text>
                  <Text className="text-[13px] text-slate-600">
                    {selectedOrder.source === "Web-saýtdan"
                      ? "Web-saýt (AI)"
                      : selectedOrder.sellerName.replace(" (Satyjy)", "")}
                  </Text>
                </View>
                <View className="flex-row items-center gap-1.5 flex-wrap">
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    Sklad:
                  </Text>
                  <Text className="text-[13px] text-slate-600">
                    {selectedOrder.stockStatus}
                  </Text>
                </View>
              </View>

              {/* Summary Box (#F8FAFC) */}
              <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-4 gap-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[13px] text-slate-ink flex-1">
                    {selectedOrder.productDetail}
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {formatTmt(selectedOrder.amountTmt)}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[13px] text-slate-600 flex-1">
                    Eltip bermek & Gurnamak
                  </Text>
                  <Text className="text-[13px] font-medium text-slate-ink">
                    {selectedOrder.deliveryFeeLabel}
                  </Text>
                </View>
                <View className="h-[1px] bg-slate-border my-1" />
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    Jemi tölenmeli:
                  </Text>
                  <Text className="text-[18px] font-bold text-slate-ink">
                    {formatTmt(selectedOrder.amountTmt)}
                  </Text>
                </View>
              </View>

              {/* Payment Method Selector */}
              <View className="mt-5">
                <Text className="text-[13px] font-semibold text-slate-ink mb-2.5">
                  Töleg usuly
                </Text>
                <View className="flex-row flex-wrap gap-2.5">
                  {paymentChoices.map((choice) => {
                    const active = paymentMethod === choice.key;
                    return (
                      <Pressable
                        key={choice.key}
                        onPress={() => setPaymentMethod(choice.key)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        className={`flex-1 min-w-[120px] flex-row items-center justify-center gap-2 px-3 py-2.5 rounded-[10px] border ${
                          active
                            ? "border-brand bg-[#FDF2F2]"
                            : "border-slate-border bg-white active:bg-slate-50"
                        }`}
                      >
                        {choice.icon(active)}
                        <Text
                          className={`text-[13px] ${
                            active
                              ? "font-semibold text-brand"
                              : "font-medium text-slate-ink"
                          }`}
                          numberOfLines={1}
                        >
                          {choice.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Logo Tiger Auto-Sync Checkbox */}
              <Pressable
                onPress={() => setSyncLogoTiger((prev) => !prev)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: syncLogoTiger }}
                className="flex-row items-center gap-2.5 mt-4 py-1"
              >
                <View
                  className={`w-[18px] h-[18px] rounded-[5px] border items-center justify-center ${
                    syncLogoTiger
                      ? "bg-[#10B981] border-[#10B981]"
                      : "bg-white border-slate-300"
                  }`}
                >
                  {syncLogoTiger ? <Check size={12} color="#FFFFFF" /> : null}
                </View>
                <Text className="text-[13px] text-slate-ink flex-1">
                  Logo Tiger-a awtomatiki çek geçir we sklady täzele
                </Text>
              </Pressable>

              {/* Action Buttons */}
              <View className="flex-row flex-wrap gap-2.5 mt-5">
                <Button
                  label="Tölegi tassykla & Çek çap et"
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={confirmMutation.isPending}
                  onPress={handleConfirm}
                />
                <Button
                  label="Yza gaýtar"
                  variant="secondary"
                  onPress={() => setRejectModalOpen(true)}
                />
              </View>
            </View>
          )}
        </Card>
      </View>

      {/* Reject Order Modal */}
      <ModalSheet
        visible={rejectModalOpen}
        title={`Sargyt ${selectedOrder?.code || ""} — Yza gaýtar`}
        subtitle="Sargyt satyja ýa-da web-saýt dolandyryjysyna yzyna iberiler"
        onClose={() => setRejectModalOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={rejectReason}
            onChangeText={setRejectReason}
            placeholder="Yza gaýtarmagyň sebäbi (islege görä)"
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={3}
            className="border border-slate-border rounded-[10px] p-3 min-h-[84px] text-[14px] text-slate-ink"
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                onPress={() => setRejectModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Hawa, yza gaýtar"
                variant="danger"
                loading={rejectMutation.isPending}
                onPress={handleReject}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
