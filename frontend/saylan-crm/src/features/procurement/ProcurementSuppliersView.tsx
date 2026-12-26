import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  FileSpreadsheet,
  MessageSquare,
  Plus,
  Search,
  Star,
  Store,
  Tag,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateProcurementOrderMutation,
  useCreateSupplierMutation,
  useProcurementSuppliersQuery,
  useSendRfqMutation,
  useSupplierPriceCompareQuery,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import {
  ProcurementSupplierItem,
  SupplierCategoryTab,
} from "@/types/procurement";

const CATEGORY_DROPDOWN_OPTIONS: {
  key: SupplierCategoryTab;
  label: string;
}[] = [
  { key: "all", label: "Ähli kategoriýalar" },
  { key: "mdf", label: "MDF & Agac" },
  { key: "hardware", label: "Furnitura & Aýna" },
  { key: "fabric_pack", label: "Mata & Gaplama" },
];

export function ProcurementSuppliersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<SupplierCategoryTab>("all");
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("sup-1");
  const [createSupplierOpen, setCreateSupplierOpen] = useState(false);
  const [quickPoOpen, setQuickPoOpen] = useState(false);

  // Create Supplier form state
  const [supName, setSupName] = useState("");
  const [supCat, setSupCat] = useState<Exclude<SupplierCategoryTab, "all">>("mdf");
  const [supCity, setSupCity] = useState("Aşgabat");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("+993 65 ");
  const [supProduct, setSupProduct] = useState("MDF 18mm");
  const [supPrice, setSupPrice] = useState("410");
  const [supUnit, setSupUnit] = useState("list");
  const [supSla, setSupSla] = useState("1-2 gün");
  const [supTerms, setSupTerms] = useState("Pul geçirim");

  // Quick PO modal form state
  const [poMaterial, setPoMaterial] = useState("");
  const [poQty, setPoQty] = useState("100 list");
  const [poTotal, setPoTotal] = useState("40300");

  const effectiveSearch = (localSearch || globalSearch).trim();

  const { data, isLoading } = useProcurementSuppliersQuery({
    category: activeTab,
    search: effectiveSearch,
  });

  const selectedSupplier: ProcurementSupplierItem | null = useMemo(() => {
    const items = data?.suppliers ?? [];
    if (items.length === 0) return null;
    return items.find((s) => s.id === selectedSupplierId) ?? items[0];
  }, [data?.suppliers, selectedSupplierId]);

  const { data: priceCompare } = useSupplierPriceCompareQuery(
    selectedSupplier?.primarySku ?? "MDF-18MM"
  );

  const createSupplierMutation = useCreateSupplierMutation();
  const createPoMutation = useCreateProcurementOrderMutation();
  const sendRfqMutation = useSendRfqMutation();

  const handleExportExcel = () => {
    if (Platform.OS === "web" && typeof document !== "undefined" && data) {
      const headers = [
        "Üpjünçi",
        "Kategoriýa",
        "Esasy haryt & Baha",
        "Eltip beriş",
        "Reýting",
        "Töleg şerti",
        "Status",
      ];
      const rows = data.suppliers.map((s) =>
        [
          s.name,
          s.categorySub,
          s.primaryPriceText,
          s.deliverySla,
          s.rating,
          s.paymentTerms,
          s.statusLabel,
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "upjunciler-bahalar-listi.csv";
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast("Üpjünçileriň bahalar listi (Excel / CSV) ýüklenildi", "success");
  };

  const openQuickPoForSelected = () => {
    if (!selectedSupplier) return;
    setPoMaterial(selectedSupplier.primaryProductName);
    setPoQty(`100 ${selectedSupplier.unitLabel}`);
    setPoTotal(String(selectedSupplier.unitPriceTmt * 100));
    setQuickPoOpen(true);
  };

  const handleCreateQuickPo = async () => {
    if (!selectedSupplier) return;
    try {
      const res = await createPoMutation.mutateAsync({
        requestCode: "Sklad #TL-44",
        materialName: poMaterial.trim() || selectedSupplier.primaryProductName,
        supplierName: selectedSupplier.name,
        quantityText: poQty.trim() || `50 ${selectedSupplier.unitLabel}`,
        totalPriceTmt: Number(poTotal.replace(/\s/g, "")) || 25000,
        paymentMethodLabel: selectedSupplier.paymentTerms,
      });
      setQuickPoOpen(false);
      showToast(res.message, "success");
      router.push("/procurement/orders" as never);
    } catch {
      showToast("Sargyt döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateSupplier = async () => {
    if (!supName.trim()) {
      showToast("Üpjünçiniň adyny giriziň", "error");
      return;
    }
    try {
      const res = await createSupplierMutation.mutateAsync({
        name: supName,
        categoryTab: supCat,
        city: supCity,
        contactPerson: supContact,
        contactPhone: supPhone,
        primaryProductName: supProduct,
        unitPriceTmt: Number(supPrice) || 250,
        unitLabel: supUnit,
        deliverySla: supSla,
        paymentTerms: supTerms,
      });
      setSelectedSupplierId(res.supplier.id);
      setCreateSupplierOpen(false);
      setSupName("");
      setSupContact("");
      showToast(res.message, "success");
    } catch {
      showToast("Üpjünçi goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendRfq = async () => {
    try {
      const res = await sendRfqMutation.mutateAsync({
        sku: priceCompare?.sku || selectedSupplier?.primarySku || "MDF-18MM",
        productLabel:
          priceCompare?.productLabel ||
          selectedSupplier?.primaryProductName ||
          "MDF 18mm",
        supplierName: selectedSupplier?.name,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Baha soragyny ugratmak başartmady", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Üpjünçiler we bahalar katalogy ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, suppliers } = data;

  const tabs: { key: SupplierCategoryTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli üpjünçiler", count: tabCounts.all },
    { key: "mdf", label: "MDF & Agac", count: tabCounts.mdf },
    { key: "hardware", label: "Furnitura & Aýna", count: tabCounts.hardware },
    { key: "fabric_pack", label: "Mata & Gaplama", count: tabCounts.fabric_pack },
  ];

  const currentDropdownLabel =
    CATEGORY_DROPDOWN_OPTIONS.find((c) => c.key === activeTab)?.label ??
    "Ähli kategoriýalar";

  return (
    <View className="gap-5">
      {/* Header */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Üpjünçiler & Bahalar
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Üpjünçiler we Bahalar Katalogy
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Ýerli we daşary üpjünçileriň bazasy, material bahalarynyň
            deňeşdirmesi, şertnamalar we ygtybarlylyk baha berişi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Bahalar listi (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button
            label="Täze üpjünçi goş"
            icon={<Plus size={16} color="#FFFFFF" />}
            onPress={() => setCreateSupplierOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Store size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Aktiw üpjünçiler
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeSuppliersCount} üpjünçi
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.activeSuppliersSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <BookOpen size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Aktiw baha listleri
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeCatalogsCount} katalog
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.activeCatalogsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Award size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Iň ygtybarly üpjünçi
            </Text>
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.topSupplierName}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.topSupplierSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Tag size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Ortaça tygşytlama
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.avgSavingsHeadline}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.avgSavingsSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Suppliers Directory & Price Table */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Üpjünçiler Bazasy we Bahalar Deňeşdirmesi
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

          {/* Search + Category Dropdown */}
          <View className="flex-row flex-wrap items-start gap-2.5 mt-4">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Üpjünçi ady, material, kategoriýa ýa-da telefon boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="w-[175px]">
              <Pressable
                onPress={() => setCategoryDropdownOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center justify-between bg-white border border-[#E2E8F0] rounded-[10px] px-3 h-10"
              >
                <Text
                  className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
                  numberOfLines={1}
                >
                  {currentDropdownLabel}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {categoryDropdownOpen && (
                <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
                  {CATEGORY_DROPDOWN_OPTIONS.map((opt, idx) => {
                    const active = activeTab === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setActiveTab(opt.key);
                          setCategoryDropdownOpen(false);
                        }}
                        className={`px-3 py-2 flex-row items-center justify-between ${
                          idx < CATEGORY_DROPDOWN_OPTIONS.length - 1
                            ? "border-b border-[#F1F5F9]"
                            : ""
                        } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
                      >
                        <Text
                          className={`text-[12px] ${
                            active
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {opt.label}
                        </Text>
                        {active && <Check size={13} color="#991B1B" />}
                      </Pressable>
                    );
                  })}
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
            <View className="min-w-[680px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="w-[155px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi / Kategoriýa
                </Text>
                <Text className="flex-1 min-w-[180px] text-[12px] font-semibold text-slate-600">
                  Esasy haryt & Baha
                </Text>
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Eltip beriş
                </Text>
                <Text className="w-[68px] text-[12px] font-semibold text-slate-600">
                  Reýting
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600">
                  Töleg şerti
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {suppliers.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Üpjünçi tapylmady"
                    description="Saýlanan kategoriýa ýa-da gözleg boýunça üpjünçi ýok."
                  />
                </View>
              ) : (
                suppliers.map((sup) => {
                  const isSelected = selectedSupplier?.id === sup.id;
                  return (
                    <Pressable
                      key={sup.id}
                      onPress={() => setSelectedSupplierId(sup.id)}
                      accessibilityRole="button"
                      className={`flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[155px] pr-2">
                        <Text
                          className="text-[13px] font-bold text-slate-ink"
                          numberOfLines={1}
                        >
                          {sup.name}
                        </Text>
                        <Text
                          className="text-[11.5px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          {sup.categorySub}
                        </Text>
                      </View>

                      <Text
                        className="flex-1 min-w-[180px] pr-2 text-[12.5px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {sup.primaryPriceText}
                      </Text>

                      <Text className="w-[74px] text-[12.5px] text-slate-700">
                        {sup.deliverySla}
                      </Text>

                      <View className="w-[68px] flex-row items-center gap-1">
                        <Star size={13} color="#F59E0B" fill="#F59E0B" />
                        <Text className="text-[12.5px] font-semibold text-slate-ink">
                          {sup.rating.toFixed(1)}
                        </Text>
                      </View>

                      <Text
                        className="w-[104px] pr-2 text-[12.5px] text-slate-700"
                        numberOfLines={1}
                      >
                        {sup.paymentTerms}
                      </Text>

                      <View className="w-[96px] items-start">
                        <View
                          className={`px-2.5 py-1 rounded-[6px] ${
                            sup.statusTone === "green"
                              ? "bg-[#DCFCE7]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              sup.statusTone === "green"
                                ? "text-[#15803D]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {sup.statusLabel}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={isWide ? "flex-[36] gap-5" : "gap-5"}>
          {/* Card 1: Selected Supplier Detail */}
          {selectedSupplier && (
            <Card className="rounded-[12px]">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                  Saýlanan Üpjünçi — {selectedSupplier.name}
                </Text>
                <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                  <Text className="text-[11.5px] font-semibold text-[#15803D]">
                    {selectedSupplier.ratingBadgeLabel}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5 mt-3.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jogapkär şahs:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedSupplier.contactPerson} (
                    {selectedSupplier.contactPhone})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Kategoriýa:
                  </Text>
                  <Text className="text-[12.5px] font-medium text-slate-ink text-right flex-1">
                    {selectedSupplier.categoryFull}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jemi sargyt (2026):
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                    {selectedSupplier.yearlyOrdersSummary}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Wagtynda eltip beriş:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedSupplier.onTimeDeliveryText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Şertnama & Baha:
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedSupplier.contractNote}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5 mt-4">
                <Button
                  label="Şu üpjünçä sargyt ber (#PO)"
                  icon={<Plus size={15} color="#FFFFFF" />}
                  onPress={openQuickPoForSelected}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="Baha listini gör (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          `${selectedSupplier.name} baha listi (PDF) açyldy`,
                          "success"
                        )
                      }
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="WhatsApp / Jaň et"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        showToast(
                          `${selectedSupplier.contactPerson} (${selectedSupplier.contactPhone}) bilen aragatnaşyk açyldy`,
                          "info"
                        )
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          {/* Card 2: Product Price Comparison */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Haryt Boýunça Baha Deňeşdirmesi (
              {priceCompare?.productLabel ||
                selectedSupplier?.primaryProductName ||
                "MDF 18mm"}
              )
            </Text>

            <View className="gap-2 mt-3">
              {(priceCompare?.rows ?? []).map((row) => (
                <View
                  key={row.supplierName}
                  className={`rounded-[8px] px-3 py-2 ${
                    row.isCheapest
                      ? "bg-[#ECFDF5] border border-[#BBF7D0]"
                      : "bg-white"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] ${
                      row.isCheapest
                        ? "font-semibold text-[#15803D]"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {row.isCheapest ? "✓ " : ""}
                    {row.supplierName} — {row.priceText}
                    {row.diffText ? ` (${row.diffText})` : ""}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-3.5">
              <Button
                label="Täze baha soragyny (RFQ) ugrat"
                variant="secondary"
                icon={<MessageSquare size={14} color="#334155" />}
                loading={sendRfqMutation.isPending}
                onPress={handleSendRfq}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Create Supplier Modal */}
      <ModalSheet
        visible={createSupplierOpen}
        title="Täze üpjünçi goş"
        subtitle="Ýerli ýa-da daşary üpjünçini bazamyza we baha katalogyna goşuň"
        onClose={() => setCreateSupplierOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi kompaniýa ady
            </Text>
            <TextInput
              value={supName}
              onChangeText={setSupName}
              placeholder="Mysal: Balkan Laminat HJ"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Kategoriýa
            </Text>
            <View className="flex-row gap-2">
              {(
                [
                  { k: "mdf", l: "MDF & Agac" },
                  { k: "hardware", l: "Furnitura" },
                  { k: "fabric_pack", l: "Mata & Gap." },
                ] as const
              ).map((c) => {
                const active = supCat === c.k;
                return (
                  <Pressable
                    key={c.k}
                    onPress={() => setSupCat(c.k)}
                    className={`flex-1 py-2 rounded-[10px] border items-center ${
                      active
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        active ? "text-[#991B1B]" : "text-slate-600"
                      }`}
                    >
                      {c.l}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Jogapkär şahs
              </Text>
              <TextInput
                value={supContact}
                onChangeText={setSupContact}
                placeholder="Ady familiýasy"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Telefon
              </Text>
              <TextInput
                value={supPhone}
                onChangeText={setSupPhone}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Esasy haryt
              </Text>
              <TextInput
                value={supProduct}
                onChangeText={setSupProduct}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="w-[100px] gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Baha (TMT)
              </Text>
              <TextInput
                value={supPrice}
                onChangeText={setSupPrice}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="w-[80px] gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Birlik
              </Text>
              <TextInput
                value={supUnit}
                onChangeText={setSupUnit}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Şäher / Ýurt
              </Text>
              <TextInput
                value={supCity}
                onChangeText={setSupCity}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Eltip beriş SLA
              </Text>
              <TextInput
                value={supSla}
                onChangeText={setSupSla}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Töleg şerti
              </Text>
              <TextInput
                value={supTerms}
                onChangeText={setSupTerms}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setCreateSupplierOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Üpjünçini goş"
                loading={createSupplierMutation.isPending}
                onPress={handleCreateSupplier}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      {/* Pre-filled Quick PO Modal */}
      <ModalSheet
        visible={quickPoOpen && Boolean(selectedSupplier)}
        title={`Täze Sargyt (#PO) — ${selectedSupplier?.name ?? ""}`}
        subtitle={`Saýlanan üpjünçi: ${selectedSupplier?.name ?? ""} (${selectedSupplier?.paymentTerms ?? ""})`}
        onClose={() => setQuickPoOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material
            </Text>
            <TextInput
              value={poMaterial}
              onChangeText={setPoMaterial}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Mukdar
              </Text>
              <TextInput
                value={poQty}
                onChangeText={setPoQty}
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Jemi baha (TMT)
              </Text>
              <TextInput
                value={poTotal}
                onChangeText={setPoTotal}
                keyboardType="numeric"
                className="border border-[#E2E8F0] rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-2.5 mt-2">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setQuickPoOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Sargydy döret (#PO)"
                loading={createPoMutation.isPending}
                onPress={handleCreateQuickPo}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
