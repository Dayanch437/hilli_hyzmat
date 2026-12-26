import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Download,
  FileSpreadsheet,
  FileText,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useCommercialReportsQuery,
  useExportCommercialReportMutation,
  useSendCommercialReportToBossMutation,
} from "@/hooks/useCommercialQueries";
import { useUiStore } from "@/store/uiStore";

type ReportTabKey = "overview" | "categories" | "sellers" | "logo-tiger";

function formatTmt(n: number): string {
  return `${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

const CHART_MAX = 200000;
const Y_TICKS = ["200k TMT", "150k TMT", "100k TMT", "50k TMT", "0 TMT"];
const CHART_HEIGHT = 240;

export function CommercialReportsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const [period, setPeriod] = useState("2026-12");
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ReportTabKey>("overview");

  const { data, isLoading, refetch } = useCommercialReportsQuery(period);
  const sendToBossMutation = useSendCommercialReportToBossMutation();
  const exportMutation = useExportCommercialReportMutation();

  const handleSendToBoss = async () => {
    try {
      const res = await sendToBossMutation.mutateAsync(period);
      showToast(res.message, "success");
    } catch {
      showToast("Hasabaty Başlyga ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleExport = async (format: "pdf" | "xlsx") => {
    try {
      const res = await exportMutation.mutateAsync(format);
      showToast(res.message, "success");
    } catch {
      showToast("Hasabaty ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Kommersiýa hasabaty we analitika ýüklenýär..." />
      </View>
    );
  }

  const {
    kpi,
    categories,
    channels,
    bossChecklist,
    sellerBreakdown,
    logoTigerReconciliation,
    availablePeriods,
  } = data;

  const tabs: { key: ReportTabKey; label: string }[] = [
    { key: "overview", label: "Umumy syn (Dekabr)" },
    { key: "categories", label: "Kategoriýalar boýunça" },
    { key: "sellers", label: "Satyjylar boýunça" },
    { key: "logo-tiger", label: "Logo Tiger deňeşdirme" },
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
              Kommersiýa Hasabaty
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Kommersiýa Hasabaty we Analitika
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Satuw dinamikasy, girdeji we marža seljermesi, satyjylar KPI
            jemlemesi we Başlyk üçin hasabatlar.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.reports:export"
            label="Excel / PDF ýükle"
            variant="secondary"
            icon={<Download size={15} color="#1E293B" />}
            loading={exportMutation.isPending}
            onPress={() => handleExport("xlsx")}
          />
          <Button requires="commercial.reports:edit"
            label="Başlyga hasabat ugrat"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={sendToBossMutation.isPending}
            onPress={handleSendToBoss}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Umumy satuw (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.totalSalesTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.salesDeltaText} • {kpi.planCompletionPercent}% meýilnama
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Wallet size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Arassa girdeji (Marža)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.netProfitTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ortaça marža: {kpi.avgMarginPercent}% • {kpi.marginDeltaText}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ortaça çek (Sargyt)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.avgCheckTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Jemi {kpi.ordersCount} sargyt • 100% Logo Tiger
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Crown size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              VIP / Korporatiw paýy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.vipSharePercent}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {formatTmt(kpi.vipSalesTmt)} • {kpi.vipActiveCount} aktiw VIP müşderi
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          {/* Card Header + Period Dropdown */}
          <View className="flex-row flex-wrap items-center justify-between gap-3 relative z-20">
            <Text className="text-[16px] font-bold text-slate-ink">
              Aýlyk Satuw we Girdeji Analitikasy ({data.periodLabel})
            </Text>

            <View className="relative">
              <Pressable
                onPress={() => setPeriodMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[8px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[12.5px] font-medium text-slate-ink">
                  {data.periodLabel}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {periodMenuOpen && (
                <View className="absolute right-0 top-[40px] w-[155px] bg-white border border-[#E2E8F0] rounded-[10px] py-1 shadow-sm z-30">
                  {availablePeriods.map((p) => (
                    <Pressable
                      key={p.value}
                      onPress={() => {
                        setPeriod(p.value);
                        setPeriodMenuOpen(false);
                      }}
                      className={`px-3 py-2 flex-row items-center justify-between ${
                        period === p.value ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          period === p.value
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {p.label}
                      </Text>
                      {period === p.value && <Check size={13} color="#991B1B" />}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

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
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Tab 1 & 2: Grouped Bar Chart + Category Summary Table */}
          {(activeTab === "overview" || activeTab === "categories") && (
            <>
              {/* Legend */}
              <View className="flex-row items-center justify-end gap-4 mt-4 mb-2">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2.5 h-2.5 rounded-[2px] bg-[#991B1B]" />
                  <Text className="text-[12px] text-slate-600">Satuw (TMT)</Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2.5 h-2.5 rounded-[2px] bg-[#10B981]" />
                  <Text className="text-[12px] text-slate-600">
                    Arassa girdeji
                  </Text>
                </View>
              </View>

              {/* Grouped Bar Chart */}
              <View className="mt-1">
                <View className="flex-row">
                  {/* Y-axis labels */}
                  <View
                    style={{ height: CHART_HEIGHT }}
                    className="w-[62px] justify-between pr-2 items-end"
                  >
                    {Y_TICKS.map((tick) => (
                      <Text
                        key={tick}
                        className="text-[11px] text-slate-muted leading-none"
                      >
                        {tick}
                      </Text>
                    ))}
                  </View>

                  {/* Plot area */}
                  <View className="flex-1 relative">
                    {/* Horizontal Gridlines */}
                    <View
                      style={{ height: CHART_HEIGHT }}
                      className="justify-between"
                    >
                      {Y_TICKS.map((tick) => (
                        <View
                          key={tick}
                          className="w-full h-[1px] bg-[#E2E8F0]/80"
                        />
                      ))}
                    </View>

                    {/* Bars Overlay */}
                    <View
                      style={{ height: CHART_HEIGHT }}
                      className="absolute inset-0 flex-row items-end justify-around px-3"
                    >
                      {categories.map((cat) => {
                        const salesH = Math.max(
                          8,
                          Math.round((cat.salesTmt / CHART_MAX) * CHART_HEIGHT)
                        );
                        const profitH = Math.max(
                          6,
                          Math.round(
                            (cat.netProfitTmt / CHART_MAX) * CHART_HEIGHT
                          )
                        );
                        return (
                          <View
                            key={cat.id}
                            className="flex-row items-end gap-1.5"
                          >
                            <View
                              style={{ height: salesH }}
                              className="w-5 sm:w-12 rounded-t-[6px] bg-[#991B1B]"
                            />
                            <View
                              style={{ height: profitH }}
                              className="w-5 sm:w-12 rounded-t-[6px] bg-[#52B788]"
                            />
                          </View>
                        );
                      })}
                    </View>
                  </View>
                </View>

                {/* X-axis category labels */}
                <View className="flex-row mt-2.5">
                  <View className="w-[62px]" />
                  <View className="flex-1 flex-row justify-around px-3">
                    {categories.map((cat) => (
                      <Text
                        key={cat.id}
                        className="text-[12px] text-slate-600 text-center"
                      >
                        {cat.shortLabel}
                      </Text>
                    ))}
                  </View>
                </View>
              </View>

              {/* Category Summary Table */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mt-5"
              >
                <View className="min-w-[600px] flex-1">
                  <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                    <Text className="flex-1 min-w-[200px] text-[12px] font-semibold text-slate-600">
                      Kategoriýa
                    </Text>
                    <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                      Sargyt
                    </Text>
                    <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                      Jemi satuw
                    </Text>
                    <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                      Marža %
                    </Text>
                    <Text className="w-[120px] text-[12px] font-semibold text-slate-600 text-right">
                      Arassa girdeji
                    </Text>
                  </View>

                  {categories.map((row) => (
                    <View
                      key={row.id}
                      className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3"
                    >
                      <Text className="flex-1 min-w-[200px] text-[14px] font-medium text-slate-ink pr-2">
                        {row.categoryName}
                      </Text>
                      <Text className="w-[90px] text-[12.5px] text-slate-700">
                        {row.ordersCount} sargyt
                      </Text>
                      <Text className="w-[120px] text-[12.5px] font-semibold text-slate-ink">
                        {formatTmt(row.salesTmt)}
                      </Text>
                      <Text className="w-[82px] text-[12.5px] text-slate-700">
                        {row.marginPercent.toFixed(1)}%
                      </Text>
                      <Text className="w-[120px] text-[12.5px] font-semibold text-[#15803D] text-right">
                        {formatTmt(row.netProfitTmt)}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </>
          )}

          {/* Tab 3: Sellers Breakdown */}
          {activeTab === "sellers" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[560px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="flex-1 min-w-[180px] text-[12px] font-semibold text-slate-600">
                    Satyjy
                  </Text>
                  <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                    Sargyt
                  </Text>
                  <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                    Satuw
                  </Text>
                  <Text className="w-[75px] text-[12px] font-semibold text-slate-600">
                    KPI
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600 text-right">
                    Bonus
                  </Text>
                </View>
                {sellerBreakdown.map((s) => (
                  <View
                    key={s.id}
                    className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                  >
                    <Text className="flex-1 min-w-[180px] text-[14px] font-semibold text-slate-ink">
                      {s.name}
                    </Text>
                    <Text className="w-[90px] text-[12.5px] text-slate-700">
                      {s.ordersCount} sargyt
                    </Text>
                    <Text className="w-[120px] text-[12.5px] font-semibold text-slate-ink">
                      {formatTmt(s.salesTmt)}
                    </Text>
                    <Text className="w-[75px] text-[12.5px] font-semibold text-slate-ink">
                      {s.kpiPercent}%
                    </Text>
                    <Text className="w-[105px] text-[12.5px] font-semibold text-[#15803D] text-right">
                      +{formatTmt(s.bonusTmt)}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          {/* Tab 4: Logo Tiger Reconciliation */}
          {activeTab === "logo-tiger" && (
            <View className="mt-4 gap-3">
              <View className="p-3.5 rounded-[10px] bg-[#ECFDF5] border border-[#D1FAE5] flex-row items-center gap-2.5">
                <CheckCircle2 size={18} color="#15803D" />
                <View className="flex-1">
                  <Text className="text-[14px] font-bold text-[#15803D]">
                    Logo Tiger v3 ERP we CRM 100% gabat gelýär
                  </Text>
                  <Text className="text-[12px] text-[#166534] mt-0.5">
                    Soňky barlag: {logoTigerReconciliation.lastVerified} • 0
                    tapawut
                  </Text>
                </View>
              </View>

              <View className="p-4 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-2.5">
                <View className="flex-row justify-between">
                  <Text className="text-[14px] text-slate-600">
                    CRM Umumy satuw:
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {formatTmt(logoTigerReconciliation.crmTotalTmt)}
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-[14px] text-slate-600">
                    Logo Tiger ERP fakturalary:
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {formatTmt(logoTigerReconciliation.erpTotalTmt)} (
                    {logoTigerReconciliation.invoicesCount} faktura)
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-[14px] text-slate-600">
                    Tapawut / Säwlik:
                  </Text>
                  <Text className="text-[14px] font-bold text-[#15803D]">
                    {logoTigerReconciliation.discrepanciesCount} TMT (0 säwlik)
                  </Text>
                </View>
              </View>
            </View>
          )}
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Sales Channels & KPI Summary */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Satuw Kanallary we KPI Jemleri
            </Text>

            <View className="mt-4 gap-4">
              {channels.map((ch) => (
                <View key={ch.id} className="gap-1.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12.5px] text-slate-700 flex-1">
                      {ch.label}
                    </Text>
                    <Text className="text-[12.5px] font-bold text-slate-ink">
                      {ch.valueText}
                      {ch.subValueText ? (
                        <Text className="font-normal text-slate-muted">
                          {" "}
                          {ch.subValueText}
                        </Text>
                      ) : null}
                    </Text>
                  </View>
                  <View className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <View
                      style={{
                        width: `${Math.min(100, ch.percent)}%`,
                        backgroundColor: ch.color,
                      }}
                      className="h-full rounded-full"
                    />
                  </View>
                </View>
              ))}
            </View>
          </Card>

          {/* Card 2: Boss Report & Export */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Başlyga Hasabat we Eksport
            </Text>

            <View className="mt-3.5 gap-2.5">
              {bossChecklist.map((item) => (
                <View
                  key={item.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text className="text-[12.5px] text-slate-700">
                    {item.label}
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-[#15803D]">
                    {item.statusText}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-4 gap-2.5">
              <Button requires="commercial.reports:edit"
                label="Başlyk (Döwran S.) üçin hasabat ugrat"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={sendToBossMutation.isPending}
                onPress={handleSendToBoss}
                fullWidth
              />
              <Button requires="commercial.reports:export"
                label="Kommersiýa hasabatyny çap et (PDF)"
                variant="secondary"
                icon={<FileText size={15} color="#1E293B" />}
                loading={exportMutation.isPending}
                onPress={() => handleExport("pdf")}
                fullWidth
              />
              <Button requires="commercial.reports:export"
                label="Excel (.xlsx) formatynda ýükle"
                variant="secondary"
                icon={<FileSpreadsheet size={15} color="#1E293B" />}
                loading={exportMutation.isPending}
                onPress={() => handleExport("xlsx")}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
