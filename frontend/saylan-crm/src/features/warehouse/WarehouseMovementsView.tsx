import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  LogIn,
  LogOut,
  Plus,
  Search,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useCreateWarehouseMovementMutation,
  useDownloadMovementWaybillMutation,
  useWarehouseMovementsQuery,
} from "@/hooks/useWarehouseQueries";
import { recentDayLabels } from "@/lib/dates";
import { exportCsv } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { WarehouseMovementsTabKey } from "@/types/warehouse";

const PRODUCT_OPTIONS = [
  {
    label: "Ugolok Diwan Loft (SKU-402)",
    name: "Ugolok Diwan Loft (Çal)",
    sku: "SKU-402",
    zone: "A-Zolagy • P-04",
  },
  {
    label: "Ýatylýan mebel MDF (SKU-118)",
    name: "Ýatylýan mebel MDF",
    sku: "SKU-118",
    zone: "B-Zolagy • P-12",
  },
  {
    label: "Aşhana stoly (SKU-205)",
    name: "Aşhana stoly (6 oturgyç)",
    sku: "SKU-205",
    zone: "C-Zolagy • P-02",
  },
  {
    label: "Tumboçka MDF (SKU-310)",
    name: "Tumboçka MDF",
    sku: "SKU-310",
    zone: "B-Zolagy • P-08",
  },
  {
    label: "Krowat MDF Premium (SKU-112)",
    name: "Krowat MDF Premium",
    sku: "SKU-112",
    zone: "A-Zolagy • P-09",
  },
];

const INBOUND_SOURCES = [
  "MDF-Turkmen (Üpjünçi)",
  "Furnitura-Mebel",
  "Saýlan Önümçilik Sehi",
];

const OUTBOUND_SOURCES = [
  "Sargyt #1024 (Serdar N.)",
  "Sargyt #1025 (Serdar N.)",
  "Sargyt #1027 (Batyr A.)",
];

const DATE_OPTIONS = [...recentDayLabels(3), "Ähli seneler"];

export function WarehouseMovementsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<WarehouseMovementsTabKey>("all");
  const [selectedDate, setSelectedDate] = useState(DATE_OPTIONS[0]);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");

  // Quick Registration form state (Right Card)
  const [formType, setFormType] = useState<"in" | "out">("in");
  const [selectedProductIdx, setSelectedProductIdx] = useState(0);
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [selectedSource, setSelectedSource] = useState(INBOUND_SOURCES[0]);
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const [quantityText, setQuantityText] = useState("4 sany");
  const [zoneText, setZoneText] = useState("A-Zolagy • P-04");
  const [waybillNo, setWaybillNo] = useState("#NK-2026-843");
  const [syncLogoTiger, setSyncLogoTiger] = useState(true);

  const effectiveSearch = (localSearch || globalSearch).trim();

  const { data, isLoading, refetch } = useWarehouseMovementsQuery({
    type: activeTab,
    date: selectedDate,
    search: effectiveSearch,
  });

  const createMovementMutation = useCreateWarehouseMovementMutation();
  const waybillPdfMutation = useDownloadMovementWaybillMutation();

  const currentProduct = PRODUCT_OPTIONS[selectedProductIdx];
  const sourceOptions = formType === "in" ? INBOUND_SOURCES : OUTBOUND_SOURCES;

  const handleToggleFormType = (nextType: "in" | "out") => {
    setFormType(nextType);
    setSourceMenuOpen(false);
    setSelectedSource(
      nextType === "in" ? INBOUND_SOURCES[0] : OUTBOUND_SOURCES[0]
    );
    setQuantityText(nextType === "in" ? "4 sany" : "1 toplum");
  };

  const handleSubmitMovement = async () => {
    if (!quantityText.trim()) {
      showToast("Mukdary giriziň", "error");
      return;
    }
    try {
      const res = await createMovementMutation.mutateAsync({
        type: formType,
        productName: currentProduct.name,
        sku: currentProduct.sku,
        sourceOrOrder: selectedSource,
        quantityText,
        zone: zoneText,
        waybillNo,
        syncLogoTiger,
      });
      const nextNum =
        (Number(waybillNo.replace(/[^0-9]/g, "").slice(-3)) || 843) + 1;
      setWaybillNo(`#NK-2026-${nextNum}`);
      showToast(res.message, "success");
    } catch {
      showToast("Amaly resmileşdirmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handlePrintWaybill = async (docId?: string) => {
    const targetId = docId || waybillNo.replace("#", "");
    try {
      const res = await waybillPdfMutation.mutateAsync(targetId);
      showToast(res.message, "success");
    } catch {
      showToast("Nakladnoý PDF taýýarlamakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Giriş we çykyş amallary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, items } = data;

  const tabs: { key: WarehouseMovementsTabKey; label: string }[] = [
    { key: "all", label: `Ähli amallar (${tabCounts.all})` },
    { key: "in", label: `Girişler (+${tabCounts.inCount})` },
    { key: "out", label: `Çykyşlar (-${tabCounts.outCount})` },
    { key: "pending", label: `Garaşylýan (${tabCounts.pendingCount})` },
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
              Giriş & Çykyş
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Sklad Giriş we Çykyş Amallary
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Üpjünçilerden kabul edilen harytlar, eltip berijilere çykarylan
            sargytlar we nakladnoý gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="warehouse.movements:export"
            label="Hasabat ýükle (Excel/PDF)"
            variant="secondary"
            icon={<Download size={15} color="#334155" />}
            onPress={() =>
              exportCsv(
                "giris-cykys",
                ["Wagt", "Kod", "Görnüşi", "Haryt", "SKU", "Sany", "Zona", "Nakladnoý", "Status"],
                data.items.map((r) => [
                  r.dateTime,
                  r.code,
                  r.type === "in" ? "Giriş" : "Çykyş",
                  r.productName,
                  r.sku,
                  r.quantityNum,
                  r.zone,
                  r.waybillNo,
                  r.status,
                ])
              )
            }
          />
          <Button
            label="Täze giriş / Çykyş"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => {
              handleToggleFormType("in");
              showToast("Sag tarapdaky çalt resmileşdiriş formasy taýýar", "info");
            }}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <LogIn size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu günki giriş
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            +{kpi.todayIn} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.todayInWaybills} nakladnoý • Üpjünçilerden
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <LogOut size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu günki çykyş
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            -{kpi.todayOut} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.todayOutOrders} sargyt • Eltip berişe çykdy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ArrowLeftRight size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aýlyk jemi hereket
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.monthlyTotal} amal
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dekabr • {kpi.monthlyIn} giriş, {kpi.monthlyOut} çykyş
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#10B981" />
            <Text className="text-[14px] font-medium text-slate-600">
              Logo Tiger status
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.logoTigerPercent}% Deň
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ähli nakladnoýlar geçirildi
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Giriş we Çykyş Amallarynyň Sanawy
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
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Search Bar + Date Picker */}
          <View className="flex-row items-center gap-3 mt-4 z-20">
            <View className="flex-1 flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Nakladnoý #, haryt, üpjünçi ýa-da SKU boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setDateMenuOpen((prev) => !prev)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Calendar size={14} color="#64748B" />
                <Text className="text-[14px] font-medium text-slate-700">
                  {selectedDate}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {dateMenuOpen && (
                <View className="absolute right-0 top-11 w-44 rounded-[10px] border border-[#E2E8F0] bg-white py-1 z-30 shadow-md">
                  {DATE_OPTIONS.map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => {
                        setSelectedDate(d);
                        setDateMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedDate === d ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[14px] ${
                          selectedDate === d
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {d}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[680px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="w-[108px] text-[12px] font-semibold text-slate-600">
                  Sene / Amal #
                </Text>
                <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                  Görnüşi
                </Text>
                <Text className="flex-1 min-w-[165px] text-[12px] font-semibold text-slate-600">
                  Mebel / Haryt
                </Text>
                <Text className="w-[155px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi / Sargyt
                </Text>
                <Text className="w-[78px] text-[12px] font-semibold text-slate-600">
                  Mukdar
                </Text>
                <Text className="w-[112px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {items.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Amal tapylmady"
                    description="Saýlanan tab ýa-da gözleg şertine laýyk amal ýok."
                  />
                </View>
              ) : (
                items.map((mov) => {
                  const isIn = mov.type === "in";
                  const isPending = mov.status === "Garaşylýar";
                  return (
                    <ActionPressable requires="warehouse.movements:export"
                      key={mov.id}
                      onPress={() => handlePrintWaybill(mov.id)}
                      className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="w-[108px]">
                        <Text className="text-[12.5px] font-semibold text-slate-ink">
                          {mov.dateTime}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {mov.code}
                        </Text>
                      </View>

                      <View className="w-[88px] items-start">
                        <View
                          className={`flex-row items-center gap-1 px-2.5 py-1 rounded-[6px] ${
                            isIn ? "bg-[#DCFCE7]" : "bg-[#FEE2E2]"
                          }`}
                        >
                          {isIn ? (
                            <ArrowDown size={11} color="#15803D" />
                          ) : (
                            <ArrowUp size={11} color="#B91C1C" />
                          )}
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              isIn ? "text-[#15803D]" : "text-[#B91C1C]"
                            }`}
                          >
                            {isIn ? "Giriş" : "Çykyş"}
                          </Text>
                        </View>
                      </View>

                      <Text
                        className="flex-1 min-w-[165px] text-[14px] font-semibold text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {mov.productName}
                      </Text>

                      <Text
                        className="w-[155px] text-[12.5px] text-slate-600 pr-2"
                        numberOfLines={1}
                      >
                        {mov.sourceOrOrder}
                      </Text>

                      <Text
                        className={`w-[78px] text-[12.5px] font-bold ${
                          isIn ? "text-[#15803D]" : "text-[#B91C1C]"
                        }`}
                      >
                        {mov.quantityText}
                      </Text>

                      <View className="w-[112px] items-start">
                        <View
                          className={`px-2.5 py-1 rounded-[6px] ${
                            isPending ? "bg-[#FEF3C7]" : "bg-[#DCFCE7]"
                          }`}
                        >
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              isPending ? "text-[#B45309]" : "text-[#15803D]"
                            }`}
                          >
                            {isPending ? "Garaşylýar" : `✓ ${mov.status}`}
                          </Text>
                        </View>
                      </View>
                    </ActionPressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Card (35%): Quick Registration Form */}
        <Card className={isWide ? "flex-[35] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Çalt Giriş / Çykyş Resmileşdirmek
          </Text>

          {/* Segmented Toggle */}
          <View className="flex-row gap-2 mt-4">
            <Pressable
              onPress={() => handleToggleFormType("in")}
              accessibilityRole="button"
              className={`flex-1 flex-row items-center justify-center gap-1.5 h-11 lg:h-9 rounded-[10px] border ${
                formType === "in"
                  ? "bg-[#991B1B] border-[#991B1B]"
                  : "bg-white border-[#CBD5E1]"
              }`}
            >
              <ArrowDown
                size={14}
                color={formType === "in" ? "#FFFFFF" : "#334155"}
              />
              <Text
                className={`text-[12.5px] font-semibold ${
                  formType === "in" ? "text-white" : "text-slate-700"
                }`}
              >
                Giriş (Kabul)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleToggleFormType("out")}
              accessibilityRole="button"
              className={`flex-1 flex-row items-center justify-center gap-1.5 h-11 lg:h-9 rounded-[10px] border ${
                formType === "out"
                  ? "bg-[#991B1B] border-[#991B1B]"
                  : "bg-white border-[#CBD5E1]"
              }`}
            >
              <ArrowUp
                size={14}
                color={formType === "out" ? "#FFFFFF" : "#334155"}
              />
              <Text
                className={`text-[12.5px] font-semibold ${
                  formType === "out" ? "text-white" : "text-slate-700"
                }`}
              >
                Çykyş (Sargyt)
              </Text>
            </Pressable>
          </View>

          <View className="gap-3.5 mt-4">
            {/* Product Dropdown */}
            <View className="gap-1.5 z-30">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Mebel / Haryt
              </Text>
              <Pressable
                onPress={() => {
                  setProductMenuOpen((p) => !p);
                  setSourceMenuOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
              >
                <Text
                  className="text-[14px] text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {currentProduct.label}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {productMenuOpen && (
                <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                  {PRODUCT_OPTIONS.map((opt, idx) => (
                    <Pressable
                      key={opt.sku}
                      onPress={() => {
                        setSelectedProductIdx(idx);
                        setZoneText(opt.zone);
                        setProductMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedProductIdx === idx ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedProductIdx === idx
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Supplier / Source Dropdown */}
            <View className="gap-1.5 z-20">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                {formType === "in" ? "Üpjünçi / Çeşme" : "Sargyt / Eltip beriji"}
              </Text>
              <Pressable
                onPress={() => {
                  setSourceMenuOpen((p) => !p);
                  setProductMenuOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
              >
                <Text
                  className="text-[14px] text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {selectedSource}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {sourceMenuOpen && (
                <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                  {sourceOptions.map((src) => (
                    <Pressable
                      key={src}
                      onPress={() => {
                        setSelectedSource(src);
                        setSourceMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedSource === src ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedSource === src
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {src}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Side-by-side Quantity & Zone */}
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Mukdar
                </Text>
                <TextInput
                  value={quantityText}
                  onChangeText={setQuantityText}
                  placeholder="4 sany"
                  placeholderTextColor="#94A3B8"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
                />
              </View>
              <View className="flex-1 gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Polka / Zolak
                </Text>
                <TextInput
                  value={zoneText}
                  onChangeText={setZoneText}
                  placeholder="A-Zolagy • P-04"
                  placeholderTextColor="#94A3B8"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
                />
              </View>
            </View>

            {/* Waybill Number */}
            <View className="gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Nakladnoý belgisi
              </Text>
              <TextInput
                value={waybillNo}
                onChangeText={setWaybillNo}
                placeholder="#NK-2026-843"
                placeholderTextColor="#94A3B8"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>

            {/* Auto-sync Checkbox */}
            <Pressable
              onPress={() => setSyncLogoTiger((prev) => !prev)}
              accessibilityRole="checkbox"
              className="flex-row items-center gap-2.5 py-1"
            >
              <View
                className={`w-5 h-5 rounded-[5px] items-center justify-center border ${
                  syncLogoTiger
                    ? "bg-[#15803D] border-[#15803D]"
                    : "bg-white border-[#CBD5E1]"
                }`}
              >
                {syncLogoTiger && <Check size={13} color="#FFFFFF" />}
              </View>
              <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                Logo Tiger ERP-a awtomatiki geçir
              </Text>
            </Pressable>

            {/* Action Buttons */}
            <View className="gap-2.5 pt-1">
              <Button requires="warehouse.movements:edit"
                label="Amaly tassykla we galyndyny täzele"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={createMovementMutation.isPending}
                onPress={handleSubmitMovement}
                fullWidth
              />
              <Button requires="warehouse.movements:export"
                label="Nakladnoý çap et (PDF)"
                variant="secondary"
                loading={waybillPdfMutation.isPending}
                onPress={() => handlePrintWaybill()}
                fullWidth
              />
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
