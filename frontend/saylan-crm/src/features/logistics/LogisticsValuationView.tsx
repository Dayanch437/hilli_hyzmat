import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  Archive,
  Armchair,
  BedDouble,
  Calculator,
  Check,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Search,
  Table2,
  Tag,
  UserCheck,
  Warehouse,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useLogisticsValuationQuery,
  useRemindBossValuationMutation,
  useSubmitValuationToBossMutation,
} from "@/hooks/useLogisticsQueries";
import { exportCsv, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { LogisticsValuationItem } from "@/types/logistics";

type ValuationTabKey = "all" | "pending_boss" | "approved" | "logo_tiger";

function formatUsdSpaced(amount: number, decimals = 0): string {
  const fixed = decimals > 0 ? amount.toFixed(decimals) : Math.round(amount).toString();
  const [intPart, decPart] = fixed.split(".");
  const spaced = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return decPart ? `$${spaced}.${decPart}` : `$${spaced}`;
}

function formatTmtSpaced(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function renderCategoryThumb(kind: LogisticsValuationItem["categoryIcon"]) {
  const iconProps = { size: 17, color: "#64748B" };
  let icon = <Armchair {...iconProps} />;
  if (kind === "bed") icon = <BedDouble {...iconProps} />;
  else if (kind === "table") icon = <Table2 {...iconProps} />;
  else if (kind === "wardrobe") icon = <Warehouse {...iconProps} />;
  else if (kind === "cabinet") icon = <Archive {...iconProps} />;

  return (
    <View className="w-9 h-9 rounded-[8px] bg-[#F1F5F9] border border-[#E2E8F0] items-center justify-center shrink-0">
      {icon}
    </View>
  );
}

export function LogisticsValuationView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const params = useLocalSearchParams<{ batch?: string }>();
  const initialBatch =
    typeof params.batch === "string" && params.batch.trim()
      ? params.batch.replace(/^#/, "").trim()
      : "INV-TR-208";

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeBatchId, setActiveBatchId] = useState<string>(initialBatch);
  const [activeTab, setActiveTab] = useState<ValuationTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [batchMenuOpen, setBatchMenuOpen] = useState(false);
  const [selectedSku, setSelectedSku] = useState<string>("TR-402");
  const [bossNote, setBossNote] = useState(
    "Swerka 100% deň, gümrük tölegi goşuldy. Satuw bahasyny tassyklaň."
  );
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const { data, isLoading, refetch } = useLogisticsValuationQuery(activeBatchId);
  const submitToBossMutation = useSubmitValuationToBossMutation();
  const remindBossMutation = useRemindBossValuationMutation();

  useEffect(() => {
    if (typeof params.batch === "string" && params.batch.trim()) {
      setActiveBatchId(params.batch.replace(/^#/, "").trim());
    }
  }, [params.batch]);

  useEffect(() => {
    if (data?.batch.bossNoteDefault) {
      setBossNote(data.batch.bossNoteDefault);
    }
  }, [data?.batch.id]);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const byTab =
      activeTab === "pending_boss"
        ? items.filter((i) => i.statusKey === "pending_boss")
        : activeTab === "approved"
        ? items.filter((i) => i.statusKey === "approved")
        : activeTab === "logo_tiger"
        ? items.filter((i) => i.syncedToLogoTiger)
        : items;

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (i) =>
        i.name.toLowerCase().includes(effectiveSearch) ||
        i.sku.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.items, activeTab, effectiveSearch]);

  const handleSubmitToBoss = async () => {
    if (!data) return;
    try {
      const res = await submitToBossMutation.mutateAsync({
        batchId: data.batch.id,
        note: bossNote,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Başlyk paneline ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleRemindBoss = async () => {
    if (!data) return;
    try {
      const res = await remindBossMutation.mutateAsync(data.batch.id);
      showToast(res.message, "success");
    } catch {
      showToast("Ýatlatma ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Başlyga bahalandyrma we öz bahasy maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, batch, availableBatches, items } = data;
  const pendingCount = items.filter((i) => i.statusKey === "pending_boss").length;
  const approvedCount = items.filter((i) => i.statusKey === "approved").length;

  const tabs: { key: ValuationTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli harytlar", count: items.length },
    { key: "pending_boss", label: "Başlyga garaşýan", count: pendingCount },
    { key: "approved", label: "Bahalandyrylan", count: approvedCount },
    { key: "logo_tiger", label: "Logo Tiger-e geçen", count: 4 },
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
              Başlyga Bahalandyrma
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Başlyga Bahalandyrma we Öz Bahasyny Hasaplamak
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Swerkadan geçen ýükleriň öz bahasyny (Invoice + Ýol & Gümrük)
            hasaplap, satuw bahasyny bellemek üçin Başlyga (Döwran S.) ugratmak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="logistics.valuation:export"
            label="Hasabat ýükle (Excel)"
            variant="secondary"
            icon={<FileSpreadsheet size={15} color="#1E293B" />}
            onPress={() => exportCsv("oz-bahasy", ["SKU","Haryt","Sany","Invoice birlik (USD)","Gümrük birlik (USD)","Öz bahasy (TMT)","Başlyk bahasy (TMT)","Status"], filteredItems.map((r) => [r.sku, r.name, r.qty, r.invoiceUnitUsd, r.customsUnitUsd, r.landedUnitTmt, r.bossPriceTmt, r.statusLabel]))}
          />
          <Button requires="logistics.valuation:edit"
            label="Başlyga (Döwran S.) ugrat"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={submitToBossMutation.isPending}
            onPress={handleSubmitToBoss}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Bahalandyrma garaşýan
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.pendingBatchesCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.pendingBatchesSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calculator size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Saýlanan öz bahasy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.selectedLandedUsd)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.selectedLandedSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserCheck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Başlyk tassyklan
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {kpi.bossApprovedCount} partiýa
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.bossApprovedSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Tag size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Ortaça öz bahasy (1 sany)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {formatUsdSpaced(kpi.avgUnitUsd, 2)}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {kpi.avgUnitSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Valuation Table */}
        <Card
          className={
            isWide
              ? "flex-[64] rounded-[12px] p-0 overflow-hidden"
              : "rounded-[12px] p-0 overflow-hidden"
          }
        >
          <View className="px-5 pt-5 pb-3">
            <Text className="text-[16px] font-bold text-slate-ink">
              Bahalandyrma Sanawy — {batch.invoiceNo} ({batch.supplierName})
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

            {/* Search + Batch Dropdown */}
            <View className="mt-3.5 flex-row flex-wrap items-center gap-2.5 z-20">
              <View className="flex-1 min-w-[210px] flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                <Search size={15} color="#94A3B8" />
                <TextInput
                  value={localSearch}
                  onChangeText={setLocalSearch}
                  placeholder="Mebel ady, SKU ýa-da Invoice # boýunça gözleg..."
                  placeholderTextColor="#94A3B8"
                  className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                />
              </View>

              <View className="relative">
                <Pressable
                  onPress={() => setBatchMenuOpen((prev) => !prev)}
                  accessibilityRole="button"
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white flex-row items-center gap-2"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {batch.dropdownLabel}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>

                {batchMenuOpen ? (
                  <View className="absolute right-0 top-11 w-56 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-md z-30">
                    {availableBatches.map((b) => (
                      <Pressable
                        key={b.id}
                        onPress={() => {
                          setActiveBatchId(b.id);
                          setActiveTab("all");
                          setBatchMenuOpen(false);
                        }}
                        className={`px-3.5 py-2 ${
                          b.id === batch.id ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            b.id === batch.id
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {b.dropdownLabel}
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
                title="Haryt tapylmady"
                description="Saýlanan filtr ýa-da gözleg boýunça mebel pozisiýasy ýok."
              />
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[740px] flex-1">
                {/* Table Header */}
                <View className="flex-row items-center px-5 py-2.5 bg-[#F8FAFC] border-y border-[#E2E8F0]">
                  <Text className="flex-1 min-w-[185px] text-[12px] font-semibold text-slate-600">
                    Mebel / SKU
                  </Text>
                  <Text className="w-[80px] text-[12px] font-semibold text-slate-600">
                    Mukdar
                  </Text>
                  <Text className="w-[75px] text-[12px] font-semibold text-slate-600">
                    Invoice ($)
                  </Text>
                  <Text className="w-[80px] text-[12px] font-semibold text-slate-600">
                    Ýol & Gümrük
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Öz bahasy (TMT)
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Başlyk bahasy
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {/* Table Rows */}
                {filteredItems.map((item, idx) => {
                  const isSelected = selectedSku === item.sku;
                  const isApproved = item.statusKey === "approved";
                  return (
                    <Pressable
                      key={item.sku}
                      onPress={() => setSelectedSku(item.sku)}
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
                      <View className="flex-1 min-w-[185px] flex-row items-center gap-3 pr-2">
                        {renderCategoryThumb(item.categoryIcon)}
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={2}
                          >
                            {item.name}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {item.sku}
                          </Text>
                        </View>
                      </View>

                      <View className="w-[80px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {item.qty} toplum
                        </Text>
                      </View>

                      <View className="w-[75px] pr-2">
                        <Text className="text-[14px] text-slate-ink">
                          {formatUsdSpaced(item.invoiceUnitUsd)}
                        </Text>
                      </View>

                      <View className="w-[80px] pr-2">
                        <Text className="text-[14px] text-slate-600">
                          +{formatUsdSpaced(item.customsUnitUsd)}
                        </Text>
                      </View>

                      <View className="w-[105px] pr-2">
                        <Text className="text-[14px] font-semibold text-slate-ink">
                          {formatTmtSpaced(item.landedUnitTmt)}
                        </Text>
                      </View>

                      {/* READ-ONLY for Logistikacy — editable ONLY by Boss (Döwran S.) */}
                      <View className="w-[100px] pr-2">
                        {item.bossPriceTmt !== null ? (
                          <Text className="text-[14px] font-bold text-[#15803D]">
                            {formatTmtSpaced(item.bossPriceTmt)}
                          </Text>
                        ) : (
                          <Text className="text-[12.5px] font-semibold text-[#D97706]">
                            Garaşylýar
                          </Text>
                        )}
                      </View>

                      <View className="w-[110px]">
                        {isApproved ? (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7] self-start">
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              {item.statusLabel}
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] self-start">
                            <Text className="text-[11.5px] font-semibold text-[#B45309]">
                              {item.statusLabel}
                            </Text>
                          </View>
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
          {/* Card 1: Landed Cost & Submit to Boss */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-start justify-between gap-2">
              <Text className="text-[16px] font-bold text-slate-ink flex-1 leading-snug">
                Öz Bahasy we Başlyga Ugratmak — {batch.invoiceNo}
              </Text>
              <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] shrink-0">
                <Text className="text-[11.5px] font-semibold text-[#B45309]">
                  {batch.statusLabel}
                </Text>
              </View>
            </View>

            <View className="gap-2.5">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Zawod / Swerka
                </Text>
                <Text className="text-[12.5px] font-semibold text-[#15803D] text-right">
                  {batch.reconciliationSummary}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Invoice jemi
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  {formatUsdSpaced(batch.invoiceTotalUsd)} (USD)
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Ýol, TIR & Gümrük
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  +{formatUsdSpaced(batch.customsTotalUsd)} (
                  {batch.customsPercentLabel})
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Jemi öz bahasy
                </Text>
                <Text className="text-[14px] font-bold text-slate-ink text-right">
                  {formatUsdSpaced(batch.landedTotalUsd)} (
                  {formatTmtSpaced(batch.landedTotalTmt)})
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Jogapkär
                </Text>
                <Text className="text-[12.5px] font-medium text-slate-ink text-right">
                  {batch.responsibleName}
                </Text>
              </View>
            </View>

            {/* Textarea: Note to Boss */}
            <View className="gap-1.5">
              <Text className="text-[12px] font-medium text-slate-600">
                Başlyga bellik
              </Text>
              <TextInput
                value={bossNote}
                onChangeText={setBossNote}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                placeholder="Başlyk Döwran S. üçin bellik ýazyň..."
                className="min-h-[68px] p-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[14px] text-slate-ink leading-5"
              />
            </View>

            <View className="gap-2.5">
              <Button requires="logistics.valuation:edit"
                label="Başlyk paneline ugrat (Döwran S.)"
                icon={<Check size={15} color="#FFFFFF" />}
                fullWidth
                loading={submitToBossMutation.isPending}
                onPress={handleSubmitToBoss}
              />
              <Button
                label="Öz bahasy hasabatyny gör (PDF)"
                variant="secondary"
                icon={<FileText size={15} color="#1E293B" />}
                fullWidth
                onPress={() => setPdfModalOpen(true)}
              />
            </View>
          </Card>

          {/* Card 2: Post-Valuation Workflow Steps */}
          <Card className="rounded-[12px] gap-3.5">
            <Text className="text-[16px] font-bold text-slate-ink">
              Bahalandyrmadan Soňky Ädimler
            </Text>

            <View className="gap-2.5">
              <View className="flex-row items-center gap-2.5">
                <Check size={14} color="#15803D" strokeWidth={2.5} />
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  1. Invoice we Packing List swerkasy tamamlandy
                </Text>
              </View>

              <View className="flex-row items-center gap-2.5">
                <View className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] ml-0.5" />
                <Text className="text-[12.5px] font-semibold text-slate-ink flex-1">
                  2. Başlyk (Döwran S.) satuw bahasyny belleýär
                </Text>
              </View>

              <View className="flex-row items-center gap-2.5">
                <View className="w-2.5 h-2.5 rounded-full border-[1.5px] border-[#94A3B8] ml-0.5" />
                <Text className="text-[12.5px] text-slate-500 flex-1">
                  3. Kommersiýa Dir. we Logo Tiger kataloga geçer
                </Text>
              </View>
            </View>

            <Button requires="logistics.valuation:edit"
              label="Başlyga ýatlatma (Çat / WhatsApp) iber"
              variant="secondary"
              icon={<MessageSquare size={15} color="#1E293B" />}
              fullWidth
              loading={remindBossMutation.isPending}
              onPress={handleRemindBoss}
            />
          </Card>
        </View>
      </View>

      {/* Modal: Landed Cost PDF Breakdown */}
      <ModalSheet
        visible={pdfModalOpen}
        title={`Öz Bahasy Hasabaty (PDF) — ${batch.invoiceNo}`}
        subtitle="Invoice + Ýol & Gümrük çykdajylarynyň 1 USD = 19.50 TMT boýunça paýlanyşy"
        onClose={() => setPdfModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-1.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              {batch.supplierName} • {batch.invoiceNo}
            </Text>
            <Text className="text-[12.5px] text-slate-600">
              Invoice: {formatUsdSpaced(batch.invoiceTotalUsd)} | Çykdajy: +
              {formatUsdSpaced(batch.customsTotalUsd)} (
              {batch.customsPercentLabel})
            </Text>
            <Text className="text-[14px] font-bold text-[#991B1B]">
              Jemi öz bahasy: {formatUsdSpaced(batch.landedTotalUsd)} (
              {formatTmtSpaced(batch.landedTotalTmt)})
            </Text>
          </View>

          <Text className="text-[12px] text-slate-muted leading-5">
            Bellik: Bölek satuw bahasy diňe Başlyk (Döwran S.) tarapyndan
            tassyklanýar. Logistikaçy diňe öz bahasyny (Landed Cost) hasaplap
            ugradýar.
          </Text>

          <View className="flex-row flex-wrap justify-end gap-2.5">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setPdfModalOpen(false)}
            />
            <Button
              requires="logistics.valuation:export"
              label="PDF çap et"
              icon={<FileText size={15} color="#FFFFFF" />}
              onPress={() => {
                printDocument(`Öz bahasy ${batch.invoiceNo}`, [
                  { facts: [
                    ["Üpjünçi", batch.supplierName],
                    ["Inwoýs", formatUsdSpaced(batch.invoiceTotalUsd)],
                    ["Çykdajy", formatUsdSpaced(batch.customsTotalUsd)],
                    ["Jemi öz bahasy", `${formatUsdSpaced(batch.landedTotalUsd)} (${formatTmtSpaced(batch.landedTotalTmt)})`],
                  ] },
                  { table: { headers: ["SKU", "Haryt", "Sany", "Inwoýs (USD)", "Çykdajy (USD)", "Öz bahasy (TMT)"],
                    rows: (data?.items ?? []).map((i) => [i.sku, i.name, i.qty, i.invoiceUnitUsd, i.customsUnitUsd, i.landedUnitTmt]) } },
                ]);
              }}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
