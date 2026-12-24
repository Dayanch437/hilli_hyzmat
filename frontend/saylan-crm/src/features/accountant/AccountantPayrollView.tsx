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
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Users,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantPayrollQuery,
  useApproveAccountantPayrollMutation,
  useCreatePayrollAdvanceMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { AccountantPayrollEmployee } from "@/types/crm";

type PayrollTabKey = "all" | "sellers" | "delivery" | "office" | "pending";
type PayrollPillFilter = "salary" | "bonus" | "advance" | null;

export function AccountantPayrollView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading } = useAccountantPayrollQuery();
  const approveMutation = useApproveAccountantPayrollMutation();
  const advanceMutation = useCreatePayrollAdvanceMutation();

  const [activeTab, setActiveTab] = useState<PayrollTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [pillFilter, setPillFilter] = useState<PayrollPillFilter>(null);

  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("pay-merdan");
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [advanceReason, setAdvanceReason] = useState("");

  const employees: AccountantPayrollEmployee[] = data?.employees ?? [];
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (activeTab === "sellers" && emp.department !== "Satyjylar")
        return false;
      if (activeTab === "delivery" && emp.department !== "Eltip beriji / Ussa")
        return false;
      if (activeTab === "office" && emp.department !== "Kassa & Ofis")
        return false;
      if (activeTab === "pending" && emp.status !== "Garaşylýar") return false;

      if (pillFilter === "bonus" && emp.bonusTmt <= 0) return false;
      if (pillFilter === "advance" && emp.advanceTmt <= 0) return false;

      if (!effectiveQuery) return true;
      return (
        emp.fullName.toLowerCase().includes(effectiveQuery) ||
        emp.position.toLowerCase().includes(effectiveQuery) ||
        emp.employeeCode.toLowerCase().includes(effectiveQuery) ||
        emp.department.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [employees, activeTab, pillFilter, effectiveQuery]);

  const handleExportTable = () => {
    showToast(
      `Aýlyk we bonus hasabaty (${filteredEmployees.length} işgär) Excel/PDF görnüşinde eksport edildi`,
      "success"
    );
  };

  const handleApprovePayroll = async () => {
    try {
      const res = await approveMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Aýlyk we bonus tölegini tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitAdvance = async () => {
    const amountNum = Number(advanceAmount.replace(/[^\d.]/g, ""));
    if (!amountNum || amountNum <= 0) {
      showToast("Dogry awans möçberini (TMT) giriziň", "error");
      return;
    }
    try {
      const res = await advanceMutation.mutateAsync({
        employeeId: selectedEmployeeId,
        amountTmt: amountNum,
        reason: advanceReason.trim() || "Aý ortasy awans",
      });
      setAdvanceAmount("");
      setAdvanceReason("");
      setAdvanceModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Awans goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleWhatsAppReport = () => {
    showToast(
      "Dekabr aýynyň aýlyk we bonus hasabaty WhatsApp arkaly Başlyga ugradyldy",
      "success"
    );
  };

  const handleDownloadRulesPdf = () => {
    showToast(
      "KPI & Bonus düzgünnamasy (PDF) üstünlikli ýüklendi",
      "info"
    );
  };

  if (isLoading && !data) {
    return <LoadingState label="Aýlyk we bonus hasaplaşygy ýüklenýär..." />;
  }

  const kpi = data?.kpi ?? {
    total_salary_tmt: 45000,
    employees_count: 10,
    total_bonus_tmt: 8400,
    total_advance_tmt: 12500,
    net_remaining_tmt: 40900,
  };

  const tabCounts = data?.tab_counts ?? {
    all: 10,
    sellers: 3,
    delivery: 3,
    office: 4,
    pending: 10,
  };

  const rules = data?.rules ?? [
    "Awans limiti: Aýyň 15-ne çenli maks. 30%",
    "Satyjy bonus derejesi: 2.5% – 3.5% (Satuw planyna görä)",
    "Eltip beriji bonus: her gurnalan mebel üçin +50 TMT",
    "Kassa bonus: Z-atçot we Tiger swerka takyklygy üçin",
  ];

  const tabs: { key: PayrollTabKey; label: string }[] = [
    { key: "all", label: `Ähli işgärler (${tabCounts.all})` },
    { key: "sellers", label: `Satyjylar (${tabCounts.sellers})` },
    { key: "delivery", label: `Eltip beriji / Ussa (${tabCounts.delivery})` },
    { key: "office", label: `Kassa & Ofis (${tabCounts.office})` },
    { key: "pending", label: `Garaşylýan tölegler (${tabCounts.pending})` },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Aýlyk &amp; Bonuslar
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Işgär Aýlyklary we Bonus Hasaplaşygy
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Kompaniýanyň işgärleriniň aýlyk zähmet haky, gazanylan şahsy
          bonuslary, awanslar, kesilmeler we töleg hasabatlary.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Aýlyk zähmet haky (Jemi)
            </Text>
            <Users size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.total_salary_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Dekabr aýy • {kpi.employees_count} işgär
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Jemi bonuslar (Şu aý)
            </Text>
            <Award size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.total_bonus_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Satyjylar, kassa, eltip berijiler
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Awanslar &amp; Tölenen
            </Text>
            <Wallet size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.total_advance_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Aý ortasy berlen awanslar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Tölener ýaly galyndy
            </Text>
            <CreditCard size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.net_remaining_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Net hasaplaşyk (Aý ahyry)
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns — Left 66% / Right 34% */}
      <View
        className="gap-5"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        {/* Left Column (66%) */}
        <Card
          className="w-full"
          style={isWide ? { flex: 2, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Işgärleriň Aýlyk we Bonus Hasabat Sanawy (Dekabr)
          </Text>

          {/* Underline Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3 border-b border-slate-200"
            contentContainerStyle={{ gap: 20 }}
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  className={`pb-2.5 border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-500"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Search + Filter Pills + Export */}
          <View className="flex-row flex-wrap items-center gap-2 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-9 flex-1 min-w-[185px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Işgär ady, wezipe ýa-da ID boýunça g..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            {(
              [
                { key: "salary", label: "Esasy aýlyk" },
                { key: "bonus", label: "Bonuslar" },
                { key: "advance", label: "Awanslar" },
              ] as { key: Exclude<PayrollPillFilter, null>; label: string }[]
            ).map((opt) => {
              const selected = pillFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() =>
                    setPillFilter((prev) =>
                      prev === opt.key ? null : opt.key
                    )
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`px-3 h-9 rounded-[10px] border items-center justify-center ${
                    selected
                      ? "bg-[#FEF2F2] border-[#991B1B]"
                      : "bg-white border-slate-200 active:bg-slate-50"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] font-medium ${
                      selected ? "text-[#991B1B]" : "text-slate-700"
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={handleExportTable}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 px-3 h-9 rounded-[10px] bg-white border border-slate-200 active:bg-slate-50"
            >
              <Download size={14} color="#334155" />
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Eksport (Excel/PDF)
              </Text>
            </Pressable>
          </View>

          {/* Payroll Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[740px] border border-slate-200 rounded-[10px] overflow-hidden">
              {/* Header */}
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="flex-[1.55] text-[12px] font-semibold text-slate-600 pr-2">
                  Işgär / Wezipesi
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600 pr-2">
                  ID
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Esasy aýlyk
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Bonus
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600 pr-2">
                  Awans / Kesilme
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600 pr-2">
                  Jemi tölener
                </Text>
                <Text className="w-[94px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {/* Rows */}
              {filteredEmployees.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Işgär tapylmady"
                    description="Saýlanan bölüm ýa-da gözleg boýunça hiç hili işgär ýazgysy ýok."
                  />
                </View>
              ) : (
                filteredEmployees.map((emp, idx) => {
                  const isPaid = emp.status === "Tölenen";
                  return (
                    <View
                      key={emp.id}
                      className={`flex-row items-center px-3.5 py-3 bg-white ${
                        idx < filteredEmployees.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="flex-[1.55] pr-2">
                        <Text className="text-[13px] font-semibold text-slate-ink leading-snug">
                          {emp.fullName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-500 mt-0.5">
                          {emp.position}
                        </Text>
                      </View>

                      <View className="w-[104px] pr-2">
                        <Text className="text-[12px] text-slate-600">
                          {emp.employeeCode}
                        </Text>
                      </View>

                      <View className="w-[96px] pr-2">
                        <Text className="text-[12.5px] font-medium text-slate-800">
                          {formatTmt(emp.baseSalaryTmt)}
                        </Text>
                      </View>

                      <View className="w-[96px] pr-2">
                        <Text
                          className={`text-[12.5px] font-semibold ${
                            emp.bonusTmt > 0
                              ? "text-[#059669]"
                              : "text-slate-500"
                          }`}
                        >
                          {emp.bonusTmt > 0
                            ? `+${formatTmt(emp.bonusTmt)}`
                            : "0 TMT"}
                        </Text>
                      </View>

                      <View className="w-[100px] pr-2">
                        <Text
                          className={`text-[12.5px] font-semibold ${
                            emp.advanceTmt > 0
                              ? "text-[#B91C1C]"
                              : "text-slate-500"
                          }`}
                        >
                          {emp.advanceTmt > 0
                            ? `-${formatTmt(emp.advanceTmt)}`
                            : "0 TMT"}
                        </Text>
                      </View>

                      <View className="w-[100px] pr-2">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {formatTmt(emp.netPayTmt)}
                        </Text>
                      </View>

                      <View className="w-[94px]">
                        <View
                          className={`self-start flex-row items-center gap-1 px-2.5 py-1 rounded-full ${
                            isPaid ? "bg-[#ECFDF5]" : "bg-[#FFFBEB]"
                          }`}
                        >
                          {isPaid ? (
                            <Check size={11} color="#047857" strokeWidth={2.5} />
                          ) : null}
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              isPaid ? "text-[#047857]" : "text-[#B45309]"
                            }`}
                          >
                            {emp.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Column (34% — 2 Stacked Cards) */}
        <View
          className="w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 315 } : undefined}
        >
          {/* Card 1: Zähmet haky we Bonus Tassyklama (Dekabr) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Zähmet haky we Bonus Tassyklama (Dekabr)
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Aýlyk we Bonus tölegini tassyklamak
            </Text>

            <View className="gap-2.5 mt-3.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-[13px] text-slate-600">
                  Jemi işgär sany
                </Text>
                <Text className="text-[13px] font-bold text-slate-ink">
                  {kpi.employees_count} adam
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[13px] text-slate-600">
                  Jemi tarif aýlyk
                </Text>
                <Text className="text-[13px] font-bold text-slate-ink">
                  {formatTmt(kpi.total_salary_tmt)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[13px] text-slate-600">
                  Jemi tassyklanan bonuslar
                </Text>
                <Text className="text-[13px] font-bold text-slate-ink">
                  {formatTmt(kpi.total_bonus_tmt)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="text-[13px] text-slate-600">
                  Berlen awanslar / kesilmeler
                </Text>
                <Text className="text-[13px] font-bold text-slate-ink">
                  -{formatTmt(kpi.total_advance_tmt)}
                </Text>
              </View>
            </View>

            <View className="border-t border-slate-200 mt-3.5 pt-3 flex-row items-center justify-between">
              <Text className="text-[14px] font-bold text-slate-ink">
                Jemi tölener ýaly (Net)
              </Text>
              <Text className="text-[15px] font-bold text-slate-ink">
                {formatTmt(kpi.net_remaining_tmt)}
              </Text>
            </View>

            <View className="gap-2.5 mt-4">
              <Button
                label={
                  data?.approved
                    ? "Aýlyk & Bonus tölegi tassyklanan"
                    : "Aýlyk & Bonus tölegini tassykla"
                }
                variant="primary"
                size="md"
                fullWidth
                loading={approveMutation.isPending}
                onPress={handleApprovePayroll}
                icon={<CheckCircle2 size={16} color="#FFFFFF" />}
              />

              <Button
                label="Awans / Gyssagly töleg goşmak"
                variant="secondary"
                size="md"
                fullWidth
                onPress={() => setAdvanceModalOpen(true)}
                icon={<Plus size={15} color="#1E293B" />}
              />

              <Pressable
                onPress={handleWhatsAppReport}
                accessibilityRole="button"
                className="flex-row items-center justify-center gap-2 bg-[#16A34A] active:bg-[#15803D] rounded-[12px] min-h-[42px] px-4"
              >
                <MessageCircle size={16} color="#FFFFFF" />
                <Text className="text-[13px] font-semibold text-white">
                  WhatsApp arkaly hasabat ugrat
                </Text>
              </Pressable>
            </View>
          </Card>

          {/* Card 2: Awans we Bonus bermek düzgünleri */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink mb-2.5">
              Awans we Bonus bermek düzgünleri
            </Text>

            <View className="gap-2">
              {rules.map((rule, i) => (
                <View key={i} className="flex-row items-start gap-2">
                  <Text className="text-[13px] text-slate-400">•</Text>
                  <Text className="text-[12.5px] text-slate-700 flex-1 leading-snug">
                    {rule}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-4">
              <Button
                label="KPI & Bonus düzgünnamasy (PDF)"
                variant="secondary"
                size="sm"
                fullWidth
                onPress={handleDownloadRulesPdf}
                icon={<FileText size={15} color="#1E293B" />}
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: + Awans / Gyssagly töleg goşmak */}
      <ModalSheet
        visible={advanceModalOpen}
        onClose={() => setAdvanceModalOpen(false)}
        title="Awans / Gyssagly töleg goşmak"
        subtitle="Işgäri saýlaň we berilýän awans möçberini giriziň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Işgär
            </Text>
            <ScrollView
              style={{ maxHeight: 160 }}
              className="border border-slate-200 rounded-[10px] bg-white"
            >
              {employees.map((emp) => {
                const selected = selectedEmployeeId === emp.id;
                return (
                  <Pressable
                    key={emp.id}
                    onPress={() => setSelectedEmployeeId(emp.id)}
                    className={`px-3 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                      selected ? "bg-[#FEF2F2]" : "bg-white"
                    }`}
                  >
                    <View>
                      <Text
                        className={`text-[13px] ${
                          selected
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-ink"
                        }`}
                      >
                        {emp.fullName}
                      </Text>
                      <Text className="text-[11px] text-slate-500">
                        {emp.position} • {emp.employeeCode}
                      </Text>
                    </View>
                    <Text className="text-[12px] font-semibold text-slate-600">
                      Net: {formatTmt(emp.netPayTmt)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Awans möçberi (TMT)
            </Text>
            <TextInput
              value={advanceAmount}
              onChangeText={setAdvanceAmount}
              keyboardType="numeric"
              placeholder="Mysal: 1000"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Bellik / Sebäbi
            </Text>
            <TextInput
              value={advanceReason}
              onChangeText={setAdvanceReason}
              placeholder="Aý ortasy awans tölegi"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row gap-2.5 pt-1">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                fullWidth
                onPress={() => setAdvanceModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Awans goş"
                variant="primary"
                fullWidth
                loading={advanceMutation.isPending}
                onPress={handleSubmitAdvance}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
