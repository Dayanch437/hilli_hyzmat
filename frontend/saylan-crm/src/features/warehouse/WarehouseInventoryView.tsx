import React, { useEffect, useState } from "react";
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
  CheckSquare,
  ChevronDown,
  FileSpreadsheet,
  Lock,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Utensils,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateWarehouseInventoryMutation,
  useUpdateWarehouseLocationMutation,
  useWarehouseInventoryQuery,
} from "@/hooks/useWarehouseQueries";
import { useUiStore } from "@/store/uiStore";
import {
  WarehouseFurnitureIconType,
  WarehouseInventoryItem,
  WarehouseInventoryStatus,
  WarehouseInventoryTabKey,
} from "@/types/warehouse";

const ZONE_OPTIONS = [
  { key: "all", label: "Ähli zolaklar" },
  { key: "A-Zolagy", label: "A-Zolagy" },
  { key: "B-Zolagy", label: "B-Zolagy" },
  { key: "C-Zolagy", label: "C-Zolagy" },
];

const BARCODE_WEIGHTS = [
  2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 3, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1,
  2, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2, 1,
];

function FurnitureThumb({
  type,
  size = "md",
}: {
  type: WarehouseFurnitureIconType;
  size?: "md" | "lg";
}) {
  const iconSize = size === "lg" ? 24 : 18;
  const icon =
    type === "sofa" ? (
      <Armchair size={iconSize} color="#475569" />
    ) : type === "bed" ? (
      <BedDouble size={iconSize} color="#92400E" />
    ) : type === "table" ? (
      <Utensils size={iconSize} color="#B45309" />
    ) : (
      <Archive size={iconSize} color="#78350F" />
    );

  return (
    <View
      className={`${
        size === "lg" ? "w-14 h-14 rounded-[10px]" : "w-10 h-10 rounded-[8px]"
      } bg-[#F8FAFC] border border-[#E2E8F0] items-center justify-center shrink-0`}
    >
      {icon}
    </View>
  );
}

function renderInventoryStatusBadge(status: WarehouseInventoryStatus) {
  if (status === "Az galdy") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
        <Text className="text-[11.5px] font-semibold text-[#B91C1C]">
          Az galdy
        </Text>
      </View>
    );
  }
  if (status === "Pes galyndy") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Pes galyndy
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        Ýeterlik
      </Text>
    </View>
  );
}

function BarcodePreview({ sku, barcode }: { sku: string; barcode: string }) {
  return (
    <View className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 items-center">
      <View className="flex-row items-stretch h-11 gap-[2px]">
        {BARCODE_WEIGHTS.map((w, idx) => (
          <View
            key={idx}
            style={{
              width: w,
              backgroundColor: idx % 2 === 0 ? "#0F172A" : "transparent",
            }}
          />
        ))}
      </View>
      <Text className="text-[11.5px] font-medium text-slate-500 mt-2 tracking-wide">
        {sku} • {barcode}
      </Text>
    </View>
  );
}

export function WarehouseInventoryView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<WarehouseInventoryTabKey>("all");
  const [selectedZone, setSelectedZone] = useState("all");
  const [zoneDropdownOpen, setZoneDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedSku, setSelectedSku] = useState<string>("SKU-402");

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  // Add product form
  const [newName, setNewName] = useState("");
  const [newSku, setNewSku] = useState("SKU-");
  const [newCatKey, setNewCatKey] = useState<
    "sofas" | "bedroom" | "kitchen" | "cabinets"
  >("sofas");
  const [newZone, setNewZone] = useState("A-Zolagy • P-05");
  const [newStock, setNewStock] = useState("5");
  const [newMinLimit, setNewMinLimit] = useState("4");

  // Stock update & location update form
  const [stockDelta, setStockDelta] = useState("5");
  const [targetZone, setTargetZone] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim();

  const { data, isLoading } = useWarehouseInventoryQuery({
    category: activeTab,
    zone: selectedZone,
    search: effectiveSearch,
  });

  const createMutation = useCreateWarehouseInventoryMutation();
  const updateLocationMutation = useUpdateWarehouseLocationMutation();

  const items = data?.items ?? [];

  useEffect(() => {
    if (items.length === 0) return;
    if (!items.some((i) => i.sku === selectedSku)) {
      setSelectedSku(items[0].sku);
    }
  }, [items, selectedSku]);

  const selectedItem: WarehouseInventoryItem | null =
    items.find((i) => i.sku === selectedSku) ?? items[0] ?? null;

  const handleOpenLocationModal = () => {
    if (!selectedItem) return;
    setTargetZone(selectedItem.zone);
    setLocationModalOpen(true);
  };

  const handleCreateProduct = async () => {
    if (!newName.trim()) {
      showToast("Harydyň adyny giriziň", "error");
      return;
    }
    const categoryLabelMap = {
      sofas: "Ýumşak mebel",
      bedroom: "Ýatylýan otag",
      kitchen: "Aşhana",
      cabinets: "Şkaflar",
    } as const;
    try {
      const res = await createMutation.mutateAsync({
        productName: newName,
        sku: newSku,
        categoryKey: newCatKey,
        categoryLabel: categoryLabelMap[newCatKey],
        zone: newZone,
        stockCount: Number(newStock) || 1,
        minLimit: Number(newMinLimit) || 4,
      });
      setAddModalOpen(false);
      setNewName("");
      setNewSku("SKU-");
      setNewStock("5");
      showToast(res.message, "success");
    } catch {
      showToast("Täze haryt goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUpdateStock = async () => {
    if (!selectedItem) return;
    const delta = Number(stockDelta);
    if (!delta || Number.isNaN(delta)) {
      showToast("Dogry mukdar giriziň", "error");
      return;
    }
    try {
      const res = await updateLocationMutation.mutateAsync({
        sku: selectedItem.sku,
        payload: { stockDelta: delta },
      });
      setStockModalOpen(false);
      setStockDelta("5");
      showToast(res.message, "success");
    } catch {
      showToast("Galyndyny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUpdateLocation = async () => {
    if (!selectedItem || !targetZone.trim()) {
      showToast("Täze polka ýerini giriziň", "error");
      return;
    }
    try {
      const res = await updateLocationMutation.mutateAsync({
        sku: selectedItem.sku,
        payload: { zone: targetZone },
      });
      setLocationModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Polka ýerini üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Harytlar we sklad galyndylary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts } = data;

  const tabs: { key: WarehouseInventoryTabKey; label: string; count: number }[] =
    [
      { key: "all", label: "Ählisi", count: tabCounts.all },
      { key: "sofas", label: "Diwanlar", count: tabCounts.sofas },
      { key: "bedroom", label: "Ýatylýan", count: tabCounts.bedroom },
      { key: "kitchen", label: "Aşhana", count: tabCounts.kitchen },
      { key: "low-stock", label: "Az galanlar", count: tabCounts.lowStock },
    ];

  const currentZoneLabel =
    ZONE_OPTIONS.find((z) => z.key === selectedZone)?.label ?? "Ähli zolaklar";

  return (
    <View className="gap-5">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Harytlar & Galyndy
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Harytlar we Sklad Galyndylary
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Ähli mebel görnüşleri, SKU kodlary, polka ýerleşişi, bron edilenler
            we galyndy gözegçiligi.
          </Text>
        </View>

        <View className="flex-row items-center gap-2.5 pt-1">
          <Button
            label="Excel ýükle"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={() =>
              showToast(
                "Sklad galyndylary Excel (.xlsx) görnüşinde ýüklendi",
                "success"
              )
            }
          />
          <Button
            label="Täze haryt goş"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setAddModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi galyndy
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.totalStock} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalTypes} görnüş mebel • Aktiw
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckSquare size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Elýeterli (Satylmadyk)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.availableStock} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Söwda üçin taýýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Lock size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Bron edilen (Sargyt)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.reservedStock} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Eltip bermäge garaşýar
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
            {kpi.lowStockTypes} görnüş
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Limitden pes • Sargyt etmeli
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Harytlaryň we Galyndylaryň Sanawy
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

          {/* Search Bar + Zone Filter */}
          <View className="flex-row items-center gap-3 mt-4 z-20">
            <View className="flex-1 flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Haryt ady, SKU ýa-da polka boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setZoneDropdownOpen((prev) => !prev)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 h-10 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[13px] font-medium text-slate-700">
                  {currentZoneLabel}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {zoneDropdownOpen && (
                <View className="absolute right-0 top-11 w-40 rounded-[10px] border border-[#E2E8F0] bg-white py-1 z-30 shadow-md">
                  {ZONE_OPTIONS.map((z) => (
                    <Pressable
                      key={z.key}
                      onPress={() => {
                        setSelectedZone(z.key);
                        setZoneDropdownOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedZone === z.key ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[13px] ${
                          selectedZone === z.key
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {z.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Selectable Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[660px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="flex-1 min-w-[210px] text-[12px] font-semibold text-slate-600">
                  Mebel / SKU
                </Text>
                <Text className="w-[115px] text-[12px] font-semibold text-slate-600">
                  Kategoriýa
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Polka / Zolak
                </Text>
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Galyndy
                </Text>
                <Text className="w-[64px] text-[12px] font-semibold text-slate-600">
                  Bron
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {items.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Haryt tapylmady"
                    description="Saýlanan filtr ýa-da gözleg şertine laýyk haryt ýok."
                  />
                </View>
              ) : (
                items.map((item) => {
                  const isSelected = selectedItem?.sku === item.sku;
                  return (
                    <Pressable
                      key={item.sku}
                      onPress={() => setSelectedSku(item.sku)}
                      accessibilityRole="button"
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3 ${
                        isSelected
                          ? "bg-[#FEF2F2] border-l-[3px] border-l-[#991B1B]"
                          : "bg-white"
                      }`}
                    >
                      <View className="flex-1 min-w-[210px] flex-row items-center gap-3 pr-2">
                        <FurnitureThumb type={item.iconType} />
                        <View className="flex-1">
                          <Text
                            className="text-[13px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {item.productName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {item.sku}
                          </Text>
                        </View>
                      </View>

                      <Text className="w-[115px] text-[12.5px] text-slate-700">
                        {item.categoryLabel}
                      </Text>

                      <Text className="w-[125px] text-[12.5px] text-slate-700">
                        {item.zone}
                      </Text>

                      <Text className="w-[74px] text-[12.5px] font-semibold text-slate-ink">
                        {item.stockCount} sany
                      </Text>

                      <Text className="w-[64px] text-[12.5px] text-slate-600">
                        {item.reservedCount} sany
                      </Text>

                      <View className="w-[100px] items-start">
                        {renderInventoryStatusBadge(item.status)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Card (35%): Selected Item Details */}
        <Card className={isWide ? "flex-[35] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[15.5px] font-bold text-slate-ink">
            Saýlanan Haryt Jikme-jikligi
          </Text>

          {!selectedItem ? (
            <View className="py-8">
              <EmptyState
                title="Haryt saýlanmady"
                description="Jikme-jikligini görmek üçin tablisadan haryt saýlaň."
              />
            </View>
          ) : (
            <View className="mt-4 gap-4">
              {/* Product Summary Header */}
              <View className="flex-row items-center gap-3">
                <FurnitureThumb type={selectedItem.iconType} size="lg" />
                <View className="flex-1 gap-1.5">
                  <Text className="text-[15px] font-bold text-slate-ink">
                    {selectedItem.productName}
                  </Text>
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <View className="px-2.5 py-0.5 rounded-[6px] bg-[#991B1B]">
                      <Text className="text-[11px] font-semibold text-white">
                        {selectedItem.sku}
                      </Text>
                    </View>
                    {renderInventoryStatusBadge(selectedItem.status)}
                  </View>
                </View>
              </View>

              {/* Key-Value Details */}
              <View className="border-t border-[#E2E8F0] pt-3 gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-slate-muted">
                    Bölüm / Polka
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedItem.zone}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-slate-muted">
                    Jemi galyndy
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedItem.stockCount} sany ({selectedItem.reservedCount}{" "}
                    bron)
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-slate-muted">
                    Minimum limit
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedItem.minLimit} sany
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-slate-muted">
                    Logo Tiger kody
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedItem.logoTigerCode}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text className="text-[13px] text-slate-muted">
                    Soňky giriş
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    {selectedItem.lastInboundDate}
                  </Text>
                </View>
              </View>

              {/* Barcode Preview */}
              <BarcodePreview
                sku={selectedItem.sku}
                barcode={selectedItem.barcode}
              />

              {/* Stacked Action Buttons */}
              <View className="gap-2.5">
                <Button
                  label="Giriş / Galyndy täzele"
                  icon={<Plus size={16} color="#FFFFFF" />}
                  onPress={() => setStockModalOpen(true)}
                  fullWidth
                />
                <Button
                  label="Polka ýerini üýtget"
                  variant="secondary"
                  icon={<ArrowLeftRight size={15} color="#334155" />}
                  onPress={handleOpenLocationModal}
                  fullWidth
                />
                <Button
                  label="Barcode / Etiketka çap et"
                  variant="secondary"
                  icon={<ScanBarcode size={15} color="#334155" />}
                  onPress={() =>
                    showToast(
                      `${selectedItem.sku} etiketkasy çap edilmäge ugradyldy`,
                      "success"
                    )
                  }
                  fullWidth
                />
              </View>
            </View>
          )}
        </Card>
      </View>

      {/* Modal 1: Add New Product */}
      <ModalSheet
        visible={addModalOpen}
        title="Täze haryt goş"
        subtitle="Sklad katalogyna täze mebel görnüşini goşuň"
        onClose={() => setAddModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Mebel / Haryt ady
            </Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Mysal: Diwan Klasik (Bež)"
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
                value={newSku}
                onChangeText={setNewSku}
                placeholder="SKU-605"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Polka / Zolak
              </Text>
              <TextInput
                value={newZone}
                onChangeText={setNewZone}
                placeholder="A-Zolagy • P-05"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Kategoriýa
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  { key: "sofas", label: "Ýumşak mebel" },
                  { key: "bedroom", label: "Ýatylýan otag" },
                  { key: "kitchen", label: "Aşhana" },
                  { key: "cabinets", label: "Şkaflar" },
                ] as const
              ).map((cat) => (
                <Pressable
                  key={cat.key}
                  onPress={() => setNewCatKey(cat.key)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    newCatKey === cat.key
                      ? "bg-[#991B1B] border-[#991B1B]"
                      : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      newCatKey === cat.key ? "text-white" : "text-slate-700"
                    }`}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Başlangyç galyndy
              </Text>
              <TextInput
                value={newStock}
                onChangeText={setNewStock}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Minimum limit
              </Text>
              <TextInput
                value={newMinLimit}
                onChangeText={setNewMinLimit}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setAddModalOpen(false)}
            />
            <Button
              label="Harydy goş"
              loading={createMutation.isPending}
              onPress={handleCreateProduct}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 2: Update Stock */}
      <ModalSheet
        visible={stockModalOpen}
        title="Giriş / Galyndy täzele"
        subtitle={
          selectedItem
            ? `${selectedItem.productName} (${selectedItem.sku}) — häzir ${selectedItem.stockCount} sany`
            : ""
        }
        onClose={() => setStockModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Goşulýan mukdar (giriş)
            </Text>
            <TextInput
              value={stockDelta}
              onChangeText={setStockDelta}
              keyboardType="numeric"
              placeholder="5"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>
          <View className="flex-row justify-end gap-2.5 pt-1">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setStockModalOpen(false)}
            />
            <Button
              label="Täzele"
              loading={updateLocationMutation.isPending}
              onPress={handleUpdateStock}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 3: Change Shelf / Zone Location */}
      <ModalSheet
        visible={locationModalOpen}
        title="Polka ýerini üýtget"
        subtitle={
          selectedItem
            ? `${selectedItem.productName} (${selectedItem.sku})`
            : ""
        }
        onClose={() => setLocationModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Täze zolak / polka
            </Text>
            <TextInput
              value={targetZone}
              onChangeText={setTargetZone}
              placeholder="A-Zolagy • P-07"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>
          <View className="flex-row justify-end gap-2.5 pt-1">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setLocationModalOpen(false)}
            />
            <Button
              label="Ýerini ýatda sakla"
              loading={updateLocationMutation.isPending}
              onPress={handleUpdateLocation}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
