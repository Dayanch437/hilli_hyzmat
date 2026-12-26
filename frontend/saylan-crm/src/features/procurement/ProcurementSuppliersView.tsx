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
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  CompactFilterDropdown,
  DocumentPreviewData,
  DocumentPreviewModal,
  QuickChatModal,
  QuickChatTarget,
} from "@/features/procurement/ProcurementActionModals";
import {
  useCreateProcurementOrderMutation,
  useCreateSupplierMutation,
  useProcurementSuppliersQuery,
  useSendProcurementChatMutation,
  useSendRfqMutation,
  useSupplierPriceCompareQuery,
  useUpdateSupplierMutation,
} from "@/hooks/useProcurementQueries";
import { apiErrorText, parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  ProcurementSupplierItem,
  SupplierCategoryTab,
} from "@/types/procurement";

const CATEGORY_OPTIONS: { value: SupplierCategoryTab; label: string }[] = [
  { value: "all", label: "Ähli kategoriýalar" },
  { value: "mdf", label: "MDF & Agac" },
  { value: "hardware", label: "Furnitura & Aýna" },
  { value: "fabric_pack", label: "Mata & Gaplama" },
];

export function ProcurementSuppliersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<SupplierCategoryTab>("all");
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("sup-1");
  const [createSupplierOpen, setCreateSupplierOpen] = useState(false);
  const [quickPoOpen, setQuickPoOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [chatTarget, setChatTarget] = useState<QuickChatTarget | null>(null);

  const [supName, setSupName] = useState("");
  const [supNameError, setSupNameError] = useState("");
  const [supCat, setSupCat] = useState<Exclude<SupplierCategoryTab, "all">>("mdf");
  const [supCity, setSupCity] = useState("Aşgabat");
  const [supContact, setSupContact] = useState("");
  const [supPhone, setSupPhone] = useState("+993 65 ");
  const [supProduct, setSupProduct] = useState("MDF 18mm");
  const [supPrice, setSupPrice] = useState("410");
  const [supUnit, setSupUnit] = useState("list");
  const [supSla, setSupSla] = useState("1-2 gün");
  const [supTerms, setSupTerms] = useState("Pul geçirim");

  const [poMaterial, setPoMaterial] = useState("");
  const [poQty, setPoQty] = useState("100 list");
  const [poTotal, setPoTotal] = useState("40300");

  const effectiveSearch = (localSearch || globalSearch).trim();

  const { data, isLoading, isError, refetch } = useProcurementSuppliersQuery({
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
  const updateSupplierMutation = useUpdateSupplierMutation();
  const createPoMutation = useCreateProcurementOrderMutation();

  const [editSupplierOpen, setEditSupplierOpen] = useState(false);
  const [editSupPhone, setEditSupPhone] = useState("");
  const [editSupPrice, setEditSupPrice] = useState("");
  const [editSupContact, setEditSupContact] = useState("");
  const sendRfqMutation = useSendRfqMutation();
  const sendChatMutation = useSendProcurementChatMutation();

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
    const totalPriceTmt = parseAmount(poTotal);
    if (totalPriceTmt === null) {
      showToast("Dogry möçber giriziň", "error");
      return;
    }
    try {
      const res = await createPoMutation.mutateAsync({
        requestCode: "Sklad #TL-44",
        materialName: poMaterial.trim() || selectedSupplier.primaryProductName,
        supplierName: selectedSupplier.name,
        quantityText: poQty.trim() || `50 ${selectedSupplier.unitLabel}`,
        totalPriceTmt: totalPriceTmt,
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
      setSupNameError("Üpjünçiniň kompaniýa adyny giriziň");
      return;
    }
    setSupNameError("");
    const unitPriceTmt = parseAmount(supPrice);
    if (unitPriceTmt === null) {
      showToast("Dogry baha giriziň", "error");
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
        unitPriceTmt,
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

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Üpjünçiler we bahalar katalogy ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View className="py-10">
        <ErrorState
          message="Üpjünçiler katalogyny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const { kpi, tabCounts, suppliers } = data;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  const tabs: { key: SupplierCategoryTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli üpjünçiler", count: tabCounts.all },
    { key: "mdf", label: "MDF & Agac", count: tabCounts.mdf },
    { key: "hardware", label: "Furnitura & Aýna", count: tabCounts.hardware },
    { key: "fabric_pack", label: "Mata & Gaplama", count: tabCounts.fabric_pack },
  ];

  const currentDropdownLabel =
    CATEGORY_OPTIONS.find((c) => c.value === activeTab)?.label ??
    "Ähli kategoriýalar";

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Üpjünçiler & Bahalar
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Üpjünçiler we Bahalar Katalogy
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Ýerli we daşary üpjünçileriň bazasy, baha deňeşdirmesi we şertnamalar.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button requires="procurement.suppliers:export"
            label="Bahalar listi (Excel)"
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet size={15} color="#334155" />}
            onPress={handleExportExcel}
          />
          <Button requires="procurement.suppliers:edit"
            label="Täze üpjünçi goş"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateSupplierOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Store size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw üpjünçiler
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.activeSuppliersCount} üpjünçi
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.activeSuppliersSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <BookOpen size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Aktiw baha listleri
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.activeCatalogsCount} katalog
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.activeCatalogsSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Award size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Iň ygtybarly üpjünçi
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.topSupplierName}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.topSupplierSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Tag size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ortaça tygşytlama
            </Text>
          </View>
          <Text className="text-[21px] font-bold text-slate-ink mt-1 tracking-tight">
            {kpi.avgSavingsHeadline}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {kpi.avgSavingsSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Üpjünçiler Bazasy we Bahalar Deňeşdirmesi
          </Text>

          <View className="flex-row flex-wrap gap-4 border-b border-[#E2E8F0] mt-2">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  className={`min-h-[44px] lg:min-h-[36px] justify-center border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[12.5px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-600"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row flex-wrap items-start gap-2.5 mt-3">
            <View className="flex-1 min-w-[200px] flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px]">
              <Search size={15} color="#64748B" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Üpjünçi ady, material, kategoriýa ýa-da telefon boýunça gözleg..."
                placeholderTextColor="#64748B"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <CompactFilterDropdown
              valueLabel={currentDropdownLabel}
              options={CATEGORY_OPTIONS}
              activeValue={activeTab}
              isOpen={categoryDropdownOpen}
              onToggle={() => setCategoryDropdownOpen((p) => !p)}
              onSelect={(v) => {
                setActiveTab(v as SupplierCategoryTab);
                setCategoryDropdownOpen(false);
              }}
              accessibilityLabel="Kategoriýa boýunça süzgüç"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            <View className="min-w-[640px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2">
                <Text className="w-[150px] text-[12px] font-semibold text-slate-600">
                  Üpjünçi / Kategoriýa
                </Text>
                <Text className="flex-1 min-w-[170px] text-[12px] font-semibold text-slate-600">
                  Esasy haryt & Baha
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Eltip beriş
                </Text>
                <Text className="w-[62px] text-[12px] font-semibold text-slate-600">
                  Reýting
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Töleg şerti
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {suppliers.length === 0 ? (
                <View className="py-6">
                  <EmptyState
                    title="Üpjünçi tapylmady"
                    description="Saýlanan kategoriýa ýa-da gözleg boýunça üpjünçi ýok."
                    actionLabel="Filtrleri arassala"
                    onAction={() => {
                      setLocalSearch("");
                      setActiveTab("all");
                    }}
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
                      accessibilityLabel={`${sup.name} ${sup.primaryPriceText}`}
                      accessibilityState={{ selected: isSelected }}
                      className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-2.5 min-h-[44px] lg:min-h-[36px] relative ${
                        isSelected ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      {isSelected && (
                        <View className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#991B1B]" />
                      )}

                      <View className="w-[150px] pr-2">
                        <Text
                          className="text-[12.5px] font-bold text-slate-ink"
                          numberOfLines={1}
                        >
                          {sup.name}
                        </Text>
                        <Text
                          className="text-[11px] text-slate-600"
                          numberOfLines={1}
                        >
                          {sup.categorySub}
                        </Text>
                      </View>

                      <Text
                        className="flex-1 min-w-[170px] pr-2 text-[12px] font-medium text-slate-ink"
                        numberOfLines={1}
                      >
                        {sup.primaryPriceText.replace(" — ", ": ")}
                      </Text>

                      <Text className="w-[70px] text-[12px] text-slate-700">
                        {sup.deliverySla}
                      </Text>

                      <View className="w-[62px] flex-row items-center gap-1">
                        <Star size={12} color="#D97706" fill="#D97706" />
                        <Text className="text-[12px] font-semibold text-slate-ink">
                          {sup.rating.toFixed(1)}
                        </Text>
                      </View>

                      <Text
                        className="w-[100px] pr-2 text-[12px] text-slate-700"
                        numberOfLines={1}
                      >
                        {sup.paymentTerms}
                      </Text>

                      <View className="w-[92px] items-start">
                        <View
                          className={`px-2 py-0.5 rounded-[6px] ${
                            sup.statusTone === "green"
                              ? "bg-[#DCFCE7]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-semibold ${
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

        <View className={`crm-stack ${isWide ? "flex-[36] gap-3.5" : "gap-3.5"}`}>
          {selectedSupplier && (
            <Card className="rounded-[12px] p-4">
              <View className="flex-row items-start justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Saýlanan Üpjünçi: {selectedSupplier.name}
                </Text>
                <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#DCFCE7]">
                  <Star size={11} color="#15803D" fill="#15803D" />
                  <Text className="text-[11px] font-semibold text-[#15803D]">
                    {selectedSupplier.ratingBadgeLabel.replace(/^★\s*/, "")}
                  </Text>
                </View>
              </View>

              <View className="gap-1.5 mt-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Jogapkär şahs:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedSupplier.contactPerson} (
                    {selectedSupplier.contactPhone})
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Kategoriýa:
                  </Text>
                  <Text className="text-[12px] font-medium text-slate-ink text-right flex-1">
                    {selectedSupplier.categoryFull}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Jemi sargyt (2026):
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedSupplier.yearlyOrdersSummary}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Wagtynda eltip beriş:
                  </Text>
                  <Text className="text-[12px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedSupplier.onTimeDeliveryText}
                  </Text>
                </View>

                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12px] text-slate-600">
                    Şertnama & Baha:
                  </Text>
                  <Text className="text-[12px] font-semibold text-[#15803D] text-right flex-1">
                    {selectedSupplier.contractNote}
                  </Text>
                </View>
              </View>

              <View className="gap-2 mt-3.5">
                <Button requires="procurement.orders:edit"
                  label="Şu üpjünçä sargyt ber (#PO)"
                  icon={<Plus size={15} color="#FFFFFF" />}
                  onPress={openQuickPoForSelected}
                  fullWidth
                />
                <Button
                  requires="procurement.suppliers:edit"
                  label="Baha / Telefony üýtget"
                  variant="secondary"
                  onPress={() => {
                    setEditSupContact(selectedSupplier.contactPerson || "");
                    setEditSupPhone(selectedSupplier.contactPhone || "");
                    setEditSupPrice(
                      (selectedSupplier.primaryPriceText ?? "").replace(
                        /[^\d.]/g,
                        ""
                      )
                    );
                    setEditSupplierOpen(true);
                  }}
                  fullWidth
                />

                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Button
                      label="Baha listini gör (PDF)"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        setPreviewDoc({
                          title: `Baha Listi: ${selectedSupplier.name}`,
                          fileName: `Baha_Listi_${selectedSupplier.name.replace(/\s+/g, "_")}.pdf`,
                          meta: `${selectedSupplier.categoryFull} | ${selectedSupplier.paymentTerms}`,
                          lines: [
                            { label: "Esasy haryt", value: selectedSupplier.primaryPriceText.replace(" — ", ": ") },
                            { label: "Eltip beriş SLA", value: selectedSupplier.deliverySla },
                            { label: "Şertnama", value: selectedSupplier.contractNote },
                            { label: "Jogapkär şahs", value: `${selectedSupplier.contactPerson} (${selectedSupplier.contactPhone})` },
                          ],
                        })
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
                        setChatTarget({
                          recipientName: `${selectedSupplier.contactPerson} (${selectedSupplier.name})`,
                          recipientRole: selectedSupplier.contactPhone,
                          contextRef: selectedSupplier.primaryProductName,
                        })
                      }
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </Card>
          )}

          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Haryt Boýunça Baha Deňeşdirmesi (
              {priceCompare?.productLabel ||
                selectedSupplier?.primaryProductName ||
                "MDF 18mm"}
              )
            </Text>

            <View className="gap-1.5 mt-2.5">
              {(priceCompare?.rows ?? []).map((row) => (
                <View
                  key={row.supplierName}
                  className={`rounded-[8px] px-3 py-2 flex-row items-center gap-1.5 ${
                    row.isCheapest
                      ? "bg-[#ECFDF5] border border-[#BBF7D0]"
                      : "bg-white"
                  }`}
                >
                  {row.isCheapest && <Check size={13} color="#15803D" />}
                  <Text
                    className={`text-[12px] flex-1 ${
                      row.isCheapest
                        ? "font-semibold text-[#15803D]"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {row.supplierName}: {row.priceText}
                    {row.diffText ? ` (${row.diffText})` : ""}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-3">
              <Button requires="procurement.suppliers:edit"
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

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownloaded={(fileName) =>
          showToast(`${fileName} göçürilip alyndy`, "success")
        }
      />

      <QuickChatModal
        target={chatTarget}
        sending={sendChatMutation.isPending}
        onClose={() => setChatTarget(null)}
        onSend={async (msg) => {
          if (!chatTarget) return;
          try {
            const res = await sendChatMutation.mutateAsync({
              recipientName: chatTarget.recipientName,
              contextRef: chatTarget.contextRef,
              message: msg,
            });
            setChatTarget(null);
            showToast(res.message, "success");
          } catch {
            showToast("Habary ibermek başartmady", "error");
          }
        }}
      />

      <ModalSheet
        visible={createSupplierOpen}
        title="Täze üpjünçi goş"
        subtitle="Ýerli ýa-da daşary üpjünçini bazamyza we baha katalogyna goşuň"
        onClose={() => {
          setSupNameError("");
          setCreateSupplierOpen(false);
        }}
      >
        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Üpjünçi kompaniýa ady
            </Text>
            <TextInput
              value={supName}
              onChangeText={(v) => {
                setSupName(v);
                if (supNameError) setSupNameError("");
              }}
              placeholder="Mysal: Balkan Laminat HJ"
              placeholderTextColor="#64748B"
              className={`border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC] ${
                supNameError ? "border-[#DC2626]" : "border-[#CBD5E1]"
              }`}
            />
            {supNameError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C]">
                {supNameError}
              </Text>
            ) : null}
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
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`flex-1 min-h-[44px] lg:min-h-[36px] rounded-[10px] border items-center justify-center ${
                      active
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-[#F8FAFC] border-[#CBD5E1]"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        active ? "text-[#991B1B]" : "text-slate-700"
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
                placeholderTextColor="#64748B"
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Telefon
              </Text>
              <TextInput
                value={supPhone}
                onChangeText={setSupPhone}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="w-[80px] gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Birlik
              </Text>
              <TextInput
                value={supUnit}
                onChangeText={setSupUnit}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Eltip beriş SLA
              </Text>
              <TextInput
                value={supSla}
                onChangeText={setSupSla}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[12.5px] font-medium text-slate-700">
                Töleg şerti
              </Text>
              <TextInput
                value={supTerms}
                onChangeText={setSupTerms}
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => {
                  setSupNameError("");
                  setCreateSupplierOpen(false);
                }}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.suppliers:edit"
                label="Üpjünçini goş"
                loading={createSupplierMutation.isPending}
                onPress={handleCreateSupplier}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={quickPoOpen && Boolean(selectedSupplier)}
        title={`Täze Sargyt (#PO): ${selectedSupplier?.name ?? ""}`}
        subtitle={`Saýlanan üpjünçi: ${selectedSupplier?.name ?? ""} (${selectedSupplier?.paymentTerms ?? ""})`}
        onClose={() => setQuickPoOpen(false)}
      >
        <View className="gap-3">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Haryt / Material
            </Text>
            <TextInput
              value={poMaterial}
              onChangeText={setPoMaterial}
              className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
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
                className="border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
              />
            </View>
          </View>

          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setQuickPoOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button requires="procurement.orders:edit"
                label="Sargydy döret (#PO)"
                loading={createPoMutation.isPending}
                onPress={handleCreateQuickPo}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={editSupplierOpen}
        title="Üpjünçini üýtget"
        subtitle={selectedSupplier?.name ?? ""}
        onClose={() => setEditSupplierOpen(false)}
      >
        <View className="gap-3">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Jogapkär şahs
            </Text>
            <TextInput
              value={editSupContact}
              onChangeText={setEditSupContact}
              placeholder="Ady familiýasy"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Telefon belgi
            </Text>
            <TextInput
              value={editSupPhone}
              onChangeText={setEditSupPhone}
              placeholder="+993 65 00-00-00"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Esasy haryt bahasy (TMT)
            </Text>
            <TextInput
              value={editSupPrice}
              onChangeText={setEditSupPrice}
              keyboardType="numeric"
              placeholder="410"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>
          <View className="flex-row gap-2.5 mt-1">
            <View className="flex-1">
              <Button
                label="Ýatyr"
                variant="secondary"
                onPress={() => setEditSupplierOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Ýatda sakla"
                loading={updateSupplierMutation.isPending}
                onPress={async () => {
                  if (!selectedSupplier) return;
                  const price = parseAmount(editSupPrice);
                  try {
                    await updateSupplierMutation.mutateAsync({
                      id: selectedSupplier.id,
                      payload: {
                        contactPerson: editSupContact.trim(),
                        contactPhone: editSupPhone.trim(),
                        ...(price !== null && price > 0
                          ? { primaryPriceTmt: price }
                          : {}),
                      },
                    });
                    showToast("Üpjünçi maglumatlary täzelendi", "success");
                    setEditSupplierOpen(false);
                  } catch (err) {
                    showToast(
                      apiErrorText(err, "Üpjünçi täzelenip bilinmedi"),
                      "error"
                    );
                  }
                }}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
