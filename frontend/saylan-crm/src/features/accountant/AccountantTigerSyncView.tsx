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
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useAccountantTigerSyncQuery,
  useForceAccountantTigerSyncMutation,
  useSendAccountantReportMutation,
} from "@/hooks/useCrmQueries";
import { useAccountantReconciliationQuery } from "@/hooks/useReclamationQueries";
import { formatTmt } from "@/lib/format";
import { exportCsv, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { AccountantTigerSyncRecord } from "@/types/crm";

type TigerTabKey = "all" | "sales" | "expenses" | "inventory" | "mismatched";
type TigerPillKey = "matched" | "no_diff" | "completed" | null;

function formatSignedAmount(amount: number): string {
  if (amount < 0) return `-${formatTmt(Math.abs(amount))}`;
  return formatTmt(amount);
}

export function AccountantTigerSyncView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading, refetch } = useAccountantTigerSyncQuery();
  const { data: reconciliation } = useAccountantReconciliationQuery();
  const forceSyncMutation = useForceAccountantTigerSyncMutation();
  const sendReportMutation = useSendAccountantReportMutation();

  const [activeTab, setActiveTab] = useState<TigerTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [pillFilter, setPillFilter] = useState<TigerPillKey>(null);

  const records: AccountantTigerSyncRecord[] = data?.records ?? [];
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (activeTab === "sales" && rec.category !== "sales") return false;
      if (activeTab === "expenses" && rec.category !== "expense") return false;
      if (activeTab === "inventory" && rec.category !== "inventory")
        return false;
      if (activeTab === "mismatched" && rec.diffTmt === 0) return false;

      if (pillFilter === "matched" && rec.status !== "Gabat gelýär")
        return false;
      if (pillFilter === "no_diff" && rec.diffTmt !== 0) return false;

      if (!effectiveQuery) return true;
      return (
        rec.code.toLowerCase().includes(effectiveQuery) ||
        rec.description.toLowerCase().includes(effectiveQuery) ||
        rec.tigerId.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [records, activeTab, pillFilter, effectiveQuery]);

  const handleForceSync = async () => {
    try {
      const res = await forceSyncMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger ERP sinhronizasiýasy amala aşyrylmady", "error");
    }
  };

  const handleSendReportToBoss = async () => {
    try {
      await sendReportMutation.mutateAsync();
      showToast(
        "Logo Tiger ERP swerka hasabaty Başlyga (Döwran S.) üstünlikli ugradyldy",
        "success"
      );
    } catch {
      showToast("Hasabaty ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleExportTable = () => {
    exportCsv("tiger-swerka", ["Kod","Wagt","Beýany","CRM (TMT)","Tiger (TMT)","Tapawut (TMT)","Tiger ID","Status"], filteredRecords.map((r) => [r.code, r.dateTime, r.description, r.crmAmountTmt, r.tigerAmountTmt, r.diffTmt, r.tigerId, r.status]));
  };

  const handlePrintCertificate = () => {
    printDocument("Logo Tiger swerka güwänamasy", [{ facts: [["Deňeşdirilen", data?.kpi.compared_count], ["Gabat gelen", data?.kpi.matched_count], ["Tapawut (TMT)", data?.kpi.diff_tmt], ["Soňky swerka", data?.kpi.last_sync_exact]] }]);
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Logo Tiger ERP swerka hasabaty ýüklenýär..." />;
  }

  const kpi = data.kpi;

  const tabCounts = data.tab_counts;

  const connection = data.connection;

  const categories = data.categories;

  const alerts = data.alerts;

  const tabs: { key: TigerTabKey; label: string }[] = [
    { key: "all", label: `Ähli amallar (${tabCounts.all})` },
    { key: "sales", label: `Satuwlar & Gelir (${tabCounts.sales})` },
    { key: "expenses", label: `Çykdajylar (${tabCounts.expenses})` },
    { key: "inventory", label: `Sklad galyndylary (${tabCounts.inventory})` },
    { key: "mismatched", label: `Gabat gelmedikler (${tabCounts.mismatched})` },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Logo Tiger Swerka
          </Text>
        </View>
        <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Logo Tiger ERP Swerka we Hasaplaşyk
        </Text>
        <Text className="text-[14px] text-slate-muted">
          Saýlan Mebel CRM söwdalarynyň, kassa we bank amallarynyň, sklad
          galyndylarynyň Logo Tiger ERP programmasy bilen deňeşdiriliş hasabaty.
        </Text>
      </View>

      {reconciliation ? (
        <Card>
          <View className="flex-row flex-wrap items-center justify-between gap-2 mb-3">
            <View>
              <Text className="text-[15px] font-bold text-slate-ink">
                4-taraplaýyn Swerka: CRM ↔ 1 Kassa ↔ 1 Sklad ↔ Logo Tiger
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                {reconciliation.summaryNote}
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              <View className="px-2.5 py-1 rounded-[8px] bg-slate-canvas border border-slate-border">
                <Text className="text-[11.5px] font-semibold text-slate-ink">
                  CRM↔Kassa: {formatTmt(reconciliation.crmVsCashierDiffTmt)}
                </Text>
              </View>
              <View className="px-2.5 py-1 rounded-[8px] bg-slate-canvas border border-slate-border">
                <Text className="text-[11.5px] font-semibold text-slate-ink">
                  Sklad↔Tiger: {reconciliation.warehouseVsTigerDiffItems} tapawut
                </Text>
              </View>
              <View className="px-2.5 py-1 rounded-[8px] bg-[#FEF3C7] border border-[#FDE68A]">
                <Text className="text-[11.5px] font-semibold text-[#B45309]">
                  24s+ Tiger nobaty: {reconciliation.overdueTigerQueueCount}
                </Text>
              </View>
            </View>
          </View>

          {reconciliation.items.length > 0 ? (
            <View className="gap-2">
              {reconciliation.items.map((it) => (
                <View
                  key={it.id}
                  className="flex-row flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-slate-canvas border border-slate-border"
                >
                  <View className="flex-1 min-w-[200px]">
                    <Text className="text-[12.5px] font-semibold text-slate-ink">
                      {it.source} • {it.reference}
                    </Text>
                    <Text className="text-[12px] text-slate-muted">
                      {it.detail}
                    </Text>
                  </View>
                  <Text
                    className={`text-[12px] font-bold ${
                      it.severity === "danger"
                        ? "text-[#DC2626]"
                        : it.severity === "warning"
                        ? "text-[#B45309]"
                        : "text-[#15803D]"
                    }`}
                  >
                    {it.diffLabel}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Deňeşdirilen amallar
            </Text>
            <FileSpreadsheet size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.compared_count} amal
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Gelir we çykdajy amallary
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Gabat gelýän (Takyklyk)
            </Text>
            <ShieldCheck size={18} color="#64748B" />
          </View>
          <Text
            className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight"
            numberOfLines={2}
          >
            {kpi.accuracy_label}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            {kpi.matched_count} / {kpi.compared_count} amal takyk gabat geldi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Tapawut / Disbalans
            </Text>
            <CheckCircle2 size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.diff_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Tapawut ýok • Deňeşdirildi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Soňky sinhronizasiýa
            </Text>
            <RefreshCw size={18} color="#64748B" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.last_sync_short}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Awtomatiki • Online sinhron
          </Text>
        </Card>
      </View>

      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        <Card
          className="w-full"
          style={isWide ? { flex: 2, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Amallar boýunça Logo Tiger Deňeşdirme Hasabaty (Swerka)
          </Text>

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
                    className={`text-[14px] ${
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

          <View className="flex-row flex-wrap items-center gap-2 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-11 lg:h-9 flex-1 min-w-[180px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Amal #, sargyt, haryt ýa-da TI..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>

            {(
              [
                { key: "matched", label: "Gabat gelýär" },
                { key: "no_diff", label: "Tapawut ýok" },
                { key: "completed", label: "Swerka tamam" },
              ] as { key: Exclude<TigerPillKey, null>; label: string }[]
            ).map((opt) => {
              const selected = pillFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() =>
                    setPillFilter((prev) =>
                      prev === opt.key ? null : opt.key
                    )
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`px-2.5 h-11 lg:h-9 rounded-[10px] border items-center justify-center ${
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}

            <ActionPressable requires="accountant.tiger-sync:export"
              onPress={handleExportTable}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 px-3 h-11 lg:h-9 rounded-[10px] bg-white border border-slate-200 active:bg-slate-50"
            >
              <Download size={14} color="#334155" />
              <Text className="text-[12px] font-semibold text-slate-700">
                Eksport (Excel/PDF)
              </Text>
            </ActionPressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[760px] border border-slate-200 rounded-[10px] overflow-hidden">
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600 pr-2">
                  Sene / Amal #
                </Text>
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-600 pr-2">
                  Düşündiriş / Haryt
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Mebel CRM
                </Text>
                <Text className="w-[104px] text-[12px] font-semibold text-slate-600 pr-2">
                  Logo Tiger ERP
                </Text>
                <Text className="w-[98px] text-[12px] font-semibold text-slate-600 pr-2">
                  Tiger ID / No
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600 pr-2">
                  Tapawut
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredRecords.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Deňeşdirme ýazgysy tapylmady"
                    description="Saýlanan bölümde ýa-da gözleg boýunça hiç hili tapawut ýa-da amal ýok."
                  />
                </View>
              ) : (
                filteredRecords.map((rec, idx) => (
                  <View
                    key={rec.id}
                    className={`crm-row flex-row items-center px-3.5 py-3 bg-white ${
                      idx < filteredRecords.length - 1
                        ? "border-b border-slate-100"
                        : ""
                    }`}
                  >
                    <View className="w-[100px] pr-2">
                      <Text className="text-[12px] text-slate-500">
                        {rec.dateTime}
                      </Text>
                      <Text className="text-[12px] font-medium text-slate-500 mt-0.5">
                        {rec.code}
                      </Text>
                    </View>

                    <View className="flex-[1.5] pr-2">
                      <Text className="text-[12.5px] font-medium text-slate-ink leading-snug">
                        {rec.description}
                      </Text>
                    </View>

                    <View className="w-[96px] pr-2">
                      <Text className="text-[12.5px] font-semibold text-slate-800">
                        {formatSignedAmount(rec.crmAmountTmt)}
                      </Text>
                    </View>

                    <View className="w-[104px] pr-2">
                      <Text className="text-[12.5px] font-semibold text-slate-800">
                        {formatSignedAmount(rec.tigerAmountTmt)}
                      </Text>
                    </View>

                    <View className="w-[98px] pr-2">
                      <Text className="text-[12px] font-medium text-slate-600">
                        {rec.tigerId}
                      </Text>
                    </View>

                    <View className="w-[70px] pr-2">
                      <Text className="text-[12.5px] font-semibold text-slate-700">
                        {formatTmt(rec.diffTmt)}
                      </Text>
                    </View>

                    <View className="w-[96px]">
                      <View className="self-start px-2.5 py-1 rounded-full bg-[#ECFDF5]">
                        <Text className="text-[11.5px] font-semibold text-[#047857]">
                          {rec.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        <Card
          className="w-full"
          style={isWide ? { flex: 1, minWidth: 320 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Logo Tiger ERP Baglanyşyk Statusy
          </Text>
          <Text className="text-[12px] text-slate-muted mt-0.5">
            Ulgam Baglanyşygy
          </Text>

          <View className="self-start flex-row items-center gap-2 bg-[#ECFDF5] border border-emerald-200 rounded-full px-3 py-1.5 mt-3">
            <View className="w-2 h-2 rounded-full bg-[#10B981]" />
            <Text className="text-[12px] font-semibold text-[#047857]">
              {connection.status_pill}
            </Text>
          </View>

          <View className="gap-2.5 mt-3.5">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-600">• API Server</Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {connection.api_server}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-600">
                • Soňky sinhronizasiýa
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {kpi.last_sync_exact}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-600">
                • Mebel CRM jemi
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {formatTmt(connection.crm_total_tmt)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-600">
                • Logo Tiger jemi
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {formatTmt(connection.tiger_total_tmt)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-600">
                • Tapawut / Disbalans
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {formatTmt(connection.diff_tmt)} (Takyklyk: 100%)
              </Text>
            </View>
          </View>

          <View className="gap-2.5 mt-4">
            <Button requires="accountant.tiger-sync:edit"
              label="Häzir sinhronizirle (Force Sync)"
              variant="primary"
              size="md"
              fullWidth
              loading={forceSyncMutation.isPending}
              onPress={handleForceSync}
              icon={<RefreshCw size={15} color="#FFFFFF" />}
            />
            <Button requires="accountant.dashboard:edit"
              label="Swerka hasabatyny ugrat (Başlyga)"
              variant="secondary"
              size="md"
              fullWidth
              loading={sendReportMutation.isPending}
              onPress={handleSendReportToBoss}
              icon={<Send size={15} color="#1E293B" />}
            />
          </View>

          <View className="border-t border-slate-200 mt-4 pt-4">
            <Text className="text-[14px] font-bold text-slate-ink mb-2.5">
              Kategoriýalar boýunça Swerka ýagdaýy
            </Text>
            <View className="gap-2">
              {categories.map((cat) => (
                <View
                  key={cat.id}
                  className="flex-row items-start justify-between gap-2"
                >
                  <Text className="text-[12px] text-slate-600">
                    • {cat.label}
                  </Text>
                  <Text className="text-[12px] font-bold text-slate-ink text-right flex-1">
                    {cat.valueLabel}{" "}
                    <Text className="font-medium text-slate-500">
                      {cat.percentLabel}
                    </Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View className="border-t border-slate-200 mt-4 pt-4">
            <Text className="text-[14px] font-bold text-slate-ink mb-2">
              Swerka Duýduryşlary
            </Text>
            <View className="gap-1.5">
              {alerts.map((alertText, idx) => (
                <View key={idx} className="flex-row items-start gap-1.5">
                  <Check
                    size={13}
                    color="#059669"
                    strokeWidth={2.5}
                    style={{ marginTop: 2 }}
                  />
                  <Text className="text-[12px] text-slate-700 flex-1 leading-snug">
                    {alertText}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-3.5">
              <Button requires="accountant.tiger-sync:export"
                label="Swerka güwänamasyny çap et"
                variant="secondary"
                size="sm"
                fullWidth
                onPress={handlePrintCertificate}
                icon={<Printer size={15} color="#1E293B" />}
              />
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
