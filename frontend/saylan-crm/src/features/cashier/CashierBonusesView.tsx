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
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierBonusesQuery,
  useExportCashierBonusesPdfMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { monthLabel } from "@/lib/dates";
import { useUiStore } from "@/store/uiStore";
import { notConnected } from "@/lib/fileActions";

export function CashierBonusesView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCashierBonusesQuery();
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
    notConnected("Başlyga sorag ibermek");
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Bonus maglumatlary ýüklenýär..." />;
  }

  const summary = data.summary;

  return (
    <View className="gap-3 lg:gap-4">
      <Grid>
          <GridItem mobile={2} tablet={4} desktop={3}>
          <Card className="w-full">
            <View className="flex-row items-start justify-between gap-2">
              <Text
                className="text-[14px] font-medium text-slate-600 flex-1"
                numberOfLines={1}
              >
                Şu aýky jemi bonus
              </Text>
              <Award size={18} color="#64748B" />
            </View>
            <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
              {formatTmt(summary.monthly_total_tmt)}
            </Text>
            <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
              <Text className="font-semibold text-[#10B981]">
                +{formatTmt(summary.today_delta_tmt)}
              </Text>{" "}
              {summary.today_delta_label}
            </Text>
          </Card>
          </GridItem>

        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu günki gazanç"
            value={`+${formatTmt(summary.today_earned_tmt)}`}
            subtitle={summary.today_subtitle}
            icon={<Banknote size={18} color="#64748B" />}
          />
        </GridItem>

          <GridItem mobile={2} tablet={4} desktop={3}>
          <Card className="w-full">
            <View className="flex-row items-start justify-between gap-2">
              <Text
                className="text-[14px] font-medium text-slate-600 flex-1"
                numberOfLines={1}
              >
                Kassa takyklygy (KPI)
              </Text>
              <CheckCircle2 size={18} color="#64748B" />
            </View>
            <Text className="text-[20px] font-bold text-[#10B981] mt-2 tracking-tight">
              {summary.accuracy_pct}%
            </Text>
            <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
              {summary.accuracy_subtitle}
            </Text>
          </Card>
          </GridItem>

        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Töleg senesi"
            value={summary.payout_date_label}
            subtitle={summary.payout_subtitle}
            icon={<Calendar size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col xl:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full xl:flex-[62]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3">
            Bonuslaryň taryhy ({monthLabel()})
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
                  <View className="crm-row flex-row items-center py-2.5 bg-slate-canvas px-3 rounded-t-[8px] border-b border-slate-border">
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

                  {filteredItems.map((row, idx) => (
                    <View
                      key={row.id}
                      className={`crm-row flex-row items-center py-3.5 px-3 ${
                        idx < filteredItems.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[140px] text-[14px] font-medium text-slate-ink">
                        {row.dateAction}
                      </Text>
                      <Text className="flex-1 text-[14px] text-slate-ink pr-3 leading-5">
                        {row.reason}
                      </Text>
                      <Text className="w-[95px] text-[14px] font-bold text-[#10B981] text-right pr-3">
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

            <View className="pt-3.5 mt-2 border-t border-slate-100">
              <Text className="text-[12px] text-slate-muted">
                Jemi {summary.counts.all} ýazgy görkezilýär • 1 / 2 sahypa
              </Text>
            </View>
          </View>
        </Card>

        <Card className="w-full xl:flex-[38]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3.5">
            Aýlyk bonus maksady & Kadalary
          </Text>

          <Text className="text-[14px] text-slate-ink mb-2">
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

          <Text className="text-[14px] font-semibold text-slate-ink mb-2.5">
            Bonus hasaplama kadalary
          </Text>
          <View className="gap-2 mb-5">
            {rules.map((rule) => (
              <View key={rule.label} className="flex-row items-start gap-2">
                <Text className="text-[14px] text-slate-muted">•</Text>
                <Text className="text-[14px] text-slate-ink flex-1">
                  {rule.label}{" "}
                  <Text className="font-semibold text-slate-ink">
                    {rule.value}
                  </Text>
                </Text>
              </View>
            ))}
          </View>

          <View className="flex-row flex-wrap gap-2.5">
            <View className="flex-1 min-w-[175px]">
              <Button requires="cashier.bonuses:export"
                label="Aýlyk hasabaty ýükle (PDF)"
                loading={exportPdfMutation.isPending}
                onPress={handleExportPdf}
                fullWidth
              />
            </View>
            <Pressable
              onPress={() => setQuestionModalOpen(true)}
              accessibilityRole="button"
              className="px-4 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-brand/50 bg-white items-center justify-center active:bg-[#FDF2F2]"
            >
              <Text className="text-[14px] font-semibold text-brand">
                Başlyga sorag iber
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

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
