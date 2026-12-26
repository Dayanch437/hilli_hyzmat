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
import {
  useApproveBossBonusMutation,
  useBossBonusesQuery,
  useGrantBossBonusMutation,
} from "@/hooks/useBossQueries";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { recentMonths } from "@/lib/dates";
import { apiErrorText, exportCsv, parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

type DeptFilter = "all" | "Satyjy" | "Kassir" | "Eltip beriji";

const PERIODS = recentMonths(3);

export function BossBonusesView() {
  const showToast = useUiStore((s) => s.showToast);

  const [periodKey, setPeriodKey] = useState(PERIODS[0].key);
  const period = PERIODS.find((p) => p.key === periodKey)?.label ?? periodKey;
  const { data, isLoading, refetch } = useBossBonusesQuery(periodKey);
  const grantMutation = useGrantBossBonusMutation();
  const approveMutation = useApproveBossBonusMutation();
  const [deptFilter, setDeptFilter] = useState<DeptFilter>("all");
  const [searchText, setSearchText] = useState("");

  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [bonusAmount, setBonusAmount] = useState("");
  const [reason, setReason] = useState("");
  const [openMenu, setOpenMenu] = useState<"period" | "emp" | "reason" | null>(
    null
  );

  if (isLoading) return <LoadingState label="Bonuslar ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;

  const rows = data.rows;
  const totalBonusTmt = rows.reduce((sum, r) => sum + r.bonusTmt, 0);
  const topBonusRow = [...rows].sort((a, b) => b.bonusTmt - a.bonusTmt)[0];

  const filteredRows = rows.filter((row) => {
    if (deptFilter !== "all" && row.role !== deptFilter) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.role.toLowerCase().includes(q)
    );
  });

  const selectedEmployee = rows.find((r) => r.id === selectedEmpId);

  const handleApprove = async (rowId: string) => {
    try {
      const res = await approveMutation.mutateAsync({ rowId, period: periodKey });
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Bonusy tassyklap bolmady"), "error");
    }
  };

  const handleGrantBonus = async () => {
    if (!selectedEmployee) {
      showToast("Işgäri saýlaň", "error");
      return;
    }
    const parsed = parseAmount(bonusAmount);
    if (parsed === null) {
      showToast("Dogry bonus mukdaryny giriziň", "error");
      return;
    }
    if (!reason) {
      showToast("Bonusyň sebäbini saýlaň", "error");
      return;
    }

    try {
      await grantMutation.mutateAsync({
        period: periodKey,
        rowId: selectedEmployee.id,
        amountTmt: parsed,
        reason,
      });
      setBonusAmount("");
      showToast(
        `${selectedEmployee.name}: +${formatTmt(parsed)} bonus goşuldy`,
        "success"
      );
    } catch (err) {
      showToast(apiErrorText(err, "Bonus goşup bolmady"), "error");
    }
  };

  const deptFilters: { key: DeptFilter; label: string }[] = [
    { key: "all", label: "Ähli işgärler" },
    { key: "Satyjy", label: "Satyjylar" },
    { key: "Kassir", label: "Kassirler" },
    { key: "Eltip beriji", label: "Eltip berijiler" },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Bonuslar</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Işgärleriň Bonuslary & Sylaglar
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Işgär Bonuslary we Sylaglar
        </Text>
        <Text className="text-[14px] text-slate-muted mt-1">
          Işgärleriň aýlyk satuw, tabşyryk we gatnaşyk görkezijilerine görä hasaplanýan bonuslary we goşmaça sylaglary.
        </Text>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi berlen bonuslar
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(totalBonusTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aý hasaplanan jemi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Iň ýokary bonus
            </Text>
            <Award size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {formatTmt(topBonusRow?.bonusTmt ?? 0)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {topBonusRow ? `${topBonusRow.name} (${topBonusRow.role})` : "Bonus ýok"}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              KPI meýilnamasy
            </Text>
            <Target size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {data.planPercent}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dükanyň umumy ýerine ýetirişi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Bonus alan işgärler
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {rows.filter((r) => r.bonusTmt > 0).length} / {rows.length}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aý bonus hasaplanan
          </Text>
        </Card>
      </View>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[68]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3.5">
            Işgärleriň aýlyk bonus hasabaty ({period})
          </Text>

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3.5 relative z-20">
            <View className="relative">
              <Pressable
                onPress={() =>
                  setOpenMenu((m) => (m === "period" ? null : "period"))
                }
                accessibilityRole="button"
                className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-white"
              >
                <Calendar size={14} color="#64748B" />
                <Text className="text-[12px] font-medium text-slate-ink">
                  {period}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {openMenu === "period" && (
                <View className="absolute left-0 top-[44px] w-[150px] bg-white border border-slate-border rounded-[10px] overflow-hidden shadow-sm z-30">
                  {PERIODS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        setPeriodKey(opt.key);
                        setOpenMenu(null);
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

            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 flex-1 min-w-[180px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Işgär boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>

            <Pressable
              onPress={handleGrantBonus}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 border border-brand/40 bg-white active:bg-brand-light rounded-[10px] px-3.5 h-11 lg:h-9"
            >
              <Plus size={14} color="#991B1B" />
              <Text className="text-[12px] font-semibold text-brand">
                Bonus goş (Sylag)
              </Text>
            </Pressable>
          </View>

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
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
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
                        disabled={
                          row.status !== "Garaşylýan" || approveMutation.isPending
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${row.name} bonusyny tassykla`}
                        onPress={() => handleApprove(row.id)}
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

        <Card className="w-full lg:flex-[32] gap-4">
          <Text className="text-[16px] font-semibold text-slate-ink">
            Bonus Düzgünleri & Tiz Sylag
          </Text>

          <View className="gap-1.5">
            <Text className="text-[14px] font-semibold text-slate-ink mb-1">
              Bonus düzgünleri (Aýlyk)
            </Text>
            {data.rules.map((rule) => (
              <Text
                key={rule}
                className="text-[12px] text-slate-600 leading-5"
              >
                • {rule}
              </Text>
            ))}
          </View>

          <View className="gap-3 pt-3 border-t border-slate-100">
            <Text className="text-[14px] font-semibold text-slate-ink">
              + Tiz sylag / Bonus goşmak
            </Text>

            <View>
              <Text className="text-[11px] font-medium text-slate-muted mb-1">
                Işgäri saýlaň
              </Text>
              <Pressable
                onPress={() => setOpenMenu((m) => (m === "emp" ? null : "emp"))}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 bg-white"
              >
                <Text className="text-[12px] font-medium text-slate-ink">
                  {selectedEmployee
                    ? `${selectedEmployee.name} (${selectedEmployee.role})`
                    : "Işgäri saýlaň"}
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
                  className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[12px] font-semibold text-slate-ink bg-white outline-none"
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
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-2.5 h-11 lg:h-9 bg-white"
                >
                  <Text
                    className="text-[12px] text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {reason || "Sebäbini saýlaň"}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
              </View>
            </View>

            {openMenu === "reason" && (
              <View className="border border-slate-border rounded-[8px] bg-white overflow-hidden">
                {data.reasons.map((opt) => (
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
              loading={grantMutation.isPending}
              icon={<Plus size={15} color="#FFFFFF" />}
              size="sm"
              onPress={handleGrantBonus}
              fullWidth
            />

            <Pressable
              onPress={() =>
                exportCsv(
                  `bonuslar-${periodKey}`,
                  ["Işgär", "Wezipe", "Görkeziji", "Gatnaşyk", "Tabşyryk", "Bonus (TMT)", "Status"],
                  filteredRows.map((r) => [r.name, r.role, r.kpiText, r.attendance, r.taskPct, r.bonusTmt, r.status])
                )
              }
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-brand/40 bg-white active:bg-brand-light rounded-[8px] min-h-[44px] lg:min-h-[36px] px-3"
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
