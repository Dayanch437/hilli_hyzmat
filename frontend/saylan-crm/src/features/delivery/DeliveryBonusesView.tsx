import React, { useMemo, useState } from "react";
import {
  Award,
  Banknote,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  ThumbsUp,
} from "lucide-react-native";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useDeliveryBonusesQuery,
  useExportDeliveryBonusPdfMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

type BonusTabKey = "all" | "installation" | "boss_award";
const PAGE_SIZE = 5;

export function DeliveryBonusesView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useDeliveryBonusesQuery();
  const exportPdfMutation = useExportDeliveryBonusPdfMutation();

  const [activeTab, setActiveTab] = useState<BonusTabKey>("all");
  const [page, setPage] = useState(1);
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [questionText, setQuestionText] = useState("");

  const history = data?.history ?? [];

  const filteredHistory = useMemo(() => {
    if (activeTab === "all") return history;
    return history.filter((item) => item.category === activeTab);
  }, [history, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filteredHistory.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const displayedTotalCount =
    activeTab === "all"
      ? data?.counts.all ?? filteredHistory.length
      : activeTab === "installation"
      ? data?.counts.installation ?? filteredHistory.length
      : data?.counts.bossAward ?? filteredHistory.length;

  const handleTabChange = (nextTab: BonusTabKey) => {
    setActiveTab(nextTab);
    setPage(1);
  };

  const handleExportPdf = async () => {
    try {
      const res = await exportPdfMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("PDF hasabaty taýýarlamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendQuestion = () => {
    if (!questionText.trim()) {
      showToast("Başlyga iberiljek soragy ýazyň", "error");
      return;
    }
    setQuestionModalOpen(false);
    setQuestionText("");
    showToast("Soragyňyz Başlyga üstünlikli iberildi", "success");
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Bonus maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: BonusTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: data.counts.all },
    { key: "installation", label: "Gurnama", count: data.counts.installation },
    {
      key: "boss_award",
      label: "Başlygyň sylagy",
      count: data.counts.bossAward,
    },
  ];

  return (
    <View className="gap-5">
      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Şu aýky jemi bonus
            </Text>
            <Award size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(data.kpi.monthTotalTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            <Text className="font-semibold text-[#10B981]">
              {data.kpi.monthSubHighlight}
            </Text>{" "}
            {data.kpi.monthSubRest}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Şu günki gazanç
            </Text>
            <Banknote size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            +{formatTmt(data.kpi.todayEarnedTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.todaySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Müşderi kanagatlylygy
            </Text>
            <ThumbsUp size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.satisfactionPct}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            <Text className="font-semibold text-[#10B981]">
              {data.kpi.satisfactionHighlight}
            </Text>{" "}
            {data.kpi.satisfactionRest}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Töleg senesi
            </Text>
            <Calendar size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.payoutDateLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.payoutSub}
          </Text>
        </Card>
      </View>

      {/* Split View: Left 62% / Right 38% */}
      <View
        className="gap-5"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Card (62%): Bonus History Table */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 62 } : undefined}
        >
          <Text className="text-[17px] font-bold text-slate-ink mb-3.5">
            Bonuslaryň taryhy (Dekabr 2026)
          </Text>

          {/* Underline Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-4"
          >
            <View className="flex-row items-center gap-6">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => handleTabChange(tab.key)}
                    className={`pb-2.5 border-b-2 ${
                      isActive ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-[13.5px] ${
                        isActive
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View
              className="rounded-[12px] border border-slate-border bg-white overflow-hidden"
              style={{ minWidth: 560, width: "100%" }}
            >
              {/* Table Header */}
              <View className="flex-row items-center bg-[#F8FAFC] border-b border-slate-border px-4 py-3">
                <Text className="w-[130px] text-[12.5px] font-semibold text-slate-600">
                  Sene / Sargyt
                </Text>
                <Text className="flex-1 text-[12.5px] font-semibold text-slate-600 pr-2">
                  Sebäbi / Görkeziji
                </Text>
                <Text className="w-[96px] text-[12.5px] font-semibold text-slate-600 text-right pr-3">
                  Mukdar
                </Text>
                <Text className="w-[104px] text-[12.5px] font-semibold text-slate-600 text-center">
                  Status
                </Text>
              </View>

              {/* Table Rows */}
              {visibleRows.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Bu bölümde bonus ýazgysy ýok" />
                </View>
              ) : (
                visibleRows.map((row, idx) => (
                  <View
                    key={row.id}
                    className={`flex-row items-center px-4 py-3.5 ${
                      idx < visibleRows.length - 1
                        ? "border-b border-slate-100"
                        : ""
                    }`}
                  >
                    <Text className="w-[130px] text-[13px] font-medium text-slate-ink">
                      {row.dateCode}
                    </Text>
                    <Text
                      className="flex-1 text-[13px] text-slate-ink pr-2"
                      numberOfLines={2}
                    >
                      {row.reason}
                    </Text>
                    <Text className="w-[96px] text-[13.5px] font-bold text-[#15803D] text-right pr-3">
                      +{formatTmt(row.amountTmt)}
                    </Text>
                    <View className="w-[104px] items-center">
                      <View className="px-3 py-1 rounded-[7px] bg-[#DCFCE7] border border-[#BBF7D0]">
                        <Text className="text-[11.5px] font-semibold text-[#15803D]">
                          {row.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>

          {/* Footer Pagination */}
          <View className="flex-row items-center justify-between flex-wrap gap-2 mt-3.5">
            <Text className="text-[12.5px] text-slate-muted">
              Jemi {displayedTotalCount} ýazgy görkezilýär • {safePage} /{" "}
              {totalPages} sahypa
            </Text>

            <View className="flex-row items-center gap-1.5">
              <Pressable
                onPress={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className={`w-8 h-8 rounded-[8px] border border-slate-border items-center justify-center bg-white ${
                  safePage <= 1 ? "opacity-40" : "active:bg-slate-50"
                }`}
              >
                <ChevronLeft size={15} color="#475569" />
              </Pressable>
              <Pressable
                onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className={`w-8 h-8 rounded-[8px] border border-slate-border items-center justify-center bg-white ${
                  safePage >= totalPages ? "opacity-40" : "active:bg-slate-50"
                }`}
              >
                <ChevronRight size={15} color="#475569" />
              </Pressable>
            </View>
          </View>
        </Card>

        {/* Right Card (38%): Monthly Goal & Rules */}
        <Card
          className="rounded-[12px] justify-between"
          style={isWide ? { flex: 38 } : undefined}
        >
          <View className="gap-4">
            <Text className="text-[17px] font-bold text-slate-ink pb-3 border-b border-slate-border">
              Aýlyk bonus maksady & Kadalary
            </Text>

            {/* Progress Section */}
            <View className="gap-2.5">
              <Text className="text-[13.5px] font-bold text-slate-ink">
                {data.goal.title}
              </Text>
              <View className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
                <View
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${data.goal.progressPct}%` }}
                />
              </View>
            </View>

            {/* Yellow Motivation Alert */}
            <View className="flex-row items-center gap-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-[10px] p-3">
              <Lightbulb size={16} color="#D97706" />
              <Text className="text-[12.5px] font-medium text-[#92400E] flex-1">
                {data.goal.motivationText}
              </Text>
            </View>

            {/* Bonus Calculation Rules */}
            <View className="gap-2 pt-1">
              <Text className="text-[14px] font-bold text-slate-ink">
                Bonus hasaplama kadalary
              </Text>
              <View className="gap-2">
                {data.rules.map((rule) => (
                  <View key={rule} className="flex-row items-start gap-2">
                    <Text className="text-[13px] font-bold text-slate-500">
                      •
                    </Text>
                    <Text className="text-[13px] text-slate-600 flex-1">
                      {rule}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Action Buttons Row */}
          <View className="flex-row flex-wrap gap-2.5 pt-5">
            <Pressable
              onPress={handleExportPdf}
              disabled={exportPdfMutation.isPending}
              className={`flex-1 min-w-[165px] min-h-[40px] px-3 py-2 rounded-[9px] bg-brand items-center justify-center ${
                exportPdfMutation.isPending ? "opacity-60" : "active:opacity-90"
              }`}
            >
              <Text
                className="text-[12.5px] font-semibold text-white"
                numberOfLines={1}
              >
                {exportPdfMutation.isPending
                  ? "Taýýarlanýar..."
                  : "Aýlyk hasabaty ýükle (PDF)"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setQuestionModalOpen(true)}
              className="flex-1 min-w-[145px] min-h-[40px] px-3 py-2 rounded-[9px] border border-brand bg-white items-center justify-center active:bg-[#FEF2F2]"
            >
              <Text
                className="text-[12.5px] font-semibold text-brand"
                numberOfLines={1}
              >
                Başlyga sorag iber
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

      {/* Ask Boss Modal */}
      <ModalSheet
        visible={questionModalOpen}
        title="Başlyga bonus boýunça sorag iber"
        subtitle="Serdar N. (Eltip beriji / Ussa) • Dekabr 2026"
        onClose={() => setQuestionModalOpen(false)}
      >
        <View className="gap-4 py-1">
          <TextInput
            value={questionText}
            onChangeText={setQuestionText}
            placeholder="Bonus hasaplamasy ýa-da sylag barada soragyňyzy ýazyň..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="border border-slate-border rounded-[10px] p-3 text-[13.5px] text-slate-ink bg-[#F8FAFC] min-h-[100px]"
          />
          <Button
            label="Soragy ugrat"
            onPress={handleSendQuestion}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
