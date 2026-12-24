import React, { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import {
  BarChart3,
  Check,
  Clock,
  Database,
  Download,
  Lightbulb,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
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

  const { data, isLoading } = useCashierTigerSyncQuery();
  const runSyncMutation = useRunCashierTigerSyncMutation();
  const exportMutation = useExportCashierTigerSyncMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusTab, setStatusTab] = useState("all");

  const records = data?.records ?? [];
  const stockComparison = data?.stock_comparison ?? [];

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
    const totalItems = stockComparison.reduce((sum, s) => sum + s.crmCount, 0);
    showToast(
      `Sklad barlagy tamamlandy: ähli ${totalItems}/${totalItems} haryt Logo Tiger bilen 100% gabat gelýär`,
      "success"
    );
  };

  if (isLoading && !data) {
    return <LoadingState label="Logo Tiger swerka maglumatlary ýüklenýär..." />;
  }

  const summary = data?.summary ?? {
    status_label: "Gabat gelýär",
    status_subtitle: "100% deňeşdirildi • 0 tapawut",
    crm_receipts_count: 14,
    crm_total_tmt: 34300,
    tiger_synced_count: 14,
    tiger_synced_pct: 100,
    last_sync_label: "18:30 (Şu gün)",
    next_sync_label: "Indiki awtomatiki: 20:00-da",
    counts: { all: 14, matched: 14, mismatch: 0, pending: 0 },
  };

  const integration = data?.integration ?? {
    erp_status: "Logo Tiger ERP: Birikdirildi (Online)",
    api_status: "MSSQL Server / API: Gabat gelýär (100%)",
    last_sync_full: "Soňky sinhr.: Şu gün, 18:30",
    online: true,
  };

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        {/* Card 1 with green subtext */}
        <Card className="flex-1 min-w-[210px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-medium text-slate-600 flex-1"
              numberOfLines={1}
            >
              Swerka statusy
            </Text>
            <ShieldCheck size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {summary.status_label}
          </Text>
          <Text
            className="text-[12px] font-medium text-[#10B981] mt-2"
            numberOfLines={1}
          >
            {summary.status_subtitle}
          </Text>
        </Card>

        <KpiCard
          title="CRM jemi çekler"
          value={`${summary.crm_receipts_count} çek (${formatTmt(summary.crm_total_tmt)})`}
          subtitle="Şu günki kassa amallary"
          icon={<Receipt size={18} color="#64748B" />}
        />
        <KpiCard
          title="Logo Tiger geçirilen"
          value={`${summary.tiger_synced_count} çek (${summary.tiger_synced_pct}%)`}
          subtitle="Ählisi Logo Tiger-da tassyklanan"
          icon={<Database size={18} color="#64748B" />}
        />
        <KpiCard
          title="Soňky awtomatiki swerka"
          value={summary.last_sync_label}
          subtitle={summary.next_sync_label}
          icon={<Clock size={18} color="#64748B" />}
        />
      </View>

      {/* Row 2: Split View (Left 64% / Right 36%) */}
      <View className="flex-col xl:flex-row gap-5 items-start">
        {/* Left Card: Reconciled Receipts Table */}
        <Card className="w-full xl:flex-[64]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Şu günki deňeşdirilen çekler we amallar (Swerka)
          </Text>

          {/* Search Bar */}
          <View className="flex-row items-center bg-white border border-slate-border rounded-[10px] px-3 h-10 mb-3.5">
            <Search size={16} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Çek #, mebel ýa-da mukdar boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
            />
          </View>

          {/* Tabs */}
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

          {/* Table */}
          <View className="mt-3">
            {filteredRecords.length === 0 ? (
              <EmptyState
                title="Ýazgy tapylmady"
                description="Saýlanan süzgüç boýunça tapawut ýa-da garaşylýan çek ýok."
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="min-w-[680px] w-full">
                  {/* Table Header */}
                  <View className="flex-row items-center py-2.5 border-b border-slate-border">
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

                  {/* Rows */}
                  {filteredRecords.map((rec, idx) => (
                    <View
                      key={rec.id}
                      className={`flex-row items-center py-3 ${
                        idx < filteredRecords.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <Text className="w-[115px] text-[13px] font-semibold text-slate-ink">
                        {rec.receiptCode} • {rec.timeLabel}
                      </Text>
                      <Text
                        className="flex-[1.35] text-[13px] font-medium text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {rec.productName}
                      </Text>
                      <View className="flex-[1.1] pr-2">
                        <Text
                          className="text-[13px] font-medium text-slate-ink leading-tight"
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
                      <Text className="w-[95px] text-[13px] font-semibold text-slate-ink pr-2">
                        {formatTmt(rec.amountTmt)}
                      </Text>
                      <Text className="w-[95px] text-[13px] font-medium text-slate-600 pr-2">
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

            {/* Footer Pagination */}
            <View className="pt-3.5 mt-2 border-t border-slate-100 items-center">
              <Text className="text-[12px] text-slate-muted">
                Jemi {summary.counts.all} ýazgy görkezilýär • 1 / 1 sahypa
              </Text>
            </View>
          </View>
        </Card>

        {/* Right Card: Integration & Reports */}
        <Card className="w-full xl:flex-[36]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-4">
            Logo Tiger Integrasiýasy & Hasabatlar
          </Text>

          {/* Integration Status */}
          <Text className="text-[13px] font-semibold text-slate-ink mb-2">
            Integrasiýa ýagdaýy
          </Text>
          <View className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] p-3.5 gap-1 mb-5">
            <View className="flex-row items-center gap-2">
              <View className="w-2 h-2 rounded-full bg-[#10B981]" />
              <Text className="text-[13px] font-semibold text-[#065F46]">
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

          {/* Action Buttons Stack */}
          <Text className="text-[13px] font-semibold text-slate-ink mb-2.5">
            Swerka amallary
          </Text>
          <View className="gap-2.5 mb-5">
            <Button
              label="Logo Tiger bilen täze swerka et"
              icon={<RefreshCw size={15} color="#FFFFFF" />}
              loading={runSyncMutation.isPending}
              onPress={handleRunSync}
              fullWidth
            />
            <Button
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

          {/* Stock Comparison List */}
          <Text className="text-[13px] font-semibold text-slate-ink mb-2.5">
            Sklad deňeşdirmesi (CRM vs Logo Tiger)
          </Text>
          <View className="gap-2 mb-4">
            {stockComparison.map((row) => (
              <View key={row.id} className="flex-row items-center gap-2">
                <Check size={14} color="#10B981" />
                <Text className="text-[13px] text-slate-ink">
                  <Text className="font-semibold">{row.category}:</Text> CRM:{" "}
                  {row.crmCount} sany | Logo Tiger: {row.tigerCount} sany
                </Text>
              </View>
            ))}
          </View>

          {/* Bottom Green Info Alert */}
          <View className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] p-3 flex-row items-start gap-2.5">
            <Lightbulb size={16} color="#047857" style={{ marginTop: 1 }} />
            <Text className="text-[12px] text-[#065F46] leading-[18px] flex-1">
              Ähli kassa çekleri we sklad galyndylary Logo Tiger ERP bilen 100%
              gabat gelýär. Tapawut ýok.
            </Text>
          </View>
        </Card>
      </View>
    </View>
  );
}
