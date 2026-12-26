import React, { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  LockOpen,
  Printer,
  Receipt,
  Wallet,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierZReportQuery,
  useCloseCashierZReportMutation,
  useFetchCashierXReportMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { printDocument, apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { CashierXReportResponse } from "@/types/crm";

export function CashierZReportView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCashierZReportQuery();
  const closeZMutation = useCloseCashierZReportMutation();
  const xReportMutation = useFetchCashierXReportMutation();

  const [activeTab, setActiveTab] = useState("summary");
  const [actualCashInput, setActualCashInput] = useState("");
  const [diffReason, setDiffReason] = useState("");
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [xReportData, setXReportData] = useState<CashierXReportResponse | null>(
    null
  );

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Kassa & Z-Atçot maglumatlary ýüklenýär..." />;
  }

  const kpi = data.kpi;

  const breakdown = data.breakdown;

  const recentOps = data?.recent_operations ?? [];
  const preCloseChecks = data?.pre_close_checks ?? [];
  const archive = data?.archive ?? [];

  const cashText = actualCashInput.replace(/\s+/g, "").replace(",", ".");
  const cashEntered = cashText !== "" && Number(cashText) >= 0;
  const parsedActualCash = cashEntered ? Number(cashText) : 0;
  const cashDiff = cashEntered
    ? Math.round(
        (parsedActualCash - breakdown.expected_cash_drawer_tmt) * 100
      ) / 100
    : 0;
  const cashMatches = cashDiff === 0;

  const handleCloseZReport = async () => {
    if (!cashMatches && diffReason.trim().length < 3) {
      showToast("Nagt tapawudynyň sebäbini ýazyň", "error");
      return;
    }
    try {
      const res = await closeZMutation.mutateAsync({
        actual_cash_tmt: parsedActualCash,
        difference_tmt: cashDiff,
        ...(cashMatches ? {} : { difference_reason: diffReason.trim() }),
      });
      setCloseModalOpen(false);
      showToast(
        `Z-Atçot (${res.report_id}) üstünlikli ýapyldy we arhiwe geçirildi`,
        "success"
      );
    } catch (err) {
      showToast(
        apiErrorText(err, "Z-Atçot ýapmakda näsazlyk ýüze çykdy"),
        "error"
      );
    }
  };

  const handleOpenXReport = async () => {
    try {
      const res = await xReportMutation.mutateAsync();
      setXReportData(res);
    } catch {
      showToast("X-Atçot almakda näsazlyk ýüze çykdy", "error");
    }
  };

  const totalForPct = Math.max(breakdown.total_sales_tmt, 1);
  const methodBars = [
    {
      label: `Nagt tölegler (${breakdown.cash_orders_count} sargyt)`,
      amount: breakdown.cash_sales_tmt,
      pct: Math.round((breakdown.cash_sales_tmt / totalForPct) * 100),
      color: "#991B1B",
    },
    {
      label: `Karta terminal / POS (${breakdown.pos_orders_count} sargyt)`,
      amount: breakdown.pos_sales_tmt,
      pct: Math.round((breakdown.pos_sales_tmt / totalForPct) * 100),
      color: "#2563EB",
    },
    {
      label: `Onlaýn töleg / Web (${breakdown.online_orders_count} sargyt)`,
      amount: breakdown.online_sales_tmt,
      pct: Math.round((breakdown.online_sales_tmt / totalForPct) * 100),
      color: "#10B981",
    },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Jemi kassa (Şu gün)"
            value={formatTmt(kpi.total_today_tmt)}
            subtitle={`Nagt: ${formatTmt(kpi.cash_tmt)} • Karta: ${formatTmt(kpi.card_tmt)}`}
            icon={<Wallet size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Çap edilen çekler"
            value={`${kpi.receipts_count} çek uruldy`}
            subtitle="Ählisi Logo Tiger-a geçirildi"
            icon={<Receipt size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Kassa ýagdaýy"
            value={kpi.register_status}
            subtitle={kpi.register_subtitle}
            icon={
              kpi.is_closed ? (
                <Lock size={18} color="#991B1B" />
              ) : (
                <LockOpen size={18} color="#64748B" />
              )
            }
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Z-Atçot statusy"
            value={kpi.z_report_status}
            subtitle={kpi.z_report_subtitle}
            icon={<FileSpreadsheet size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col xl:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full xl:flex-[62]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3">
            Gündelik kassa jemi & Amallar
          </Text>

          <StatusTabs
            activeKey={activeTab}
            onChange={setActiveTab}
            tabs={[
              { key: "summary", label: "Kassa jemlemesi" },
              { key: "methods", label: "Töleg görnüşleri" },
              { key: "archive", label: "Arhiw (Z-Atçotlar)" },
            ]}
          />

          {activeTab === "summary" && (
            <View className="mt-4">
              <View className="bg-slate-canvas border border-slate-100 rounded-[10px] p-4 gap-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] text-slate-600">
                    Başlangyç kassa galyndysy ({breakdown.opening_time_label})
                  </Text>
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    {formatTmt(breakdown.opening_balance_tmt)}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] text-slate-600">
                    Nagt tölegler ({breakdown.cash_orders_count} sargyt)
                  </Text>
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    {formatTmt(breakdown.cash_sales_tmt)}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] text-slate-600">
                    Karta terminal / POS ({breakdown.pos_orders_count} sargyt)
                  </Text>
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    {formatTmt(breakdown.pos_sales_tmt)}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] text-slate-600">
                    Onlaýn töleg / Web ({breakdown.online_orders_count} sargyt)
                  </Text>
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    {formatTmt(breakdown.online_sales_tmt)}
                  </Text>
                </View>

                <View className="h-[1px] bg-slate-border my-1" />

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    Jemi kassa söwdasy ({breakdown.total_orders_count} sargyt)
                  </Text>
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {formatTmt(breakdown.total_sales_tmt)}
                  </Text>
                </View>

                <View className="flex-row items-start justify-between gap-2">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    Kassadaky jemi nagt pul (Bolmaly)
                  </Text>
                  <View className="items-end">
                    <Text className="text-[16px] font-bold text-slate-ink">
                      {formatTmt(breakdown.expected_cash_drawer_tmt)}
                    </Text>
                    <Text className="text-[11px] text-slate-muted">
                      Başlangyç + Nagt
                    </Text>
                  </View>
                </View>
              </View>

              <Text className="text-[14px] font-semibold text-slate-ink mt-5 mb-2.5">
                Soňky kassa amallary
              </Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="min-w-[540px] w-full">
                  <View className="crm-row flex-row items-center py-2 px-3 bg-slate-canvas rounded-t-[8px] border-b border-slate-border">
                    <Text className="w-[82px] text-[12px] font-semibold text-slate-muted">
                      Sargyt #
                    </Text>
                    <Text className="flex-[1.5] text-[12px] font-semibold text-slate-muted pr-2">
                      Mebel / Haryt
                    </Text>
                    <Text className="w-[120px] text-[12px] font-semibold text-slate-muted pr-2">
                      Töleg usuly
                    </Text>
                    <Text className="w-[100px] text-[12px] font-semibold text-slate-muted text-right pr-3">
                      Mukdar
                    </Text>
                    <Text className="w-[62px] text-[12px] font-semibold text-slate-muted text-right">
                      Wagt
                    </Text>
                  </View>

                  {recentOps.map((op, idx) => (
                    <View
                      key={op.id}
                      className={`crm-row flex-row items-center py-2.5 px-3 ${
                        idx < recentOps.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[82px] text-[14px] font-semibold text-slate-ink">
                        {op.orderCode}
                      </Text>
                      <Text
                        className="flex-[1.5] text-[14px] text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {op.productName}
                      </Text>
                      <Text className="w-[120px] text-[14px] text-slate-600 pr-2">
                        {op.paymentMethod}
                      </Text>
                      <Text className="w-[100px] text-[14px] font-semibold text-slate-ink text-right pr-3">
                        {formatTmt(op.amountTmt)}
                      </Text>
                      <Text className="w-[62px] text-[14px] text-slate-muted text-right">
                        {op.timeLabel}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>

              <View className="mt-4">
                <Button requires="cashier.z-report:export"
                  label="Şu günki kassa hasabatyny çap et"
                  variant="secondary"
                  icon={<Printer size={15} color="#1E293B" />}
                  onPress={() => printDocument("Kassa hasabaty", [{ facts: [["Başlangyç galyndy (TMT)", breakdown.opening_balance_tmt], ["Nagt (TMT)", breakdown.cash_sales_tmt], ["Karta terminal (TMT)", breakdown.pos_sales_tmt], ["Onlaýn (TMT)", breakdown.online_sales_tmt], ["Jemi (TMT)", breakdown.total_sales_tmt], ["Kassada bolmaly (TMT)", breakdown.expected_cash_drawer_tmt], ["Sanalan nagt (TMT)", parsedActualCash]], table: { headers: ["Sargyt", "Haryt", "Töleg", "Möçber (TMT)", "Wagt"], rows: recentOps.map((r) => [r.orderCode, r.productName, r.paymentMethod, r.amountTmt, r.timeLabel]) } }])}
                  fullWidth
                />
              </View>
            </View>
          )}

          {activeTab === "methods" && (
            <View className="mt-4 gap-4">
              {methodBars.map((bar) => (
                <View
                  key={bar.label}
                  className="p-4 rounded-[10px] border border-slate-border bg-slate-canvas/60 gap-2"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {bar.label}
                    </Text>
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {formatTmt(bar.amount)} ({bar.pct}%)
                    </Text>
                  </View>
                  <View className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <View
                      style={{
                        width: `${bar.pct}%`,
                        backgroundColor: bar.color,
                        height: "100%",
                      }}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}

          {activeTab === "archive" && (
            <View className="mt-4 gap-2.5">
              {archive.map((item) => (
                <View
                  key={item.id}
                  className="p-3.5 rounded-[10px] border border-slate-border bg-white flex-row items-center justify-between flex-wrap gap-3"
                >
                  <View>
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {item.id} • {item.dateLabel}
                    </Text>
                    <Text className="text-[12px] text-slate-muted mt-0.5">
                      Ýapylan wagty: {item.closedAt} • {item.cashierName} •{" "}
                      {item.receiptsCount} çek
                    </Text>
                  </View>
                  <View className="items-end gap-1">
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {formatTmt(item.totalTmt)}
                    </Text>
                    <Badge label={item.status} variant="success" />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card className="w-full xl:flex-[38]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3">
            Günüň jemlenmesi & Z-Atçot ýapmak
          </Text>

          <View className="flex-row items-center gap-2.5 flex-wrap mb-4">
            <Text className="text-[14px] font-semibold text-slate-ink">
              Z-Atçot amaly
            </Text>
            {kpi.is_closed ? (
              <View className="flex-row items-center gap-1 bg-[#DEF7EC] border border-[#A7F3D0] px-2.5 py-0.5 rounded-[6px]">
                <Check size={12} color="#047857" />
                <Text className="text-[11px] font-semibold text-[#047857]">
                  Z-Atçot ýapyldy
                </Text>
              </View>
            ) : (
              <View className="flex-row items-center gap-1 bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-0.5 rounded-[6px]">
                <AlertTriangle size={12} color="#B45309" />
                <Text className="text-[11px] font-semibold text-[#B45309]">
                  Gün ahyry ýapylmaly
                </Text>
              </View>
            )}
          </View>

          <View className="gap-2.5 mb-5">
            {preCloseChecks.map((chk) => (
              <View key={chk.id} className="flex-row items-center gap-2.5">
                <CheckCircle2 size={16} color="#10B981" />
                <Text className="text-[14px] text-slate-ink flex-1">
                  {chk.label}
                </Text>
              </View>
            ))}
          </View>

          <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 mb-4">
            <View className="flex-row items-center bg-white border border-slate-border rounded-[8px] px-3 h-11 lg:h-9">
              <Text className="text-[14px] font-medium text-slate-ink mr-1.5">
                Kassadaky hakyky nagt pul:
              </Text>
              <TextInput
                value={actualCashInput}
                placeholder="Sanalan möçber"
                placeholderTextColor="#64748B"
                accessibilityLabel="Kassadaky hakyky nagt pul"
                onChangeText={setActualCashInput}
                keyboardType="numeric"
                editable={!kpi.is_closed}
                className="flex-1 min-w-0 text-[14px] font-bold text-slate-ink outline-none"
              />
              <Text className="text-[14px] font-semibold text-slate-600 ml-1">
                TMT
              </Text>
            </View>

            <View className="flex-row items-center gap-1.5 mt-2.5 flex-wrap">
              <Text className="text-[12px] text-slate-600">
                Kassada bolmaly:{" "}
                <Text className="font-semibold text-slate-ink">
                  {formatTmt(breakdown.expected_cash_drawer_tmt)}
                </Text>
              </Text>
              {!cashEntered ? null : cashMatches ? (
                <Text className="text-[12px] font-semibold text-[#10B981]">
                  (✓ Gabat gelýär)
                </Text>
              ) : (
                <Text className="text-[12px] font-semibold text-[#B45309]">
                  ({cashDiff > 0 ? "+" : "-"}
                  {formatTmt(Math.abs(cashDiff))} tapawut)
                </Text>
              )}
            </View>
          </View>

          <View className="gap-2.5 mb-4">
            <Button requires="cashier.z-report:approve"
              label={
                kpi.is_closed
                  ? "Z-Atçot ýapyldy (Arhiwde)"
                  : "Z-Atçot ýap we arhiwe geçir"
              }
              icon={<Lock size={15} color="#FFFFFF" />}
              disabled={kpi.is_closed}
              onPress={() => {
                if (!cashEntered) {
                  showToast("Ilki kassadaky nagt puly sanap giriziň", "error");
                  return;
                }
                setCloseModalOpen(true);
              }}
              fullWidth
            />
            <Button requires="cashier.z-report:view"
              label="X-Atçot (Gözden geçirme hasabaty)"
              variant="secondary"
              icon={<FileText size={15} color="#1E293B" />}
              loading={xReportMutation.isPending}
              onPress={handleOpenXReport}
              fullWidth
            />
          </View>

          <View className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[10px] p-3.5 flex-row items-start gap-2.5">
            <AlertTriangle
              size={16}
              color="#B45309"
              style={{ marginTop: 1 }}
            />
            <Text className="text-[12px] text-[#92400E] leading-[18px] flex-1">
              Diňe kassa amallary doly tamamlanansoň Z-Atçot ýapyň. Ýapylansoň
              kassa täze amallar üçin bekeler we hasabat Logo Tiger-a we
              başlygyň hasabatyna iberiler.
            </Text>
          </View>
        </Card>
      </View>

      <ModalSheet
        visible={closeModalOpen}
        title="Z-Atçot ýapmak"
        subtitle="Gündelik kassa hasabaty arhiwe we Logo Tiger-a geçiriler"
        onClose={() => setCloseModalOpen(false)}
      >
        <View className="gap-4">
          <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 gap-2">
            <View className="flex-row justify-between">
              <Text className="text-[14px] text-slate-muted">Jemi kassa</Text>
              <Text className="text-[14px] font-bold text-slate-ink">
                {formatTmt(kpi.total_today_tmt)}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[14px] text-slate-muted">Çekleriň sany</Text>
              <Text className="text-[14px] font-bold text-slate-ink">
                {kpi.receipts_count} çek
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[14px] text-slate-muted">Nagt tapawudy</Text>
              <Text
                className={`text-[14px] font-bold ${
                  cashMatches ? "text-[#10B981]" : "text-[#B45309]"
                }`}
              >
                {formatTmt(Math.abs(cashDiff))}
              </Text>
            </View>
          </View>

          {!cashMatches ? (
            <TextInput
              value={diffReason}
              onChangeText={setDiffReason}
              placeholder="Tapawudyň sebäbi"
              placeholderTextColor="#64748B"
              accessibilityLabel="Tapawudyň sebäbi"
              className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
            />
          ) : null}

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                onPress={() => setCloseModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="cashier.z-report:approve"
                label="Hawa, Z-Atçot ýap"
                loading={closeZMutation.isPending}
                onPress={handleCloseZReport}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(xReportData)}
        title={`X-Atçot • ${xReportData?.report_id || ""}`}
        subtitle={xReportData?.generated_at || "Gözden geçirme hasabaty"}
        onClose={() => setXReportData(null)}
      >
        {xReportData ? (
          <View className="gap-4">
            <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 gap-2">
              <View className="flex-row justify-between">
                <Text className="text-[14px] text-slate-600">
                  Başlangyç galyndy
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {formatTmt(xReportData.opening_balance_tmt)}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[14px] text-slate-600">Nagt söwda</Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {formatTmt(xReportData.cash_sales_tmt)}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[14px] text-slate-600">
                  Karta & Onlaýn
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {formatTmt(xReportData.card_sales_tmt)}
                </Text>
              </View>
              <View className="h-[1px] bg-slate-border my-1" />
              <View className="flex-row justify-between">
                <Text className="text-[14px] font-bold text-slate-ink">
                  Jemi ({xReportData.receipts_count} çek)
                </Text>
                <Text className="text-[16px] font-bold text-brand">
                  {formatTmt(xReportData.total_sales_tmt)}
                </Text>
              </View>
            </View>

            <Button
              requires="cashier.z-report:export"
              label="X-Atçody çap et"
              icon={<Printer size={15} color="#FFFFFF" />}
              onPress={() => {
                printDocument(`X-Atçot ${xReportData.report_id}`, [{ facts: [
                  ["Wagty", xReportData.generated_at],
                  ["Başlangyç galyndy", formatTmt(xReportData.opening_balance_tmt)],
                  ["Nagt söwda", formatTmt(xReportData.cash_sales_tmt)],
                  ["Karta we onlaýn", formatTmt(xReportData.card_sales_tmt)],
                  ["Çek sany", xReportData.receipts_count],
                  ["Jemi", formatTmt(xReportData.total_sales_tmt)],
                ] }]);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
