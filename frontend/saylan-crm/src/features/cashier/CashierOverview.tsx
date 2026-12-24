import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  Printer,
  RefreshCw,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useAcceptCashierPaymentMutation,
  useCashierDashboardQuery,
  useCloseCashierZReportMutation,
  useCreateManualCashierPaymentMutation,
  useTriggerCashierTigerSyncMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { SaleOrder } from "@/types/crm";

export function CashierOverview() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierDashboardQuery();
  const acceptMutation = useAcceptCashierPaymentMutation();
  const manualMutation = useCreateManualCashierPaymentMutation();
  const syncMutation = useTriggerCashierTigerSyncMutation();
  const closeZMutation = useCloseCashierZReportMutation();

  const [sourceTab, setSourceTab] = useState("all");
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualType, setManualType] = useState<"Nagt" | "Karta terminal">("Nagt");
  const [manualProduct, setManualProduct] = useState("");
  const [manualCustomer, setManualCustomer] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [zReportModalOpen, setZReportModalOpen] = useState(false);

  const pendingPayments = data?.pending_payments ?? [];
  const recentTransactions = data?.recent_transactions ?? [];

  const filteredPending = useMemo(() => {
    if (sourceTab === "all") return pendingPayments;
    return pendingPayments.filter((item) => item.source === sourceTab);
  }, [pendingPayments, sourceTab]);

  const sellerCount = useMemo(
    () => pendingPayments.filter((p) => p.source === "Satyjydan").length,
    [pendingPayments]
  );
  const webCount = useMemo(
    () => pendingPayments.filter((p) => p.source === "Web-saýtdan").length,
    [pendingPayments]
  );

  const handleAcceptPayment = async (order: SaleOrder) => {
    setAcceptingId(order.id);
    try {
      await acceptMutation.mutateAsync(order.id);
      showToast(
        `${order.code} tölegi kabul edildi we Logo Tiger-a geçirildi (${formatTmt(order.amountTmt)})`,
        "success"
      );
    } catch {
      showToast("Tölegi kabul etmekde näsazlyk ýüze çykdy", "error");
    } finally {
      setAcceptingId(null);
    }
  };

  const handleManualSubmit = async () => {
    const amountNum = Number(manualAmount);
    if (!manualProduct.trim() || !amountNum || amountNum <= 0) {
      showToast("Haryt adyny we dogry mukdary giriziň", "error");
      return;
    }
    try {
      await manualMutation.mutateAsync({
        productName: manualProduct.trim(),
        customerName: manualCustomer.trim() || "Dükandaky müşderi",
        amountTmt: amountNum,
        paymentMethod: manualType,
      });
      setManualProduct("");
      setManualCustomer("");
      setManualAmount("");
      setManualModalOpen(false);
      showToast(`${manualType} tölegi hasaba alyndy (${formatTmt(amountNum)})`, "success");
    } catch {
      showToast("Tölegi girizmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleTigerSync = async () => {
    try {
      const res = await syncMutation.mutateAsync();
      showToast(res.message || "Logo Tiger swerka 100% gabat geldi", "success");
    } catch {
      showToast("Logo Tiger swerka amala aşyrylmady", "error");
    }
  };

  const handleCloseZReport = async () => {
    try {
      const res = await closeZMutation.mutateAsync();
      setZReportModalOpen(false);
      showToast(
        `Z-Atçot (${res.report_id}) üstünlikli ýapyldy we arhiwe geçirildi`,
        "success"
      );
    } catch {
      showToast("Z-Atçot ýapmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Kassir paneli ýüklenýär..." />;
  }

  const kpi = data?.kpi ?? {
    total_register_tmt: 34300,
    cash_tmt: 22500,
    card_tmt: 11800,
    pending_count: 4,
    pending_total_tmt: 18500,
    confirmed_receipts_count: 14,
    tiger_sync_percent: 100,
    reconciled_status: "Gabat gelýär",
    reconciled_subtitle: "Logo Tiger bilen 100% deň",
  };

  const tigerSync = data?.tiger_sync ?? {
    synced: true,
    status_title: "Logo Tiger bilen deňeşdirme (Swerka) tamam",
    last_sync_time: "10:45",
  };

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Şu günki kassa jemi"
          value={formatTmt(kpi.total_register_tmt)}
          subtitle={`Nagt: ${formatTmt(kpi.cash_tmt)} • Karta: ${formatTmt(kpi.card_tmt)}`}
          icon={<CreditCard size={18} color="#64748B" />}
        />
        <KpiCard
          title="Garaşylýan tölegler"
          value={`${kpi.pending_count} sany (${formatTmt(kpi.pending_total_tmt)})`}
          subtitle="Web-den we satyjylardan gelen"
          icon={<Clock size={18} color="#64748B" />}
        />
        <KpiCard
          title="Tassyklanan çekler"
          value={`${kpi.confirmed_receipts_count} çek uruldy`}
          subtitle={`Logo Tiger-a geçirildi (${kpi.tiger_sync_percent}%)`}
          icon={<CheckCircle2 size={18} color="#64748B" />}
        />
        <KpiCard
          title="Kassa & Swerka statusy"
          value={kpi.reconciled_status}
          subtitle={kpi.reconciled_subtitle}
          icon={<RefreshCw size={18} color="#10B981" />}
        />
      </View>

      {/* Row 2: 2 Columns — Left 65% / Right 35% */}
      <View className="flex-col xl:flex-row gap-5">
        {/* Left Card: Pending Payments Table */}
        <Card className="xl:flex-[1.85]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3">
            Garaşylýan tölegler & Zakazlar (Tassyklama garaşýan)
          </Text>

          <StatusTabs
            activeKey={sourceTab}
            onChange={setSourceTab}
            tabs={[
              { key: "all", label: "Hemmesi", count: pendingPayments.length },
              { key: "Satyjydan", label: "Satyjydan", count: sellerCount },
              { key: "Web-saýtdan", label: "Web-saýtdan", count: webCount },
            ]}
          />

          <View className="mt-3">
            {filteredPending.length === 0 ? (
              <EmptyState
                title="Garaşylýan töleg ýok"
                description="Ähli sargytlar üstünlikli tassyklandy we Logo Tiger-a geçirildi."
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="min-w-[660px] w-full">
                  {/* Table Header */}
                  <View className="flex-row items-center py-2.5 border-b border-slate-border">
                    <Text className="w-[82px] text-[12px] font-semibold text-slate-muted">
                      Sargyt #
                    </Text>
                    <Text className="flex-[1.5] text-[12px] font-semibold text-slate-muted pr-2">
                      Mebel / Haryt
                    </Text>
                    <Text className="flex-[1.2] text-[12px] font-semibold text-slate-muted pr-2">
                      Satyjy / Çeşme
                    </Text>
                    <Text className="w-[100px] text-[12px] font-semibold text-slate-muted pr-2">
                      Baha
                    </Text>
                    <Text className="w-[118px] text-[12px] font-semibold text-slate-muted pr-2">
                      Töleg görnüşi
                    </Text>
                    <Text className="w-[132px] text-[12px] font-semibold text-slate-muted text-right">
                      Hereket
                    </Text>
                  </View>

                  {/* Table Rows */}
                  {filteredPending.map((order, idx) => (
                    <View
                      key={order.id}
                      className={`flex-row items-center py-3 ${
                        idx < filteredPending.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[82px] text-[13px] font-semibold text-slate-ink">
                        {order.code}
                      </Text>
                      <Text
                        className="flex-[1.5] text-[13px] font-medium text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {order.productName}
                      </Text>
                      <Text
                        className="flex-[1.2] text-[13px] text-slate-600 pr-2"
                        numberOfLines={1}
                      >
                        {order.sellerName}
                      </Text>
                      <Text className="w-[100px] text-[13px] font-semibold text-slate-ink pr-2">
                        {formatTmt(order.amountTmt)}
                      </Text>
                      <Text className="w-[118px] text-[13px] text-slate-600 pr-2">
                        {order.paymentMethod}
                      </Text>
                      <View className="w-[132px] items-end">
                        <Pressable
                          onPress={() => handleAcceptPayment(order)}
                          disabled={acceptingId === order.id}
                          accessibilityRole="button"
                          className={`bg-brand px-3 py-2 rounded-[8px] active:bg-brand-dark ${
                            acceptingId === order.id ? "opacity-60" : ""
                          }`}
                        >
                          <Text className="text-[12px] font-semibold text-white">
                            {acceptingId === order.id
                              ? "Tassyklanýar..."
                              : "Tölegi kabul et"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>
        </Card>

        {/* Right Card: Kassa Actions & Logo Tiger Swerka */}
        <Card className="xl:flex-1 justify-between">
          <View>
            <Text className="text-[17px] font-semibold text-slate-ink mb-4">
              Kassa amallary & Logo Tiger Swerka
            </Text>

            <Text className="text-[13px] font-semibold text-slate-ink mb-2.5">
              Kassa amallary
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-5">
              <Pressable
                onPress={() => {
                  setManualType("Nagt");
                  setManualModalOpen(true);
                }}
                accessibilityRole="button"
                className="flex-1 min-w-[110px] flex-row items-center justify-center gap-1.5 border border-slate-border bg-white rounded-[8px] px-2.5 py-2.5 active:bg-slate-50"
              >
                <Plus size={14} color="#475569" />
                <Text className="text-[12px] font-medium text-slate-ink" numberOfLines={1}>
                  Nagt töleg giriz
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setManualType("Karta terminal");
                  setManualModalOpen(true);
                }}
                accessibilityRole="button"
                className="flex-1 min-w-[105px] flex-row items-center justify-center gap-1.5 border border-slate-border bg-white rounded-[8px] px-2.5 py-2.5 active:bg-slate-50"
              >
                <Plus size={14} color="#475569" />
                <Text className="text-[12px] font-medium text-slate-ink" numberOfLines={1}>
                  Karta tölegi
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  showToast("Soňky çek kassa printerine ugradyldy", "info")
                }
                accessibilityRole="button"
                className="flex-1 min-w-[96px] flex-row items-center justify-center gap-1.5 border border-slate-border bg-white rounded-[8px] px-2.5 py-2.5 active:bg-slate-50"
              >
                <Printer size={14} color="#475569" />
                <Text className="text-[12px] font-medium text-slate-ink" numberOfLines={1}>
                  Çek çap et
                </Text>
              </Pressable>
            </View>

            <Text className="text-[13px] font-semibold text-slate-ink mb-2.5">
              Logo Tiger Integrasiýasy
            </Text>
            <View className="bg-[#DEF7EC] border border-[#A7F3D0] rounded-[10px] p-3.5 flex-row items-center gap-3 mb-4">
              <CheckCircle2 size={20} color="#10B981" />
              <View className="flex-1">
                <Text className="text-[13px] font-semibold text-[#065F46]">
                  {tigerSync.status_title}
                </Text>
                <Text className="text-[12px] text-[#047857] mt-0.5">
                  Soňky swerka: {tigerSync.last_sync_time}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row flex-wrap gap-2.5 pt-1">
            <View className="flex-1 min-w-[140px]">
              <Button
                label="Logo Tiger swerka et"
                variant="secondary"
                loading={syncMutation.isPending}
                onPress={handleTigerSync}
                fullWidth
              />
            </View>
            <View className="flex-1 min-w-[165px]">
              <Button
                label="Z-Atçot ýap we arhiwe geçir"
                variant="primary"
                onPress={() => setZReportModalOpen(true)}
                fullWidth
              />
            </View>
          </View>
        </Card>
      </View>

      {/* Row 3: Full-Width Recent Transactions Table */}
      <Card>
        <Text className="text-[17px] font-semibold text-slate-ink mb-3">
          Şu günki tassyklanan tölegler & Çekler (Recent Transactions)
        </Text>

        {recentTransactions.length === 0 ? (
          <EmptyState title="Tassyklanan çek ýok" />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[780px] w-full">
              {/* Header */}
              <View className="flex-row items-center py-2.5 border-b border-slate-border">
                <Text className="w-[145px] text-[12px] font-semibold text-slate-muted">
                  Çek # / Wagt
                </Text>
                <Text className="flex-[1.3] text-[12px] font-semibold text-slate-muted pr-2">
                  Mebel
                </Text>
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-muted pr-2">
                  Müşderi / Satyjy
                </Text>
                <Text className="w-[110px] text-[12px] font-semibold text-slate-muted pr-2">
                  Mukdar
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-muted pr-2">
                  Töleg usuly
                </Text>
                <Text className="w-[235px] text-[12px] font-semibold text-slate-muted text-right">
                  Logo Tiger status
                </Text>
              </View>

              {/* Rows */}
              {recentTransactions.map((tx, idx) => (
                <View
                  key={tx.id}
                  className={`flex-row items-center py-3.5 ${
                    idx < recentTransactions.length - 1
                      ? "border-b border-slate-100"
                      : ""
                  }`}
                >
                  <Text className="w-[145px] text-[13px] font-semibold text-slate-ink">
                    {tx.code} • {tx.createdAt}
                  </Text>
                  <Text
                    className="flex-[1.3] text-[13px] font-medium text-slate-ink pr-2"
                    numberOfLines={1}
                  >
                    {tx.productName}
                  </Text>
                  <Text
                    className="flex-[1.5] text-[13px] text-slate-600 pr-2"
                    numberOfLines={1}
                  >
                    Müşderi: {tx.customerName} ({tx.sellerName})
                  </Text>
                  <Text className="w-[110px] text-[13px] font-semibold text-slate-ink pr-2">
                    {formatTmt(tx.amountTmt)}
                  </Text>
                  <Text className="w-[125px] text-[13px] text-slate-600 pr-2">
                    {tx.paymentMethod}
                  </Text>
                  <View className="w-[235px] items-end">
                    <Badge
                      label="Tassyklanan • Logo Tiger-a geçdi"
                      variant="success"
                    />
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </Card>

      {/* Manual Cash / Card Payment Modal */}
      <ModalSheet
        visible={manualModalOpen}
        title={`${manualType} girizmek`}
        subtitle="Töleg kassa we Logo Tiger hasabyna goşular"
        onClose={() => setManualModalOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={manualProduct}
            onChangeText={setManualProduct}
            placeholder="Mebel ýa-da haryt ady"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <TextInput
            value={manualCustomer}
            onChangeText={setManualCustomer}
            placeholder="Müşderiniň ady (islege görä)"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <TextInput
            value={manualAmount}
            onChangeText={setManualAmount}
            keyboardType="numeric"
            placeholder="Mukdary (TMT)"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <Button
            label="Tölegi tassykla"
            loading={manualMutation.isPending}
            onPress={handleManualSubmit}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Z-Report Confirmation Modal */}
      <ModalSheet
        visible={zReportModalOpen}
        title="Z-Atçot ýapmak"
        subtitle="Şu günki kassa jemlemesi arhiwe geçiriler"
        onClose={() => setZReportModalOpen(false)}
      >
        <View className="gap-4">
          <Text className="text-[14px] text-slate-600 leading-5">
            Jemi {formatTmt(kpi.total_register_tmt)} ({kpi.confirmed_receipts_count} çek)
            Logo Tiger arhiwine ýazylýar. Dowam etmek isleýärsiňizmi?
          </Text>
          <Button
            label="Hawa, Z-Atçot ýap"
            loading={closeZMutation.isPending}
            onPress={handleCloseZReport}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
