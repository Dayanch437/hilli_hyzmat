import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  Award,
  Banknote,
  Calendar,
  CheckCircle2,
  Lightbulb,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierBonusesQuery,
  useExportCashierBonusesPdfMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

export function CashierBonusesView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierBonusesQuery();
  const exportPdfMutation = useExportCashierBonusesPdfMutation();

  const [categoryTab, setCategoryTab] = useState("all");
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [questionText, setQuestionText] = useState("");

  const items = data?.items ?? [];
  const rules = data?.rules ?? [];

  const filteredItems = useMemo(() => {
    if (categoryTab === "all") return items;
    return items.filter((item) => item.category === categoryTab);
  }, [items, categoryTab]);

  const handleExportPdf = async () => {
    try {
      const res = await exportPdfMutation.mutateAsync();
      showToast(`Aýlyk bonus hasabaty ýüklendi: ${res.filename}`, "success");
    } catch {
      showToast("PDF hasabaty ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSendQuestion = () => {
    if (!questionText.trim()) {
      showToast("Soragyňyzy ýazyň", "error");
      return;
    }
    setQuestionText("");
    setQuestionModalOpen(false);
    showToast("Soragyňyz Başlyga üstünlikli iberildi", "success");
  };

  if (isLoading && !data) {
    return <LoadingState label="Bonus maglumatlary ýüklenýär..." />;
  }

  const summary = data?.summary ?? {
    monthly_total_tmt: 950,
    today_delta_tmt: 100,
    today_delta_label: "şu günki swerkadan",
    today_earned_tmt: 100,
    today_subtitle: "14 çek • 0 tapawut (Logo Tiger)",
    accuracy_pct: 100,
    accuracy_subtitle: "Tapawutsyz kassa • 17 gün yzygiderli",
    payout_date_label: "01 Ýanwar",
    payout_subtitle: "Aýlyk bilen bilelikde berilýär",
    plan_current_tmt: 950,
    plan_target_tmt: 1500,
    plan_pct: 63,
    motivation_note:
      "Ýene 11 gün tapawutsyz Z-Atçot ýapsaňyz +250 TMT goşmaça sylag!",
    counts: { all: 14, cashier_sync: 11, boss_award: 3 },
  };

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        {/* Card 1: Monthly total with green delta inline */}
        <Card className="flex-1 min-w-[210px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-medium text-slate-600 flex-1"
              numberOfLines={1}
            >
              Şu aýky jemi bonus
            </Text>
            <Award size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(summary.monthly_total_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            <Text className="font-semibold text-[#10B981]">
              +{formatTmt(summary.today_delta_tmt)}
            </Text>{" "}
            {summary.today_delta_label}
          </Text>
        </Card>

        <KpiCard
          title="Şu günki gazanç"
          value={`+${formatTmt(summary.today_earned_tmt)}`}
          subtitle={summary.today_subtitle}
          icon={<Banknote size={18} color="#64748B" />}
        />

        {/* Card 3: Green 100% KPI */}
        <Card className="flex-1 min-w-[210px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-medium text-slate-600 flex-1"
              numberOfLines={1}
            >
              Kassa takyklygy (KPI)
            </Text>
            <CheckCircle2 size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-[#10B981] mt-2 tracking-tight">
            {summary.accuracy_pct}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {summary.accuracy_subtitle}
          </Text>
        </Card>

        <KpiCard
          title="Töleg senesi"
          value={summary.payout_date_label}
          subtitle={summary.payout_subtitle}
          icon={<Calendar size={18} color="#64748B" />}
        />
      </View>

      {/* Row 2: Split View (Left 62% / Right 38%) */}
      <View className="flex-col xl:flex-row gap-5 items-start">
        {/* Left Card: Bonus History Table */}
        <Card className="w-full xl:flex-[62]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3">
            Bonuslaryň taryhy (Dekabr 2026)
          </Text>

          <StatusTabs
            activeKey={categoryTab}
            onChange={setCategoryTab}
            tabs={[
              { key: "all", label: "Ählisi", count: summary.counts.all },
              {
                key: "cashier_sync",
                label: "Kassa & Swerka",
                count: summary.counts.cashier_sync,
              },
              {
                key: "boss_award",
                label: "Başlygyň sylagy",
                count: summary.counts.boss_award,
              },
            ]}
          />

          <View className="mt-3">
            {filteredItems.length === 0 ? (
              <EmptyState title="Bonus ýazgysy tapylmady" />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="min-w-[600px] w-full">
                  {/* Table Header */}
                  <View className="flex-row items-center py-2.5 bg-slate-canvas px-3 rounded-t-[8px] border-b border-slate-border">
                    <Text className="w-[140px] text-[12px] font-semibold text-slate-muted">
                      Sene / Amal
                    </Text>
                    <Text className="flex-1 text-[12px] font-semibold text-slate-muted pr-3">
                      Sebäbi / Görkeziji
                    </Text>
                    <Text className="w-[95px] text-[12px] font-semibold text-slate-muted text-right pr-3">
                      Mukdar
                    </Text>
                    <Text className="w-[105px] text-[12px] font-semibold text-slate-muted text-right">
                      Status
                    </Text>
                  </View>

                  {/* Rows */}
                  {filteredItems.map((row, idx) => (
                    <View
                      key={row.id}
                      className={`flex-row items-center py-3.5 px-3 ${
                        idx < filteredItems.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[140px] text-[13px] font-medium text-slate-ink">
                        {row.dateAction}
                      </Text>
                      <Text className="flex-1 text-[13px] text-slate-ink pr-3 leading-5">
                        {row.reason}
                      </Text>
                      <Text className="w-[95px] text-[13px] font-bold text-[#10B981] text-right pr-3">
                        +{formatTmt(row.amountTmt)}
                      </Text>
                      <View className="w-[105px] items-end">
                        <View className="bg-[#DEF7EC] px-2.5 py-1 rounded-[6px]">
                          <Text className="text-[11px] font-semibold text-[#047857]">
                            {row.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}

            {/* Footer Pagination */}
            <View className="pt-3.5 mt-2 border-t border-slate-100">
              <Text className="text-[12px] text-slate-muted">
                Jemi {summary.counts.all} ýazgy görkezilýär • 1 / 2 sahypa
              </Text>
            </View>
          </View>
        </Card>

        {/* Right Card: Monthly Goal & Rules */}
        <Card className="w-full xl:flex-[38]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Aýlyk bonus maksady & Kadalary
          </Text>

          {/* Progress Section */}
          <Text className="text-[13px] text-slate-ink mb-2">
            Dekabr meýilnamasy:{" "}
            <Text className="font-bold">
              {summary.plan_current_tmt.toLocaleString("ru-RU").replace(/,/g, " ")}{" "}
              / {formatTmt(summary.plan_target_tmt)} ({summary.plan_pct}%)
            </Text>
          </Text>
          <View className="h-2.5 bg-slate-200 rounded-full overflow-hidden mb-4">
            <View
              style={{
                width: `${Math.min(100, summary.plan_pct)}%`,
                backgroundColor: "#991B1B",
                height: "100%",
                borderRadius: 999,
              }}
            />
          </View>

          {/* Yellow Motivation Alert */}
          <View className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[10px] p-3.5 flex-row items-start gap-2.5 mb-5">
            <Lightbulb
              size={16}
              color="#B45309"
              style={{ marginTop: 1 }}
            />
            <Text className="text-[12.5px] text-[#92400E] leading-[18px] flex-1">
              {summary.motivation_note}
            </Text>
          </View>

          {/* Bonus Calculation Rules */}
          <Text className="text-[13.5px] font-semibold text-slate-ink mb-2.5">
            Bonus hasaplama kadalary
          </Text>
          <View className="gap-2 mb-5">
            {rules.map((rule) => (
              <View key={rule.label} className="flex-row items-start gap-2">
                <Text className="text-[13px] text-slate-muted">•</Text>
                <Text className="text-[13px] text-slate-ink flex-1">
                  {rule.label}{" "}
                  <Text className="font-semibold text-slate-ink">
                    {rule.value}
                  </Text>
                </Text>
              </View>
            ))}
          </View>

          {/* Action Buttons Row */}
          <View className="flex-row flex-wrap gap-2.5">
            <View className="flex-1 min-w-[175px]">
              <Button
                label="Aýlyk hasabaty ýükle (PDF)"
                loading={exportPdfMutation.isPending}
                onPress={handleExportPdf}
                fullWidth
              />
            </View>
            <Pressable
              onPress={() => setQuestionModalOpen(true)}
              accessibilityRole="button"
              className="px-4 py-2.5 rounded-[10px] border border-brand/50 bg-white items-center justify-center active:bg-[#FDF2F2]"
            >
              <Text className="text-[13px] font-semibold text-brand">
                Başlyga sorag iber
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

      {/* Ask Boss Modal */}
      <ModalSheet
        visible={questionModalOpen}
        title="Başlyga sorag iber"
        subtitle="Bonus hasaby ýa-da sylaglar boýunça ýüzlenme"
        onClose={() => setQuestionModalOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={questionText}
            onChangeText={setQuestionText}
            placeholder="Soragyňyzy ýa-da bellikleriňizi ýazyň..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={3}
            className="border border-slate-border rounded-[10px] p-3 min-h-[84px] text-[14px] text-slate-ink"
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                onPress={() => setQuestionModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Iber"
                onPress={handleSendQuestion}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
