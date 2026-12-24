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
  AlertTriangle,
  Archive,
  Armchair,
  ArrowLeftRight,
  BedDouble,
  CheckCircle2,
  Package,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Truck,
  Utensils,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateSupplierOrderMutation,
  useCreateWarehouseInboundMutation,
  usePrepareWarehouseOrderMutation,
  useWarehouseDashboardQuery,
} from "@/hooks/useWarehouseQueries";
import { useUiStore } from "@/store/uiStore";
import {
  WarehouseFurnitureIconType,
  WarehouseOrderItem,
  WarehouseOrderStatus,
} from "@/types/warehouse";

type DashboardTabKey = "loading" | "inbound" | "outbound" | "low-stock";

function FurnitureThumb({ type }: { type: WarehouseFurnitureIconType }) {
  const icon =
    type === "sofa" ? (
      <Armchair size={18} color="#475569" />
    ) : type === "bed" ? (
      <BedDouble size={18} color="#92400E" />
    ) : type === "table" ? (
      <Utensils size={18} color="#B45309" />
    ) : (
      <Archive size={18} color="#78350F" />
    );

  return (
    <View className="w-10 h-10 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] items-center justify-center shrink-0">
      {icon}
    </View>
  );
}

function renderOrderStatusBadge(status: WarehouseOrderStatus) {
  if (status === "Taýýarlanýar") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Taýýarlanýar
        </Text>
      </View>
    );
  }
  if (status === "Bron edildi") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          Bron edildi
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        Ýüklendi ✓
      </Text>
    </View>
  );
}

export function WarehouseDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useWarehouseDashboardQuery();
  const prepareMutation = usePrepareWarehouseOrderMutation();
  const inboundMutation = useCreateWarehouseInboundMutation();
  const supplierOrderMutation = useCreateSupplierOrderMutation();

  const [activeTab, setActiveTab] = useState<DashboardTabKey>("loading");
  const [localSearch, setLocalSearch] = useState("");
  const [inboundModalOpen, setInboundModalOpen] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [waybillOrder, setWaybillOrder] = useState<WarehouseOrderItem | null>(
    null
  );

  // Inbound form state
  const [inProductName, setInProductName] = useState("");
  const [inSku, setInSku] = useState("SKU-");
  const [inVariant, setInVariant] = useState("");
  const [inZone, setInZone] = useState("A-Zolagy • P-04");
  const [inQty, setInQty] = useState("2");
  const [inSupplier, setInSupplier] = useState("Saýlan Önümçilik");

  // Barcode quick lookup state
  const [scanCode, setScanCode] = useState("");

  // Supplier order note
  const [supplierNote, setSupplierNote] = useState(
    "Gyssagly doldurmaly — sklad galyndysy limitden pes"
  );

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const items = data?.orders ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.orderCode.toLowerCase().includes(effectiveSearch) ||
        item.sku.toLowerCase().includes(effectiveSearch) ||
        item.productName.toLowerCase().includes(effectiveSearch) ||
        item.variant.toLowerCase().includes(effectiveSearch) ||
        item.zone.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.orders, effectiveSearch]);

  const filteredInbound = useMemo(() => {
    const items = data?.inboundMovements ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.docCode.toLowerCase().includes(effectiveSearch) ||
        item.sku.toLowerCase().includes(effectiveSearch) ||
        item.productName.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.inboundMovements, effectiveSearch]);

  const filteredOutbound = useMemo(() => {
    const items = data?.outboundMovements ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.docCode.toLowerCase().includes(effectiveSearch) ||
        item.sku.toLowerCase().includes(effectiveSearch) ||
        item.productName.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.outboundMovements, effectiveSearch]);

  const filteredLowStock = useMemo(() => {
    const items = data?.lowStockItems ?? [];
    if (!effectiveSearch) return items;
    return items.filter(
      (item) =>
        item.sku.toLowerCase().includes(effectiveSearch) ||
        item.productName.toLowerCase().includes(effectiveSearch) ||
        item.zone.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.lowStockItems, effectiveSearch]);

  const handleOrderAction = async (order: WarehouseOrderItem) => {
    if (order.status === "Ýüklendi ✓") {
      setWaybillOrder(order);
      return;
    }
    const action = order.status === "Taýýarlanýar" ? "load" : "prepare";
    try {
      const res = await prepareMutation.mutateAsync({
        id: order.id,
        payload: { action },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Sargyt ýagdaýyny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitInbound = async () => {
    if (!inProductName.trim()) {
      showToast("Harydyň adyny giriziň", "error");
      return;
    }
    try {
      const res = await inboundMutation.mutateAsync({
        productName: inProductName,
        sku: inSku,
        variant: inVariant,
        zone: inZone,
        quantity: Number(inQty) || 1,
        supplier: inSupplier,
      });
      setInboundModalOpen(false);
      setInProductName("");
      setInVariant("");
      setInSku("SKU-");
      setInQty("2");
      showToast(res.message, "success");
    } catch {
      showToast("Giriş resmileşdirmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendSupplierOrder = async () => {
    try {
      const res = await supplierOrderMutation.mutateAsync({
        itemIds: data?.lowStockItems.map((i) => i.id),
        note: supplierNote,
      });
      setSupplierModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Üpjünçä sargyt ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleScanLookup = () => {
    const code = scanCode.trim();
    if (!code) {
      showToast("SKU ýa-da sargyt koduny giriziň", "error");
      return;
    }
    setLocalSearch(code);
    setScannerModalOpen(false);
    setScanCode("");
    showToast(`"${code}" boýunça gözleg açyldy`, "info");
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Sklad dolandyryş paneli ýüklenýär..." />
      </View>
    );
  }

  const { kpi, lowStockItems, logoTigerStatus } = data;

  const tabs: { key: DashboardTabKey; label: string; count: number }[] = [
    { key: "loading", label: "Ýüklenmeli", count: kpi.pendingLoadingCount },
    { key: "inbound", label: "Girişler", count: kpi.todayInCount },
    { key: "outbound", label: "Çykyşlar", count: kpi.todayOutCount },
    { key: "low-stock", label: "Az galanlar", count: kpi.lowStockTypesCount },
  ];

  return (
    <View className="gap-5">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sklad & Ammar (Skladçy)
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Sklad Dolandyryşy — Esasy Panel
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Mebel galyndylary, giriş-çykyş amallary, eltip berişe taýýarlyk we
            Logo Tiger ERP sklad gözegçiligi.
          </Text>
        </View>

        <View className="pt-1">
          <Button
            label="Täze giriş / Kabul et"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setInboundModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi haryt galyndysy
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.totalStockCount} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalStockTypes} görnüş mebel • Logo Tiger deň
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Ýüklenmeli sargytlar
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingLoadingCount} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Eltip berijiler üçin taýýarlanmaly
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Az galan harytlar
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.lowStockTypesCount} görnüş
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Limitden pes • Sargyt etmeli
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ArrowLeftRight size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Şu günki hereket
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            +{kpi.todayInCount} / -{kpi.todayOutCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.todayInCount} giriş kabul • {kpi.todayOutCount} sargyt
            çykaryldy
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Ýüklenmeli Sargytlar we Sklad Hereketi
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
                    className={`text-[13px] ${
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

          {/* Table Search Input */}
          <View className="flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10 mt-4">
            <Search size={15} color="#94A3B8" />
            <TextInput
              value={localSearch}
              onChangeText={setLocalSearch}
              placeholder="Sargyt #, mebel ady ýa-da SKU boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 ml-2 text-[13px] text-slate-ink"
            />
          </View>

          {/* Table Content */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4">
            <View className="min-w-[680px] flex-1">
              {/* Table Header */}
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Sargyt / SKU
                </Text>
                <Text className="flex-1 min-w-[190px] text-[12px] font-semibold text-slate-600">
                  Mebel / Haryt
                </Text>
                <Text className="w-[130px] text-[12px] font-semibold text-slate-600">
                  Bölüm / Polka
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Mukdar
                </Text>
                <Text className="w-[108px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 text-right">
                  Hereket
                </Text>
              </View>

              {/* Tab 1: Loading Orders */}
              {activeTab === "loading" &&
                (filteredOrders.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Sargyt tapylmady"
                      description="Gözleg şertine laýyk gelýän ýüklenmeli sargyt ýok."
                    />
                  </View>
                ) : (
                  filteredOrders.map((order) => (
                    <View
                      key={order.id}
                      className="flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="w-[100px]">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {order.orderCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {order.sku}
                        </Text>
                      </View>

                      <View className="flex-1 min-w-[190px] flex-row items-center gap-3 pr-2">
                        <FurnitureThumb type={order.iconType} />
                        <View className="flex-1">
                          <Text
                            className="text-[13px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {order.productName}
                          </Text>
                          <Text
                            className="text-[11.5px] text-slate-muted mt-0.5"
                            numberOfLines={1}
                          >
                            {order.variant}
                          </Text>
                        </View>
                      </View>

                      <Text className="w-[130px] text-[12.5px] text-slate-700">
                        {order.zone}
                      </Text>

                      <Text className="w-[82px] text-[12.5px] font-medium text-slate-ink">
                        {order.quantityText}
                      </Text>

                      <View className="w-[108px] items-start">
                        {renderOrderStatusBadge(order.status)}
                      </View>

                      <View className="w-[96px] items-end">
                        {order.status === "Taýýarlanýar" ? (
                          <Pressable
                            onPress={() => handleOrderAction(order)}
                            disabled={prepareMutation.isPending}
                            accessibilityRole="button"
                            className="px-3.5 py-1.5 rounded-[8px] bg-[#991B1B]"
                          >
                            <Text className="text-[12px] font-semibold text-white">
                              Ýükle
                            </Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => handleOrderAction(order)}
                            disabled={prepareMutation.isPending}
                            accessibilityRole="button"
                            className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-white"
                          >
                            <Text className="text-[12px] font-medium text-slate-700">
                              {order.status === "Ýüklendi ✓"
                                ? "Nakladnoý"
                                : "Taýýarla"}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  ))
                ))}

              {/* Tab 2 & 3: Inbound / Outbound Movements */}
              {(activeTab === "inbound" || activeTab === "outbound") &&
                (() => {
                  const rows =
                    activeTab === "inbound"
                      ? filteredInbound
                      : filteredOutbound;
                  if (rows.length === 0) {
                    return (
                      <View className="py-8">
                        <EmptyState
                          title="Hereket tapylmady"
                          description="Gözleg şertine laýyk gelýän ýazgy ýok."
                        />
                      </View>
                    );
                  }
                  return rows.map((mov) => (
                    <View
                      key={mov.id}
                      className="flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="w-[100px]">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {mov.docCode}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          {mov.sku}
                        </Text>
                      </View>
                      <View className="flex-1 min-w-[190px] flex-row items-center gap-3 pr-2">
                        <FurnitureThumb type={mov.iconType} />
                        <View className="flex-1">
                          <Text className="text-[13px] font-semibold text-slate-ink">
                            {mov.productName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {mov.variant} • {mov.time}
                          </Text>
                        </View>
                      </View>
                      <Text className="w-[130px] text-[12.5px] text-slate-700">
                        {mov.zone}
                      </Text>
                      <Text
                        className={`w-[82px] text-[12.5px] font-semibold ${
                          mov.type === "in"
                            ? "text-[#15803D]"
                            : "text-[#991B1B]"
                        }`}
                      >
                        {mov.quantityText}
                      </Text>
                      <View className="w-[108px] items-start">
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                          <Text className="text-[11.5px] font-semibold text-[#15803D]">
                            {mov.status}
                          </Text>
                        </View>
                      </View>
                      <View className="w-[96px] items-end">
                        <Pressable
                          onPress={() =>
                            showToast(
                              `${mov.docCode} resminamasy PDF görnüşinde taýýar`,
                              "info"
                            )
                          }
                          accessibilityRole="button"
                          className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-white"
                        >
                          <Text className="text-[12px] font-medium text-slate-700">
                            Nakladnoý
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ));
                })()}

              {/* Tab 4: Low Stock */}
              {activeTab === "low-stock" &&
                (filteredLowStock.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Az galan haryt ýok"
                      description="Ähli harytlaryň galyndysy ýeterlik."
                    />
                  </View>
                ) : (
                  filteredLowStock.map((item) => (
                    <View
                      key={item.id}
                      className="flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="w-[100px]">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {item.sku}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted mt-0.5">
                          Limit: {item.minLimit}
                        </Text>
                      </View>
                      <View className="flex-1 min-w-[190px] pr-2">
                        <Text className="text-[13px] font-semibold text-slate-ink">
                          {item.productName}
                        </Text>
                      </View>
                      <Text className="w-[130px] text-[12.5px] text-slate-700">
                        {item.zone}
                      </Text>
                      <Text className="w-[82px] text-[12.5px] font-semibold text-[#B91C1C]">
                        {item.remaining} sany
                      </Text>
                      <View className="w-[108px] items-start">
                        <View
                          className={`px-2.5 py-1 rounded-[6px] ${
                            item.severity === "critical"
                              ? "bg-[#FEE2E2]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              item.severity === "critical"
                                ? "text-[#B91C1C]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {item.remainingText}
                          </Text>
                        </View>
                      </View>
                      <View className="w-[96px] items-end">
                        <Pressable
                          onPress={() => setSupplierModalOpen(true)}
                          accessibilityRole="button"
                          className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-white"
                        >
                          <Text className="text-[12px] font-medium text-slate-700">
                            {item.ordered ? "Iberildi ✓" : "Sargyt et"}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ))
                ))}
            </View>
          </ScrollView>
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={isWide ? "flex-[35] gap-5" : "gap-5"}>
          {/* Card 1: Low Stock Alerts */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Az Galan Harytlar (Duýduryş)
            </Text>

            <View className="mt-3">
              {lowStockItems.map((item, idx) => {
                const isCritical = item.severity === "critical";
                return (
                  <View
                    key={item.id}
                    className={`flex-row items-center justify-between py-3 ${
                      idx < lowStockItems.length - 1
                        ? "border-b border-[#E2E8F0]"
                        : ""
                    }`}
                  >
                    <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                      <View
                        className={`w-2 h-2 rounded-full ${
                          isCritical ? "bg-[#EF4444]" : "bg-[#F59E0B]"
                        }`}
                      />
                      <Text
                        className="text-[13px] font-medium text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        {item.productName}
                      </Text>
                    </View>

                    <View
                      className={`px-2.5 py-1 rounded-[6px] ${
                        isCritical ? "bg-[#FEE2E2]" : "bg-[#FEF3C7]"
                      }`}
                    >
                      <Text
                        className={`text-[11.5px] font-semibold ${
                          isCritical ? "text-[#B91C1C]" : "text-[#B45309]"
                        }`}
                      >
                        {item.remainingText}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <View className="mt-3">
              <Button
                label="Üpjünçä sargyt iber"
                variant="secondary"
                onPress={() => setSupplierModalOpen(true)}
                fullWidth
              />
            </View>
          </Card>

          {/* Card 2: Warehouse Actions & Logo Tiger */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Sklad Amallary & Logo Tiger
            </Text>

            {/* Soft Green Status Banner */}
            <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] px-3 py-2.5 mt-3.5">
              <CheckCircle2 size={16} color="#059669" />
              <Text className="text-[12.5px] font-semibold text-[#065F46] flex-1">
                {logoTigerStatus.statusText}
              </Text>
            </View>

            {/* Stacked Action Buttons */}
            <View className="gap-2.5 mt-3.5">
              <Button
                label="Haryt girişini resmileşdir"
                icon={<Plus size={16} color="#FFFFFF" />}
                onPress={() => setInboundModalOpen(true)}
                fullWidth
              />
              <Button
                label="Barcode / QR Skanerle"
                variant="secondary"
                icon={<ScanBarcode size={16} color="#334155" />}
                onPress={() => setScannerModalOpen(true)}
                fullWidth
              />
              <Button
                label="Nakladnoý çap et (PDF)"
                variant="secondary"
                icon={<Printer size={16} color="#334155" />}
                onPress={() =>
                  showToast(
                    "Şu günki sklad nakladnoýlary PDF görnüşinde taýýarlandy",
                    "success"
                  )
                }
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal 1: Inbound Stock Receipt */}
      <ModalSheet
        visible={inboundModalOpen}
        title="Täze haryt girişi / Kabul et"
        subtitle="Sklada gelen mebel harydyny hasaba alyň (Logo Tiger bilen sinhronlanar)"
        onClose={() => setInboundModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Mebel / Haryt ady
            </Text>
            <TextInput
              value={inProductName}
              onChangeText={setInProductName}
              placeholder="Mysal: Ugolok Diwan Loft"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                SKU kody
              </Text>
              <TextInput
                value={inSku}
                onChangeText={setInSku}
                placeholder="SKU-402"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="w-[100px] gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Mukdar
              </Text>
              <TextInput
                value={inQty}
                onChangeText={setInQty}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Reňki / Materialy
              </Text>
              <TextInput
                value={inVariant}
                onChangeText={setInVariant}
                placeholder="Çal / MDF"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Bölüm / Polka
              </Text>
              <TextInput
                value={inZone}
                onChangeText={setInZone}
                placeholder="A-Zolagy • P-04"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi / Fabrik
            </Text>
            <TextInput
              value={inSupplier}
              onChangeText={setInSupplier}
              placeholder="Saýlan Önümçilik"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setInboundModalOpen(false)}
            />
            <Button
              label="Kabul et we ýazdyr"
              loading={inboundMutation.isPending}
              onPress={handleSubmitInbound}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 2: Supplier Restock Order */}
      <ModalSheet
        visible={supplierModalOpen}
        title="Üpjünçä sargyt ibermek"
        subtitle="Limitden pes galan harytlar üçin üpjünçilik sargydy"
        onClose={() => setSupplierModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 gap-2">
            {lowStockItems.map((item) => (
              <View
                key={item.id}
                className="flex-row items-center justify-between"
              >
                <Text className="text-[13px] font-medium text-slate-ink">
                  {item.productName} ({item.sku})
                </Text>
                <Text className="text-[12px] font-semibold text-[#B91C1C]">
                  {item.remainingText}
                </Text>
              </View>
            ))}
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Bellik
            </Text>
            <TextInput
              value={supplierNote}
              onChangeText={setSupplierNote}
              multiline
              numberOfLines={2}
              className="border border-[#E2E8F0] rounded-[10px] p-3 text-[13px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row justify-end gap-2.5 pt-1">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setSupplierModalOpen(false)}
            />
            <Button
              label="Sargydy iber"
              loading={supplierOrderMutation.isPending}
              onPress={handleSendSupplierOrder}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 3: Barcode / QR Scanner */}
      <ModalSheet
        visible={scannerModalOpen}
        title="Barcode / QR Skanerle"
        subtitle="Harydyň SKU ýa-da sargyt belgisini skanirläň ýa-da el bilen giriziň"
        onClose={() => setScannerModalOpen(false)}
      >
        <View className="gap-4">
          <View className="items-center py-4 rounded-[12px] bg-[#F8FAFC] border border-dashed border-[#CBD5E1] gap-2">
            <ScanBarcode size={42} color="#991B1B" />
            <Text className="text-[13px] text-slate-600">
              Skaner taýýar • SKU-402, #1024 ýaly kodlary barlaň
            </Text>
          </View>
          <TextInput
            value={scanCode}
            onChangeText={setScanCode}
            placeholder="Mysal: SKU-402 ýa-da #1024"
            placeholderTextColor="#94A3B8"
            className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
          />
          <View className="flex-row justify-end gap-2.5">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setScannerModalOpen(false)}
            />
            <Button label="Gözle" onPress={handleScanLookup} />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 4: Waybill (Nakladnoý) Preview */}
      <ModalSheet
        visible={Boolean(waybillOrder)}
        title={`Nakladnoý ${waybillOrder?.waybillNo ?? ""}`}
        subtitle={`Sargyt ${waybillOrder?.orderCode ?? ""} • ${waybillOrder?.sku ?? ""}`}
        onClose={() => setWaybillOrder(null)}
      >
        {waybillOrder && (
          <View className="gap-3">
            <View className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 gap-2">
              <View className="flex-row justify-between">
                <Text className="text-[12.5px] text-slate-muted">Mebel:</Text>
                <Text className="text-[13px] font-semibold text-slate-ink">
                  {waybillOrder.productName} ({waybillOrder.variant})
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[12.5px] text-slate-muted">
                  Bölüm / Polka:
                </Text>
                <Text className="text-[13px] font-medium text-slate-ink">
                  {waybillOrder.zone}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[12.5px] text-slate-muted">Mukdar:</Text>
                <Text className="text-[13px] font-medium text-slate-ink">
                  {waybillOrder.quantityText}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[12.5px] text-slate-muted">
                  Eltip beriji:
                </Text>
                <Text className="text-[13px] font-medium text-slate-ink">
                  {waybillOrder.driverName}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[12.5px] text-slate-muted">Müşderi:</Text>
                <Text className="text-[13px] font-medium text-slate-ink">
                  {waybillOrder.customerName}
                </Text>
              </View>
            </View>

            <View className="flex-row justify-end gap-2.5 pt-1">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setWaybillOrder(null)}
              />
              <Button
                label="PDF çap et"
                icon={<Printer size={15} color="#FFFFFF" />}
                onPress={() => {
                  const no = waybillOrder.waybillNo;
                  setWaybillOrder(null);
                  showToast(`${no} nakladnoýy PDF görnüşinde çap edildi`, "success");
                }}
              />
            </View>
          </View>
        )}
      </ModalSheet>
    </View>
  );
}
