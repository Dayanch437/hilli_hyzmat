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
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  Utensils,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import {
  useAuditScanMutation,
  useFinalizeAuditMutation,
  useWarehouseAuditQuery,
} from "@/hooks/useWarehouseQueries";
import { useUiStore } from "@/store/uiStore";
import {
  WarehouseAuditTabKey,
  WarehouseFurnitureIconType,
} from "@/types/warehouse";

const AUDIT_DATES = ["15 Dekabr 2026", "15 Noýabr 2026"];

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

export function WarehouseAuditView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useWarehouseAuditQuery();
  const scanMutation = useAuditScanMutation();
  const finalizeMutation = useFinalizeAuditMutation();

  const [activeTab, setActiveTab] = useState<WarehouseAuditTabKey>("all");
  const [selectedDate, setSelectedDate] = useState("15 Dekabr 2026");
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");

  // Physical scan card state
  const [scanSku, setScanSku] = useState("");
  const [scanQty, setScanQty] = useState("2");

  // Finalize checkbox state
  const [syncLogoTiger, setSyncLogoTiger] = useState(true);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRows = useMemo(() => {
    const rows = data?.rows ?? [];
    return rows.filter((row) => {
      if (activeTab === "zone-a" && row.zoneGroup !== "A-Zolagy") return false;
      if (activeTab === "zone-b" && row.zoneGroup !== "B-Zolagy") return false;
      if (activeTab === "zone-c" && row.zoneGroup !== "C-Zolagy") return false;
      if (activeTab === "discrepancies" && row.diff === 0) return false;
      if (!effectiveSearch) return true;
      const hay = `${row.productName} ${row.sku} ${row.zone}`.toLowerCase();
      return hay.includes(effectiveSearch);
    });
  }, [data?.rows, activeTab, effectiveSearch]);

  const handleConfirmScan = async () => {
    if (!scanSku.trim()) {
      showToast("SKU ýa-da Barcode giriziň (Mysal: SKU-402)", "error");
      return;
    }
    const qtyNum = Number(String(scanQty).replace(/[^0-9]/g, ""));
    try {
      const res = await scanMutation.mutateAsync({
        skuOrBarcode: scanSku,
        physicalQty: Number.isNaN(qtyNum) ? 0 : qtyNum,
      });
      showToast(res.message, res.success ? "success" : "error");
      if (res.success) setScanSku("");
    } catch {
      showToast("Barlag sanyny tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleFinalize = async (startNew = false) => {
    if (!data) return;
    try {
      const res = await finalizeMutation.mutateAsync({
        id: data.auditId,
        payload: { syncLogoTiger, startNew },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Inwentarizasiýany tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Inwentarizasiýa we barlag maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts } = data;

  const tabs: { key: WarehouseAuditTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli harytlar", count: tabCounts.all },
    { key: "zone-a", label: "Zolak A", count: tabCounts.zoneA },
    { key: "zone-b", label: "Zolak B", count: tabCounts.zoneB },
    { key: "zone-c", label: "Zolak C", count: tabCounts.zoneC },
    {
      key: "discrepancies",
      label: "Tapawutlar",
      count: tabCounts.discrepancies,
    },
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
              Inwentarizasiýa
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Sklad Inwentarizasiýasy we Barlag
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            Ammar galyndylarynyň fiziki barlagy, sanyny hasaba almak,
            tapawutlary anyklamak we barlag hasabaty.
          </Text>
        </View>

        <View className="flex-row items-center gap-2.5 pt-1">
          <Button
            label="Barlag hasabaty (PDF)"
            variant="secondary"
            icon={<FileText size={15} color="#334155" />}
            onPress={() =>
              showToast(
                `${data.actNumber} barlag hasabaty PDF görnüşinde ýüklendi`,
                "success"
              )
            }
          />
          <Button
            label="Täze inwentarizasiýa başla"
            icon={<Plus size={16} color="#FFFFFF" />}
            loading={finalizeMutation.isPending}
            onPress={() => handleFinalize(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ClipboardCheck size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Jemi barlanan
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.checkedCount} / {kpi.totalCount} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            100% barlag tamamlandy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Tapawut (Akt)
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.discrepancyCount} tapawut
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Sklad we Logo Tiger gabat geldi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#10B981" />
            <Text className="text-[13px] font-medium text-slate-600">
              Barlag statusy
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.statusLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dekabr aýynyň umumy barlagy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Soňky barlag senesi
            </Text>
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.lastAuditDate}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Myrat B. tarapyndan geçirildi
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 65% / Right 35%) */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Inwentarizasiýa we Barlag Hasabaty (Dekabr 2026)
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

          {/* Search Bar + Date Selector */}
          <View className="flex-row items-center gap-3 mt-4 z-20">
            <View className="flex-1 flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Haryt ady, SKU ýa-da zolak boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setDateMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 h-10 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Calendar size={14} color="#64748B" />
                <Text className="text-[13px] font-medium text-slate-700">
                  {selectedDate}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {dateMenuOpen && (
                <View className="absolute right-0 top-11 w-44 rounded-[10px] border border-[#E2E8F0] bg-white py-1 z-30 shadow-md">
                  {AUDIT_DATES.map((d) => (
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
                        className={`text-[12.5px] ${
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

          {/* Audit Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[680px] flex-1">
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                <Text className="flex-1 min-w-[205px] text-[12px] font-semibold text-slate-600">
                  Mebel / SKU
                </Text>
                <Text className="w-[120px] text-[12px] font-semibold text-slate-600">
                  Polka / Zolak
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Sklad hasaby
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Fiziki barlag
                </Text>
                <Text className="w-[64px] text-[12px] font-semibold text-slate-600">
                  Tapawut
                </Text>
                <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRows.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Ýazgy tapylmady"
                    description="Saýlanan tab ýa-da gözleg şertine laýyk haryt ýok."
                  />
                </View>
              ) : (
                filteredRows.map((row) => {
                  const matched = row.diff === 0;
                  return (
                    <Pressable
                      key={row.sku}
                      onPress={() => {
                        setScanSku(row.sku);
                        setScanQty(String(row.physicalQty));
                      }}
                      className="flex-row items-center border-b border-[#E2E8F0] px-3 py-3"
                    >
                      <View className="flex-1 min-w-[205px] flex-row items-center gap-3 pr-2">
                        <FurnitureThumb type={row.iconType} />
                        <View className="flex-1">
                          <Text
                            className="text-[13px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {row.productName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {row.sku}
                          </Text>
                        </View>
                      </View>

                      <Text className="w-[120px] text-[12.5px] text-slate-700">
                        {row.zone}
                      </Text>

                      <Text className="w-[92px] text-[12.5px] font-medium text-slate-ink">
                        {row.systemQty} sany
                      </Text>

                      <Text className="w-[92px] text-[12.5px] font-medium text-slate-ink">
                        {row.physicalQty} sany
                      </Text>

                      <Text
                        className={`w-[64px] text-[12.5px] font-semibold ${
                          matched ? "text-slate-700" : "text-[#B91C1C]"
                        }`}
                      >
                        {row.diff > 0 ? `+${row.diff}` : row.diff}
                      </Text>

                      <View className="w-[110px] items-start">
                        <View
                          className={`px-2.5 py-1 rounded-[6px] ${
                            matched ? "bg-[#DCFCE7]" : "bg-[#FEE2E2]"
                          }`}
                        >
                          <Text
                            className={`text-[11.5px] font-semibold ${
                              matched ? "text-[#15803D]" : "text-[#B91C1C]"
                            }`}
                          >
                            {matched ? "✓ Gabat geldi" : "Tapawut bar"}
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

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={isWide ? "flex-[35] gap-5" : "gap-5"}>
          {/* Card 1: Physical Count & Scanner */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Fiziki Barlag we Skaner
            </Text>
            <Text className="text-[12.5px] text-slate-muted mt-1">
              Skanerle we barlag sanyny giriz:
            </Text>

            <View className="gap-3 mt-3.5">
              <View className="flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
                <ScanBarcode size={15} color="#64748B" />
                <TextInput
                  value={scanSku}
                  onChangeText={setScanSku}
                  placeholder="SKU ýa-da Barcode skanerle..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 ml-2 text-[13px] text-slate-ink"
                />
              </View>

              <View className="flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-10">
                <Text className="text-[12.5px] text-slate-muted">
                  Barlanan mukdar:
                </Text>
                <TextInput
                  value={scanQty}
                  onChangeText={setScanQty}
                  keyboardType="numeric"
                  className="w-12 ml-2 text-[13px] font-bold text-slate-ink"
                />
                <Text className="text-[12.5px] font-medium text-slate-ink">
                  sany
                </Text>
              </View>

              <Button
                label="Barlag sanyny tassykla"
                variant="secondary"
                icon={<ScanBarcode size={15} color="#334155" />}
                loading={scanMutation.isPending}
                onPress={handleConfirmScan}
                fullWidth
              />
            </View>
          </Card>

          {/* Card 2: Audit Act & Finalization */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Barlag Akty & Tassyklama
            </Text>

            <View className="mt-3.5 gap-2.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  Inwentarizasiýa akt belgisi:
                </Text>
                <Text className="text-[12.5px] font-bold text-slate-ink">
                  {data.actNumber}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">Barlagçy:</Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink">
                  {data.auditorName}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  Başlangyç:
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink">
                  {data.startedAt}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  Tamamlanan:
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink">
                  {data.finishedAt}
                </Text>
              </View>
            </View>

            {/* Checkbox */}
            <Pressable
              onPress={() => setSyncLogoTiger((prev) => !prev)}
              accessibilityRole="checkbox"
              className="flex-row items-center gap-2.5 mt-4 py-1"
            >
              <View
                className={`w-5 h-5 rounded-[5px] items-center justify-center border ${
                  syncLogoTiger
                    ? "bg-[#991B1B] border-[#991B1B]"
                    : "bg-white border-[#CBD5E1]"
                }`}
              >
                {syncLogoTiger && <Check size={13} color="#FFFFFF" />}
              </View>
              <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                Logo Tiger-a barlag netijelerini geçir
              </Text>
            </Pressable>

            {/* Action Buttons */}
            <View className="gap-2.5 mt-4">
              <Button
                label="Inwentarizasiýany tamamla & Tassykla"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={finalizeMutation.isPending}
                onPress={() => handleFinalize(false)}
                fullWidth
              />
              <Button
                label="Inwentarizasiýa aktyny çap et (PDF)"
                variant="secondary"
                icon={<Printer size={15} color="#334155" />}
                onPress={() =>
                  showToast(
                    `${data.actNumber} inwentarizasiýa akty PDF görnüşinde çap edildi`,
                    "success"
                  )
                }
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
