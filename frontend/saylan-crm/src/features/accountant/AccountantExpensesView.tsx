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
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  MessageCircle,
  Package,
  Paperclip,
  Plus,
  Search,
  TrendingDown,
  Users,
  X,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useAccountantAccountsQuery,
  useAccountantExpensesQuery,
  useAccountantPurchasePaymentsQuery,
  useCreateAccountantExpenseMutation,
  usePayAccountantPurchaseMutation,
} from "@/hooks/useCrmQueries";
import { apiErrorText, exportCsv, openWhatsApp, pickFile } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  AccountantExpenseCategoryKey,
  AccountantExpenseItem,
} from "@/types/crm";

type ExpenseTabKey = "all" | "today" | "month" | "pending" | "confirmed";

const CATEGORY_FILTER_PILLS: AccountantExpenseCategoryKey[] = [
  "Materiallar",
  "Arenda",
  "Ulag & Ýangyç",
  "Kommunal",
];

const EXPENSE_TYPE_OPTIONS: {
  category: AccountantExpenseCategoryKey;
  label: string;
}[] = [
  { category: "Materiallar", label: "Mebel materiallary / Üpjünçiler" },
  { category: "Arenda", label: "Arenda / Kärende tölegi" },
  { category: "Ulag & Ýangyç", label: "Ulag we ýangyç çykdajylary" },
  { category: "Kommunal", label: "Elektrik we kommunal hyzmatlar" },
  { category: "Işgär tölegleri", label: "Işgär aýlyk & bonus tölegleri" },
  { category: "Marketing", label: "Reklama & Marketing" },
];

const SUPPLIER_OPTIONS = [
  "MDF-Turkmen (Üpjünçi)",
  "Mebel Plaza (Salon)",
  'Üpjünçi "Furnitura-Mebel"',
  "Aşgabatenergo",
  "Eltip berijiler (Serdar N.)",
  "Sklad Base",
  "Reklama agentligi (Aşgabat)",
];

const FALLBACK_ACCOUNT_OPTIONS = [
  { display: "Esasy Kassa", shortLabel: "Esasy Kassa" },
];

export function AccountantExpensesView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading, refetch } = useAccountantExpensesQuery();
  const { data: accountsData } = useAccountantAccountsQuery();
  const { data: supplierBills } = useAccountantPurchasePaymentsQuery();
  const payBillMutation = usePayAccountantPurchaseMutation();
  const createExpenseMutation = useCreateAccountantExpenseMutation();

  const accountOptions = useMemo(() => {
    const live = accountsData?.accounts ?? [];
    if (live.length === 0) return FALLBACK_ACCOUNT_OPTIONS;
    return live.map((acc) => ({
      display: `${acc.name} — ${formatTmt(acc.balanceTmt)}`,
      shortLabel: acc.name,
    }));
  }, [accountsData?.accounts]);

  const [activeTab, setActiveTab] = useState<ExpenseTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<AccountantExpenseCategoryKey | null>(null);

  const [selectedCategory, setSelectedCategory] =
    useState<AccountantExpenseCategoryKey>("Materiallar");
  const [selectedSupplier, setSelectedSupplier] = useState(
    "MDF-Turkmen (Üpjünçi)"
  );
  const [selectedAccountIdx, setSelectedAccountIdx] = useState(0);
  const [amountInput, setAmountInput] = useState("24 500 TMT");
  const [descriptionInput, setDescriptionInput] = useState(
    "Täze MDF Premium krowat we şkaf materiallary üçin töleg"
  );
  const [attachedFile, setAttachedFile] = useState<string | null>(null);

  const [openDropdown, setOpenDropdown] = useState<
    "type" | "supplier" | "account" | null
  >(null);

  const items: AccountantExpenseItem[] = data?.items ?? [];
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "today" && !item.isToday) return false;
      if (activeTab === "pending" && item.status !== "Garaşylýar") return false;
      if (activeTab === "confirmed" && item.status !== "Tassyklanan")
        return false;
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (!effectiveQuery) return true;
      return (
        item.code.toLowerCase().includes(effectiveQuery) ||
        item.description.toLowerCase().includes(effectiveQuery) ||
        item.supplier.toLowerCase().includes(effectiveQuery) ||
        item.accountLabel.toLowerCase().includes(effectiveQuery) ||
        item.category.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [items, activeTab, categoryFilter, effectiveQuery]);

  const selectedTypeObj =
    EXPENSE_TYPE_OPTIONS.find((t) => t.category === selectedCategory) ??
    EXPENSE_TYPE_OPTIONS[0];
  const selectedAccountObj =
    accountOptions[selectedAccountIdx] ?? accountOptions[0];

  const handleExportTable = () => {
    exportCsv("cykdajylar", ["Kod","Wagt","Beýany","Üpjünçi","Hasap","Kategoriýa","Möçber (TMT)","Status"], filteredItems.map((r) => [r.code, r.dateTime, r.description, r.supplier, r.accountLabel, r.category, r.amountTmt, r.status]));
  };

  const handleAttachInvoice = async () => {
    const file = await pickFile(".pdf,.jpg,.jpeg,.png");
    if (!file) return;
    setAttachedFile(file.name);
    showToast("Häzir diňe faýlyň ady ýazylýar, faýlyň özi serwere geçmeýär", "info");
  };

  const handleSubmitExpense = async () => {
    const numericAmount = Number(amountInput.replace(/[^\d.]/g, ""));
    if (!numericAmount || numericAmount <= 0) {
      showToast("Dogry möçberi (TMT) giriziň", "error");
      return;
    }
    if (!descriptionInput.trim()) {
      showToast("Bellik / Düşündiriş giriziň", "error");
      return;
    }
    try {
      await createExpenseMutation.mutateAsync({
        category: selectedCategory,
        supplier: selectedSupplier,
        accountLabel: selectedAccountObj.shortLabel,
        amountTmt: numericAmount,
        description: descriptionInput.trim(),
        attachmentName: attachedFile ?? undefined,
      });
      setAttachedFile(null);
      showToast(
        `Çykdajy (-${formatTmt(numericAmount)}) hasaba alyndy we tassyklamaga iberildi`,
        "success"
      );
    } catch {
      showToast("Çykdajyny hasaba almakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleNotifyWhatsApp = () => {
    openWhatsApp(`Saýlan Mebel. ${selectedSupplier}: töleg boýunça habarlaşmak isleýäris.`);
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Çykdajylar we tölegler ýüklenýär..." />;
  }

  const hidePayrollKpi = (data?.hidden ?? []).includes("payroll_tmt");

  const kpi = data.kpi;

  const tabCounts = data.tab_counts;

  const breakdown = data?.breakdown ?? [];

  const tabs: { key: ExpenseTabKey; label: string }[] = [
    { key: "all", label: `Ähli çykdajylar (${tabCounts.all})` },
    { key: "today", label: `Şu gün (${tabCounts.today})` },
    { key: "month", label: `Şu aý (${tabCounts.month})` },
    { key: "pending", label: `Garaşylýan (${tabCounts.pending})` },
    { key: "confirmed", label: `Tassyklananlar (${tabCounts.confirmed})` },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Çykdajylar &amp; Tölegler
          </Text>
        </View>
        <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Çykdajylar we Tölegler
        </Text>
        <Text className="text-[14px] text-slate-muted">
          Kompaniýanyň operasion çykdajylary, haryt satyn almalary, arenda,
          ulag, işgär tölegleri we üpjünçiler (kontragentler) bilen
          hasaplaşyklar.
        </Text>
      </View>

      {(supplierBills ?? []).length > 0 ? (
        <Card className="gap-3 border-amber-200 bg-amber-50/40">
          <View className="flex-row items-center justify-between flex-wrap gap-2">
            <View>
              <Text className="text-[15px] font-bold text-slate-ink">
                Üpjünçilik hasap-fakturalary ({supplierBills!.length})
              </Text>
              <Text className="text-[12px] text-slate-muted">
                Tölenen faktura Logo Tiger operatorynyň maliýe nobatyna geçýär
              </Text>
            </View>
          </View>
          <View className="gap-2">
            {supplierBills!.map((bill) => (
              <View
                key={bill.id}
                className="flex-row flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3"
              >
                <View className="flex-1 min-w-[200px]">
                  <Text className="text-[13.5px] font-semibold text-slate-ink">
                    {bill.invoiceNo || bill.id} • {bill.supplierName || "Üpjünçi"}
                  </Text>
                  <Text className="text-[12px] text-slate-500">
                    {bill.orderCode ? `${bill.orderCode} • ` : ""}
                    {bill.material || ""} {bill.method ? `• ${bill.method}` : ""}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2.5">
                  <Text className="text-[14px] font-bold text-brand">
                    {formatTmt(bill.payableTmt ?? bill.amountTmt ?? 0)}
                  </Text>
                  <Button
                    label="Töle"
                    size="sm"
                    loading={payBillMutation.isPending}
                    onPress={async () => {
                      try {
                        const res = await payBillMutation.mutateAsync({
                          id: bill.id,
                          accountLabel: selectedAccountObj.shortLabel,
                        });
                        showToast(res.message || "Faktura tölendi", "success");
                      } catch (err) {
                        showToast(
                          apiErrorText(err, "Faktura tölenip bilinmedi"),
                          "error"
                        );
                      }
                    }}
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Aýlyk jemi çykdajy
            </Text>
            <TrendingDown size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.monthly_total_tmt)}
          </Text>
          <View className="flex-row items-center flex-wrap gap-1 mt-2">
            <Text className="text-[12px] text-slate-muted">
              Dekabr • {kpi.monthly_count} töleg
            </Text>
            <Text className="text-[12px] font-semibold text-[#059669]">
              ({kpi.plan_note})
            </Text>
          </View>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Haryt satyn almalar
            </Text>
            <Package size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.materials_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            MDF, material we furnitura
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Operasion çykdajylar (OPEX)
            </Text>
            <Building2 size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.opex_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Arenda, kommunal, ulag
          </Text>
        </Card>

        {!hidePayrollKpi && (
          <Card className="flex-1 min-w-[220px]">
            <View className="flex-row items-start justify-between gap-2">
              <Text
                className="text-[14px] font-semibold text-slate-700 flex-1"
                numberOfLines={2}
              >
                Işgär tölegleri (Aýlyk &amp; Bonus)
              </Text>
              <Users size={18} color="#64748B" />
            </View>
            <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
              {formatTmt(kpi.payroll_tmt)}
            </Text>
            <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
              Aýlyklar we tassyklanan bonuslar
            </Text>
          </Card>
        )}
      </View>

      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        <Card
          className="w-full"
          style={isWide ? { flex: 2, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Çykdajy amallary we Tölegler sanawy
          </Text>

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
                    className={`text-[14px] ${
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

          <View className="flex-row flex-wrap items-center gap-2 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-11 lg:h-9 flex-1 min-w-[175px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Amal #, düşündiriş..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>

            {CATEGORY_FILTER_PILLS.map((cat) => {
              const selected = categoryFilter === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() =>
                    setCategoryFilter((prev) => (prev === cat ? null : cat))
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`px-2.5 h-11 lg:h-9 rounded-[10px] border items-center justify-center ${
                    selected
                      ? "bg-[#FEF2F2] border-[#991B1B]"
                      : "bg-white border-slate-200 active:bg-slate-50"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      selected ? "text-[#991B1B]" : "text-slate-700"
                    }`}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}

            <ActionPressable requires="accountant.expenses:export"
              onPress={handleExportTable}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 px-3 h-11 lg:h-9 rounded-[10px] bg-white border border-slate-200 active:bg-slate-50"
            >
              <Download size={14} color="#334155" />
              <Text className="text-[12px] font-semibold text-slate-700">
                Eksport (Excel/PDF)
              </Text>
            </ActionPressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[740px] border border-slate-200 rounded-[10px] overflow-hidden">
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="w-[102px] text-[12px] font-semibold text-slate-600 pr-2">
                  Sene / Töleg #
                </Text>
                <Text className="flex-[1.45] text-[12px] font-semibold text-slate-600 pr-2">
                  Düşündiriş / Görnüşi
                </Text>
                <Text className="flex-[1.15] text-[12px] font-semibold text-slate-600 pr-2">
                  Üpjünçi / Kontragent
                </Text>
                <Text className="w-[115px] text-[12px] font-semibold text-slate-600 pr-2">
                  Hasap / Kassa
                </Text>
                <Text className="w-[106px] text-[12px] font-semibold text-slate-600 pr-2">
                  Möçberi
                </Text>
                <Text className="w-[108px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Çykdajy tapylmady"
                    description="Saýlanan süzgüç ýa-da gözleg boýunça hiç hili çykdajy amaly ýok."
                  />
                </View>
              ) : (
                filteredItems.map((item, idx) => {
                  const isConfirmed = item.status === "Tassyklanan";
                  return (
                    <View
                      key={item.id}
                      className={`crm-row flex-row items-center px-3.5 py-3 bg-white ${
                        idx < filteredItems.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="w-[102px] pr-2">
                        <Text className="text-[12px] text-slate-500">
                          {item.dateTime}
                        </Text>
                        <Text className="text-[12px] font-medium text-slate-500 mt-0.5">
                          {item.code}
                        </Text>
                      </View>

                      <View className="flex-[1.45] pr-2">
                        <Text className="text-[14px] font-medium text-slate-ink leading-snug">
                          {item.description}
                        </Text>
                        {item.attachmentName ? (
                          <Text className="text-[11px] text-slate-500 mt-0.5">
                            📎 {item.attachmentName}
                          </Text>
                        ) : null}
                      </View>

                      <View className="flex-[1.15] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {item.supplier}
                        </Text>
                      </View>

                      <View className="w-[115px] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {item.accountLabel}
                        </Text>
                      </View>

                      <View className="w-[106px] pr-2">
                        <Text className="text-[14px] font-bold text-[#B91C1C]">
                          -{formatTmt(item.amountTmt)}
                        </Text>
                      </View>

                      <View className="w-[108px]">
                        <View
                          className={`self-start flex-row items-center gap-1 px-2.5 py-1 rounded-full ${
                            isConfirmed ? "bg-[#ECFDF5]" : "bg-[#FFFBEB]"
                          }`}
                        >
                          {isConfirmed ? (
                            <Check size={12} color="#047857" strokeWidth={2.5} />
                          ) : (
                            <Clock size={12} color="#B45309" strokeWidth={2.2} />
                          )}
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              isConfirmed
                                ? "text-[#047857]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {item.status}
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

        <View
          className="crm-stack w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 315 } : undefined}
        >
          <Card>
            <View className="flex-row items-center gap-1.5">
              <Plus size={16} color="#991B1B" strokeWidth={2.5} />
              <Text className="text-[16px] font-bold text-slate-ink">
                Täze Çykdajy / Töleg Hasaba Al
              </Text>
            </View>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Täze tölegi ýa-da operasion çykdajyny giriziň
            </Text>

            <View className="gap-3 mt-3.5">
              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                    Çykdajy görnüşi
                  </Text>
                  <Pressable
                    onPress={() =>
                      setOpenDropdown((d) => (d === "type" ? null : "type"))
                    }
                    className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-2.5 py-2 bg-white"
                  >
                    <Text
                      className="text-[12px] text-slate-ink flex-1 pr-1"
                      numberOfLines={1}
                    >
                      {selectedTypeObj.label}
                    </Text>
                    <ChevronDown size={14} color="#64748B" />
                  </Pressable>
                </View>

                <View className="flex-1">
                  <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                    Üpjünçi / Kontragent
                  </Text>
                  <Pressable
                    onPress={() =>
                      setOpenDropdown((d) =>
                        d === "supplier" ? null : "supplier"
                      )
                    }
                    className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-2.5 py-2 bg-white"
                  >
                    <Text
                      className="text-[12px] text-slate-ink flex-1 pr-1"
                      numberOfLines={1}
                    >
                      {selectedSupplier}
                    </Text>
                    <ChevronDown size={14} color="#64748B" />
                  </Pressable>
                </View>
              </View>

              {openDropdown === "type" ? (
                <View className="border border-slate-200 rounded-[10px] bg-white overflow-hidden">
                  {EXPENSE_TYPE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.category}
                      onPress={() => {
                        setSelectedCategory(opt.category);
                        setOpenDropdown(null);
                      }}
                      className={`px-3 py-2 border-b border-slate-100 ${
                        selectedCategory === opt.category
                          ? "bg-[#FEF2F2]"
                          : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedCategory === opt.category
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {openDropdown === "supplier" ? (
                <View className="border border-slate-200 rounded-[10px] bg-white overflow-hidden">
                  {SUPPLIER_OPTIONS.map((sup) => (
                    <Pressable
                      key={sup}
                      onPress={() => {
                        setSelectedSupplier(sup);
                        setOpenDropdown(null);
                      }}
                      className={`px-3 py-2 border-b border-slate-100 ${
                        selectedSupplier === sup ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedSupplier === sup
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {sup}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                  Töleg hasaby (From)
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenDropdown((d) => (d === "account" ? null : "account"))
                  }
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] bg-white"
                >
                  <Text
                    className="text-[12.5px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {selectedAccountObj.display}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
                {openDropdown === "account" ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {accountOptions.map((acc, i) => (
                      <Pressable
                        key={acc.shortLabel}
                        onPress={() => {
                          setSelectedAccountIdx(i);
                          setOpenDropdown(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          selectedAccountIdx === i ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            selectedAccountIdx === i
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {acc.display}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                  Möçberi (TMT)
                </Text>
                <TextInput
                  value={amountInput}
                  onChangeText={setAmountInput}
                  placeholder="24 500 TMT"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] font-semibold text-slate-ink bg-white"
                />
              </View>

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 mb-1">
                  Bellik / Düşündiriş
                </Text>
                <TextInput
                  value={descriptionInput}
                  onChangeText={setDescriptionInput}
                  placeholder="Täze MDF Premium krowat we şkaf materiallary üçin töleg"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
                />
              </View>

              {attachedFile ? (
                <View className="flex-row items-center justify-between border border-emerald-200 bg-emerald-50/70 rounded-[10px] px-3 py-2">
                  <View className="flex-row items-center gap-2 flex-1">
                    <Paperclip size={14} color="#047857" />
                    <Text
                      className="text-[12px] font-semibold text-[#047857] flex-1"
                      numberOfLines={1}
                    >
                      {attachedFile}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setAttachedFile(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Faýly aýyr"
                  >
                    <X size={15} color="#047857" />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={handleAttachInvoice}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-1.5 border border-dashed border-slate-300 rounded-[10px] py-1.5 min-h-[44px] lg:min-h-[36px] px-3 bg-slate-50/60 active:bg-slate-100"
                >
                  <Plus size={14} color="#475569" />
                  <Text className="text-[12.5px] font-medium text-slate-700">
                    Hasap-faktura / Çek goş (PDF/Foto)
                  </Text>
                </Pressable>
              )}

              <View className="gap-2.5 pt-1">
                <Button requires="accountant.expenses:edit"
                  label="Tölegi hasaba al we tassyklamaga iber"
                  variant="primary"
                  size="md"
                  fullWidth
                  loading={createExpenseMutation.isPending}
                  onPress={handleSubmitExpense}
                  icon={<Check size={15} color="#FFFFFF" strokeWidth={2.5} />}
                />

                <Pressable
                  onPress={handleNotifyWhatsApp}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 border border-emerald-300 bg-white active:bg-emerald-50 rounded-[12px] min-h-[44px] lg:min-h-[36px] px-4"
                >
                  <MessageCircle size={16} color="#10B981" />
                  <Text className="text-[14px] font-semibold text-[#047857]">
                    WhatsApp arkaly habar ber
                  </Text>
                </Pressable>
              </View>
            </View>
          </Card>

          <Card>
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Çykdajylaryň Kategoriýalar boýunça Bölünişi
            </Text>

            <View className="gap-2">
              {breakdown.map((cat) => (
                <View
                  key={cat.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <View className="flex-row items-center gap-1.5 flex-1">
                    <View
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <Text
                      className="text-[12.5px] text-slate-700 flex-1"
                      numberOfLines={1}
                    >
                      {cat.label}
                    </Text>
                  </View>
                  <Text className="text-[12.5px] font-bold text-slate-ink">
                    {formatTmt(cat.amountTmt)} ({cat.percent}%)
                  </Text>
                </View>
              ))}
            </View>

            <View className="flex-row h-5 rounded-[6px] overflow-hidden mt-3.5 gap-[2px]">
              {breakdown.map((cat) => (
                <View
                  key={cat.id}
                  style={{
                    flex: Math.max(cat.percent, 6),
                    backgroundColor: cat.color,
                  }}
                  className="items-center justify-center"
                >
                  <Text
                    className="text-[10px] font-semibold text-white"
                    numberOfLines={1}
                  >
                    {cat.percent}%
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
