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
  Banknote,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  Plus,
  Search,
  ShoppingBag,
  TrendingUp,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantSalesRevenueQuery,
  useCreateAccountantRevenueMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  AccountantRevenuePaymentType,
  AccountantSaleRevenueItem,
} from "@/types/crm";

type SalesTabKey = "all" | "today" | "month" | "pending" | "confirmed";

const SELLER_CHOICES = ["Merdan K.", "Batyr K.", "Serdar N."];

const PAYMENT_CHOICES: {
  type: AccountantRevenuePaymentType;
  pillLabel: string;
  defaultLabel: string;
}[] = [
  { type: "Nagt", pillLabel: "Nagt", defaultLabel: "Nagt (Kassa)" },
  { type: "Karta", pillLabel: "Karta", defaultLabel: "Karta (POS)" },
  { type: "Garaşaryna", pillLabel: "Garaşaryna", defaultLabel: "Garaşaryna" },
];

export function AccountantSalesRevenueView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading } = useAccountantSalesRevenueQuery();
  const createRevenueMutation = useCreateAccountantRevenueMutation();

  const [activeTab, setActiveTab] = useState<SalesTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [paymentFilter, setPaymentFilter] =
    useState<AccountantRevenuePaymentType | null>(null);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [productName, setProductName] = useState("");
  const [sellerName, setSellerName] = useState("Merdan K.");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("+993 65 ");
  const [paymentType, setPaymentType] =
    useState<AccountantRevenuePaymentType>("Nagt");
  const [amountInput, setAmountInput] = useState("");

  const items: AccountantSaleRevenueItem[] = data?.items ?? [];
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "today" && !item.isToday) return false;
      if (activeTab === "pending" && item.status !== "Garaşylýar") return false;
      if (activeTab === "confirmed" && item.status !== "Tassyklanan")
        return false;
      if (paymentFilter && item.paymentType !== paymentFilter) return false;
      if (!effectiveQuery) return true;
      return (
        item.orderCode.toLowerCase().includes(effectiveQuery) ||
        item.productName.toLowerCase().includes(effectiveQuery) ||
        item.sellerName.toLowerCase().includes(effectiveQuery) ||
        item.customerName.toLowerCase().includes(effectiveQuery) ||
        item.customerPhone.toLowerCase().includes(effectiveQuery) ||
        item.paymentLabel.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [items, activeTab, paymentFilter, effectiveQuery]);

  const handleExportTable = () => {
    showToast(
      `Satuw we gelir sanawy (${filteredItems.length} ýazgy) Excel/PDF görnüşinde eksport edildi`,
      "success"
    );
  };

  const handleExportSellerPdf = () => {
    showToast(
      "Satyjylaryň Dekabr aýynyň satuw hasabaty (PDF) üstünlikli taýýarlandy",
      "success"
    );
  };

  const handleCreateRevenue = async () => {
    const amountNum = Number(amountInput.replace(/[^\d.]/g, ""));
    if (!productName.trim() || !amountNum || amountNum <= 0) {
      showToast("Mebel adyny we dogry möçberi (TMT) giriziň", "error");
      return;
    }
    const payObj =
      PAYMENT_CHOICES.find((p) => p.type === paymentType) ?? PAYMENT_CHOICES[0];
    try {
      await createRevenueMutation.mutateAsync({
        productName: productName.trim(),
        sellerName,
        customerName: customerName.trim() || "Dükandaky müşderi",
        customerPhone: customerPhone.trim() || "+993 65 00-00-00",
        paymentType: payObj.type,
        paymentLabel: payObj.defaultLabel,
        amountTmt: amountNum,
      });
      setProductName("");
      setCustomerName("");
      setCustomerPhone("+993 65 ");
      setAmountInput("");
      setNewModalOpen(false);
      showToast(
        `Täze satuw / gelir hasaba alyndy (+${formatTmt(amountNum)})`,
        "success"
      );
    } catch {
      showToast("Satuwy hasaba almakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Satuwlar we gelir hasabaty ýüklenýär..." />;
  }

  const kpi = data?.kpi ?? {
    monthly_total_tmt: 285400,
    monthly_orders_count: 112,
    monthly_growth_pct: "+14.2%",
    cash_payments_tmt: 134600,
    bank_card_payments_tmt: 150800,
    completed_orders_count: 98,
    in_progress_orders_count: 14,
  };

  const tabCounts = data?.tab_counts ?? {
    all: 112,
    today: 8,
    month: 112,
    pending: 14,
    confirmed: 98,
  };

  const sellers = data?.sellers ?? [];
  const sellersTotalTmt = data?.sellers_total_tmt ?? 285400;
  const sellersTotalOrders = data?.sellers_total_orders ?? 38;
  const categories = data?.categories ?? [];

  const tabs: { key: SalesTabKey; label: string }[] = [
    { key: "all", label: `Ähli satuwlar (${tabCounts.all})` },
    { key: "today", label: `Şu gün (${tabCounts.today})` },
    { key: "month", label: `Şu aý (${tabCounts.month})` },
    { key: "pending", label: `Garaşylýan (${tabCounts.pending})` },
    { key: "confirmed", label: `Kassa tassyklanan (${tabCounts.confirmed})` },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Satuwlar &amp; Gelir
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Satuwlar we Gelir Hasabaty
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Satyjylaryň eden söwdalary, sargytlar boýunça gelip gowşan tölegler,
          sargyt statuslary we girdeji analitikasy.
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
              Aýlyk jemi satuw
            </Text>
            <TrendingUp size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.monthly_total_tmt)}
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

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Nagt tölegler
            </Text>
            <Banknote size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.cash_payments_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Salon kassa arkaly
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Bank / Karta tölegleri
            </Text>
            <CreditCard size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.bank_card_payments_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            POS terminal we bank hasaby
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Sargyt sany
            </Text>
            <ShoppingBag size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.monthly_orders_count} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {kpi.completed_orders_count} tamam, {kpi.in_progress_orders_count}{" "}
            dowam edýär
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
            Satuw amallary we Gelir sanawy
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

          {/* Search + Payment Filter Pills + Export */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-9 flex-1 min-w-[200px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Sargyt #, müşderi, satyjy ýa-da mebel boý..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            {PAYMENT_CHOICES.map((opt) => {
              const selected = paymentFilter === opt.type;
              return (
                <Pressable
                  key={opt.type}
                  onPress={() =>
                    setPaymentFilter((prev) =>
                      prev === opt.type ? null : opt.type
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
                    {opt.pillLabel}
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

          {/* Sales Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[770px] border border-slate-200 rounded-[10px] overflow-hidden">
              {/* Header */}
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600 pr-2">
                  Sene / Sargyt #
                </Text>
                <Text className="flex-[1.35] text-[12px] font-semibold text-slate-600 pr-2">
                  Mebel / Haryt
                </Text>
                <Text className="w-[88px] text-[12px] font-semibold text-slate-600 pr-2">
                  Satyjy
                </Text>
                <Text className="flex-[1.1] text-[12px] font-semibold text-slate-600 pr-2">
                  Müşderi
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Töleg görnüşi
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600 pr-2">
                  Möçberi
                </Text>
                <Text className="w-[108px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {/* Rows */}
              {filteredItems.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Satuw tapylmady"
                    description="Saýlanan süzgüç ýa-da gözleg boýunça hiç hili satuw amaly ýok."
                  />
                </View>
              ) : (
                filteredItems.map((item, idx) => {
                  const isConfirmed = item.status === "Tassyklanan";
                  return (
                    <View
                      key={item.id}
                      className={`flex-row items-center px-3.5 py-3 bg-white ${
                        idx < filteredItems.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="w-[100px] pr-2">
                        <Text className="text-[12px] text-slate-500">
                          {item.dateTime}
                        </Text>
                        <Text className="text-[12px] font-medium text-slate-500 mt-0.5">
                          {item.orderCode}
                        </Text>
                      </View>

                      <View className="flex-[1.35] pr-2">
                        <Text className="text-[13px] font-medium text-slate-ink leading-snug">
                          {item.productName}
                        </Text>
                      </View>

                      <View className="w-[88px] pr-2">
                        <Text className="text-[12.5px] font-medium text-slate-700">
                          {item.sellerName}
                        </Text>
                      </View>

                      <View className="flex-[1.1] pr-2">
                        <Text className="text-[12.5px] font-semibold text-slate-ink">
                          {item.customerName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-500 mt-0.5">
                          {item.customerPhone}
                        </Text>
                      </View>

                      <View className="w-[96px] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {item.paymentLabel}
                        </Text>
                      </View>

                      <View className="w-[104px] pr-2">
                        <Text className="text-[13px] font-bold text-[#059669]">
                          +{formatTmt(item.amountTmt)}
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

        {/* Right Column (34% — 3 Stacked Cards) */}
        <View
          className="w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 310 } : undefined}
        >
          {/* Card 1: Satyjylaryň Satuw Hasabaty (Dekabr) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Satyjylaryň Satuw Hasabaty (Dekabr)
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Şahsy satuw jemi we sargyt sany
            </Text>

            <View className="gap-3 mt-3.5">
              {sellers.map((s) => (
                <View
                  key={s.id}
                  className="flex-row items-start justify-between gap-2"
                >
                  <View className="flex-row items-center gap-1.5 flex-1">
                    <View className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                    <Text className="text-[13px] font-medium text-slate-700">
                      {s.name} ({s.roleLabel})
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[13.5px] font-bold text-slate-ink">
                      {formatTmt(s.totalTmt)}
                    </Text>
                    <Text className="text-[11px] text-slate-500 mt-0.5">
                      {s.ordersCount} sargyt • Bonus: {formatTmt(s.bonusTmt)}
                    </Text>
                  </View>
                </View>
              ))}

              <View className="border-t border-slate-200 pt-2.5 flex-row items-start justify-between">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                  <Text className="text-[13.5px] font-bold text-slate-ink">
                    Jemi satuwlar
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {formatTmt(sellersTotalTmt)}
                  </Text>
                  <Text className="text-[11px] text-slate-500 mt-0.5">
                    {sellersTotalOrders} sargyt
                  </Text>
                </View>
              </View>
            </View>

            <View className="mt-3.5">
              <Button
                label="Satyjy hasabatyny gör (PDF)"
                variant="secondary"
                size="sm"
                fullWidth
                onPress={handleExportSellerPdf}
              />
            </View>
          </Card>

          {/* Card 2: Mebelleriň Satuw Paýy (Kategoriýalar) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink mb-3">
              Mebelleriň Satuw Paýy (Kategoriýalar)
            </Text>

            <View className="gap-2">
              {categories.map((cat) => (
                <View
                  key={cat.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <View className="flex-row items-center gap-1.5 flex-1">
                    <View
                      className="w-1.5 h-1.5 rounded-full"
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

            {/* Segmented Horizontal Bar */}
            <View className="flex-row h-5 rounded-[6px] overflow-hidden mt-3.5 gap-[2px]">
              {categories.map((cat) => (
                <View
                  key={cat.id}
                  style={{
                    flex: cat.percent,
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

          {/* Card 3: Maliýe Amallar & Logo Tiger */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Maliýe Amallar &amp; Logo Tiger
            </Text>
            <Text className="text-[12.5px] text-slate-muted mt-1">
              {data?.tiger_status_note ||
                "Logo Tiger ERP bilen 100% tassyklanan."}
            </Text>
            <View className="mt-3.5">
              <Button
                label="Täze satuw / Gelir hasaba al"
                variant="primary"
                size="md"
                fullWidth
                onPress={() => setNewModalOpen(true)}
                icon={<Plus size={16} color="#FFFFFF" />}
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: + Täze satuw / Gelir hasaba al */}
      <ModalSheet
        visible={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="Täze satuw / Gelir hasaba al"
        subtitle="Täze mebel sargydyny we gelip gowşan tölegi hasaba alyň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Mebel / Haryt ady
            </Text>
            <TextInput
              value={productName}
              onChangeText={setProductName}
              placeholder="Mysal: Ugolok Diwan Loft (Çal)"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Satyjy
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {SELLER_CHOICES.map((name) => {
                const selected = sellerName === name;
                return (
                  <Pressable
                    key={name}
                    onPress={() => setSellerName(name)}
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
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Müşderi
              </Text>
              <TextInput
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Gurban B."
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 py-2.5 text-[13px] text-slate-ink bg-white"
              />
            </View>
            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Telefon
              </Text>
              <TextInput
                value={customerPhone}
                onChangeText={setCustomerPhone}
                placeholder="+993 65 12-34-56"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 py-2.5 text-[13px] text-slate-ink bg-white"
              />
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Töleg görnüşi
            </Text>
            <View className="flex-row gap-2">
              {PAYMENT_CHOICES.map((opt) => {
                const selected = paymentType === opt.type;
                return (
                  <Pressable
                    key={opt.type}
                    onPress={() => setPaymentType(opt.type)}
                    className={`flex-1 py-2.5 rounded-[10px] border items-center ${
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
                      {opt.pillLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Möçberi (TMT)
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="numeric"
              placeholder="8500"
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
                onPress={() => setNewModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Hasaba al"
                variant="primary"
                fullWidth
                loading={createRevenueMutation.isPending}
                onPress={handleCreateRevenue}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
