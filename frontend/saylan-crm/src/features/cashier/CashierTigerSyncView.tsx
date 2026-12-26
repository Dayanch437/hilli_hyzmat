import React, { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import {
  BarChart3,
  Check,
  Clock,
  Database,
  Download,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierTigerSyncQuery,
  useExportCashierTigerSyncMutation,
  useRunCashierTigerSyncMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

export function CashierTigerSyncView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCashierTigerSyncQuery();
  const runSyncMutation = useRunCashierTigerSyncMutation();
  const exportMutation = useExportCashierTigerSyncMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusTab, setStatusTab] = useState("all");

  const records = data?.records ?? [];
  const stockComparison = data?.stock_comparison ?? [];
  const stockDiffs = stockComparison.filter((r) => r.crmCount !== r.tigerCount);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusTab !== "all" && rec.status !== statusTab) return false;
      if (!q) return true;
      return (
        rec.receiptCode.toLowerCase().includes(q) ||
        rec.productName.toLowerCase().includes(q) ||
        rec.customerName.toLowerCase().includes(q) ||
        rec.sellerName.toLowerCase().includes(q) ||
        rec.tigerRef.toLowerCase().includes(q) ||
        String(rec.amountTmt).includes(q)
      );
    });
  }, [records, statusTab, searchQuery]);

  const handleRunSync = async () => {
    try {
      const res = await runSyncMutation.mutateAsync();
      showToast(res.message || "Logo Tiger swerka 100% gabat geldi", "success");
    } catch {
      showToast("Logo Tiger swerka amala aşyrylmady", "error");
    }
  };

  const handleExport = async () => {
    try {
      const res = await exportMutation.mutateAsync();
      showToast(`Swerka hasabaty ýüklendi: ${res.filename}`, "success");
    } catch {
      showToast("Hasabaty ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleStockAudit = () => {
    if (stockComparison.length === 0) {
      showToast("Deňeşdirmek üçin sklad maglumaty ýok", "warning");
      return;
    }
    const wrong = stockComparison.filter((s) => s.crmCount !== s.tigerCount);
    showToast(
      wrong.length === 0
        ? "CRM we Logo Tiger galyndylary gabat gelýär"
        : `Gabat gelmeýär: ${wrong
            .map((s) => `${s.category} (CRM ${s.crmCount}, Tiger ${s.tigerCount})`)
            .join(", ")}`,
      wrong.length === 0 ? "success" : "warning"
    );
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Logo Tiger swerka maglumatlary ýüklenýär..." />;
  }

  const summary = data.summary;

  const integration = data.integration;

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
                Swerka statusy
              </Text>
              <ShieldCheck size={18} color="#64748B" />
            </View>
            <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
              {summary.status_label}
            </Text>
            <Text
              className="text-[12px] font-medium text-[#10B981] mt-2"
              numberOfLines={1}
            >
              {summary.status_subtitle}
            </Text>
          </Card>
          </GridItem>

        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="CRM jemi çekler"
            value={`${summary.crm_receipts_count} çek (${formatTmt(summary.crm_total_tmt)})`}
            subtitle="Şu günki kassa amallary"
            icon={<Receipt size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Logo Tiger geçirilen"
            value={`${summary.tiger_synced_count} çek (${summary.tiger_synced_pct}%)`}
            subtitle="Ählisi Logo Tiger-da tassyklanan"
            icon={<Database size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Soňky awtomatiki swerka"
            value={summary.last_sync_label}
            subtitle={summary.next_sync_label}
            icon={<Clock size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col xl:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full xl:flex-[64]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-3.5">
            Şu günki deňeşdirilen çekler we amallar (Swerka)
          </Text>

          <View className="flex-row items-center bg-white border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 mb-3.5">
            <Search size={16} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Çek #, mebel ýa-da mukdar boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
            />
          </View>

          <StatusTabs
            activeKey={statusTab}
            onChange={setStatusTab}
            tabs={[
              { key: "all", label: "Hemmesi", count: summary.counts.all },
              { key: "matched", label: "Gabat gelýän", count: summary.counts.matched },
              { key: "mismatch", label: "Tapawutlar", count: summary.counts.mismatch },
              { key: "pending", label: "Garaşylýan", count: summary.counts.pending },
            ]}
          />

          <View className="mt-3">
            {filteredRecords.length === 0 ? (
              <EmptyState
                title="Ýazgy tapylmady"
                description="Saýlanan süzgüç boýunça tapawut ýa-da garaşylýan çek ýok."
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="min-w-[680px] w-full">
                  <View className="crm-row flex-row items-center py-2.5 border-b border-slate-border">
                    <Text className="w-[115px] text-[12px] font-semibold text-slate-muted">
                      Çek / Sene
                    </Text>
                    <Text className="flex-[1.35] text-[12px] font-semibold text-slate-muted pr-2">
                      Mebel / Haryt
                    </Text>
                    <Text className="flex-[1.1] text-[12px] font-semibold text-slate-muted pr-2">
                      Müşderi / Satyjy
                    </Text>
                    <Text className="w-[95px] text-[12px] font-semibold text-slate-muted pr-2">
                      Mukdar
                    </Text>
                    <Text className="w-[95px] text-[12px] font-semibold text-slate-muted pr-2">
                      Logo Tiger
                    </Text>
                    <Text className="w-[118px] text-[12px] font-semibold text-slate-muted text-right">
                      Status
                    </Text>
                  </View>

                  {filteredRecords.map((rec, idx) => (
                    <View
                      key={rec.id}
                      className={`crm-row flex-row items-center py-3 ${
                        idx < filteredRecords.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[115px] text-[14px] font-semibold text-slate-ink">
                        {rec.receiptCode} • {rec.timeLabel}
                      </Text>
                      <Text
                        className="flex-[1.35] text-[14px] font-medium text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {rec.productName}
                      </Text>
                      <View className="flex-[1.1] pr-2">
                        <Text
                          className="text-[14px] font-medium text-slate-ink leading-tight"
                          numberOfLines={1}
                        >
                          {rec.customerName}
                        </Text>
                        <Text
                          className="text-[11px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          ({rec.sellerName})
                        </Text>
                      </View>
                      <Text className="w-[95px] text-[14px] font-semibold text-slate-ink pr-2">
                        {formatTmt(rec.amountTmt)}
                      </Text>
                      <Text className="w-[95px] text-[14px] font-medium text-slate-600 pr-2">
                        {rec.tigerRef}
                      </Text>
                      <View className="w-[118px] items-end">
                        <View className="flex-row items-center gap-1 bg-[#DEF7EC] px-2.5 py-1 rounded-full">
                          <Check size={12} color="#047857" />
                          <Text className="text-[11px] font-semibold text-[#047857]">
                            Gabat gelýär
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            )}

            <View className="pt-3.5 mt-2 border-t border-slate-100 items-center">
              <Text className="text-[12px] text-slate-muted">
                Jemi {summary.counts.all} ýazgy görkezilýär • 1 / 1 sahypa
              </Text>
            </View>
          </View>
        </Card>

        <Card className="w-full xl:flex-[36]">
          <Text className="text-[16px] font-semibold text-slate-ink mb-4">
            Logo Tiger Integrasiýasy & Hasabatlar
          </Text>

          <Text className="text-[14px] font-semibold text-slate-ink mb-2">
            Integrasiýa ýagdaýy
          </Text>
          <View className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] p-3.5 gap-1 mb-5">
            <View className="flex-row items-center gap-2">
              <View className="w-2 h-2 rounded-full bg-[#10B981]" />
              <Text className="text-[14px] font-semibold text-[#065F46]">
                {integration.erp_status}
              </Text>
            </View>
            <Text className="text-[12px] text-[#047857] pl-4">
              {integration.api_status}
            </Text>
            <Text className="text-[12px] text-[#047857] pl-4">
              {integration.last_sync_full}
            </Text>
          </View>

          <Text className="text-[14px] font-semibold text-slate-ink mb-2.5">
            Swerka amallary
          </Text>
          <View className="gap-2.5 mb-5">
            <Button requires="cashier.tiger-sync:edit"
              label="Logo Tiger bilen täze swerka et"
              icon={<RefreshCw size={15} color="#FFFFFF" />}
              loading={runSyncMutation.isPending}
              onPress={handleRunSync}
              fullWidth
            />
            <Button requires="cashier.tiger-sync:export"
              label="Swerka hasabatyny ýükle (Excel / PDF)"
              variant="secondary"
              icon={<Download size={15} color="#1E293B" />}
              loading={exportMutation.isPending}
              onPress={handleExport}
              fullWidth
            />
            <Button
              label="Sklad galyndylaryny barlag et"
              variant="secondary"
              icon={<BarChart3 size={15} color="#1E293B" />}
              onPress={handleStockAudit}
              fullWidth
            />
          </View>

          <Text className="text-[14px] font-semibold text-slate-ink mb-2.5">
            Sklad deňeşdirmesi (CRM vs Logo Tiger)
          </Text>
          <View className="gap-2 mb-4">
            {stockComparison.map((row) => (
              <View key={row.id} className="flex-row items-center gap-2">
                {row.crmCount === row.tigerCount ? (
                  <Check size={14} color="#10B981" />
                ) : (
                  <X size={14} color="#B91C1C" />
                )}
                <Text className="text-[14px] text-slate-ink">
                  <Text className="font-semibold">{row.category}:</Text> CRM:{" "}
                  {row.crmCount} sany | Logo Tiger: {row.tigerCount} sany
                </Text>
              </View>
            ))}
          </View>

          {stockComparison.length > 0 && (
            <Text
              className={`text-[13px] ${stockDiffs.length ? "text-[#B91C1C]" : "text-[#047857]"}`}
            >
              {stockDiffs.length
                ? `Tapawutly: ${stockDiffs.map((r) => r.category).join(", ")}`
                : "Sklad galyndylarynda tapawut ýok."}
            </Text>
          )}
        </Card>
      </View>
    </View>
  );
}
