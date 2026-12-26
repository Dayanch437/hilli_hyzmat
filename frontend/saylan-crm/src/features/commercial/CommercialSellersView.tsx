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
  Award,
  Check,
  ChevronDown,
  FileDown,
  MessageCircle,
  Plus,
  Search,
  Target,
  Trophy,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCommercialSellersQuery,
  useSendSellerDirectiveMutation,
  useUpdateSellerTargetMutation,
} from "@/hooks/useCommercialQueries";
import { exportCsv, openWhatsApp, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  CommercialSellerPlanItem,
  CommercialSellerStatus,
} from "@/types/commercial";

type SellersTabKey = "all" | "high" | "low" | "directives";

function formatTmt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function formatTmtNumber(amount: number): string {
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function parseTmtInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function getProgressBarColor(color: CommercialSellerPlanItem["progressColor"]) {
  if (color === "burgundy") return "#991B1B";
  if (color === "green") return "#16A34A";
  return "#EAB308";
}

function renderSellerStatusBadge(status: CommercialSellerStatus) {
  if (status === "Pes KPI") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Pes KPI
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        {status}
      </Text>
    </View>
  );
}

const SELLER_COLUMNS = ["Kody", "Satyjy", "Meýilnama (TMT)", "Satuw (TMT)", "Ýerine ýetiriş %", "Sargyt", "KPI %", "Bonus (TMT)"];

export function CommercialSellersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [selectedMonth, setSelectedMonth] = useState("2026-12");
  const [monthMenuOpen, setMonthMenuOpen] = useState(false);

  const { data, isLoading, refetch } = useCommercialSellersQuery(selectedMonth);
  const updateTargetMutation = useUpdateSellerTargetMutation();
  const sendDirectiveMutation = useSendSellerDirectiveMutation();

  const [activeTab, setActiveTab] = useState<SellersTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedSellerId, setSelectedSellerId] = useState("seller-merdan");

  // Quick form (Right Bottom Card)
  const [quickSellerId, setQuickSellerId] = useState("seller-batyr");
  const [quickPickerOpen, setQuickPickerOpen] = useState(false);
  const [quickPlanInput, setQuickPlanInput] = useState("100 000 TMT");
  const [quickNoteInput, setQuickNoteInput] = useState(
    "VIP müşderiler bilen habarlaşmaly"
  );

  // Modals
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [modalTargetInput, setModalTargetInput] = useState("");
  const [directiveModalOpen, setDirectiveModalOpen] = useState(false);
  const [modalDirectiveTitle, setModalDirectiveTitle] = useState("");
  const [modalDirectiveNote, setModalDirectiveNote] = useState("");
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const sellers = data?.sellers ?? [];
  const directives = data?.directives ?? [];

  const selectedSeller = useMemo(() => {
    return (
      sellers.find((s) => s.id === selectedSellerId) ?? sellers[0] ?? null
    );
  }, [sellers, selectedSellerId]);

  const quickSeller = useMemo(() => {
    return sellers.find((s) => s.id === quickSellerId) ?? sellers[2] ?? sellers[0];
  }, [sellers, quickSellerId]);

  const filteredSellers = useMemo(() => {
    const byTab =
      activeTab === "high"
        ? sellers.filter((s) => s.progressPercent >= 90)
        : activeTab === "low"
        ? sellers.filter((s) => s.progressPercent < 90)
        : sellers;

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (item) =>
        item.name.toLowerCase().includes(effectiveSearch) ||
        item.code.toLowerCase().includes(effectiveSearch) ||
        item.levelLabel.toLowerCase().includes(effectiveSearch) ||
        item.roleTitle.toLowerCase().includes(effectiveSearch)
    );
  }, [sellers, activeTab, effectiveSearch]);

  const sellerRows = filteredSellers.map((s) => [
    s.code, s.name, s.planTmt, s.achievedTmt, s.progressPercent, s.ordersCount, s.kpiPercent, s.bonusTmt,
  ]);

  const filteredDirectives = useMemo(() => {
    if (!effectiveSearch) return directives;
    return directives.filter(
      (item) =>
        item.sellerName.toLowerCase().includes(effectiveSearch) ||
        item.sellerCode.toLowerCase().includes(effectiveSearch) ||
        item.title.toLowerCase().includes(effectiveSearch) ||
        item.note.toLowerCase().includes(effectiveSearch)
    );
  }, [directives, effectiveSearch]);

  const handleOpenEditTarget = () => {
    if (!selectedSeller) return;
    setModalTargetInput(formatTmtNumber(selectedSeller.planTmt));
    setTargetModalOpen(true);
  };

  const handleSaveTarget = async () => {
    if (!selectedSeller) return;
    const parsed = parseTmtInput(modalTargetInput);
    if (!parsed || parsed < 1000) {
      showToast("Dogry meýilnama möçberini giriziň (TMT)", "error");
      return;
    }
    try {
      const res = await updateTargetMutation.mutateAsync({
        id: selectedSeller.id,
        payload: { planTmt: parsed },
      });
      setTargetModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Meýilnamany täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendSelectedDirective = async () => {
    if (!selectedSeller) return;
    if (!modalDirectiveTitle.trim()) {
      showToast("Görkezme adyny giriziň", "error");
      return;
    }
    try {
      const res = await sendDirectiveMutation.mutateAsync({
        id: selectedSeller.id,
        payload: {
          title: modalDirectiveTitle.trim(),
          note: modalDirectiveNote.trim() || undefined,
        },
      });
      setDirectiveModalOpen(false);
      setModalDirectiveTitle("");
      setModalDirectiveNote("");
      showToast(res.message, "success");
    } catch {
      showToast("Görkezme ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleQuickSubmit = async () => {
    if (!quickSeller) return;
    const planTmt = parseTmtInput(quickPlanInput);
    if (!quickNoteInput.trim()) {
      showToast("Görkezme / bellik tekstini giriziň", "error");
      return;
    }
    try {
      const res = await sendDirectiveMutation.mutateAsync({
        id: quickSeller.id,
        payload: {
          title: quickNoteInput.trim(),
          planTmt: planTmt > 0 ? planTmt : undefined,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Meýilnama we görkezme ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Satyjylar we meýilnama maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, channelSummary, availableMonths } = data;
  const highCount = sellers.filter((s) => s.progressPercent >= 90).length;
  const lowCount = sellers.filter((s) => s.progressPercent < 90).length;

  const tabs: { key: SellersTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli satyjylar", count: sellers.length },
    { key: "high", label: "Meýilnama ≥ 90%", count: highCount },
    { key: "low", label: "Pes görkeziji", count: lowCount },
    { key: "directives", label: "Görkezmeler", count: directives.length },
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
              Satyjylar & Meýilnama
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Satyjylar we Satuw Meýilnamasy
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Satyjylar toparynyň aýlyk meýilnamalary, KPI görkezijileri, bonus
            hasaby we şahsy görkezmeler.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.sellers:export"
            label="Hasabat ýükle (Excel/PDF)"
            variant="secondary"
            icon={<FileDown size={15} color="#1E293B" />}
            onPress={() => setExportModalOpen(true)}
          />
          <Button requires="commercial.sellers:edit"
            label="Täze meýilnama / Görkezme"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setDirectiveModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Target size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Umumy meýilnama (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.totalPlanTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ýerine ýetirilen: {formatTmt(kpi.totalAchievedTmt)} •{" "}
            {kpi.completionPercent}%
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aktiw satyjylar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeSellersCount} / {kpi.totalSellersCount} işde
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ortaça konwersiýa: {kpi.avgConversionPercent}% •{" "}
            {kpi.totalOrdersCount} sargyt
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Trophy size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Iň öňdebaryjy satyjy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.topSellerShortName}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {formatTmt(kpi.topSellerAmountTmt)} • {kpi.topSellerPercent}%
            meýilnama
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Award size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Gazanylan bonuslar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.totalBonusTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Satyjylaryň Dekabr bonus gaznasy
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Satyjylaryň Aýlyk Meýilnamasy we Öndürijiligi ({data.monthLabel})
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

          {/* Search Bar + Month Selector */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4 relative z-20">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Satyjy ady, ID ýa-da bölüm boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setMonthMenuOpen((prev) => !prev)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-ink">
                  {data.monthLabel}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {monthMenuOpen && (
                <View className="absolute right-0 top-[44px] w-[160px] bg-white border border-[#E2E8F0] rounded-[10px] py-1 shadow-sm z-30">
                  {availableMonths.map((m) => (
                    <Pressable
                      key={m.value}
                      onPress={() => {
                        setSelectedMonth(m.value);
                        setMonthMenuOpen(false);
                      }}
                      className={`px-3 py-2 flex-row items-center justify-between ${
                        selectedMonth === m.value ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedMonth === m.value
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {m.label}
                      </Text>
                      {selectedMonth === m.value && (
                        <Check size={13} color="#991B1B" />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Table Content */}
          {activeTab !== "directives" ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[710px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="flex-1 min-w-[175px] text-[12px] font-semibold text-slate-600">
                    Satyjy / ID
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Meýilnama
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Ýerine ýetirilen
                  </Text>
                  <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                    Progress
                  </Text>
                  <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                    Sargyt
                  </Text>
                  <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                    Bonus
                  </Text>
                  <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredSellers.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Satyjy tapylmady"
                      description="Gözleg şertine laýyk gelýän satyjy ýok."
                    />
                  </View>
                ) : (
                  filteredSellers.map((seller) => {
                    const isSelected = selectedSeller?.id === seller.id;
                    const barWidth = Math.min(100, Math.max(0, seller.progressPercent));
                    return (
                      <Pressable
                        key={seller.id}
                        onPress={() => setSelectedSellerId(seller.id)}
                        className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 ${
                          isSelected
                            ? "bg-[#FEF2F2]/80 border-l-[3px] border-l-[#991B1B]"
                            : "bg-white"
                        }`}
                      >
                        <View className="flex-1 min-w-[175px] flex-row items-center gap-2.5 pr-2">
                          <Avatar name={seller.name} size="md" />
                          <View className="flex-1">
                            <Text
                              className="text-[14px] font-semibold text-slate-ink"
                              numberOfLines={1}
                            >
                              {seller.name}
                            </Text>
                            <Text className="text-[11.5px] text-slate-muted mt-0.5">
                              {seller.code} • {seller.levelLabel}
                            </Text>
                          </View>
                        </View>

                        <Text className="w-[100px] text-[12.5px] text-slate-700">
                          {formatTmt(seller.planTmt)}
                        </Text>

                        <Text className="w-[105px] text-[12.5px] font-semibold text-slate-ink">
                          {formatTmt(seller.achievedTmt)}
                        </Text>

                        <View className="w-[125px] flex-row items-center gap-2 pr-2">
                          <View className="flex-1 h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                            <View
                              style={{
                                width: `${barWidth}%`,
                                backgroundColor: getProgressBarColor(
                                  seller.progressColor
                                ),
                              }}
                              className="h-full rounded-full"
                            />
                          </View>
                          <Text className="text-[12px] font-semibold text-slate-ink w-[40px] text-right">
                            {seller.progressPercent.toFixed(1)}%
                          </Text>
                        </View>

                        <Text className="w-[74px] text-[12.5px] text-slate-700">
                          {seller.ordersCount} sargyt
                        </Text>

                        <Text className="w-[88px] text-[12.5px] font-semibold text-slate-ink">
                          +{formatTmt(seller.bonusTmt)}
                        </Text>

                        <View className="w-[96px] items-start">
                          {renderSellerStatusBadge(seller.status)}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
          ) : (
            /* Directives Tab */
            <View className="mt-4 gap-2.5">
              {filteredDirectives.length === 0 ? (
                <View className="py-8">
                  <EmptyState
                    title="Görkezme tapylmady"
                    description="Gözleg şertine laýyk gelýän görkezme ýok."
                  />
                </View>
              ) : (
                filteredDirectives.map((dir) => (
                  <View
                    key={dir.id}
                    className="p-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-start justify-between gap-3"
                  >
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-center gap-2 flex-wrap">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {dir.sellerName}
                        </Text>
                        <Text className="text-[11.5px] text-slate-muted">
                          {dir.sellerCode} • {dir.createdAt}
                        </Text>
                      </View>
                      <Text className="text-[14px] font-semibold text-slate-800">
                        {dir.title}
                      </Text>
                      {dir.note ? (
                        <Text className="text-[12px] text-slate-600">
                          {dir.note}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      className={`px-2.5 py-1 rounded-[6px] ${
                        dir.status === "Ýerine ýetirildi"
                          ? "bg-[#DCFCE7]"
                          : "bg-[#FEF3C7]"
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          dir.status === "Ýerine ýetirildi"
                            ? "text-[#15803D]"
                            : "text-[#B45309]"
                        }`}
                      >
                        {dir.status}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Bottom Summary Strip */}
          <View className="mt-4 px-4 py-2.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] flex-row flex-wrap items-center gap-x-4 gap-y-1">
            <Text className="text-[12.5px] text-slate-700">
              Sergi zaly satuwy:{" "}
              <Text className="font-bold text-slate-ink">
                {formatTmt(channelSummary.showroomTmt)} (
                {channelSummary.showroomPercent}%)
              </Text>
            </Text>
            <Text className="text-[12.5px] text-slate-300">|</Text>
            <Text className="text-[12.5px] text-slate-700">
              Korporatiw / VIP satuw:{" "}
              <Text className="font-bold text-slate-ink">
                {formatTmt(channelSummary.corporateVipTmt)} (
                {channelSummary.corporateVipPercent}%)
              </Text>
            </Text>
          </View>
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Selected Seller */}
          {selectedSeller && (
            <Card className="rounded-[12px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                Saýlanan Satyjy — {selectedSeller.name}
              </Text>

              <View className="flex-row items-center gap-3 mt-3.5">
                <Avatar name={selectedSeller.name} size="lg" />
                <View className="flex-1 gap-1">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {selectedSeller.name}
                  </Text>
                  <View className="flex-row items-center gap-2 flex-wrap">
                    <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA]">
                      <Text className="text-[11px] font-semibold text-[#991B1B]">
                        {selectedSeller.roleTitle}
                      </Text>
                    </View>
                    <View className="px-2 py-0.5 rounded-[6px] bg-[#DCFCE7] flex-row items-center gap-1">
                      <View className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                      <Text className="text-[11px] font-semibold text-[#15803D]">
                        Işde
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Progress bar */}
              <View className="mt-4 gap-1.5">
                <Text className="text-[12px] text-slate-600">
                  Dekabr meýilnamasy:{" "}
                  <Text className="font-semibold text-slate-ink">
                    {formatTmtNumber(selectedSeller.achievedTmt)} /{" "}
                    {formatTmt(selectedSeller.planTmt)} (
                    {selectedSeller.progressPercent.toFixed(1)}%)
                  </Text>
                </Text>
                <View className="h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                  <View
                    style={{
                      width: `${Math.min(100, selectedSeller.progressPercent)}%`,
                      backgroundColor: getProgressBarColor(
                        selectedSeller.progressColor
                      ),
                    }}
                    className="h-full rounded-full"
                  />
                </View>
              </View>

              {/* 3 Stat Boxes */}
              <View className="flex-row gap-2 mt-4">
                <View className="flex-1 p-2.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0]">
                  <Text className="text-[11px] text-slate-muted">
                    Sargyt sany:
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink mt-0.5">
                    {selectedSeller.ordersCount}
                  </Text>
                </View>
                <View className="flex-1 p-2.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0]">
                  <Text className="text-[11px] text-slate-muted">
                    Ortaça çek:
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink mt-0.5">
                    {formatTmt(selectedSeller.averageCheckTmt)}
                  </Text>
                </View>
                <View className="flex-1 p-2.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0]">
                  <Text className="text-[11px] text-slate-muted">
                    KPI baha:
                  </Text>
                  <Text className="text-[14px] font-bold text-slate-ink mt-0.5">
                    {selectedSeller.kpiPercent}%
                  </Text>
                </View>
              </View>

              {/* 2 Action Buttons */}
              <View className="flex-row gap-2.5 mt-4">
                <View className="flex-1">
                  <Button requires="commercial.sellers:edit"
                    label="Meýilnamany üýtget"
                    onPress={handleOpenEditTarget}
                    fullWidth
                  />
                </View>
                <View className="flex-1">
                  <Button requires="commercial.sellers:edit"
                    label="Görkezme ugrat"
                    variant="secondary"
                    onPress={() => setDirectiveModalOpen(true)}
                    fullWidth
                  />
                </View>
              </View>
            </Card>
          )}

          {/* Card 2: Quick Plan & Directive */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Çalt Meýilnama & Görkezme Bermek
            </Text>

            <View className="flex-row gap-2.5 mt-3.5 relative z-20">
              {/* Seller dropdown */}
              <View className="flex-[58] relative">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Satyjy saýla
                </Text>
                <Pressable
                  onPress={() => setQuickPickerOpen((p) => !p)}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-[#E2E8F0] rounded-[8px] px-2.5 h-11 lg:h-9 bg-white"
                >
                  <Text
                    className="text-[12px] text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {quickSeller
                      ? `${quickSeller.name} (${quickSeller.code})`
                      : "Satyjy saýla"}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>

                {quickPickerOpen && (
                  <View className="absolute left-0 right-0 top-[62px] bg-white border border-[#E2E8F0] rounded-[8px] py-1 shadow-sm z-30">
                    {sellers.map((s) => (
                      <Pressable
                        key={s.id}
                        onPress={() => {
                          setQuickSellerId(s.id);
                          setQuickPlanInput(formatTmt(s.planTmt));
                          setQuickPickerOpen(false);
                        }}
                        className={`px-3 py-2 ${
                          quickSellerId === s.id ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            quickSellerId === s.id
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {s.name} ({s.code})
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              {/* Monthly Plan input */}
              <View className="flex-[42]">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Aýlyk meýilnama (TMT)
                </Text>
                <TextInput
                  value={quickPlanInput}
                  onChangeText={setQuickPlanInput}
                  placeholder="100 000 TMT"
                  placeholderTextColor="#94A3B8"
                  className="border border-[#E2E8F0] rounded-[8px] px-2.5 h-11 lg:h-9 text-[12px] text-slate-ink bg-white"
                />
              </View>
            </View>

            {/* Directive / Note input */}
            <View className="mt-3">
              <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                Görkezme / Bellik
              </Text>
              <TextInput
                value={quickNoteInput}
                onChangeText={setQuickNoteInput}
                placeholder="VIP müşderiler bilen habarlaşmaly"
                placeholderTextColor="#94A3B8"
                className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
              />
            </View>

            {/* Primary & WhatsApp Buttons */}
            <View className="mt-3.5 gap-2.5">
              <Button requires="commercial.sellers:edit"
                label="Meýilnama & Görkezme ugrat"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={sendDirectiveMutation.isPending}
                onPress={handleQuickSubmit}
                fullWidth
              />
              <Pressable
                onPress={() => openWhatsApp(`${quickSeller?.name ?? "Satyjy"}: meýilnama ${quickSeller?.progressPercent ?? 0}% ýerine ýetirildi. Görkezijini ýokarlandyrmagyňyzy haýyş edýäris.`)}
                accessibilityRole="button"
                className="flex-row items-center justify-center gap-2 h-11 lg:h-9 rounded-[8px] border border-[#86EFAC] bg-[#F0FDF4]"
              >
                <MessageCircle size={15} color="#15803D" />
                <Text className="text-[14px] font-semibold text-[#15803D]">
                  WhatsApp arkaly duýduryş iber
                </Text>
              </Pressable>
            </View>
          </Card>
        </View>
      </View>

      {/* Modal 1: Edit Target */}
      <ModalSheet
        visible={targetModalOpen}
        title="Aýlyk meýilnamany üýtgetmek"
        subtitle={
          selectedSeller
            ? `${selectedSeller.name} (${selectedSeller.code})`
            : undefined
        }
        onClose={() => setTargetModalOpen(false)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Täze aýlyk meýilnama (TMT)
            </Text>
            <TextInput
              value={modalTargetInput}
              onChangeText={setModalTargetInput}
              keyboardType="numeric"
              placeholder="120 000"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setTargetModalOpen(false)}
            />
            <Button requires="commercial.sellers:edit"
              label="Ýatda sakla"
              loading={updateTargetMutation.isPending}
              onPress={handleSaveTarget}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 2: Send Directive */}
      <ModalSheet
        visible={directiveModalOpen}
        title="Täze meýilnama / Görkezme ugrat"
        subtitle={
          selectedSeller
            ? `Jogapkär: ${selectedSeller.name} (${selectedSeller.code})`
            : undefined
        }
        onClose={() => setDirectiveModalOpen(false)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Görkezme ady
            </Text>
            <TextInput
              value={modalDirectiveTitle}
              onChangeText={setModalDirectiveTitle}
              placeholder="Mysal: VIP müşderiler bilen täze katalog boýunça habarlaşmak"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Bellik / Jikme-jik düşündiriş
            </Text>
            <TextInput
              value={modalDirectiveNote}
              onChangeText={setModalDirectiveNote}
              multiline
              numberOfLines={3}
              placeholder="Goşmaça maglumat ýa-da möhlet..."
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 py-2.5 text-[14px] text-slate-ink bg-white min-h-[76px]"
            />
          </View>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setDirectiveModalOpen(false)}
            />
            <Button requires="commercial.sellers:edit"
              label="Görkezme ugrat"
              loading={sendDirectiveMutation.isPending}
              onPress={handleSendSelectedDirective}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 3: Export Excel/PDF */}
      <ModalSheet
        visible={exportModalOpen}
        title="Satyjylar Hasabatyny Ýüklemek"
        subtitle={`${data.monthLabel} — Meýilnama, KPI we bonus sanawy`}
        onClose={() => setExportModalOpen(false)}
      >
        <View className="gap-3">
          <Button
            requires="commercial.sellers:export"
            label="Excel (CSV) ýükle"
            icon={<FileDown size={15} color="#FFFFFF" />}
            onPress={() => {
              setExportModalOpen(false);
              exportCsv(`satyjylar-${data.month}`, SELLER_COLUMNS, sellerRows);
            }}
            fullWidth
          />
          <Button
            requires="commercial.sellers:export"
            label="PDF çap et"
            variant="secondary"
            icon={<FileDown size={15} color="#1E293B" />}
            onPress={() => {
              setExportModalOpen(false);
              printDocument(`Satyjylar hasabaty, ${data.monthLabel}`, [{ table: { headers: SELLER_COLUMNS, rows: sellerRows } }]);
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
