import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Banknote,
  Check,
  ChevronDown,
  Factory,
  FileSpreadsheet,
  MessageSquare,
  Package,
  Phone,
  Plus,
  Search,
  Truck,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateLogisticsOrderMutation,
  useLogisticsOrdersQuery,
  useUpdateLogisticsOrderStageMutation,
} from "@/hooks/useLogisticsQueries";
import { callPhone, exportCsv, openWhatsApp } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  LogisticsOrderItem,
  LogisticsOrderStage,
  LogisticsOrderStatusKey,
} from "@/types/logistics";

type OrderTabKey = "all" | "in_production" | "in_transit" | "customs";

const QUICK_SUPPLIERS = [
  { label: "Istikbal Mebel (Türkiýe)", name: "Istikbal Mebel", country: "Türkiýe" },
  { label: "Bellona Factory (Türkiýe)", name: "Bellona Factory", country: "Türkiýe" },
  { label: "Alfemo Furniture (Türkiýe)", name: "Alfemo Furniture", country: "Türkiýe" },
  { label: "Foshan Loft Factory (Hytaý)", name: "Foshan Loft Factory", country: "Hytaý" },
  { label: "Guangzhou Modern (Hytaý)", name: "Guangzhou Modern", country: "Hytaý" },
];

const TRANSPORT_OPTIONS = [
  "TIR (Ýerüsti)",
  "Deňiz / TIR",
  "Deňiz (Konteýner)",
];

const STAGE_STEPS: { stage: LogisticsOrderStage; label: string }[] = [
  { stage: 1, label: "Sargyt" },
  { stage: 2, label: "Ýüklendi" },
  { stage: 3, label: "Gümrük" },
  { stage: 4, label: "Sklad" },
];

function formatUsdSpaced(amount: number): string {
  return `$${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

function renderOrderStatusPill(
  statusKey: LogisticsOrderStatusKey,
  label: string
) {
  if (statusKey === "customs") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] self-start">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          {label}
        </Text>
      </View>
    );
  }
  if (statusKey === "in_transit") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE] self-start">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          {label}
        </Text>
      </View>
    );
  }
  if (statusKey === "warehouse") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          {label}
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9] self-start">
      <Text className="text-[11.5px] font-semibold text-[#475569]">
        {label}
      </Text>
    </View>
  );
}

export function LogisticsOrdersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<OrderTabKey>("all");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("IMP-2026-48");

  // Quick order card state
  const [quickSupplierIdx, setQuickSupplierIdx] = useState(0);
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [quickQtyText, setQuickQtyText] = useState("30 toplum");
  const [quickTransportIdx, setQuickTransportIdx] = useState(0);
  const [quickTransportOpen, setQuickTransportOpen] = useState(false);

  // Modals
  const [newOrderModalOpen, setNewOrderModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  // Full new order modal fields
  const [modalSupplierIdx, setModalSupplierIdx] = useState(0);
  const [modalQty, setModalQty] = useState("36");
  const [modalTotalUsd, setModalTotalUsd] = useState("19800");
  const [modalTransport, setModalTransport] = useState("TIR (Ýerüsti)");
  const [modalEta, setModalEta] = useState("24 Ýanwar");

  const { data, isLoading, refetch } = useLogisticsOrdersQuery({
    status: activeTab === "all" ? undefined : activeTab,
    country: countryFilter === "all" ? undefined : countryFilter,
  });

  const createOrderMutation = useCreateLogisticsOrderMutation();
  const updateStageMutation = useUpdateLogisticsOrderStageMutation();

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const list = data?.items ?? [];
    if (!effectiveSearch) return list;
    return list.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(effectiveSearch) ||
        o.supplierName.toLowerCase().includes(effectiveSearch) ||
        o.country.toLowerCase().includes(effectiveSearch) ||
        o.containerDriver.toLowerCase().includes(effectiveSearch) ||
        o.invoiceNo.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.items, effectiveSearch]);

  const selectedOrder: LogisticsOrderItem | null = useMemo(() => {
    const items = data?.items ?? [];
    return (
      items.find((o) => o.id === selectedId) ??
      filteredItems[0] ??
      items[0] ??
      null
    );
  }, [data?.items, selectedId, filteredItems]);

  const handleQuickCreateOrder = async () => {
    const supplier = QUICK_SUPPLIERS[quickSupplierIdx];
    const parsedQty = parseInt(quickQtyText.replace(/[^\d]/g, ""), 10);
    if (!parsedQty) {
      showToast("Sany dogry giriziň", "error");
      return;
    }
    try {
      const res = await createOrderMutation.mutateAsync({
        supplierName: supplier.name,
        country: supplier.country,
        qty: parsedQty,
        transportType: TRANSPORT_OPTIONS[quickTransportIdx],
      });
      setSelectedId(res.order.id);
      showToast(res.message, "success");
    } catch {
      showToast("Täze sargyt döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleModalCreateOrder = async () => {
    const supplier = QUICK_SUPPLIERS[modalSupplierIdx];
    const parsedQty = parseInt(modalQty, 10);
    if (!parsedQty) {
      showToast("Sany dogry giriziň", "error");
      return;
    }
    const parsedTotal = parseInt(modalTotalUsd, 10) || parsedQty * 540;
    try {
      const res = await createOrderMutation.mutateAsync({
        supplierName: supplier.name,
        country: supplier.country,
        qty: parsedQty,
        transportType: modalTransport,
        totalUsd: parsedTotal,
        etaShort: modalEta.trim(),
      });
      setSelectedId(res.order.id);
      setNewOrderModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Täze sargyt döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSelectStage = async (stage: LogisticsOrderStage) => {
    if (!selectedOrder || selectedOrder.stage === stage) return;
    try {
      const res = await updateStageMutation.mutateAsync({
        id: selectedOrder.id,
        stage,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Tapgyry täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Daşary ýurt sargytlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts, countries } = data;

  const tabs: { key: OrderTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: counts.all },
    {
      key: "in_production",
      label: "Önümçilikde",
      count: counts.inProduction,
    },
    { key: "in_transit", label: "Ýolda", count: counts.inTransit },
    { key: "customs", label: "Gümrükde", count: counts.customs },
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
              Daşary ýurt sargytlary
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Daşary Ýurt Sargytlary we Üpjünçiler
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Türkiýe, Hytaý we beýleki zawodlara berlen sargytlar, önümçilik
            ýagdaýy, ýükleme seneleri we konteýner yzarlaýyşy.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="logistics.orders:export"
            label="Sargyt sanawy (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() => exportCsv("dasary-yurt-sargytlar", ["Sargyt","Üpjünçi","Ýurt","Ulag","Sany","Jemi (USD)","Tölenen %","Gelmeli","Status"], filteredItems.map((r) => [r.orderCode, r.supplierName, r.country, r.transportLabel, r.qty, r.totalUsd, r.paidPercent, r.etaFull, r.statusLabel]))}
          />
          <Button requires="logistics.orders:edit"
            label="Täze daşary ýurt sargydy"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setNewOrderModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw sargytlar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.activeOrdersCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.activeOrdersSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Factory size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Önümçilikde (Zawodda)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.inProductionCount} sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.inProductionSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ýolda / Konteýnerde
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.inTransitContainers} konteýner
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.inTransitSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Banknote size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Jemi sargyt bahasy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.totalOrdersValueUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.totalOrdersValueSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Foreign Orders Table */}
        <Card
          className={
            isWide
              ? "flex-[64] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Daşary Ýurt Sargytlarynyň Sanawy
            </Text>

            {/* Underline Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3 border-b border-[#E2E8F0]"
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
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Search + Country Dropdown */}
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2.5 z-20">
              <View className="flex-1 min-w-[210px] flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                <Search size={15} color="#94A3B8" />
                <TextInput
                  value={localSearch}
                  onChangeText={setLocalSearch}
                  placeholder="Sargyt #, zawod, ýurt ýa-da konteýner boýunça gözleg..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                />
              </View>

              <View className="relative">
                <Pressable
                  onPress={() => setCountryMenuOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white flex-row items-center gap-2"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {countryFilter === "all" ? "Ähli ýurtlar" : countryFilter}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {countryMenuOpen ? (
                  <View className="absolute right-0 top-11 w-40 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-md z-30">
                    <Pressable
                      onPress={() => {
                        setCountryFilter("all");
                        setCountryMenuOpen(false);
                      }}
                      className={`px-3.5 py-2 ${
                        countryFilter === "all" ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          countryFilter === "all"
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        Ähli ýurtlar
                      </Text>
                    </Pressable>
                    {countries.map((c) => (
                      <Pressable
                        key={c}
                        onPress={() => {
                          setCountryFilter(c);
                          setCountryMenuOpen(false);
                        }}
                        className={`px-3.5 py-2 ${
                          countryFilter === c ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            countryFilter === c
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {c}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          {/* Table */}
          {filteredItems.length === 0 ? (
            <View className="px-5 pb-6">
              <EmptyState
                title="Sargyt tapylmady"
                description="Saýlanan filtr ýa-da gözleg boýunça daşary ýurt sargydy ýok."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[680px] flex-1">
                {/* Table Header */}
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="w-[155px] text-[12px] font-semibold text-slate-600">
                    Sargyt / Zawod
                  </Text>
                  <Text className="flex-1 min-w-[130px] text-[12px] font-semibold text-slate-600">
                    Ýurt & Ulag
                  </Text>
                  <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                    Mukdar
                  </Text>
                  <Text className="w-[90px] text-[12px] font-semibold text-slate-600">
                    Jemi baha
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Geljek senesi
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {/* Table Rows */}
                {filteredItems.map((order, idx) => {
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <Pressable
                      key={order.id}
                      onPress={() => setSelectedId(order.id)}
                      accessibilityRole="button"
                      className={`crm-row flex-row items-center px-5 py-3.5 ${
                        idx < filteredItems.length - 1
                          ? "border-b border-[#E2E8F0]"
                          : ""
                      } ${isSelected ? "bg-[#FEF2F2]" : "bg-white"}`}
                      style={
                        isSelected
                          ? { borderLeftWidth: 3, borderLeftColor: "#991B1B" }
                          : { borderLeftWidth: 3, borderLeftColor: "transparent" }
                      }
                    >
                      <View className="w-[155px] pr-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {order.orderCode}
                        </Text>
                        <Text
                          className="text-[11.5px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          {order.supplierName}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[130px] pr-2">
                        <Text className="text-[14px] font-medium text-slate-ink">
                          {order.country} • {order.transportLabel}
                        </Text>
                      </View>

                      <View className="w-[90px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {order.qty} toplum
                        </Text>
                      </View>

                      <View className="w-[90px] pr-2">
                        <Text className="text-[14px] font-semibold text-slate-ink">
                          {formatUsdSpaced(order.totalUsd)}
                        </Text>
                      </View>

                      <View className="w-[100px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {order.etaShort}
                        </Text>
                      </View>

                      <View className="w-[110px]">
                        {renderOrderStatusPill(
                          order.statusKey,
                          order.statusLabel
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={`crm-stack ${isWide ? "flex-[36] gap-4" : "gap-4"}`}>
          {/* Card 1: Selected Order Detail + 4-Step Stepper */}
          {selectedOrder ? (
            <Card className="rounded-[12px] gap-4">
              <View className="gap-1">
                <View className="flex-row items-center justify-between gap-2 flex-wrap">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    Saýlanan Sargyt — {selectedOrder.orderCode}
                  </Text>
                  {renderOrderStatusPill(
                    selectedOrder.statusKey,
                    selectedOrder.statusLabel
                  )}
                </View>
                <Text className="text-[12.5px] text-slate-muted">
                  {selectedOrder.supplierName} (
                  {selectedOrder.supplierCityCountry})
                </Text>
              </View>

              <View className="gap-2.5">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Konteýner / TIR
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOrder.containerDriver}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Invoice belgisi
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOrder.invoiceNo} ({selectedOrder.qty} toplum)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Zawod bahasy
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-[#15803D] text-right">
                    {formatUsdSpaced(selectedOrder.totalUsd)} (Tölendi:{" "}
                    {selectedOrder.paidPercent}%)
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Ýol & Gümrük
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatUsdSpaced(selectedOrder.customsUsd)} (
                    {selectedOrder.customsPoint})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-[12.5px] text-slate-muted">
                    Garaşylýan sene
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedOrder.etaFull}
                  </Text>
                </View>
              </View>

              {/* 4-Step Horizontal Shipment Stepper */}
              <View className="pt-1 pb-1">
                <View className="flex-row items-center">
                  {STAGE_STEPS.map((step, i) => {
                    const isCompleted = selectedOrder.stage > step.stage;
                    const isCurrent = selectedOrder.stage === step.stage;
                    const isReached = selectedOrder.stage >= step.stage;
                    const lineActive = selectedOrder.stage > step.stage;
                    return (
                      <React.Fragment key={step.stage}>
                        <ActionPressable requires="logistics.orders:edit" whenDenied="disable"
                          onPress={() => handleSelectStage(step.stage)}
                        accessibilityLabel={`Tapgyr: ${step.stage}`}
                          accessibilityRole="button"
                          className="items-center"
                        >
                          <View
                            className={`w-5 h-5 rounded-full items-center justify-center ${
                              isReached
                                ? "bg-[#991B1B]"
                                : "bg-white border-2 border-[#CBD5E1]"
                            }`}
                          >
                            {isCompleted ? (
                              <Check size={11} color="#FFFFFF" strokeWidth={3} />
                            ) : isCurrent ? (
                              <View className="w-2 h-2 rounded-full bg-white" />
                            ) : null}
                          </View>
                        </ActionPressable>
                        {i < STAGE_STEPS.length - 1 ? (
                          <View
                            className={`flex-1 h-[2px] ${
                              lineActive ? "bg-[#991B1B]" : "bg-[#CBD5E1]"
                            }`}
                          />
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </View>

                <View className="flex-row items-center justify-between mt-1.5">
                  {STAGE_STEPS.map((step) => {
                    const isCompleted = selectedOrder.stage > step.stage;
                    const isCurrent = selectedOrder.stage === step.stage;
                    return (
                      <ActionPressable requires="logistics.orders:edit" whenDenied="disable"
                        key={step.stage}
                        onPress={() => handleSelectStage(step.stage)}
                      >
                        <Text
                          className={`text-[11px] ${
                            isCurrent
                              ? "font-bold text-[#991B1B]"
                              : isCompleted
                              ? "font-medium text-slate-600"
                              : "font-medium text-slate-400"
                          }`}
                        >
                          {step.label}
                          {isCompleted ? " ✓" : ""}
                        </Text>
                      </ActionPressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-2.5">
                <Button
                  label="Invoice & Swerka aç"
                  fullWidth
                  onPress={() => router.push("/logistics/invoices" as never)}
                />
                <Button
                  label="Zawod / Üpjünçi bilen habarlaş"
                  variant="secondary"
                  fullWidth
                  onPress={() => setContactModalOpen(true)}
                />
              </View>
            </Card>
          ) : null}

          {/* Card 2: Quick Import Order Form */}
          <Card className="rounded-[12px] gap-3.5">
            <Text className="text-[16px] font-bold text-slate-ink">
              Çalt Import Sargydy Goşmak
            </Text>

            {/* Supplier Dropdown */}
            <View className="gap-1.5 z-20">
              <Text className="text-[12px] font-medium text-slate-600">
                Zawod / Üpjünçi
              </Text>
              <Pressable
                onPress={() => {
                  setQuickSupplierOpen((prev) => !prev);
                  setQuickTransportOpen(false);
                }}
                accessibilityRole="button"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
              >
                <Text
                  className="text-[14px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {QUICK_SUPPLIERS[quickSupplierIdx].label}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {quickSupplierOpen ? (
                <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                  {QUICK_SUPPLIERS.map((s, idx) => (
                    <Pressable
                      key={s.label}
                      onPress={() => {
                        setQuickSupplierIdx(idx);
                        setQuickSupplierOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        idx === quickSupplierIdx ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          idx === quickSupplierIdx
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {s.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Side-by-side Quantity & Transport Type */}
            <View className="flex-row gap-2.5 z-10">
              <View className="flex-1 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Mukdar
                </Text>
                <TextInput
                  value={quickQtyText}
                  onChangeText={setQuickQtyText}
                  placeholder="30 toplum"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
                />
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Ulag görnüşi
                </Text>
                <Pressable
                  onPress={() => {
                    setQuickTransportOpen((prev) => !prev);
                    setQuickSupplierOpen(false);
                  }}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
                >
                  <Text
                    className="text-[14px] font-medium text-slate-ink flex-1 pr-1"
                    numberOfLines={1}
                  >
                    {TRANSPORT_OPTIONS[quickTransportIdx]}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
              </View>
            </View>

            {quickTransportOpen ? (
              <View className="rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
                {TRANSPORT_OPTIONS.map((opt, idx) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setQuickTransportIdx(idx);
                      setQuickTransportOpen(false);
                    }}
                    className={`px-3 py-2 ${
                      idx === quickTransportIdx ? "bg-[#FEF2F2]" : ""
                    }`}
                  >
                    <Text
                      className={`text-[12.5px] ${
                        idx === quickTransportIdx
                          ? "font-semibold text-[#991B1B]"
                          : "text-slate-700"
                      }`}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Button requires="logistics.orders:edit"
              label="Täze sargyt döret"
              icon={<Plus size={15} color="#FFFFFF" />}
              fullWidth
              loading={createOrderMutation.isPending}
              onPress={handleQuickCreateOrder}
            />
          </Card>
        </View>
      </View>

      {/* Modal: Full New Foreign Order */}
      <ModalSheet
        visible={newOrderModalOpen}
        title="Täze daşary ýurt sargydy"
        subtitle="Zawod, mukdar, ulag görnüşi we garaşylýan geljek senesini giriziň"
        onClose={() => setNewOrderModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-semibold text-slate-700">
              Zawod / Üpjünçi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {QUICK_SUPPLIERS.map((s, idx) => (
                <Pressable
                  key={s.label}
                  onPress={() => setModalSupplierIdx(idx)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    modalSupplierIdx === idx
                      ? "bg-[#991B1B] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      modalSupplierIdx === idx ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {s.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Mukdar (toplum)
              </Text>
              <TextInput
                value={modalQty}
                onChangeText={setModalQty}
                keyboardType="numeric"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Jemi baha (USD)
              </Text>
              <TextInput
                value={modalTotalUsd}
                onChangeText={setModalTotalUsd}
                keyboardType="numeric"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Ulag görnüşi
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {TRANSPORT_OPTIONS.map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => setModalTransport(t)}
                    className={`px-2.5 py-1.5 rounded-[8px] border ${
                      modalTransport === t
                        ? "bg-[#991B1B] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[11.5px] font-semibold ${
                        modalTransport === t ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {t}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View className="w-36 gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Geljek senesi
              </Text>
              <TextInput
                value={modalEta}
                onChangeText={setModalEta}
                placeholder="24 Ýanwar"
                className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink"
              />
            </View>
          </View>

          <View className="flex-row flex-wrap justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setNewOrderModalOpen(false)}
            />
            <Button requires="logistics.orders:edit"
              label="Sargyt döret"
              loading={createOrderMutation.isPending}
              onPress={handleModalCreateOrder}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal: Contact Supplier */}
      <ModalSheet
        visible={contactModalOpen}
        title={
          selectedOrder
            ? `Üpjünçi bilen habarlaş — ${selectedOrder.supplierName}`
            : "Üpjünçi bilen habarlaş"
        }
        subtitle="Zawodyň eksport bölümi bilen gönüden-göni aragatnaşyk"
        onClose={() => setContactModalOpen(false)}
      >
        {selectedOrder ? (
          <View className="gap-3.5">
            <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-1.5">
              <Text className="text-[14px] font-bold text-slate-ink">
                {selectedOrder.supplierContactName}
              </Text>
              <Text className="text-[12.5px] text-slate-600">
                {selectedOrder.supplierName} ({selectedOrder.supplierCityCountry}
                )
              </Text>
              <Text className="text-[12.5px] font-semibold text-[#991B1B]">
                {selectedOrder.supplierPhone}
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2.5">
              <Button
                label="Jaň et"
                variant="secondary"
                icon={<Phone size={15} color="#1E293B" />}
                fullWidth
                onPress={() => {
                  setContactModalOpen(false);
                  callPhone(selectedOrder.supplierPhone);
                }}
              />
              <Button
                label="WhatsApp habar"
                variant="whatsapp"
                icon={<MessageSquare size={15} color="#FFFFFF" />}
                fullWidth
                onPress={() => {
                  setContactModalOpen(false);
                  openWhatsApp(`${selectedOrder.supplierName}: `, selectedOrder.supplierPhone);
                }}
              />
            </View>
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
