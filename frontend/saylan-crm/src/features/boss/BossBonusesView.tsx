import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  Award,
  Calendar,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  Search,
  Target,
  Users,
  Wallet,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

type DeptFilter = "all" | "Satyjy" | "Kassir" | "Eltip beriji";

interface MonthlyBonusRow {
  id: string;
  name: string;
  role: string;
  kpiText: string;
  attendance: string;
  taskPct: string;
  bonusTmt: number;
  status: "Tassyklanan" | "Garaşylýan";
}

const INITIAL_ROWS: MonthlyBonusRow[] = [
  {
    id: "mb-1",
    name: "Merdan K.",
    role: "Satyjy",
    kpiText: "114 200 TMT (104% plan)",
    attendance: "100%",
    taskPct: "96%",
    bonusTmt: 2850,
    status: "Tassyklanan",
  },
  {
    id: "mb-2",
    name: "Aýna M.",
    role: "Kassir",
    kpiText: "74 çek uruldy (100%)",
    attendance: "100%",
    taskPct: "100%",
    bonusTmt: 1500,
    status: "Tassyklanan",
  },
  {
    id: "mb-3",
    name: "Jemal S.",
    role: "Satyjy",
    kpiText: "82 500 TMT (92% plan)",
    attendance: "100%",
    taskPct: "94%",
    bonusTmt: 1200,
    status: "Tassyklanan",
  },
  {
    id: "mb-4",
    name: "Serdar N.",
    role: "Eltip beriji",
    kpiText: "32 sargyt (88% plan)",
    attendance: "88%",
    taskPct: "85%",
    bonusTmt: 950,
    status: "Tassyklanan",
  },
  {
    id: "mb-5",
    name: "Batyr K.",
    role: "Satyjy",
    kpiText: "42 100 TMT (76% plan)",
    attendance: "84%",
    taskPct: "80%",
    bonusTmt: 600,
    status: "Garaşylýan",
  },
  {
    id: "mb-6",
    name: "Döwran P.",
    role: "Eltip beriji",
    kpiText: "28 sargyt (90% plan)",
    attendance: "96%",
    taskPct: "92%",
    bonusTmt: 850,
    status: "Tassyklanan",
  },
  {
    id: "mb-7",
    name: "Myrat B.",
    role: "Skladçy",
    kpiText: "100% sklad swerka",
    attendance: "100%",
    taskPct: "90%",
    bonusTmt: 450,
    status: "Tassyklanan",
  },
];

const PERIOD_OPTIONS = ["Dekabr 2026", "Noýabr 2026", "Oktýabr 2026"];

const REASON_OPTIONS = [
  "Ýokary satuw görkezijisi",
  "Gijikmesiz gatnaşyk (+300 TMT)",
  "Gündelik check-list 100%",
  "Müşderi razylygy >95%",
];

const BONUS_RULES = [
  "Satuw meýilnamasy >100%: +2% (Satuwdan)",
  "Gündelik check-list 100%: +200 TMT",
  "Gijikmesiz gatnaşyk: +300 TMT",
  "Müşderi razylygy >95%: +300 TMT",
];

export function BossBonusesView() {
  const showToast = useUiStore((s) => s.showToast);

  const [rows, setRows] = useState<MonthlyBonusRow[]>(INITIAL_ROWS);
  const [period, setPeriod] = useState("Dekabr 2026");
  const [deptFilter, setDeptFilter] = useState<DeptFilter>("all");
  const [searchText, setSearchText] = useState("");

  const [selectedEmpId, setSelectedEmpId] = useState("mb-1");
  const [bonusAmount, setBonusAmount] = useState("500");
  const [reason, setReason] = useState(REASON_OPTIONS[0]);
  const [openMenu, setOpenMenu] = useState<"period" | "emp" | "reason" | null>(
    null
  );

  const totalBonusTmt = rows.reduce((sum, r) => sum + r.bonusTmt, 0);
  const topBonusRow = rows.reduce(
    (best, r) => (r.bonusTmt > best.bonusTmt ? r : best),
    rows[0]
  );

  const filteredRows = rows.filter((row) => {
    if (deptFilter !== "all" && row.role !== deptFilter) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.role.toLowerCase().includes(q)
    );
  });

  const selectedEmployee =
    rows.find((r) => r.id === selectedEmpId) || rows[0];

  const handleGrantBonus = () => {
    const parsed = Number(bonusAmount.replace(/[^\d]/g, ""));
    if (!parsed || parsed <= 0) {
      showToast("Dogry bonus mukdaryny giriziň", "error");
      return;
    }

    setRows((prev) =>
      prev.map((row) =>
        row.id === selectedEmployee.id
          ? {
              ...row,
              bonusTmt: row.bonusTmt + parsed,
              status: "Tassyklanan",
            }
          : row
      )
    );
    showToast(
      `${selectedEmployee.name} üçin +${formatTmt(parsed)} bonus tassyklanyp goşuldy`,
      "success"
    );
  };

  const deptFilters: { key: DeptFilter; label: string }[] = [
    { key: "all", label: "Ähli işgärler" },
    { key: "Satyjy", label: "Satyjylar" },
    { key: "Kassir", label: "Kassirler" },
    { key: "Eltip beriji", label: "Eltip berijiler" },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Bonuslar</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Işgärleriň Bonuslary & Sylaglar
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Işgär Bonuslary we Sylaglar
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Işgärleriň aýlyk satuw, tabşyryk we gatnaşyk görkezijilerine görä hasaplanýan bonuslary we goşmaça sylaglary.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi berlen bonuslar
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(totalBonusTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aý hasaplanan jemi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Iň ýokary bonus
            </Text>
            <Award size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(topBonusRow.bonusTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {topBonusRow.name} ({topBonusRow.role})
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              KPI meýilnamasy
            </Text>
            <Target size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            92.4%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dükanyň umumy ýerine ýetirişi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Bonus alan işgärler
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {rows.filter((r) => r.bonusTmt > 0).length} / {rows.length}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aý bonus hasaplanan
          </Text>
        </Card>
      </View>

      {/* Main Content: Left Table (68%) + Right Rules & Quick Bonus (32%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Table Card */}
        <Card className="w-full lg:flex-[68]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Işgärleriň aýlyk bonus hasabaty ({period})
          </Text>

          {/* Toolbar: Period Dropdown, Search, + Bonus Button */}
          <View className="flex-row flex-wrap items-center gap-2.5 mb-3.5 relative z-20">
            <View className="relative">
              <Pressable
                onPress={() =>
                  setOpenMenu((m) => (m === "period" ? null : "period"))
                }
                accessibilityRole="button"
                className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-10 bg-white"
              >
                <Calendar size={14} color="#64748B" />
                <Text className="text-[12px] font-medium text-slate-ink">
                  {period}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {openMenu === "period" && (
                <View className="absolute left-0 top-[44px] w-[150px] bg-white border border-slate-border rounded-[10px] overflow-hidden shadow-sm z-30">
                  {PERIOD_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setPeriod(opt);
                        setOpenMenu(null);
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

            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-3 h-10 flex-1 min-w-[180px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Işgär boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            <Pressable
              onPress={handleGrantBonus}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 border border-brand/40 bg-white active:bg-brand-light rounded-[10px] px-3.5 h-10"
            >
              <Plus size={14} color="#991B1B" />
              <Text className="text-[12px] font-semibold text-brand">
                Bonus goş (Sylag)
              </Text>
            </Pressable>
          </View>

          {/* Department Filter Pills */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            {deptFilters.map((f) => {
              const active = f.key === deptFilter;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setDeptFilter(f.key)}
                  accessibilityRole="button"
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
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Bonus Table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[700px] flex-1">
              <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
                <Text className="w-[130px] text-[12px] font-semibold text-slate-600">
                  Işgär
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Wezipe
                </Text>
                <Text className="w-[175px] text-[12px] font-semibold text-slate-600">
                  Satuw / KPI meýilnamasy
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Gatnaşyk
                </Text>
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Tabşyryk %
                </Text>
                <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                  Bonus (TMT)
                </Text>
                <Text className="w-[94px] text-right text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRows.length === 0 ? (
                <EmptyState
                  title="Işgär tapylmady"
                  description="Başga bölüm ýa-da gözleg sözüni saýlaň."
                />
              ) : (
                filteredRows.map((row) => (
                  <View
                    key={row.id}
                    className="flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <View className="w-[130px] flex-row items-center gap-2 pr-2">
                      <Avatar name={row.name} size="sm" />
                      <Text
                        className="text-[12px] font-semibold text-slate-ink"
                        numberOfLines={1}
                      >
                        {row.name}
                      </Text>
                    </View>
                    <Text
                      className="w-[82px] text-[12px] text-slate-600"
                      numberOfLines={1}
                    >
                      {row.role}
                    </Text>
                    <Text
                      className="w-[175px] text-[12px] text-slate-700 pr-2"
                      numberOfLines={1}
                    >
                      {row.kpiText}
                    </Text>
                    <Text className="w-[70px] text-[12px] font-medium text-slate-700">
                      {row.attendance}
                    </Text>
                    <Text className="w-[74px] text-[12px] font-medium text-slate-700">
                      {row.taskPct}
                    </Text>
                    <Text className="w-[90px] text-[12px] font-semibold text-slate-ink">
                      {formatTmt(row.bonusTmt)}
                    </Text>
                    <View className="w-[94px] items-end">
                      <Pressable
                        onPress={() => {
                          if (row.status === "Garaşylýan") {
                            setRows((prev) =>
                              prev.map((item) =>
                                item.id === row.id
                                  ? { ...item, status: "Tassyklanan" }
                                  : item
                              )
                            );
                            showToast(
                              `${row.name} bonusu tassyklandy`,
                              "success"
                            );
                          }
                        }}
                      >
                        <Badge
                          label={row.status}
                          variant={
                            row.status === "Tassyklanan" ? "success" : "warning"
                          }
                        />
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Box: Bonus Rules & Quick Bonus Form */}
        <Card className="w-full lg:flex-[32] gap-4">
          <Text className="text-[17px] font-semibold text-slate-ink">
            Bonus Düzgünleri & Tiz Sylag
          </Text>

          {/* Bullet Rules */}
          <View className="gap-1.5">
            <Text className="text-[13px] font-semibold text-slate-ink mb-1">
              Bonus düzgünleri (Aýlyk)
            </Text>
            {BONUS_RULES.map((rule) => (
              <Text
                key={rule}
                className="text-[12px] text-slate-600 leading-5"
              >
                • {rule}
              </Text>
            ))}
          </View>

          {/* Quick Bonus Form */}
          <View className="gap-3 pt-3 border-t border-slate-100">
            <Text className="text-[13px] font-semibold text-slate-ink">
              + Tiz sylag / Bonus goşmak
            </Text>

            {/* Employee Select */}
            <View>
              <Text className="text-[11px] font-medium text-slate-muted mb-1">
                Işgäri saýlaň
              </Text>
              <Pressable
                onPress={() => setOpenMenu((m) => (m === "emp" ? null : "emp"))}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
              >
                <Text className="text-[12px] font-medium text-slate-ink">
                  {selectedEmployee.name} ({selectedEmployee.role})
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>
              {openMenu === "emp" && (
                <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                  {rows.map((r) => (
                    <Pressable
                      key={r.id}
                      onPress={() => {
                        setSelectedEmpId(r.id);
                        setOpenMenu(null);
                      }}
                      className={`px-3 py-2 border-b border-slate-100 ${
                        r.id === selectedEmpId ? "bg-brand-light" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          r.id === selectedEmpId
                            ? "font-semibold text-brand"
                            : "text-slate-ink"
                        }`}
                      >
                        {r.name} ({r.role})
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Amount + Reason Row */}
            <View className="flex-row gap-2.5">
              <View className="w-[115px]">
                <Text className="text-[11px] font-medium text-slate-muted mb-1">
                  Bonus mukdary (TMT)
                </Text>
                <TextInput
                  value={bonusAmount}
                  onChangeText={setBonusAmount}
                  keyboardType="numeric"
                  placeholder="500"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-border rounded-[8px] px-3 h-10 text-[12px] font-semibold text-slate-ink bg-white outline-none"
                />
              </View>

              <View className="flex-1">
                <Text className="text-[11px] font-medium text-slate-muted mb-1">
                  Sebäbi
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenMenu((m) => (m === "reason" ? null : "reason"))
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-2.5 h-10 bg-white"
                >
                  <Text
                    className="text-[12px] text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {reason}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
              </View>
            </View>

            {openMenu === "reason" && (
              <View className="border border-slate-border rounded-[8px] bg-white overflow-hidden">
                {REASON_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setReason(opt);
                      setOpenMenu(null);
                    }}
                    className={`px-3 py-2 border-b border-slate-100 ${
                      opt === reason ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        opt === reason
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

            <Button
              label="Bonusy tassyklap goş"
              icon={<Plus size={15} color="#FFFFFF" />}
              size="sm"
              onPress={handleGrantBonus}
              fullWidth
            />

            <Pressable
              onPress={() =>
                showToast(
                  `${period} bonus hasabaty Excel (.xlsx) ýüklendi`,
                  "success"
                )
              }
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-brand/40 bg-white active:bg-brand-light rounded-[8px] min-h-[40px] px-3"
            >
              <FileSpreadsheet size={14} color="#991B1B" />
              <Text className="text-[12px] font-semibold text-brand">
                Bonus hasabaty Excel ýükle
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </View>
  );
}
