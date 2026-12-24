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
import { useUiStore } from "@/store/uiStore";

const PERIOD_OPTIONS = ["Dekabr 2026", "Noýabr 2026", "Oktýabr 2026"];

const WEEKLY_DATA = [
  { label: "1-nji hepde", sales: 62400, salesText: "62 400 TMT", customers: 40000 },
  { label: "2-nji hepde", sales: 71200, salesText: "71 200 TMT", customers: 46000 },
  { label: "3-nji hepde", sales: 84500, salesText: "84 500 TMT", customers: 66000 },
  { label: "4-nji hepde", sales: 67500, salesText: "67 500 TMT", customers: 45000 },
];

const CATEGORY_SUMMARY = [
  {
    category: "Myhman otagy (Diwanlar)",
    plan: "100 000 TMT",
    actual: "119 800 TMT",
    pct: "119%",
    variant: "success" as const,
  },
  {
    category: "Ýatylýan otaglar (MDF)",
    plan: "80 000 TMT",
    actual: "79 900 TMT",
    pct: "99.8%",
    variant: "success" as const,
  },
  {
    category: "Aşhana mebelleri",
    plan: "60 000 TMT",
    actual: "51 400 TMT",
    pct: "85.6%",
    variant: "warning" as const,
  },
  {
    category: "Eltip bermek & Gurnamak",
    plan: "75 sargyt",
    actual: "74 sargyt",
    pct: "98.6%",
    variant: "success" as const,
  },
];

const NON_BUY_REASONS = [
  { label: "Baha gymmat", pct: 42, count: 142 },
  { label: "Isleýän reňki ýok", pct: 28, count: 95 },
  { label: "Ölçegi gabat gelmedi", pct: 19, count: 64 },
  { label: "Beýleki sebäpler", pct: 11, count: 37 },
];

export function BossMonthlyReportView() {
  const showToast = useUiStore((s) => s.showToast);

  const [period, setPeriod] = useState("Dekabr 2026");
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);

  // SVG chart coordinate system
  const chartW = 540;
  const chartH = 190;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 26;
  const padBottom = 26;
  const plotH = chartH - padTop - padBottom;
  const maxVal = 100000;

  const yFor = (val: number) => padTop + plotH * (1 - val / maxVal);

  const slotW = (chartW - padLeft - padRight) / WEEKLY_DATA.length;
  const points = WEEKLY_DATA.map((d, i) => {
    const cx = padLeft + slotW * i + slotW * 0.5;
    return {
      ...d,
      cx,
      salesX: cx - 32,
      custX: cx + 4,
      salesY: yFor(d.sales),
      custY: yFor(d.customers),
    };
  });

  const trendPath = points.reduce((acc, p, idx) => {
    const x = p.salesX + 16;
    const y = p.salesY - 4;
    if (idx === 0) return `M ${x} ${y}`;
    const prev = points[idx - 1];
    const prevX = prev.salesX + 16;
    const prevY = prev.salesY - 4;
    const midX = (prevX + x) / 2;
    return `${acc} C ${midX} ${prevY}, ${midX} ${y}, ${x} ${y}`;
  }, "");

  return (
    <View className="gap-5">
      {/* Breadcrumb + Header + Export Controls */}
      <View className="flex-col md:flex-row md:items-end justify-between gap-3 relative z-20">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Aýlyk Atçot</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Maliýe we Söwda Hasabaty
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Aýlyk Atçot we Analitika
          </Text>
          <Text className="text-[13px] text-slate-muted mt-1">
            Dükanyň aýlyk satuwy, müşderi sany, arassa peýda, çykdajylar we Logo Tiger jemleýji hasabaty.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          {/* Month Dropdown */}
          <View className="relative">
            <Pressable
              onPress={() => setPeriodMenuOpen((o) => !o)}
              accessibilityRole="button"
              className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-10 bg-white"
            >
              <Calendar size={14} color="#64748B" />
              <Text className="text-[12px] font-medium text-slate-ink">
                {period}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>

            {periodMenuOpen && (
              <View className="absolute right-0 top-[44px] w-[150px] bg-white border border-slate-border rounded-[10px] overflow-hidden shadow-sm z-30">
                {PERIOD_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setPeriod(opt);
                      setPeriodMenuOpen(false);
                    }}
                    className={`px-3 py-2.5 border-b border-slate-100 ${
                      opt === period ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        opt === period
                          ? "font-semibold text-brand"
                          : "text-slate-ink"
                      }`}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <Pressable
            onPress={() =>
              showToast(`${period} Excel (.xlsx) tablisasy ýüklendi`, "success")
            }
            accessibilityRole="button"
            className="flex-row items-center gap-1.5 border border-slate-border bg-white active:bg-slate-50 rounded-[10px] px-3.5 h-10"
          >
            <FileSpreadsheet size={14} color="#475569" />
            <Text className="text-[12px] font-semibold text-slate-ink">
              Excel ýükle
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              showToast(`${period} Doly Aýlyk Atçot (PDF) ýüklendi`, "success")
            }
            accessibilityRole="button"
            className="flex-row items-center gap-1.5 bg-brand active:bg-brand-hover rounded-[10px] px-3.5 h-10"
          >
            <Download size={14} color="#FFFFFF" />
            <Text className="text-[12px] font-semibold text-white">
              PDF ýükle
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi aýlyk satuw
            </Text>
            <TrendingUp size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            285 400 TMT
          </Text>
          <View className="flex-row items-center gap-1 mt-1">
            <Text className="text-[12px] font-semibold text-[#10B981]">
              +18.4%
            </Text>
            <Text className="text-[12px] text-slate-muted">
              geçen aýdan • Logo Tiger
            </Text>
          </View>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Arassa peýda
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            92 800 TMT
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            32.5% marža
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi gelen müşderi
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            412
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            74 satyn aldy • 18% konwersiýa
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Çykdajy & Bonuslar
            </Text>
            <CreditCard size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            46 200 TMT
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Aýlyk, bonuslar we logistika
          </Text>
        </Card>
      </View>

      {/* Main Content: Left Column (66%) + Right Column (34%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Column */}
        <View className="w-full lg:flex-[66] gap-5">
          {/* Left Top: Double Bar + Trend Line Chart */}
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
                <View className="flex-row items-center gap-1.5">
                  <View className="w-3.5 h-[2px] bg-[#991B1B]" />
                  <Text className="text-[11px] text-slate-600">
                    Müşderi dinamikasy
                  </Text>
                </View>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
                {[100000, 75000, 50000, 25000, 0].map((tick) => {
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

                {/* Bars */}
                {points.map((p) => {
                  const baseY = yFor(0);
                  return (
                    <React.Fragment key={p.label}>
                      <Rect
                        x={p.salesX}
                        y={p.salesY}
                        width={28}
                        height={Math.max(0, baseY - p.salesY)}
                        rx={4}
                        fill="#991B1B"
                      />
                      <Rect
                        x={p.custX}
                        y={p.custY}
                        width={26}
                        height={Math.max(0, baseY - p.custY)}
                        rx={4}
                        fill="#D99B9B"
                      />
                      <SvgText
                        x={p.cx}
                        y={p.salesY - 8}
                        fontSize={10.5}
                        fontWeight="700"
                        fill="#1E293B"
                        textAnchor="middle"
                      >
                        {p.salesText}
                      </SvgText>
                      <SvgText
                        x={p.cx}
                        y={chartH - 6}
                        fontSize={10.5}
                        fill="#64748B"
                        textAnchor="middle"
                      >
                        {p.label}
                      </SvgText>
                    </React.Fragment>
                  );
                })}

                {/* Trend Line */}
                <Path
                  d={trendPath}
                  fill="none"
                  stroke="#991B1B"
                  strokeWidth={2}
                />
              </Svg>
            </ScrollView>
          </Card>

          {/* Left Bottom: Category Monthly Summary Table */}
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

            {CATEGORY_SUMMARY.map((row) => (
              <View
                key={row.category}
                className="flex-row items-center px-3 py-3 border-b border-slate-100"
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

        {/* Right Column */}
        <View className="w-full lg:flex-[34] gap-5">
          {/* Right Top: Why Customers Didn't Buy Analysis */}
          <Card className="gap-3.5">
            <View>
              <Text className="text-[16px] font-semibold text-slate-ink">
                Müşderi «Näme üçin almady?» Analizi
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Satyjylaryň bellän sebäpleri (Jemi 338 müşderi)
              </Text>
            </View>

            <View className="gap-3">
              {NON_BUY_REASONS.map((item) => (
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

          {/* Right Bottom: Final Export & Logo Tiger */}
          <Card className="gap-3.5">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Jemleýji Eksport & Logo Tiger
            </Text>

            <View className="flex-row items-center justify-between gap-2 rounded-[10px] border border-slate-border bg-slate-canvas/80 p-3">
              <View className="flex-row items-center gap-2 flex-1">
                <CheckCircle2 size={16} color="#10B981" />
                <View className="flex-1">
                  <Text className="text-[12px] font-bold text-slate-ink">
                    Logo Tiger 100% sinhron
                  </Text>
                  <Text className="text-[10px] text-slate-muted">
                    Soňky swerka: 17.12.2026 • 11:30
                  </Text>
                </View>
              </View>
              <Text className="text-[10px] text-slate-500 text-right max-w-[96px]">
                Satuwlar we hasabatlar deňeşdirildi
              </Text>
            </View>

            <View className="gap-2.5">
              <Button
                label="Doly Aýlyk Atçot (PDF)"
                icon={<FileText size={15} color="#FFFFFF" />}
                size="sm"
                onPress={() =>
                  showToast(`${period} Doly Aýlyk Atçot (PDF) ýüklendi`, "success")
                }
                fullWidth
              />
              <Button
                label="Excel Tablisa (.xlsx)"
                variant="secondary"
                icon={<FileSpreadsheet size={15} color="#1E293B" />}
                size="sm"
                onPress={() =>
                  showToast(`${period} Excel Tablisa (.xlsx) ýüklendi`, "success")
                }
                fullWidth
              />
              <Button
                label="WhatsApp-a ugrat"
                variant="whatsapp"
                icon={<MessageCircle size={15} color="#FFFFFF" />}
                size="sm"
                onPress={() =>
                  showToast(
                    `${period} aýlyk atçody WhatsApp arkaly ugradyldy`,
                    "success"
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
