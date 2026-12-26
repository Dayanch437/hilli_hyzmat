import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Line, Path, Rect, Text as SvgText } from "react-native-svg";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { useBossMonthlyReportQuery } from "@/hooks/useBossQueries";
import { recentMonths } from "@/lib/dates";
import { exportCsv, openWhatsApp, printDocument } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";

const PERIODS = recentMonths(3);

export function BossMonthlyReportView() {
  const [periodKey, setPeriodKey] = useState(PERIODS[0].key);
  const period = PERIODS.find((p) => p.key === periodKey)?.label ?? periodKey;
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const { data, isLoading, refetch } = useBossMonthlyReportQuery(periodKey);

  if (isLoading) return <LoadingState label="Aýlyk hasabat ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;
  const { kpi, tiger } = data;

  const categoryHeaders = ["Kategoriýa", "Meýilnama", "Ýerine ýetirildi", "Göterim"];
  const categoryRows = data.categories.map((c) => [c.category, c.plan, c.actual, c.pct]);

  const exportExcel = () =>
    exportCsv(`aylyk-hasabat-${periodKey}`, ["Görkeziji", "Bahasy"], [
      ["Satuw (TMT)", kpi.salesTmt],
      ["Arassa peýda (TMT)", kpi.netProfitTmt],
      ["Marža %", kpi.marginPercent],
      ["Gelen müşderi", kpi.customers],
      ["Satyn alan", kpi.buyers],
      ["Çykdajy we bonus (TMT)", kpi.expensesTmt],
      ...data.weeks.map((w) => [`${w.label} satuw (TMT)`, w.salesTmt]),
      ...data.categories.map((c) => [`${c.category} (meýilnama ${c.plan})`, c.actual]),
      ...data.nonBuyReasons.map((r) => [`Almadyk: ${r.label}`, r.count]),
    ]);

  const printReport = () =>
    printDocument(`Aýlyk hasabat, ${period}`, [
      {
        facts: [
          ["Satuw (TMT)", kpi.salesTmt],
          ["Arassa peýda (TMT)", kpi.netProfitTmt],
          ["Marža %", kpi.marginPercent],
          ["Gelen müşderi", kpi.customers],
          ["Satyn alan", kpi.buyers],
          ["Çykdajy we bonus (TMT)", kpi.expensesTmt],
        ],
      },
      {
        heading: "Hepdeler",
        table: {
          headers: ["Hepde", "Satuw (TMT)", "Müşderi"],
          rows: data.weeks.map((w) => [w.label, w.salesTmt, w.customers]),
        },
      },
      {
        heading: "Kategoriýalar",
        table: { headers: categoryHeaders, rows: categoryRows },
      },
      {
        heading: "Näme üçin almady",
        table: {
          headers: ["Sebäp", "Müşderi", "%"],
          rows: data.nonBuyReasons.map((r) => [r.label, r.count, r.pct]),
        },
      },
    ]);

  const chartW = 540;
  const chartH = 206;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 42;
  const plotH = chartH - padTop - padBottom;
  const maxVal =
    Math.ceil(Math.max(1, ...data.weeks.map((w) => w.salesTmt)) / 20000) * 20000;
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => Math.round(maxVal * f));

  const yFor = (val: number) => padTop + plotH * (1 - val / maxVal);

  const slotW = (chartW - padLeft - padRight) / Math.max(1, data.weeks.length);
  const points = data.weeks.map((d, i) => {
    const cx = padLeft + slotW * i + slotW * 0.5;
    return {
      ...d,
      cx,
      salesY: yFor(d.salesTmt),
    };
  });

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-col md:flex-row md:items-end justify-between gap-3 relative z-20">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Aýlyk Atçot</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Maliýe we Söwda Hasabaty
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Aýlyk Atçot we Analitika
          </Text>
          <Text className="text-[14px] text-slate-muted mt-1">
            Dükanyň aýlyk satuwy, müşderi sany, arassa peýda, çykdajylar we Logo Tiger jemleýji hasabaty.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <View className="relative">
            <Pressable
              onPress={() => setPeriodMenuOpen((o) => !o)}
              accessibilityRole="button"
              className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-white"
            >
              <Calendar size={14} color="#64748B" />
              <Text className="text-[12px] font-medium text-slate-ink">
                {period}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>

            {periodMenuOpen && (
              <View className="absolute right-0 top-[44px] w-[150px] bg-white border border-slate-border rounded-[10px] overflow-hidden shadow-sm z-30">
                {PERIODS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      setPeriodKey(opt.key);
                      setPeriodMenuOpen(false);
                    }}
                    className={`px-3 py-2.5 border-b border-slate-100 ${
                      opt.key === periodKey ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text className="text-[12px] text-slate-ink">
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <Pressable
            onPress={exportExcel}
            accessibilityRole="button"
            className="flex-row items-center gap-1.5 border border-slate-border bg-white active:bg-slate-50 rounded-[10px] px-3.5 h-11 lg:h-9"
          >
            <FileSpreadsheet size={14} color="#475569" />
            <Text className="text-[12px] font-semibold text-slate-ink">
              Excel ýükle
            </Text>
          </Pressable>

          <Pressable
            onPress={printReport}
            accessibilityRole="button"
            className="flex-row items-center gap-1.5 bg-brand active:bg-brand-hover rounded-[10px] px-3.5 h-11 lg:h-9"
          >
            <Download size={14} color="#FFFFFF" />
            <Text className="text-[12px] font-semibold text-white">
              PDF ýükle
            </Text>
          </Pressable>
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi aýlyk satuw
            </Text>
            <TrendingUp size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.salesTmt)}
          </Text>
          <View className="flex-row items-center gap-1 mt-1">
            <Text className="text-[12px] font-semibold text-[#10B981]">
              {kpi.salesDeltaPercent > 0 ? "+" : ""}
              {kpi.salesDeltaPercent}%
            </Text>
            <Text className="text-[12px] text-slate-muted">
              geçen aýdan • Logo Tiger
            </Text>
          </View>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Arassa peýda
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.netProfitTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.marginPercent}% marža
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi gelen müşderi
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {kpi.customers}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.buyers} satyn aldy •{" "}
            {kpi.customers ? Math.round((kpi.buyers / kpi.customers) * 100) : 0}%
            konwersiýa
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Çykdajy & Bonuslar
            </Text>
            <CreditCard size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(kpi.expensesTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Aýlyk, bonuslar we logistika
          </Text>
        </Card>
      </View>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <View className="w-full lg:flex-[66] gap-3 lg:gap-4">
          <Card>
            <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Aýlyk Satuw we Müşderi Dinamikasy ({period})
              </Text>
              <View className="flex-row items-center gap-4">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2.5 h-2.5 rounded-[3px] bg-brand" />
                  <Text className="text-[11px] text-slate-600">Satuw (TMT)</Text>
                </View>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
                {ticks.map((tick) => {
                  const y = yFor(tick);
                  return (
                    <React.Fragment key={tick}>
                      <Line
                        x1={padLeft}
                        y1={y}
                        x2={chartW - padRight}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                        strokeDasharray={tick === 0 ? undefined : "3 3"}
                      />
                      <SvgText
                        x={padLeft - 8}
                        y={y + 3}
                        fontSize={10}
                        fill="#64748B"
                        textAnchor="end"
                      >
                        {tick === 0 ? "0 TMT" : `${tick / 1000}K TMT`}
                      </SvgText>
                    </React.Fragment>
                  );
                })}

                {points.map((p) => {
                  const baseY = yFor(0);
                  return (
                    <React.Fragment key={p.label}>
                      <Rect
                        x={p.cx - 20}
                        y={p.salesY}
                        width={40}
                        height={Math.max(0, baseY - p.salesY)}
                        rx={4}
                        fill="#991B1B"
                      />
                      <SvgText
                        x={p.cx}
                        y={p.salesY - 8}
                        fontSize={10.5}
                        fontWeight="700"
                        fill="#1E293B"
                        textAnchor="middle"
                      >
                        {formatTmt(p.salesTmt)}
                      </SvgText>
                      <SvgText
                        x={p.cx}
                        y={chartH - 22}
                        fontSize={10.5}
                        fill="#64748B"
                        textAnchor="middle"
                      >
                        {p.label}
                      </SvgText>
                      <SvgText
                        x={p.cx}
                        y={chartH - 7}
                        fontSize={10.5}
                        fill="#64748B"
                        textAnchor="middle"
                      >
                        {`${p.customers} müşderi`}
                      </SvgText>
                    </React.Fragment>
                  );
                })}

              </Svg>
            </ScrollView>
          </Card>

          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink mb-3">
              Kategoriýalar boýunça Aýlyk Jemleme
            </Text>

            <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
              <Text className="flex-[1.6] text-[12px] font-semibold text-slate-600">
                Kategoriýa
              </Text>
              <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                Meýilnama
              </Text>
              <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                Ýerine ýetirildi
              </Text>
              <Text className="w-[74px] text-right text-[12px] font-semibold text-slate-600">
                Göterim
              </Text>
            </View>

            {data.categories.map((row) => (
              <View
                key={row.category}
                className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
              >
                <Text
                  className="flex-[1.6] text-[12px] font-medium text-slate-ink pr-2"
                  numberOfLines={1}
                >
                  {row.category}
                </Text>
                <Text className="flex-1 text-[12px] text-slate-600">
                  {row.plan}
                </Text>
                <Text className="flex-1 text-[12px] font-semibold text-slate-ink">
                  {row.actual}
                </Text>
                <View className="w-[74px] items-end">
                  <Badge label={row.pct} variant={row.variant} />
                </View>
              </View>
            ))}
          </Card>
        </View>

        <View className="crm-stack w-full lg:flex-[34] gap-3 lg:gap-4">
          <Card className="gap-3.5">
            <View>
              <Text className="text-[16px] font-semibold text-slate-ink">
                Müşderi «Näme üçin almady?» Analizi
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Satyjylaryň bellän sebäpleri (Jemi{" "}
                {data.nonBuyReasons.reduce((n, r) => n + r.count, 0)} müşderi)
              </Text>
            </View>

            <View className="gap-3">
              {data.nonBuyReasons.map((item) => (
                <View key={item.label} className="gap-1.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12px] font-medium text-slate-700">
                      {item.label}
                    </Text>
                    <Text className="text-[11px] font-semibold text-slate-ink">
                      {item.pct}%{" "}
                      <Text className="font-normal text-slate-muted">
                        ({item.count} müşderi)
                      </Text>
                    </Text>
                  </View>
                  <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <View
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${item.pct}%` }}
                    />
                  </View>
                </View>
              ))}
            </View>
          </Card>

          <Card className="gap-3.5">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Jemleýji Eksport & Logo Tiger
            </Text>

            <View className="flex-row items-center justify-between gap-2 rounded-[10px] border border-slate-border bg-slate-canvas/80 p-3">
              <View className="flex-row items-center gap-2 flex-1">
                <CheckCircle2
                  size={16}
                  color={tiger.inSync ? "#10B981" : "#F59E0B"}
                />
                <View className="flex-1">
                  <Text className="text-[12px] font-bold text-slate-ink">
                    {tiger.inSync
                      ? "Logo Tiger sinhron"
                      : "Logo Tiger-de tapawut bar"}
                  </Text>
                  <Text className="text-[10px] text-slate-muted">
                    Soňky swerka: {tiger.lastSyncLabel}
                  </Text>
                </View>
              </View>
            </View>

            <View className="gap-2.5">
              <Button
                label="Doly Aýlyk Atçot (PDF)"
                icon={<FileText size={15} color="#FFFFFF" />}
                size="sm"
                onPress={printReport}
                fullWidth
              />
              <Button
                label="Excel Tablisa (CSV)"
                variant="secondary"
                icon={<FileSpreadsheet size={15} color="#1E293B" />}
                size="sm"
                onPress={exportExcel}
                fullWidth
              />
              <Button
                label="WhatsApp-a ugrat"
                variant="whatsapp"
                icon={<MessageCircle size={15} color="#FFFFFF" />}
                size="sm"
                onPress={() =>
                  openWhatsApp(
                    `Aýlyk hasabat, ${period}\nSatuw: ${formatTmt(kpi.salesTmt)}\nArassa peýda: ${formatTmt(kpi.netProfitTmt)}\nMüşderi: ${kpi.customers}, satyn alan: ${kpi.buyers}`
                  )
                }
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
