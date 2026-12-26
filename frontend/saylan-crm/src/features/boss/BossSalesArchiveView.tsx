import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  Armchair,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react-native";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { formatTmt } from "@/lib/format";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useBossSalesArchiveQuery,
  useBossTigerSyncMutation,
} from "@/hooks/useBossQueries";
import { recentMonths } from "@/lib/dates";
import { apiErrorText, exportCsv, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  BRANCH_OPTIONS,
  BranchCode,
  branchLabel,
  orderKindLabel,
} from "@/types/crm";

type PaymentFilter = "all" | "cash" | "card" | "credit";
type BranchFilter = "all" | BranchCode;

const PERIODS = recentMonths(3);
const BAR_COLORS = ["bg-brand", "bg-[#7C8BA1]", "bg-[#F59E0B]", "bg-[#94A3B8]"];

export function BossSalesArchiveView() {
  const showToast = useUiStore((s) => s.showToast);

  const [paymentTab, setPaymentTab] = useState<PaymentFilter>("all");
  const [branchFilter, setBranchFilter] = useState<BranchFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [periodIdx, setPeriodIdx] = useState(0);
  const period = PERIODS[periodIdx];
  const { data, isLoading, refetch } = useBossSalesArchiveQuery(period.key);
  const syncMutation = useBossTigerSyncMutation();

  if (isLoading) return <LoadingState label="Satuw arhiwi ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;
  const { kpi, tabCounts, tiger } = data;

  const filteredRows = data.rows.filter((row) => {
    if (paymentTab !== "all" && row.paymentGroup !== paymentTab) return false;
    if (branchFilter !== "all" && row.branchCode !== branchFilter) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      row.code.toLowerCase().includes(q) ||
      row.productName.toLowerCase().includes(q) ||
      row.seller.toLowerCase().includes(q)
    );
  });

  const paymentTabs: { key: PaymentFilter; label: string }[] = [
    { key: "all", label: `Ählisi (${tabCounts.all})` },
    { key: "cash", label: `Nagt (${tabCounts.cash})` },
    { key: "card", label: `Karta (${tabCounts.card})` },
    { key: "credit", label: `Garaşaryna / Kredit (${tabCounts.credit})` },
  ];

  const handleTigerSync = async () => {
    try {
      const res = await syncMutation.mutateAsync();
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Logo Tiger swerkasy başartmady"), "error");
    }
  };

  const headers = ["Sargyt", "Haryt", "Magazin", "Görnüşi", "Satyjy", "Töleg", "Möçber (TMT)", "Wagt", "Logo Tiger"];
  const exportRows = () =>
    filteredRows.map((r) => [
      r.code,
      r.productName,
      branchLabel(r.branchCode),
      orderKindLabel(r.orderKind),
      r.seller,
      r.paymentMethod,
      r.amountTmt,
      r.dateTime,
      r.logoTigerStatus,
    ]);

  return (
    <View className="gap-3 lg:gap-4">
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Satuw & Arhiw</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Gündelik we Taryhy Hasabatlar
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Satuwlar we Arhiw (Logo Tiger)
        </Text>
        <Text className="text-[14px] text-slate-muted mt-1">
          Mebel söwdalarynyň taryhy, gündelik arhiw, Logo Tiger integrasiýasy we satylan harytlar.
        </Text>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Şu aý jemi satuw
            </Text>
            <TrendingUp size={17} color="#10B981" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.monthSalesTmt)}
          </Text>
          <View className="flex-row items-center gap-1 mt-1">
            <Text className="text-[12px] font-semibold text-[#10B981]">
              {kpi.monthDeltaPercent > 0 ? "+" : ""}
              {kpi.monthDeltaPercent}%
            </Text>
            <Text className="text-[12px] text-slate-muted">
              geçen aýdan • Logo Tiger
            </Text>
          </View>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Satylan mebeller
            </Text>
            <Armchair size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {kpi.itemsSold} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky jemi söwda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Şu günki jemi
            </Text>
            <CheckCircle2 size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.todaySalesTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.todayOrders} sargyt • Logo Tiger
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Arassa peýda (Est.)
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.netProfitTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky takmynan peýda
          </Text>
        </Card>
      </View>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[68]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3.5">
            Satylan harytlaryň arhiwi (Söwdalar)
          </Text>

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3.5">
            <Pressable
              onPress={() => setPeriodIdx((i) => (i + 1) % PERIODS.length)}
              accessibilityRole="button"
              accessibilityLabel="Aýy çalyş"
              className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-white"
            >
              <Calendar size={15} color="#64748B" />
              <Text className="text-[12px] font-medium text-slate-ink">
                {period.label}
              </Text>
            </Pressable>

            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 flex-1 min-w-[200px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Sargyt # ýa-da mebel boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>

            <Pressable
              onPress={() =>
                exportCsv(`satuw-arhiwi-${period.key}`, headers, exportRows())
              }
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 border border-slate-border bg-white active:bg-slate-50 rounded-[10px] px-3.5 h-11 lg:h-9"
            >
              <FileSpreadsheet size={15} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Excel ýükle
              </Text>
            </Pressable>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-2 mb-4">
            <View className="flex-row flex-wrap gap-2">
              {paymentTabs.map((t) => {
                const active = t.key === paymentTab;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setPaymentTab(t.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-brand-light border-brand/40"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-medium ${
                        active ? "text-brand font-semibold" : "text-slate-600"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View className="flex-row flex-wrap gap-1.5">
              {(
                [
                  { value: "all" as const, label: "Ähli magazin" },
                  ...BRANCH_OPTIONS,
                ]
              ).map((br) => {
                const active = branchFilter === br.value;
                return (
                  <Pressable
                    key={br.value}
                    onPress={() => setBranchFilter(br.value)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    className={`px-2.5 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-slate-ink border-slate-ink"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        active ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {br.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[740px] flex-1">
              <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
                <Text className="w-[68px] text-[12px] font-semibold text-slate-600">
                  Sargyt #
                </Text>
                <Text className="w-[165px] text-[12px] font-semibold text-slate-600">
                  Mebel / Haryt
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Satyjy / Çeşme
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Töleg usuly
                </Text>
                <Text className="w-[85px] text-[12px] font-semibold text-slate-600">
                  Baha
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Sene / Wagt
                </Text>
                <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                  Logo Tiger status
                </Text>
              </View>

              {filteredRows.length === 0 ? (
                <EmptyState
                  title="Söwda tapylmady"
                  description="Başga töleg usuly ýa-da gözleg sözüni saýlaň."
                />
              ) : (
                filteredRows.map((row) => (
                  <View
                    key={row.code}
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <Text className="w-[68px] text-[12px] font-semibold text-slate-ink">
                      {row.code}
                    </Text>
                    <View className="w-[165px] pr-2">
                      <Text
                        className="text-[12px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {row.productName}
                      </Text>
                      {row.branchCode || row.orderKind ? (
                        <Text
                          className="text-[11px] text-slate-muted"
                          numberOfLines={1}
                        >
                          {[
                            row.branchCode ? branchLabel(row.branchCode) : null,
                            row.orderKind ? orderKindLabel(row.orderKind) : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      className="w-[125px] text-[12px] text-slate-600 pr-2"
                      numberOfLines={1}
                    >
                      {row.seller}
                    </Text>
                    <Text
                      className="w-[100px] text-[12px] text-slate-600"
                      numberOfLines={1}
                    >
                      {row.paymentMethod}
                    </Text>
                    <Text className="w-[85px] text-[12px] font-semibold text-slate-ink">
                      {formatTmt(row.amountTmt)}
                    </Text>
                    <Text className="w-[92px] text-[11px] text-slate-muted">
                      {row.dateTime}
                    </Text>
                    <View className="flex-1 items-start">
                      <View className="bg-[#DEF7EC] px-2.5 py-1 rounded-[6px]">
                        <Text
                          className="text-[11px] font-medium text-[#047857]"
                          numberOfLines={1}
                        >
                          {row.logoTigerStatus}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        <Card className="w-full lg:flex-[32] gap-4">
          <Text className="text-[16px] font-semibold text-slate-ink">
            Kategoriýalar & Logo Tiger Integrasiýasy
          </Text>

          <View className="gap-3.5">
            <Text className="text-[14px] font-semibold text-slate-ink">
              Kategoriýalar boýunça satuw
            </Text>
            {data.categories.map((cat, idx) => (
              <View key={cat.label} className="gap-1.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text
                    className="text-[12px] text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {cat.label}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-[11px] text-slate-muted">
                      {cat.pct}%
                    </Text>
                    <Text className="text-[12px] font-semibold text-slate-ink">
                      {formatTmt(cat.amountTmt)}
                    </Text>
                  </View>
                </View>
                <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <View
                    className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                    style={{ width: `${cat.pct}%` }}
                  />
                </View>
              </View>
            ))}
          </View>

          <View className="gap-3 pt-2 border-t border-slate-100">
            <Text className="text-[14px] font-semibold text-slate-ink">
              Logo Tiger Integrasiýa Statusy
            </Text>
            <View className="rounded-[10px] border border-slate-border bg-slate-canvas/80 p-3.5 gap-1.5">
              <View className="flex-row items-center gap-2 mb-0.5">
                <CheckCircle2
                  size={16}
                  color={tiger.inSync ? "#10B981" : "#F59E0B"}
                />
                <Text className="text-[14px] font-bold text-slate-ink">
                  {tiger.inSync
                    ? "Logo Tiger sinhron"
                    : "Logo Tiger-de tapawut bar"}
                </Text>
              </View>
              <Text className="text-[12px] text-slate-600">
                Soňky swerka: {tiger.lastSyncLabel}
              </Text>
              <Text className="text-[12px] text-slate-600">
                Urulan çekler: {tiger.receiptsCount} sany
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2">
              <Pressable
                onPress={handleTigerSync}
                disabled={syncMutation.isPending}
                accessibilityRole="button"
                className="flex-1 min-w-[125px] items-center justify-center border border-slate-border bg-white active:bg-slate-50 rounded-[8px] min-h-[44px] lg:min-h-[36px] px-3"
              >
                <Text className="text-[12px] font-semibold text-slate-ink">
                  {syncMutation.isPending ? "Barlanýar..." : "Logo Tiger swerka et"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  printDocument(`Satuw arhiwi, ${period.label}`, [
                    { table: { headers, rows: exportRows() } },
                  ])
                }
                accessibilityRole="button"
                className="flex-[1.3] min-w-[165px] flex-row items-center justify-center gap-1.5 bg-brand active:bg-brand-hover rounded-[8px] min-h-[44px] lg:min-h-[36px] px-3"
              >
                <Download size={14} color="#FFFFFF" />
                <Text className="text-[12px] font-semibold text-white">
                  Arhiw hasabatyny ýükle (PDF)
                </Text>
              </Pressable>
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
