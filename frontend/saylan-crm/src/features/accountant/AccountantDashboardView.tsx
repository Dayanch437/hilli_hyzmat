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
  Check,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  Plus,
  Search,
  Send,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantDashboardQuery,
  useAccountantTransactionsQuery,
  useCreateAccountantTransactionMutation,
  useExportAccountantTigerReportMutation,
  useSendAccountantReportMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  AccountantAccountKey,
  AccountantTransaction,
  AccountantTransactionCategory,
} from "@/types/crm";

type LedgerTabKey = "all" | "income" | "expense" | "payroll" | "pending";

const ACCOUNT_OPTIONS: {
  key: AccountantAccountKey;
  pillLabel: string;
  fullLabel: string;
}[] = [
  { key: "nagt", pillLabel: "Nagt Kassa", fullLabel: "Esasy Kassa (Nagt)" },
  { key: "halkbank", pillLabel: "Halkbank", fullLabel: "Halkbank (Bank)" },
  { key: "senagat", pillLabel: "Senagat Bank", fullLabel: "Senagat (Karta)" },
  { key: "ulag", pillLabel: "Kassa (Ulag)", fullLabel: "Kassa (Ulag)" },
];

function formatSignedTmt(amount: number): string {
  const prefix = amount >= 0 ? "+" : "-";
  return `${prefix}${formatTmt(Math.abs(amount))}`;
}

export function AccountantDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data: dashboard, isLoading: dashboardLoading } =
    useAccountantDashboardQuery();
  const { data: transactions, isLoading: txLoading } =
    useAccountantTransactionsQuery();

  const createTxMutation = useCreateAccountantTransactionMutation();
  const exportTigerMutation = useExportAccountantTigerReportMutation();
  const sendReportMutation = useSendAccountantReportMutation();

  const [activeTab, setActiveTab] = useState<LedgerTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [accountFilter, setAccountFilter] =
    useState<AccountantAccountKey | null>(null);

  const [newTxModalOpen, setNewTxModalOpen] = useState(false);
  const [txCategory, setTxCategory] =
    useState<AccountantTransactionCategory>("expense");
  const [txAccountKey, setTxAccountKey] =
    useState<AccountantAccountKey>("nagt");
  const [txDescription, setTxDescription] = useState("");
  const [txCounterparty, setTxCounterparty] = useState("");
  const [txAmount, setTxAmount] = useState("");

  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredTransactions = useMemo(() => {
    const list: AccountantTransaction[] = transactions ?? [];
    return list.filter((item) => {
      if (activeTab !== "all" && item.category !== activeTab) {
        return false;
      }
      if (accountFilter && item.accountKey !== accountFilter) {
        return false;
      }
      if (!effectiveQuery) return true;
      return (
        item.code.toLowerCase().includes(effectiveQuery) ||
        item.description.toLowerCase().includes(effectiveQuery) ||
        item.counterparty.toLowerCase().includes(effectiveQuery) ||
        item.accountLabel.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [transactions, activeTab, accountFilter, effectiveQuery]);

  const handleToggleAccountFilter = (key: AccountantAccountKey) => {
    setAccountFilter((prev) => (prev === key ? null : key));
  };

  const handleExportTable = () => {
    showToast(
      `Maliýe amallary (${filteredTransactions.length} ýazgy) Excel/PDF görnüşinde eksport edildi`,
      "success"
    );
  };

  const handleExportTigerPdf = async () => {
    try {
      const res = await exportTigerMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger swerka atçody taýýarlanmady", "error");
    }
  };

  const handleSendReportToBoss = async () => {
    try {
      const res = await sendReportMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Maliýe hasabaty ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateTransaction = async () => {
    const parsed = Number(txAmount.replace(/\s+/g, ""));
    if (!txDescription.trim() || !parsed || parsed <= 0) {
      showToast("Düşündiriş we dogry möçber (TMT) giriziň", "error");
      return;
    }
    const signedAmount = txCategory === "income" ? parsed : -parsed;
    const accObj =
      ACCOUNT_OPTIONS.find((a) => a.key === txAccountKey) ?? ACCOUNT_OPTIONS[0];
    try {
      await createTxMutation.mutateAsync({
        description: txDescription.trim(),
        counterparty: txCounterparty.trim() || "Içerki hasap",
        accountKey: accObj.key,
        accountLabel: accObj.fullLabel,
        amountTmt: signedAmount,
        category: txCategory,
      });
      setTxDescription("");
      setTxCounterparty("");
      setTxAmount("");
      setNewTxModalOpen(false);
      showToast(
        `Täze amal hasaba alyndy (${formatSignedTmt(signedAmount)})`,
        "success"
      );
    } catch {
      showToast("Amaly hasaba almakda näsazlyk ýüze çykdy", "error");
    }
  };

  if ((dashboardLoading || txLoading) && !dashboard) {
    return <LoadingState label="Buhgalter paneli ýüklenýär..." />;
  }

  const kpi = dashboard?.kpi ?? {
    monthly_revenue_tmt: 285400,
    monthly_orders_count: 112,
    monthly_growth_pct: "+14.2%",
    total_expenses_tmt: 142800,
    expenses_subtitle: "Material, aýlyk, arenda, ulag",
    net_profit_tmt: 142600,
    plan_completion_pct: 118,
    tiger_sync_status: "100% Gabat gelýär",
    tiger_diff_tmt: 0,
    tiger_badge_count: 0,
  };

  const tabCounts = dashboard?.tab_counts ?? {
    all: 42,
    income: 24,
    expense: 12,
    payroll: 6,
    pending: 3,
  };

  const balances = dashboard?.balances ?? [
    {
      id: "bal-nagt",
      label: "Esasy Kassa (Salon nagt)",
      amountTmt: 42350,
      accountKey: "nagt" as const,
    },
    {
      id: "bal-halkbank",
      label: "Halkbank (Bank hasaby)",
      amountTmt: 128450,
      accountKey: "halkbank" as const,
    },
    {
      id: "bal-senagat",
      label: "Senagat Bank (Karta)",
      amountTmt: 64200,
      accountKey: "senagat" as const,
    },
    {
      id: "bal-ulag",
      label: "Ätiýaçlyk / Ulag kassa",
      amountTmt: 18500,
      accountKey: "ulag" as const,
    },
  ];

  const totalBalance = dashboard?.total_balance_tmt ?? 253500;

  const tigerAudit = dashboard?.tiger_audit ?? {
    online: true,
    status_label: "Online (Aktiw)",
    crm_total_tmt: 285400,
    tiger_total_tmt: 285400,
    match_label: "100% Gabat gelýär (Tapawut ýok)",
  };

  const pendingPayments = dashboard?.pending_payments ?? [
    { id: "pend-salary", label: "Işgär aýlyklary (10 adam):", amountTmt: 45000 },
    { id: "pend-bonus", label: "Işgär bonuslary:", amountTmt: 8400 },
    { id: "pend-tax", label: "Döwlet salgytlary:", amountTmt: 14200 },
  ];

  const tabs: { key: LedgerTabKey; label: string }[] = [
    { key: "all", label: `Ähli amallar (${tabCounts.all})` },
    { key: "income", label: `Gelirler / Kassa (${tabCounts.income})` },
    { key: "expense", label: `Çykdajylar (${tabCounts.expense})` },
    { key: "payroll", label: `Işgär tölegleri (${tabCounts.payroll})` },
    { key: "pending", label: `Garaşylýan (${tabCounts.pending})` },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Page Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Maliýe &amp; Hasabat (Buhgalter)
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Buhgalter Paneli — Maliýe we Hasaplar
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Saýlan Mebel CRM maliýe ýagdaýy, nagt we bank hasaplary, çykdajylar,
          aýlyklar we Logo Tiger ERP deňeşdirmesi.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        {/* KPI 1 */}
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Aýlyk jemi gelir (Satuw)
            </Text>
            <TrendingUp size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.monthly_revenue_tmt)}
          </Text>
          <View className="flex-row items-center flex-wrap gap-1 mt-2">
            <Text className="text-[12px] text-slate-muted">
              Dekabr • {kpi.monthly_orders_count} sargyt
            </Text>
            <Text className="text-[12px] font-semibold text-[#059669]">
              ({kpi.monthly_growth_pct})
            </Text>
          </View>
        </Card>

        {/* KPI 2 */}
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Jemi çykdajylar
            </Text>
            <CreditCard size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.total_expenses_tmt)}
          </Text>
          <Text
            className="text-[12px] text-slate-muted mt-2"
            numberOfLines={1}
          >
            {kpi.expenses_subtitle}
          </Text>
        </Card>

        {/* KPI 3 */}
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Arassa peýda
            </Text>
            <Wallet size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.net_profit_tmt)}
          </Text>
          <Text
            className="text-[12px] text-slate-muted mt-2"
            numberOfLines={1}
          >
            Plandan {kpi.plan_completion_pct}% (Dekabr)
          </Text>
        </Card>

        {/* KPI 4 */}
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Logo Tiger ERP swerka
            </Text>
            <ShieldCheck size={18} color="#64748B" />
          </View>
          <Text
            className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight"
            numberOfLines={1}
          >
            {kpi.tiger_sync_status}
          </Text>
          <Text
            className="text-[12px] text-slate-muted mt-2"
            numberOfLines={1}
          >
            Tapawut: {kpi.tiger_diff_tmt} TMT • Swerka tamam
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 66% / Right 34%) */}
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
            Maliýe hasaplary we Amallar (Kassa &amp; Bank)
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

          {/* Search Bar + Filter Pills + Export Button */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-9 flex-1 min-w-[200px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Amal #, sargyt ýa-da kontragent..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            {(["nagt", "halkbank", "senagat"] as AccountantAccountKey[]).map(
              (accKey) => {
                const option = ACCOUNT_OPTIONS.find((a) => a.key === accKey)!;
                const selected = accountFilter === accKey;
                return (
                  <Pressable
                    key={accKey}
                    onPress={() => handleToggleAccountFilter(accKey)}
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
                      {option.pillLabel}
                    </Text>
                  </Pressable>
                );
              }
            )}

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

          {/* Transactions Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[740px] border border-slate-200 rounded-[10px] overflow-hidden">
              {/* Table Header */}
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                  Sene / Amal #
                </Text>
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-600 pr-2">
                  Düşündiriş / Görnüşi
                </Text>
                <Text className="flex-[1.2] text-[12px] font-semibold text-slate-600 pr-2">
                  Kontragent / Sargyt
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600 pr-2">
                  Hasap / Kassa
                </Text>
                <Text className="w-[110px] text-[12px] font-semibold text-slate-600 pr-2">
                  Möçberi
                </Text>
                <Text className="w-[112px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {/* Table Rows */}
              {filteredTransactions.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Amal tapylmady"
                    description="Saýlanan süzgüç ýa-da gözleg boýunça hiç hili maliýe amaly ýok."
                  />
                </View>
              ) : (
                filteredTransactions.map((tx, idx) => {
                  const isPositive = tx.amountTmt >= 0;
                  const isConfirmed = tx.status === "Tassyklanan";
                  return (
                    <View
                      key={tx.id}
                      className={`flex-row items-center px-3.5 py-3 bg-white ${
                        idx < filteredTransactions.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="w-[105px] pr-2">
                        <Text className="text-[12px] text-slate-500">
                          {tx.dateTime}
                        </Text>
                        <Text className="text-[12px] font-medium text-slate-500 mt-0.5">
                          {tx.code}
                        </Text>
                      </View>

                      <View className="flex-[1.5] pr-2">
                        <Text className="text-[13px] font-medium text-slate-ink leading-snug">
                          {tx.description}
                        </Text>
                      </View>

                      <View className="flex-[1.2] pr-2">
                        <Text className="text-[12.5px] text-slate-600 leading-snug">
                          {tx.counterparty}
                        </Text>
                      </View>

                      <View className="w-[125px] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {tx.accountLabel}
                        </Text>
                      </View>

                      <View className="w-[110px] pr-2">
                        <Text
                          className={`text-[13px] font-bold ${
                            isPositive ? "text-[#059669]" : "text-[#B91C1C]"
                          }`}
                        >
                          {formatSignedTmt(tx.amountTmt)}
                        </Text>
                      </View>

                      <View className="w-[112px]">
                        <View
                          className={`self-start flex-row items-center gap-1 px-2.5 py-1 rounded-full ${
                            isConfirmed ? "bg-[#ECFDF5]" : "bg-[#FFFBEB]"
                          }`}
                        >
                          {isConfirmed ? (
                            <Check size={12} color="#047857" strokeWidth={2.5} />
                          ) : null}
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              isConfirmed
                                ? "text-[#047857]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {tx.status}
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

        {/* Right Column (34% — 3 Stacked Cards) */}
        <View
          className="w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 310 } : undefined}
        >
          {/* Card 1: Hasap galyndylary (Balans) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink mb-3">
              Hasap galyndylary (Balans)
            </Text>
            <View className="gap-2.5">
              {balances.map((item) => (
                <View
                  key={item.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text
                    className="text-[13px] text-slate-600 flex-1"
                    numberOfLines={1}
                  >
                    • {item.label}
                  </Text>
                  <Text className="text-[13.5px] font-semibold text-slate-ink">
                    {formatTmt(item.amountTmt)}
                  </Text>
                </View>
              ))}
            </View>
            <View className="border-t border-slate-200 mt-3.5 pt-3 flex-row items-center justify-between">
              <Text className="text-[14px] font-bold text-slate-ink">
                Jemi Pul Galyndysy
              </Text>
              <Text className="text-[15px] font-bold text-slate-ink">
                {formatTmt(totalBalance)}
              </Text>
            </View>
          </Card>

          {/* Card 2: Swerka & Audit (Logo Tiger ERP) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Swerka &amp; Audit (Logo Tiger ERP)
            </Text>

            <View className="flex-row items-center gap-1.5 mt-2.5">
              <Text className="text-[13px] text-slate-600">
                Logo Tiger baglanyşyk:
              </Text>
              <Text className="text-[13px] font-semibold text-[#059669]">
                {tigerAudit.status_label}
              </Text>
            </View>

            <View className="flex-row items-center justify-between flex-wrap gap-2 mt-2">
              <Text className="text-[12.5px] text-slate-600">
                Mebel CRM:{" "}
                <Text className="font-bold text-slate-ink">
                  {formatTmt(tigerAudit.crm_total_tmt)}
                </Text>
              </Text>
              <Text className="text-[12.5px] text-slate-600">
                Logo Tiger:{" "}
                <Text className="font-bold text-slate-ink">
                  {formatTmt(tigerAudit.tiger_total_tmt)}
                </Text>
              </Text>
            </View>

            <Text className="text-[13px] font-bold text-[#059669] mt-2">
              {tigerAudit.match_label}
            </Text>

            <View className="mt-3.5">
              <Button
                label="Logo Tiger Swerka Atçot (PDF)"
                variant="secondary"
                size="sm"
                fullWidth
                loading={exportTigerMutation.isPending}
                onPress={handleExportTigerPdf}
                icon={<FileText size={15} color="#1E293B" />}
              />
            </View>
          </Card>

          {/* Card 3: Garaşylýan çykdajylar & Tölegler */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink mb-3">
              Garaşylýan çykdajylar &amp; Tölegler
            </Text>

            <View className="gap-2.5">
              {pendingPayments.map((item) => (
                <View
                  key={item.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text
                    className="text-[13px] text-slate-600 flex-1"
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  <Text className="text-[13.5px] font-bold text-slate-ink">
                    {formatTmt(item.amountTmt)}
                  </Text>
                </View>
              ))}
            </View>

            <View className="gap-2.5 mt-4">
              <Button
                label="Täze töleg / Çykdajy hasaba al"
                variant="primary"
                size="md"
                fullWidth
                onPress={() => setNewTxModalOpen(true)}
                icon={<Plus size={16} color="#FFFFFF" />}
              />
              <Button
                label="Maliýe hasabaty ugrat (Başlyga)"
                variant="secondary"
                size="md"
                fullWidth
                loading={sendReportMutation.isPending}
                onPress={handleSendReportToBoss}
                icon={<Send size={15} color="#1E293B" />}
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: + Täze töleg / Çykdajy hasaba al */}
      <ModalSheet
        visible={newTxModalOpen}
        onClose={() => setNewTxModalOpen(false)}
        title="Täze töleg / Çykdajy hasaba al"
        subtitle="Maliýe žurnalyna täze gelir, çykdajy ýa-da işgär tölegini giriziň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Amalyň görnüşi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  { key: "expense", label: "Çykdajy (-)" },
                  { key: "income", label: "Gelir (+)" },
                  { key: "payroll", label: "Işgär tölegi (-)" },
                  { key: "pending", label: "Garaşylýan" },
                ] as { key: AccountantTransactionCategory; label: string }[]
              ).map((opt) => {
                const selected = txCategory === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setTxCategory(opt.key)}
                    className={`px-3 py-2 rounded-[10px] border ${
                      selected
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[12.5px] font-semibold ${
                        selected ? "text-[#991B1B]" : "text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Hasap / Kassa
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {ACCOUNT_OPTIONS.map((opt) => {
                const selected = txAccountKey === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setTxAccountKey(opt.key)}
                    className={`px-3 py-2 rounded-[10px] border ${
                      selected
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[12.5px] font-medium ${
                        selected ? "text-[#991B1B]" : "text-slate-600"
                      }`}
                    >
                      {opt.pillLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Düşündiriş
            </Text>
            <TextInput
              value={txDescription}
              onChangeText={setTxDescription}
              placeholder="Mysal: MDF material satyn almak ýa-da Müşderi tölegi"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Kontragent / Sargyt
            </Text>
            <TextInput
              value={txCounterparty}
              onChangeText={setTxCounterparty}
              placeholder='Mysal: Sklad üpjünçi "MDF-Turkmen"'
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Möçberi (TMT)
            </Text>
            <TextInput
              value={txAmount}
              onChangeText={setTxAmount}
              keyboardType="numeric"
              placeholder="Mysal: 5400"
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
                onPress={() => setNewTxModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Hasaba al"
                variant="primary"
                fullWidth
                loading={createTxMutation.isPending}
                onPress={handleCreateTransaction}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
