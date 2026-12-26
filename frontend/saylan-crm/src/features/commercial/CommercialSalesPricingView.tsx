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
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Percent,
  Plus,
  Search,
  TrendingUp,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { FurnitureThumb } from "@/features/warehouse/WarehouseShared";
import {
  useCommercialPricingQuery,
  useDecideCommercialDiscountMutation,
  useUpdateCommercialPriceMutation,
} from "@/hooks/useCommercialQueries";
import { exportCsv, notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  CommercialPricingProduct,
  CommercialPricingStatus,
} from "@/types/commercial";

type PricingTabKey = "products" | "orders" | "discounts" | "promos";

function formatTmt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function parseDigits(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function renderPricingStatusBadge(status: CommercialPricingStatus) {
  if (status === "5% Sorag") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          5% Sorag
        </Text>
      </View>
    );
  }
  if (status === "Aksiýa -5%") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          Aksiýa -5%
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">Aktiw</Text>
    </View>
  );
}

export function CommercialSalesPricingView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCommercialPricingQuery();
  const discountMutation = useDecideCommercialDiscountMutation();
  const updatePriceMutation = useUpdateCommercialPriceMutation();

  const [activeTab, setActiveTab] = useState<PricingTabKey>("products");
  const [localSearch, setLocalSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);

  const [selectedSku, setSelectedSku] = useState("SKU-402");
  const [quickProductMenuOpen, setQuickProductMenuOpen] = useState(false);
  const [newPriceInput, setNewPriceInput] = useState("18 400 TMT");
  const [maxDiscountInput, setMaxDiscountInput] = useState("5%");
  const [autoSyncLogoTiger, setAutoSyncLogoTiger] = useState(true);

  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoTitle, setPromoTitle] = useState("");
  const [promoDiscount, setPromoDiscount] = useState("5");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const products = data?.products ?? [];
  const orders = data?.orders ?? [];
  const discountRequests = data?.discountRequests ?? [];
  const promos = data?.promos ?? [];

  const activeDiscount = discountRequests[0] ?? null;

  const selectedProduct = useMemo(() => {
    return products.find((p) => p.sku === selectedSku) ?? products[0] ?? null;
  }, [products, selectedSku]);

  const handleSelectProduct = (product: CommercialPricingProduct) => {
    setSelectedSku(product.sku);
    setNewPriceInput(formatTmt(product.salePriceTmt));
    setMaxDiscountInput(`${product.maxDiscountPercent}%`);
  };

  const filteredProducts = useMemo(() => {
    let list = products;
    if (categoryFilter !== "all") {
      list = list.filter((p) => p.category === categoryFilter);
    }
    if (!effectiveSearch) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(effectiveSearch) ||
        p.sku.toLowerCase().includes(effectiveSearch) ||
        p.category.toLowerCase().includes(effectiveSearch)
    );
  }, [products, categoryFilter, effectiveSearch]);

  const filteredOrders = useMemo(() => {
    if (!effectiveSearch) return orders;
    return orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(effectiveSearch) ||
        o.customerName.toLowerCase().includes(effectiveSearch) ||
        o.sellerName.toLowerCase().includes(effectiveSearch)
    );
  }, [orders, effectiveSearch]);

  const handleDiscountDecision = async (
    id: string,
    decision: "approve" | "reject"
  ) => {
    try {
      const res = await discountMutation.mutateAsync({
        id,
        payload: { decision },
      });
      showToast(res.message, decision === "approve" ? "success" : "info");
    } catch {
      showToast("Arzanladyş kararyny ýatda saklamakda näsazlyk", "error");
    }
  };

  const handleSavePrice = async () => {
    if (!selectedProduct) return;
    const price = parseDigits(newPriceInput);
    const maxDisc = parseDigits(maxDiscountInput);
    if (!price || price < 100) {
      showToast("Dogry satuw bahasyny giriziň (TMT)", "error");
      return;
    }
    try {
      const res = await updatePriceMutation.mutateAsync({
        sku: selectedProduct.sku,
        payload: {
          salePriceTmt: price,
          maxDiscountPercent: maxDisc,
          syncLogoTiger: autoSyncLogoTiger,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Bahany täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Satuwlar we bahalar syýasaty ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts } = data;

  const tabs: { key: PricingTabKey; label: string; count: number }[] = [
    { key: "products", label: "Ähli harytlar", count: counts.allProducts },
    { key: "orders", label: "Satuw sargytlary", count: counts.orders },
    { key: "discounts", label: "Arzanladyş soraglary", count: counts.discounts },
    { key: "promos", label: "Aksiýalar", count: counts.promos },
  ];

  const categories = [
    { value: "all", label: "Ähli kategoriýalar" },
    { value: "Diwanlar", label: "Diwanlar" },
    { value: "Ýatylýan otag", label: "Ýatylýan otag" },
    { value: "Aşhana", label: "Aşhana" },
    { value: "Şkaflar", label: "Şkaflar" },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Satuwlar & Bahalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Satuwlar, Bahalar we Arzanladyş Syýasaty
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Sargytlaryň gözegçiligi, katalog bahalarynyň dolandyryşy, VIP
            arzanladyş rugsady we marža seljermesi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.sales-pricing:export"
            label="Baha listi ýükle (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() => exportCsv("baha-listi", ["SKU","Haryt","Kategoriýa","Öz bahasy (TMT)","Satuw bahasy (TMT)","Marža %","Iň köp arzanladyş %"], filteredProducts.map((r) => [r.sku, r.name, r.category, r.costTmt, r.salePriceTmt, r.marginPercent, r.maxDiscountPercent]))}
          />
          <Button
            label="Täze aksiýa / Baha täzele"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setPromoModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aýlyk satuw (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.monthlySalesTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.ordersCount} sargyt • Ortaça çek {formatTmt(kpi.avgCheckTmt)}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Percent size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ortaça girdeji (Marža)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.avgMarginPercent}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.marginTrendText}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertCircle size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Arzanladyş soraglary
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingDiscountsCount} sorag
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Kommersiýa Dir. tassyklamasyna garaşýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Percent size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aktiw aksiýalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activePromosCount} aksiýa
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.activePromosSummary}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Mebel Bahalary we Satuw Gözegçiligi
          </Text>

          {/* Underline Tabs */}
          <View className="flex-row flex-wrap gap-5 border-b border-[#E2E8F0] mt-3">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  className={`pb-2.5 border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Search Bar + Category Filter */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4 relative z-20">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Mebel ady, SKU, kategoriýa ýa-da sargyt # boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setCategoryMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-ink">
                  {categories.find((c) => c.value === categoryFilter)?.label ??
                    "Ähli kategoriýalar"}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {categoryMenuOpen && (
                <View className="absolute right-0 top-[44px] w-[175px] bg-white border border-[#E2E8F0] rounded-[10px] py-1 shadow-sm z-30">
                  {categories.map((cat) => (
                    <Pressable
                      key={cat.value}
                      onPress={() => {
                        setCategoryFilter(cat.value);
                        setCategoryMenuOpen(false);
                      }}
                      className={`px-3 py-2 flex-row items-center justify-between ${
                        categoryFilter === cat.value ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          categoryFilter === cat.value
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {cat.label}
                      </Text>
                      {categoryFilter === cat.value && (
                        <Check size={13} color="#991B1B" />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Tab 1: Products Pricing Table */}
          {activeTab === "products" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[680px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="flex-1 min-w-[215px] text-[12px] font-semibold text-slate-600">
                    Mebel / SKU
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Öz bahasy
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Satuw bahasy
                  </Text>
                  <Text className="w-[68px] text-[12px] font-semibold text-slate-600">
                    Marža
                  </Text>
                  <Text className="w-[112px] text-[12px] font-semibold text-slate-600">
                    Arzanladyş limiti
                  </Text>
                  <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredProducts.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Haryt tapylmady"
                      description="Gözleg şertine laýyk gelýän mebel ýok."
                    />
                  </View>
                ) : (
                  filteredProducts.map((product) => {
                    const isSelected = selectedProduct?.sku === product.sku;
                    return (
                      <Pressable
                        key={product.sku}
                        onPress={() => handleSelectProduct(product)}
                        className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3 ${
                          isSelected
                            ? "bg-[#FEF2F2]/80 border-l-[3px] border-l-[#991B1B]"
                            : "bg-white"
                        }`}
                      >
                        <View className="flex-1 min-w-[215px] flex-row items-center gap-3 pr-2">
                          <FurnitureThumb type={product.iconType} />
                          <View className="flex-1">
                            <Text
                              className="text-[14px] font-semibold text-slate-ink"
                              numberOfLines={1}
                            >
                              {product.name}
                            </Text>
                            <Text className="text-[11.5px] text-slate-muted mt-0.5">
                              {product.sku}
                            </Text>
                          </View>
                        </View>

                        <Text className="w-[100px] text-[12.5px] text-slate-700">
                          {formatTmt(product.costTmt)}
                        </Text>

                        <Text className="w-[105px] text-[12.5px] font-semibold text-slate-ink">
                          {formatTmt(product.salePriceTmt)}
                        </Text>

                        <Text className="w-[68px] text-[12.5px] font-medium text-slate-ink">
                          {product.marginPercent.toFixed(1)}%
                        </Text>

                        <Text className="w-[112px] text-[12.5px] text-slate-700">
                          Maks. {product.maxDiscountPercent}%
                        </Text>

                        <View className="w-[96px] items-start">
                          {renderPricingStatusBadge(product.status)}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
          )}

          {/* Tab 2: Sales Orders */}
          {activeTab === "orders" && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[640px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                    Sargyt #
                  </Text>
                  <Text className="flex-1 min-w-[160px] text-[12px] font-semibold text-slate-600">
                    Müşderi
                  </Text>
                  <Text className="w-[140px] text-[12px] font-semibold text-slate-600">
                    Satyjy
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Jemi
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>
                {filteredOrders.map((ord) => (
                  <View
                    key={ord.id}
                    className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                  >
                    <Text className="w-[90px] text-[14px] font-bold text-slate-ink">
                      {ord.orderCode}
                    </Text>
                    <Text className="flex-1 min-w-[160px] text-[14px] font-semibold text-slate-ink">
                      {ord.customerName}
                    </Text>
                    <Text className="w-[140px] text-[12.5px] text-slate-700">
                      {ord.sellerName}
                    </Text>
                    <Text className="w-[110px] text-[12.5px] font-semibold text-slate-ink">
                      {ord.amountText}
                    </Text>
                    <View className="w-[105px] items-start">
                      <View className="px-2 py-0.5 rounded-[6px] bg-[#DCFCE7]">
                        <Text className="text-[11px] font-semibold text-[#15803D]">
                          {ord.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          {/* Tab 3: Discount Requests */}
          {activeTab === "discounts" && (
            <View className="mt-4 gap-3">
              {discountRequests.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Garaşýan arzanladyş soragy ýok"
                    description="Ähli VIP we korporatiw arzanladyş soraglary çözüldi."
                  />
                </View>
              ) : (
                discountRequests.map((req) => (
                  <View
                    key={req.id}
                    className="p-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row flex-wrap items-center justify-between gap-3"
                  >
                    <View className="flex-1 min-w-[220px] gap-1">
                      <View className="flex-row items-center gap-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          Sargyt {req.orderCode} • {req.sellerName}
                        </Text>
                        <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF3C7]">
                          <Text className="text-[11px] font-semibold text-[#B45309]">
                            {req.badgeText}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-[12.5px] text-slate-700">
                        {req.productName} ({req.sku}) —{" "}
                        {formatTmt(req.basePriceTmt)} →{" "}
                        <Text className="font-bold text-[#991B1B]">
                          {formatTmt(req.finalPriceTmt)}
                        </Text>
                      </Text>
                    </View>
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Button requires="commercial.sales-pricing:approve"
                        label="Tassykla"
                        size="sm"
                        onPress={() => handleDiscountDecision(req.id, "approve")}
                      />
                      <Button requires="commercial.sales-pricing:approve"
                        label="Ret et"
                        variant="secondary"
                        size="sm"
                        onPress={() => handleDiscountDecision(req.id, "reject")}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Tab 4: Active Promos */}
          {activeTab === "promos" && (
            <View className="mt-4 gap-3">
              {promos.map((promo) => (
                <View
                  key={promo.id}
                  className="p-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between gap-3"
                >
                  <View className="flex-1 gap-1">
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {promo.title}
                    </Text>
                    <Text className="text-[12px] text-slate-600">
                      {promo.scope} • Möhleti: {promo.validUntil}
                    </Text>
                  </View>
                  <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
                    <Text className="text-[12px] font-bold text-[#1D4ED8]">
                      {promo.discountLabel}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Discount Request */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              {activeDiscount
                ? `Arzanladyş Soragy — Sargyt ${activeDiscount.orderCode}`
                : "Arzanladyş Soraglary"}
            </Text>

            {activeDiscount ? (
              <>
                <View className="flex-row items-center gap-2 flex-wrap mt-2.5">
                  <Text className="text-[14px] font-medium text-slate-700">
                    {activeDiscount.sellerName} ({activeDiscount.sellerRole})
                  </Text>
                  <View className="px-2.5 py-0.5 rounded-[6px] bg-[#FEF3C7]">
                    <Text className="text-[11px] font-semibold text-[#B45309]">
                      {activeDiscount.badgeText}
                    </Text>
                  </View>
                </View>

                <View className="mt-4 gap-2.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12.5px] text-slate-muted">Mebel</Text>
                    <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                      {activeDiscount.productName} ({activeDiscount.sku})
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12.5px] text-slate-muted">
                      Esasy baha
                    </Text>
                    <Text className="text-[12.5px] font-semibold text-slate-ink">
                      {formatTmt(activeDiscount.basePriceTmt)}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12.5px] text-slate-muted">
                      Arzanladyş (-{activeDiscount.discountPercent}%)
                    </Text>
                    <Text className="text-[12.5px] font-semibold text-[#991B1B] text-right">
                      -{formatTmt(activeDiscount.discountAmountTmt)} (Jemi:{" "}
                      {formatTmt(activeDiscount.finalPriceTmt)})
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[12.5px] text-slate-muted">
                      Galan marža
                    </Text>
                    <Text className="text-[12.5px] font-semibold text-[#15803D] text-right">
                      {activeDiscount.marginStatusText}
                    </Text>
                  </View>
                </View>

                <View className="flex-row gap-2.5 mt-4">
                  <View className="flex-[65]">
                    <Button requires="commercial.sales-pricing:approve"
                      label="Tassyklap rugsat ber"
                      icon={<Check size={15} color="#FFFFFF" />}
                      loading={discountMutation.isPending}
                      onPress={() =>
                        handleDiscountDecision(activeDiscount.id, "approve")
                      }
                      fullWidth
                    />
                  </View>
                  <View className="flex-[35]">
                    <Button requires="commercial.sales-pricing:approve"
                      label="Ret et"
                      variant="secondary"
                      loading={discountMutation.isPending}
                      onPress={() =>
                        handleDiscountDecision(activeDiscount.id, "reject")
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </>
            ) : (
              <View className="mt-3.5 px-3 py-3 rounded-[8px] bg-[#ECFDF5] border border-[#D1FAE5] flex-row items-center gap-2">
                <CheckCircle2 size={16} color="#15803D" />
                <Text className="text-[12.5px] font-semibold text-[#15803D] flex-1">
                  Ähli arzanladyş soraglary çözüldi.
                </Text>
              </View>
            )}
          </Card>

          {/* Card 2: Quick Price & Promo Management */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Çalt Baha & Aksiýa Dolandyryşy
            </Text>

            <View className="mt-3.5 relative z-20">
              <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                Kategoriýa / Haryt
              </Text>
              <Pressable
                onPress={() => setQuickProductMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 bg-white"
              >
                <Text
                  className="text-[12.5px] text-slate-ink flex-1"
                  numberOfLines={1}
                >
                  {selectedProduct
                    ? `${selectedProduct.name} (${selectedProduct.sku})`
                    : "Haryt saýla"}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {quickProductMenuOpen && (
                <View className="absolute left-0 right-0 top-[62px] bg-white border border-[#E2E8F0] rounded-[8px] py-1 shadow-sm z-30">
                  {products.map((p) => (
                    <Pressable
                      key={p.sku}
                      onPress={() => {
                        handleSelectProduct(p);
                        setQuickProductMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedProduct?.sku === p.sku ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          selectedProduct?.sku === p.sku
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {p.name} ({p.sku})
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View className="flex-row gap-2.5 mt-3">
              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Täze baha (TMT)
                </Text>
                <TextInput
                  value={newPriceInput}
                  onChangeText={setNewPriceInput}
                  placeholder="18 400 TMT"
                  placeholderTextColor="#94A3B8"
                  className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
                />
              </View>
              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Maks. arzanladyş
                </Text>
                <TextInput
                  value={maxDiscountInput}
                  onChangeText={setMaxDiscountInput}
                  placeholder="5%"
                  placeholderTextColor="#94A3B8"
                  className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
                />
              </View>
            </View>

            {/* Auto-sync Checkbox */}
            <Pressable
              onPress={() => setAutoSyncLogoTiger((prev) => !prev)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: autoSyncLogoTiger }}
              className="flex-row items-center gap-2.5 mt-3.5"
            >
              <View
                className={`w-4 h-4 rounded-[4px] border items-center justify-center ${
                  autoSyncLogoTiger
                    ? "bg-[#16A34A] border-[#16A34A]"
                    : "bg-white border-slate-300"
                }`}
              >
                {autoSyncLogoTiger && <Check size={11} color="#FFFFFF" />}
              </View>
              <Text className="text-[12.5px] text-slate-700 flex-1">
                Logo Tiger ERP bahasyny awtomatiki täzele
              </Text>
            </Pressable>

            <View className="mt-4">
              <Button requires="commercial.sales-pricing:edit"
                label="Bahany ýatda sakla & Logo Tiger-e geçir"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={updatePriceMutation.isPending}
                onPress={handleSavePrice}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: New Promo / Price Update */}
      <ModalSheet
        visible={promoModalOpen}
        title="Täze Aksiýa ýa-da Baha Täzeleme"
        subtitle="Mebel kategoriýalary üçin täze arzanladyş aksiýasyny döretmek"
        onClose={() => setPromoModalOpen(false)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Aksiýanyň ady
            </Text>
            <TextInput
              value={promoTitle}
              onChangeText={setPromoTitle}
              placeholder="Mysal: Täze ýyl VIP Diwan aksiýasy"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Arzanladyş göterimi (%)
            </Text>
            <TextInput
              value={promoDiscount}
              onChangeText={setPromoDiscount}
              keyboardType="numeric"
              placeholder="5"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setPromoModalOpen(false)}
            />
            <Button
              label="Aksiýany aktiwleşdir"
              onPress={() => {
                if (!promoTitle.trim()) {
                  showToast("Aksiýanyň adyny giriziň", "error");
                  return;
                }
                notConnected("Aksiýa döretmek");
              }}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
