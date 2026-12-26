import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import {
  Award,
  Check,
  ChevronRight,
  Clock,
  Download,
  MessageCircle,
  Search,
  Target,
  Zap,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  useExportSellerBonusesPdfMutation,
  useSellerBonusesQuery,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { openWhatsApp } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

type BonusTab = "all" | "today" | "month" | "confirmed" | "pending";
type BonusFilter = "Satuw bonusy" | "Tabşyryk bonusy" | "Aksiýa bonusy";

export function SellerBonusesView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useSellerBonusesQuery();
  const exportPdfMutation = useExportSellerBonusesPdfMutation();

  const [activeTab, setActiveTab] = useState<BonusTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<BonusFilter | null>(null);

  const items = data?.items || [];
  const summary = data?.summary || {
    monthly_bonus_tmt: 1200,
    today_bonus_tmt: 350,
    pending_bonus_tmt: 150,
    plan_pct: 76,
    plan_current_tmt: 114200,
    plan_target_tmt: 150000,
    counts: { all: 14, today: 2, month: 12, confirmed: 10, pending: 2 },
  };
  const rates = data?.rates || [];
  const pastMonths = data?.pastMonths || [];

  const filteredItems = useMemo(() => {
    return items.filter((row) => {
      if (activeTab === "today" && !row.isToday) return false;
      if (activeTab === "month" && !row.isThisMonth) return false;
      if (activeTab === "confirmed" && row.status !== "Tassyklanyldy")
        return false;
      if (activeTab === "pending" && row.status !== "Garaşylýar") return false;
      if (typeFilter && row.categoryTag !== typeFilter) return false;

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          row.orderProduct.toLowerCase().includes(q) ||
          row.kind.toLowerCase().includes(q) ||
          row.bonusRateLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeTab, typeFilter, searchQuery]);

  const handleExportPdf = async () => {
    try {
      const res = await exportPdfMutation.mutateAsync();
      showToast(`PDF hasabat taýýarlandy: ${res.filename}`, "success");
    } catch {
      showToast("PDF eksport etmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Bonus maglumatlary ýüklenýär..." />;
  }

  return (
    <View className="gap-3 lg:gap-4">
      <View>
        <View className="flex-row items-center gap-1.5 mb-1">
          <Pressable
            onPress={() => router.push("/seller/dashboard" as never)}
            accessibilityRole="link"
          >
            <Text className="text-[14px] font-medium text-slate-muted">
              Esasy
            </Text>
          </Pressable>
          <ChevronRight size={14} color="#94A3B8" />
          <Text className="text-[14px] font-semibold text-slate-ink">
            Meniň bonuslarym
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Meniň bonuslarym (Gazanylan bonuslar we satuw KPI)
        </Text>
        <Text className="text-[14px] text-slate-muted mt-0.5">
          Satyjy höweslendiriş ulgamy, şahsy bonus gazançlary, tabşyryklar we sargytlar boýunça hasabat.
        </Text>
      </View>

      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu aýky jemi bonus"
            value={formatTmt(summary.monthly_bonus_tmt)}
            subtitle="Gazanylan we tassyklanan"
            icon={<Award size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu günki bonus"
            value={`+${formatTmt(summary.today_bonus_tmt)}`}
            subtitle="Bugünki söwdalardan"
            icon={<Zap size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Garaşylýan bonus"
            value={formatTmt(summary.pending_bonus_tmt)}
            subtitle="Hasapda / Kassir barlagynda"
            icon={<Clock size={18} color="#F59E0B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Satuw plan ýerine ýetirilişi"
            value={`${summary.plan_pct}% ýerine ýetdi`}
            subtitle={`${formatTmt(summary.plan_current_tmt)} / Plan: ${formatTmt(summary.plan_target_tmt)}`}
            icon={<Target size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[1.5]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Bonus gazançlarynyň taryhy (Söwdalar & Tabşyryklar)
          </Text>

          <View className="flex-row flex-wrap gap-4 border-b border-slate-border mb-4">
            {(
              [
                { key: "all", label: `Ählisi (${summary.counts.all})` },
                { key: "today", label: `Şu gün (${summary.counts.today})` },
                { key: "month", label: `Şu aý (${summary.counts.month})` },
                {
                  key: "confirmed",
                  label: `Tassyklananlar (${summary.counts.confirmed})`,
                },
                {
                  key: "pending",
                  label: `Garaşylýan (${summary.counts.pending})`,
                },
              ] as { key: BonusTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`pb-2.5 border-b-2 ${
                    active ? "border-brand" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[12px] ${
                      active
                        ? "font-bold text-brand"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row flex-wrap items-center gap-2 mb-4">
            <View className="flex-1 min-w-[190px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Sargyt # ýa-da mebel boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>
            {(
              ["Satuw bonusy", "Tabşyryk bonusy", "Aksiýa bonusy"] as BonusFilter[]
            ).map((pill) => {
              const active = typeFilter === pill;
              return (
                <Pressable
                  key={pill}
                  onPress={() =>
                    setTypeFilter((prev) => (prev === pill ? null : pill))
                  }
                  className={`px-3 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
                    active
                      ? "bg-brand-light border-brand"
                      : "bg-white border-slate-border active:bg-slate-50"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      active ? "text-brand" : "text-slate-ink"
                    }`}
                  >
                    {pill}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[680px] flex-1">
              <View className="crm-row flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-t-[8px] border-b border-slate-border">
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Sene / Wagt
                </Text>
                <Text className="w-[170px] text-[12px] font-semibold text-slate-600 pr-2">
                  Sargyt # / Haryt
                </Text>
                <Text className="w-[68px] text-[12px] font-semibold text-slate-600">
                  Görnüşi
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Söwda jemi
                </Text>
                <Text className="w-[86px] text-[12px] font-semibold text-slate-600">
                  Bonus %
                </Text>
                <Text className="w-[78px] text-[12px] font-semibold text-slate-600">
                  Gazanylan
                </Text>
                <Text className="flex-1 min-w-[118px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <EmptyState
                  title="Bonus ýazgysy tapylmady"
                  description="Gözleg ýa-da süzgüç boýunça ýazgy ýok."
                />
              ) : (
                filteredItems.map((row) => {
                  const isConfirmed = row.status === "Tassyklanyldy";
                  return (
                    <View
                      key={row.id}
                      className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
                    >
                      <Text className="w-[74px] text-[11px] text-slate-600 pr-1">
                        {row.dateLabel}
                      </Text>
                      <Text
                        className="w-[170px] text-[14px] font-medium text-slate-ink pr-2"
                        numberOfLines={2}
                      >
                        {row.orderProduct}
                      </Text>
                      <Text className="w-[68px] text-[12px] text-slate-600">
                        {row.kind}
                      </Text>
                      <Text className="w-[82px] text-[12px] font-medium text-slate-ink">
                        {row.saleTotalLabel}
                      </Text>
                      <Text className="w-[86px] text-[12px] text-slate-700 pr-1">
                        {row.bonusRateLabel}
                      </Text>
                      <Text className="w-[78px] text-[14px] font-bold text-slate-ink">
                        +{formatTmt(row.earnedTmt)}
                      </Text>
                      <View className="flex-1 min-w-[118px]">
                        {isConfirmed ? (
                          <View className="flex-row items-center self-start gap-1 px-2.5 py-1 rounded-[8px] border bg-[#ECFDF5] border-[#A7F3D0]">
                            <Check size={12} color="#047857" />
                            <Text className="text-[11px] font-semibold text-[#047857]">
                              Tassyklanyldy
                            </Text>
                          </View>
                        ) : (
                          <Badge label="Garaşylýar" variant="warning" />
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        <Card className="w-full lg:flex-1">
          <Text className="text-[16px] font-bold text-slate-ink mb-4">
            Şahsy KPI & Bonus şertleri
          </Text>

          <View className="gap-3 lg:gap-4">
            <View className="gap-2">
              <Text className="text-[14px] font-bold text-slate-ink">
                Satuw plany (Aýlyk)
              </Text>
              <View className="flex-row items-center justify-between">
                <Text className="text-[14px] font-bold text-slate-ink">
                  {summary.plan_pct}%
                </Text>
                <Text className="text-[12px] font-semibold text-slate-muted">
                  {formatTmt(summary.plan_current_tmt).replace(" TMT", "")} /{" "}
                  {formatTmt(summary.plan_target_tmt)}
                </Text>
              </View>
              <View className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <View
                  className="h-full bg-brand rounded-full"
                  style={{ width: `${summary.plan_pct}%` }}
                />
              </View>
              <Text className="text-[12px] text-slate-muted">
                Plan doly ýerine ýetse:{" "}
                <Text className="font-semibold text-slate-ink">
                  +500 TMT Goşmaça bonus!
                </Text>
              </Text>
            </View>

            <View className="gap-2 pt-3 border-t border-slate-100">
              <Text className="text-[14px] font-bold text-slate-ink mb-0.5">
                Kategoriýalar boýunça bonus göterimleri
              </Text>
              {rates.map((r) => (
                <View
                  key={r.label}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text className="text-[12px] text-slate-muted flex-1">
                    {r.label}
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {r.rate}
                  </Text>
                </View>
              ))}
            </View>

            <View className="gap-2 pt-3 border-t border-slate-100">
              <Text className="text-[14px] font-bold text-slate-ink mb-0.5">
                Geçen aýlar boýunça bonuslar
              </Text>
              {pastMonths.map((m) => (
                <View
                  key={m.month}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text className="text-[12px] text-slate-muted">{m.month}</Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {m.value}
                  </Text>
                </View>
              ))}
            </View>

            <View className="gap-2.5 pt-1">
              <Button requires="seller.bonuses:export"
                label="Bonus hasabatyny indir (PDF)"
                variant="primary"
                icon={<Download size={16} color="#FFFFFF" />}
                loading={exportPdfMutation.isPending}
                onPress={handleExportPdf}
                fullWidth
              />

              <Button
                label="Kassir bilen hasaplaşyk (WhatsApp)"
                variant="whatsapp"
                icon={<MessageCircle size={16} color="#FFFFFF" />}
                onPress={() => openWhatsApp(`Salam! Bonus hasaplaşygym barada ýüz tutýaryn. Şu aýky bonus: ${formatTmt(summary.monthly_bonus_tmt)}`)}
                fullWidth
              />
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
