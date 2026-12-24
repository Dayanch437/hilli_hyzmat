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
  Calendar,
  Check,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  MessageCircle,
  Percent,
  Plus,
  Printer,
  Search,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantReportsTaxQuery,
  useSubmitAccountantTaxMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { AccountantReportItem } from "@/types/crm";

type ReportsTabKey = "all" | "tax" | "financial" | "statistics" | "orders";
type ReportTagFilter = "4-nji çärýek" | "Salgyt" | "Balans" | null;

const TAG_FILTERS: Exclude<ReportTagFilter, null>[] = [
  "4-nji çärýek",
  "Salgyt",
  "Balans",
];

export function AccountantReportsTaxView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading } = useAccountantReportsTaxQuery();
  const submitTaxMutation = useSubmitAccountantTaxMutation();

  const [activeTab, setActiveTab] = useState<ReportsTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<ReportTagFilter>(null);

  const [newDeclModalOpen, setNewDeclModalOpen] = useState(false);
  const [declTitle, setDeclTitle] = useState("");
  const [declPeriod, setDeclPeriod] = useState("Dekabr 2026");
  const [declAmount, setDeclAmount] = useState("");

  const reports: AccountantReportItem[] = data?.reports ?? [];
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredReports = useMemo(() => {
    return reports.filter((rep) => {
      if (activeTab !== "all" && rep.category !== activeTab) return false;
      if (tagFilter && !rep.tags.includes(tagFilter)) return false;
      if (!effectiveQuery) return true;
      return (
        rep.title.toLowerCase().includes(effectiveQuery) ||
        rep.period.toLowerCase().includes(effectiveQuery) ||
        rep.responsible.toLowerCase().includes(effectiveQuery) ||
        rep.statusLabel.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [reports, activeTab, tagFilter, effectiveQuery]);

  const handleExportTable = () => {
    showToast(
      `Hasabatlar we deklarasiýalar (${filteredReports.length} ýazgy) Excel/PDF görnüşinde eksport edildi`,
      "success"
    );
  };

  const handleRowAction = (report: AccountantReportItem) => {
    showToast(`"${report.title}" — ${report.actionsLabel} açyldy`, "info");
  };

  const handleSubmitDeclaration = async () => {
    try {
      const res = await submitTaxMutation.mutateAsync({});
      showToast(res.message, "success");
    } catch {
      showToast("Salgyt deklarasiýasyny ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateDeclaration = async () => {
    if (!declTitle.trim()) {
      showToast("Deklarasiýanyň ýa-da tölegiň adyny giriziň", "error");
      return;
    }
    try {
      const res = await submitTaxMutation.mutateAsync({
        title: declTitle.trim(),
        period: declPeriod.trim() || "Dekabr 2026",
        amountTmt: Number(declAmount.replace(/[^\d.]/g, "")) || 0,
      });
      setDeclTitle("");
      setDeclAmount("");
      setNewDeclModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Täze deklarasiýa goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleDownloadYearlyPdf = () => {
    showToast(
      "2026-njy ýylyň jemleýji maliýe hasabaty (PDF) üstünlikli taýýarlandy",
      "success"
    );
  };

  const handlePrintOrderPdf = () => {
    showToast(
      "Salgyt töleg tabşyrygy (Poruçeniýe PDF) çap etmek üçin taýýarlandy",
      "info"
    );
  };

  const handleWhatsAppBoss = () => {
    showToast(
      "Dekabr / 4-nji çärýek salgyt we P&L hasabaty WhatsApp arkaly Başlyga ugradyldy",
      "success"
    );
  };

  if (isLoading && !data) {
    return (
      <LoadingState label="Maliýe hasabatlary we salgyt hasaplaşygy ýüklenýär..." />
    );
  }

  const kpi = data?.kpi ?? {
    period_label: "Dekabr / 4-nji çärýek",
    period_sub: "4-nji kwartal hasabatlylygy",
    calculated_tax_tmt: 14200,
    paid_tax_tmt: 14200,
    readiness_label: "100% Taýýar",
  };

  const tabCounts = data?.tab_counts ?? {
    all: 12,
    tax: 4,
    financial: 4,
    statistics: 2,
    orders: 2,
  };

  const taxBreakdown = data?.tax_breakdown ?? [];
  const taxTotalTmt = data?.tax_total_tmt ?? 14200;
  const deadlines = data?.deadlines ?? [];

  const tabs: { key: ReportsTabKey; label: string }[] = [
    { key: "all", label: `Ähli hasabatlar (${tabCounts.all})` },
    { key: "tax", label: `Salgyt deklarasiýalary (${tabCounts.tax})` },
    { key: "financial", label: `Maliýe hasabatlary (${tabCounts.financial})` },
    { key: "statistics", label: `Statistika (${tabCounts.statistics})` },
    { key: "orders", label: `Töleg tabşyryklary (${tabCounts.orders})` },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Hasabatlar &amp; Salgyt
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Maliýe Hasabatlary we Salgyt Hasaplaşygy
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Döwlet salgyt hasabatlary, girdeji-çykdajy (P&amp;L) balansy, kassa /
          bank aýlyk hasabatlary we salgyt tölegleri.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Hasabat döwri
            </Text>
            <Calendar size={18} color="#64748B" />
          </View>
          <Text
            className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight"
            numberOfLines={1}
          >
            {kpi.period_label}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {kpi.period_sub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Hasaplanan salgyt (Dekabr)
            </Text>
            <Percent size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.calculated_tax_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Girdeji we goşmaça salgytlar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Tölenen salgytlar
            </Text>
            <CreditCard size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.paid_tax_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Döwlet hazynasyna tölendi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Maliýe hasabatlylyk
            </Text>
            <Award size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.readiness_label}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            P&amp;L, Balans, Salgyt tassyklanan
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns — Left 66% / Right 34% */}
      <View
        className="gap-5"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        {/* Left Column (66%) */}
        <Card
          className="w-full"
          style={isWide ? { flex: 2, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Hasabatlar we Salgyt Deklarasiýalary (Dekabr / 4-nji Çärýek)
          </Text>

          {/* Underline Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3 border-b border-slate-200"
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
                    className={`text-[13px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-500"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Search + Filter Pills + Export */}
          <View className="flex-row flex-wrap items-center gap-2 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-9 flex-1 min-w-[185px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Hasabat ady, döwür ýa-da hasaplaşyk belgisi..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            {TAG_FILTERS.map((tag) => {
              const selected = tagFilter === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() =>
                    setTagFilter((prev) => (prev === tag ? null : tag))
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`px-3 h-9 rounded-[10px] border items-center justify-center ${
                    selected
                      ? "bg-[#FEF2F2] border-[#991B1B]"
                      : "bg-white border-slate-200 active:bg-slate-50"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      selected ? "text-[#991B1B]" : "text-slate-700"
                    }`}
                  >
                    {tag}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={handleExportTable}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 px-3 h-9 rounded-[10px] bg-white border border-slate-200 active:bg-slate-50"
            >
              <Download size={14} color="#334155" />
              <Text className="text-[12px] font-semibold text-slate-700">
                Eksport (Excel/PDF)
              </Text>
            </Pressable>
          </View>

          {/* Reports Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[770px] border border-slate-200 rounded-[10px] overflow-hidden">
              {/* Header */}
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="flex-[1.6] text-[12px] font-semibold text-slate-600 pr-2">
                  Hasabat ady / Görnüşi
                </Text>
                <Text className="w-[106px] text-[12px] font-semibold text-slate-600 pr-2">
                  Döwri
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Taýýarlanan Sene
                </Text>
                <Text className="w-[106px] text-[12px] font-semibold text-slate-600 pr-2">
                  Jogapkär
                </Text>
                <Text className="w-[152px] text-[12px] font-semibold text-slate-600 pr-2">
                  Status / Gözegçilik
                </Text>
                <Text className="w-[112px] text-[12px] font-semibold text-slate-600">
                  Hereketler
                </Text>
              </View>

              {/* Rows */}
              {filteredReports.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Hasabat tapylmady"
                    description="Saýlanan bölümde ýa-da gözleg boýunça hiç hili hasabat ýok."
                  />
                </View>
              ) : (
                filteredReports.map((rep, idx) => {
                  const isSuccess = rep.statusVariant === "success";
                  return (
                    <View
                      key={rep.id}
                      className={`flex-row items-center px-3.5 py-3 bg-white ${
                        idx < filteredReports.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="flex-[1.6] pr-2">
                        <Text className="text-[12.5px] font-semibold text-slate-ink leading-snug">
                          {rep.title}
                        </Text>
                      </View>

                      <View className="w-[106px] pr-2">
                        <Text className="text-[12px] text-slate-700 leading-snug">
                          {rep.period}
                        </Text>
                      </View>

                      <View className="w-[96px] pr-2">
                        <Text className="text-[12px] text-slate-600">
                          {rep.preparedDate}
                        </Text>
                      </View>

                      <View className="w-[106px] pr-2">
                        <Text className="text-[12px] text-slate-700 leading-snug">
                          {rep.responsible}
                        </Text>
                      </View>

                      <View className="w-[152px] pr-2">
                        <View
                          className={`self-start px-2.5 py-1 rounded-full ${
                            isSuccess ? "bg-[#ECFDF5]" : "bg-[#FFFBEB]"
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-semibold ${
                              isSuccess ? "text-[#047857]" : "text-[#B45309]"
                            }`}
                          >
                            {rep.statusLabel}
                          </Text>
                        </View>
                      </View>

                      <View className="w-[112px]">
                        <Pressable
                          onPress={() => handleRowAction(rep)}
                          accessibilityRole="button"
                          className="active:opacity-70"
                        >
                          <Text className="text-[12px] font-medium text-slate-700">
                            {rep.actionsLabel}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>

          {/* Bottom Buttons Row */}
          <View className="flex-row flex-wrap gap-3 mt-4 justify-end">
            <Button
              label="Täze salgyt tölegi / Deklarasiýa goş"
              variant="secondary"
              size="sm"
              onPress={() => setNewDeclModalOpen(true)}
              icon={<Plus size={14} color="#1E293B" />}
            />
            <Button
              label="Ýyllyk jemleýji hasabat (PDF)"
              variant="secondary"
              size="sm"
              onPress={handleDownloadYearlyPdf}
              icon={<FileText size={14} color="#1E293B" />}
            />
          </View>
        </Card>

        {/* Right Column (34% — 2 Stacked Cards) */}
        <View
          className="w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 315 } : undefined}
        >
          {/* Card 1: Salgyt Tölegi & Hasaplaşyk (Dekabr) */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Salgyt Tölegi &amp; Hasaplaşyk (Dekabr)
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Möwsümleýin salgyt tölegleri
            </Text>

            <View className="gap-3 mt-3.5">
              {taxBreakdown.map((item) => (
                <View
                  key={item.id}
                  className="flex-row items-start justify-between gap-2"
                >
                  <Text className="text-[12.5px] text-slate-700 flex-1">
                    • {item.label}
                  </Text>
                  <View className="items-end">
                    <Text className="text-[13px] font-bold text-slate-ink">
                      {formatTmt(item.amountTmt)}
                    </Text>
                    {item.sublabel ? (
                      <Text className="text-[11px] text-slate-500 mt-0.5">
                        {item.sublabel}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>

            <View className="border-t border-slate-200 mt-3.5 pt-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] font-bold text-slate-ink">
                  Jemi salgyt tölegi
                </Text>
                <Text className="text-[15px] font-bold text-slate-ink">
                  {formatTmt(taxTotalTmt)}
                </Text>
              </View>
              <Text className="text-[11.5px] text-slate-500 mt-0.5">
                {data?.tax_payment_note || "Döwlet hazynasyna tölendi (Halkbank)"}
              </Text>
            </View>

            <View className="gap-2.5 mt-4">
              <Button
                label={
                  data?.tax_submitted
                    ? "Salgyt deklarasiýasy ugradyldy"
                    : "Salgyt deklarasiýasyny tassyklamaga ugrat"
                }
                variant="primary"
                size="md"
                fullWidth
                loading={submitTaxMutation.isPending}
                onPress={handleSubmitDeclaration}
                icon={<Check size={15} color="#FFFFFF" strokeWidth={2.5} />}
              />

              <Button
                label="Salgyt töleg tabşyrygy (Poruçeniýe PDF)"
                variant="secondary"
                size="md"
                fullWidth
                onPress={handlePrintOrderPdf}
                icon={<Printer size={15} color="#1E293B" />}
              />

              <Pressable
                onPress={handleWhatsAppBoss}
                accessibilityRole="button"
                className="flex-row items-center justify-center gap-2 bg-[#16A34A] active:bg-[#15803D] rounded-[12px] min-h-[42px] px-4"
              >
                <MessageCircle size={16} color="#FFFFFF" />
                <Text className="text-[13px] font-semibold text-white">
                  WhatsApp arkaly Başlyga ugrat
                </Text>
              </Pressable>
            </View>
          </Card>

          {/* Card 2: Salgyt Kalendary (Möhletleri) + Audit & Logo Tiger */}
          <Card>
            <Text className="text-[15.5px] font-bold text-slate-ink mb-3">
              Salgyt Kalendary (Möhletleri)
            </Text>

            <View className="gap-2.5">
              {deadlines.map((dl) => (
                <View
                  key={dl.id}
                  className="flex-row items-center justify-between gap-2"
                >
                  <View className="flex-row items-center gap-2 flex-1">
                    <View
                      className={`w-2 h-2 rounded-full ${
                        dl.paid ? "bg-[#10B981]" : "bg-slate-400"
                      }`}
                    />
                    <Text
                      className="text-[12.5px] text-slate-700 flex-1"
                      numberOfLines={1}
                    >
                      {dl.label}
                    </Text>
                  </View>
                  <Text
                    className={`text-[12px] font-semibold ${
                      dl.paid ? "text-[#047857]" : "text-slate-700"
                    }`}
                  >
                    {dl.dueLabel}
                  </Text>
                </View>
              ))}
            </View>

            <View className="border-t border-slate-200 mt-4 pt-3.5">
              <Text className="text-[14px] font-bold text-slate-ink">
                Audit &amp; Logo Tiger Deňeşdirme
              </Text>
              <Text className="text-[12.5px] text-slate-600 mt-1">
                {data?.audit_note || "Logo Tiger ERP bilen 100% gabat geldi."}
              </Text>
            </View>
          </Card>
        </View>
      </View>

      {/* Modal: + Täze salgyt tölegi / Deklarasiýa goş */}
      <ModalSheet
        visible={newDeclModalOpen}
        onClose={() => setNewDeclModalOpen(false)}
        title="Täze salgyt tölegi / Deklarasiýa goş"
        subtitle="Salgyt deklarasiýasyny ýa-da döwlet töleg tabşyrygyny giriziň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Hasabat / Deklarasiýa ady
            </Text>
            <TextInput
              value={declTitle}
              onChangeText={setDeclTitle}
              placeholder="Mysal: Goşmaça gymmat salgydy (GBS) deklarasiýasy"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Döwri
              </Text>
              <TextInput
                value={declPeriod}
                onChangeText={setDeclPeriod}
                placeholder="Dekabr 2026"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 py-2.5 text-[13px] text-slate-ink bg-white"
              />
            </View>
            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Möçberi (TMT)
              </Text>
              <TextInput
                value={declAmount}
                onChangeText={setDeclAmount}
                keyboardType="numeric"
                placeholder="2500"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 py-2.5 text-[13px] text-slate-ink bg-white"
              />
            </View>
          </View>

          <View className="flex-row gap-2.5 pt-1">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                fullWidth
                onPress={() => setNewDeclModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Goşmak"
                variant="primary"
                fullWidth
                loading={submitTaxMutation.isPending}
                onPress={handleCreateDeclaration}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
