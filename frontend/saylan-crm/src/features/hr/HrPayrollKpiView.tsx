import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Award,
  Calendar,
  Check,
  ChevronDown,
  Download,
  FileText,
  Search,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useHrPayrollKpiQuery,
  useSubmitHrPayrollMutation,
} from "@/hooks/useHrQueries";
import { exportCsv, printDocument } from "@/lib/fileActions";
import { recentMonths } from "@/lib/dates";
import { useUiStore } from "@/store/uiStore";

type PayrollTab = "all" | "sales" | "office" | "delivery";

const PAYROLL_MONTHS = recentMonths(3).map((m) => m.label);
const FEATURED_PAYROLL_CODES = [
  "#SK-042",
  "#SYL-014",
  "#SK-055",
  "#SK-003",
  "#SK-018",
  "#SK-029",
];

function formatTmt(val: number) {
  return `${val.toLocaleString("ru-RU")} TMT`;
}

export function HrPayrollKpiView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [selectedMonth, setSelectedMonth] = useState(PAYROLL_MONTHS[0]);
  const { data, isLoading, refetch } = useHrPayrollKpiQuery(selectedMonth);
  const submitMutation = useSubmitHrPayrollMutation();

  const [activeTab, setActiveTab] = useState<PayrollTab>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("hr-emp-1");

  const items = data?.items ?? [];
  const kpi = data?.kpi;
  const deptKpi = data?.departmentKpi;
  const settlement = data?.settlement;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const matched = items.filter((e) => {
      if (activeTab !== "all" && e.department !== activeTab) return false;
      if (!effectiveSearch) return true;
      return (
        e.fullName.toLowerCase().includes(effectiveSearch) ||
        e.code.toLowerCase().includes(effectiveSearch) ||
        e.roleTitle.toLowerCase().includes(effectiveSearch)
      );
    });
    if (activeTab === "all" && !effectiveSearch) {
      const rank = (code: string) => {
        const i = FEATURED_PAYROLL_CODES.indexOf(code);
        return i === -1 ? 99 : i;
      };
      return [...matched].sort((a, b) => rank(a.code) - rank(b.code));
    }
    return matched;
  }, [items, activeTab, effectiveSearch]);

  const handleSubmitToAccountant = async () => {
    try {
      const res = await submitMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Hasabaty ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi || !deptKpi || !settlement) {
    return (
      <View className="py-12">
        <LoadingState label="Aýlyk hasaplaşyk we KPI ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: PayrollTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli işgärler", count: items.length },
    {
      key: "sales",
      label: "Satyjylar",
      count: items.filter((e) => e.department === "sales").length,
    },
    {
      key: "office",
      label: "Kassa & Ofis",
      count: items.filter((e) => e.department === "office").length,
    },
    {
      key: "delivery",
      label: "Eltip beriji / Ussa",
      count: items.filter((e) => e.department === "delivery").length,
    },
  ];

  const deptBars = [
    {
      label: "Satyjylar (Senior & Orta)",
      pct: deptKpi.salesPct,
      color: "#991B1B",
    },
    {
      label: "Kassa & Ofis (Kassir, Buhgalter)",
      pct: deptKpi.officePct,
      color: "#10B981",
    },
    {
      label: "Eltip beriji & Ussa (Gurnama)",
      pct: deptKpi.deliveryPct,
      color: "#2563EB",
    },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Aýlyk & KPI hasabaty
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Aýlyk Hasaplaşyk we KPI Görkezijileri (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Işgärleriň aýlyk zähmet haky hasaplaşygy, gazanylan bonuslar,
            awanslar we KPI görkezijileriniň jemlemesi.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button requires="hr.payroll-kpi:export"
            label="Hasabaty ýükle (Excel/PDF)"
            variant="secondary"
            size="sm"
            icon={<Download size={15} color="#475569" />}
            onPress={() => exportCsv("aylyk-kpi", ["Kod","Ady","Wezipe","Aýlyk (TMT)","KPI %","Bonus (TMT)","Awans (TMT)","Elde (TMT)"], filteredItems.map((r) => [r.code, r.fullName, r.roleTitle, r.baseSalaryTmt, r.kpiPct, r.bonusTmt, r.advanceTmt, r.baseSalaryTmt + r.bonusTmt - r.advanceTmt]))}
          />
          <Button requires="hr.payroll-kpi:edit"
            label="Aýlyk & KPI hasabatyny tassyklamaga iber"
            size="sm"
            icon={<Check size={15} color="#FFFFFF" />}
            onPress={handleSubmitToAccountant}
            loading={submitMutation.isPending}
          />
        </View>
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Wallet size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aýlyk zähmet haky (Jemi)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {formatTmt(kpi.totalBaseSalaryTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {selectedMonth} • {kpi.employeeCount} işgär
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Award size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi bonuslar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {formatTmt(kpi.totalBonusTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            KPI we gurnama bonuslary
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ortaça KPI
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.avgKpiPct}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky umumy görkeziji
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Kadr dolanyşygy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.turnoverPct}% (Durnukly)
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aý işden çykan ýok
          </Text>
        </Card>
      </View>

      {/* Main Split: 66% / 34% */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Table */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 66 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Işgärleriň Aýlyk we KPI Sanawy ({data.monthLabel})
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3"
          >
            <View className="flex-row items-center gap-3 lg:gap-4">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    className={`pb-2.5 border-b-2 ${
                      isActive ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-[14px] ${
                        isActive
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3">
            <View className="flex-1 min-w-[200px] flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Işgär ady ýa-da ID boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 text-[14px] text-slate-ink"
              />
            </View>
            <Pressable
              onPress={() =>
                setSelectedMonth((prev) => {
                  const idx = PAYROLL_MONTHS.indexOf(prev);
                  return PAYROLL_MONTHS[(idx + 1) % PAYROLL_MONTHS.length];
                })
              }
              className="flex-row items-center gap-2 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white active:bg-slate-50"
            >
              <Calendar size={14} color="#64748B" />
              <Text className="text-[12.5px] font-medium text-slate-700">
                {data.monthLabel}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 720, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.4] text-[12px] font-semibold text-slate-600">
                  Işgär / ID
                </Text>
                <Text className="flex-[1.0] text-[12px] font-semibold text-slate-600">
                  Wezipe
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Esasy aýlyk
                </Text>
                <Text className="w-[62px] text-[12px] font-semibold text-slate-600">
                  KPI %
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Bonus
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Awans
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600 text-right">
                  Jemi tölener
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Maglumat tapylmady" />
                </View>
              ) : (
                filteredItems.map((emp) => {
                  const netPay =
                    emp.baseSalaryTmt + emp.bonusTmt - emp.advanceTmt;
                  const isSelected = emp.id === selectedId;
                  return (
                    <Pressable
                      key={emp.id}
                      onPress={() => setSelectedId(emp.id)}
                      className={`crm-row flex-row items-center px-3 py-3 border-b border-slate-100 ${
                        isSelected
                          ? "bg-[#FEF2F2]/75 border-l-4 border-l-brand"
                          : "bg-transparent active:bg-slate-50"
                      }`}
                    >
                      <View className="flex-[1.4] flex-row items-center gap-2.5 pr-2">
                        <Avatar name={emp.fullName} size="sm" />
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {emp.fullName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted">
                            {emp.code}
                          </Text>
                        </View>
                      </View>
                      <Text
                        className="flex-[1.0] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {emp.roleTitle}
                      </Text>
                      <Text className="w-[95px] text-[12.5px] font-medium text-slate-700">
                        {formatTmt(emp.baseSalaryTmt)}
                      </Text>
                      <Text className="w-[62px] text-[12.5px] font-semibold text-slate-700">
                        {emp.kpiPct}%
                      </Text>
                      <Text className="w-[95px] text-[12.5px] font-medium text-slate-700">
                        {emp.bonusTmt > 0
                          ? `+${formatTmt(emp.bonusTmt)}`
                          : "0 TMT"}
                      </Text>
                      <Text className="w-[95px] text-[12.5px] text-slate-600">
                        {emp.advanceTmt > 0
                          ? `-${formatTmt(emp.advanceTmt)}`
                          : "0 TMT"}
                      </Text>
                      <Text className="w-[100px] text-[14px] font-bold text-slate-ink text-right">
                        {formatTmt(netPay)}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 34 } : undefined}>
          {/* Department KPI Bars */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Bölümler boýunça KPI jemleri
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
              Bölümleriň ortaça görkezijileri
            </Text>

            <View className="gap-4 mb-5">
              {deptBars.map((bar) => (
                <View key={bar.label} className="gap-1.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[14px] font-medium text-slate-700">
                      {bar.label}
                    </Text>
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {bar.pct.toFixed(1)}%
                    </Text>
                  </View>
                  <View className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <View
                      style={{
                        width: `${Math.min(100, bar.pct)}%`,
                        backgroundColor: bar.color,
                      }}
                      className="h-full rounded-full"
                    />
                  </View>
                </View>
              ))}
            </View>

            <Button requires="hr.payroll-kpi:export"
              label="Bölüm hasabatyny gör (PDF)"
              variant="secondary"
              icon={<FileText size={15} color="#475569" />}
              onPress={() => printDocument(`Bölümler boýunça KPI, ${selectedMonth}`, [{ facts: [["Satuw %", deptKpi.salesPct], ["Ofis %", deptKpi.officePct], ["Eltip beriş %", deptKpi.deliveryPct]] }])}
              fullWidth
            />
          </Card>

          {/* Settlement Status & Quick Actions */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Hasaplaşyk Statusy & Çalt Amallar
            </Text>

            <View className="gap-2.5 mb-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  Gatnaşyk tabeli:
                </Text>
                <Text className="text-[14px] font-semibold text-[#15803D]">
                  Tassyklanyldy ✓
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  KPI hasaplamalary:
                </Text>
                <Text className="text-[14px] font-semibold text-[#15803D]">
                  Doly ✓
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">Awanslar:</Text>
                <Text className="text-[14px] font-semibold text-[#15803D]">
                  Hasaba alyndy ✓
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] text-slate-muted">
                  Tassyklama statusy:
                </Text>
                <View
                  className={`px-2.5 py-0.5 rounded-[6px] ${
                    settlement.approvalStatus === "Garaşylýar"
                      ? "bg-[#FEF3C7]"
                      : "bg-[#DCFCE7]"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      settlement.approvalStatus === "Garaşylýar"
                        ? "text-[#B45309]"
                        : "text-[#15803D]"
                    }`}
                  >
                    {settlement.approvalStatus}
                  </Text>
                </View>
              </View>
            </View>

            <View className="gap-2.5">
              <Button requires="hr.payroll-kpi:edit"
                label="Aýlyk hasabatyny Buhgaltere ugrat"
                onPress={handleSubmitToAccountant}
                loading={submitMutation.isPending}
                fullWidth
              />
              <Button requires="hr.payroll-kpi:export"
                label="Hasabat listini çap et"
                variant="secondary"
                icon={<FileText size={15} color="#475569" />}
                onPress={() => printDocument(`Aýlyk hasabat, ${selectedMonth}`, [{ table: { headers: ["Kod","Ady","Wezipe","Aýlyk (TMT)","KPI %","Bonus (TMT)","Awans (TMT)","Elde (TMT)"], rows: filteredItems.map((r) => [r.code, r.fullName, r.roleTitle, r.baseSalaryTmt, r.kpiPct, r.bonusTmt, r.advanceTmt, r.baseSalaryTmt + r.bonusTmt - r.advanceTmt]) } }])}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
