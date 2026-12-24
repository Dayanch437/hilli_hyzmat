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
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import {
  useAccountantTigerSyncQuery,
  useForceAccountantTigerSyncMutation,
  useSendAccountantReportMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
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
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading } = useAccountantTigerSyncQuery();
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
    showToast(
      `Logo Tiger swerka hasabaty (${filteredRecords.length} ýazgy) Excel/PDF görnüşinde eksport edildi`,
      "success"
    );
  };

  const handlePrintCertificate = () => {
    showToast(
      "Logo Tiger ERP Swerka güwänamasy (Dekabr 2026) çap etmek üçin taýýarlandy",
      "info"
    );
  };

  if (isLoading && !data) {
    return <LoadingState label="Logo Tiger ERP swerka hasabaty ýüklenýär..." />;
  }

  const kpi = data?.kpi ?? {
    compared_count: 148,
    matched_count: 148,
    accuracy_label: "100% Gabat gelýär",
    diff_tmt: 0,
    last_sync_short: "Şu gün, 11:30",
    last_sync_exact: "Şu gün, 11:30:45",
  };

  const tabCounts = data?.tab_counts ?? {
    all: 148,
    sales: 112,
    expenses: 36,
    inventory: 84,
    mismatched: 0,
  };

  const connection = data?.connection ?? {
    online: true,
    status_pill: "Baglanyşyk: ONLINE (Aktiw)",
    api_server: "192.168.1.50:8080 / TigerREST",
    crm_total_tmt: 285400,
    tiger_total_tmt: 285400,
    diff_tmt: 0,
  };

  const categories = data?.categories ?? [
    {
      id: "cat-sales",
      label: "Satuwlar & Gelirler",
      valueLabel: "285 400 TMT / 285 400 TMT",
      percentLabel: "(100% Gabat)",
    },
    {
      id: "cat-expenses",
      label: "Çykdajylar & Tölegler",
      valueLabel: "142 800 TMT / 142 800 TMT",
      percentLabel: "(100% Gabat)",
    },
    {
      id: "cat-inv",
      label: "Sklad galyndylary",
      valueLabel: "342 sany / 342 sany",
      percentLabel: "(100% Gabat)",
    },
    {
      id: "cat-pay",
      label: "Işgär zähmet haky",
      valueLabel: "45 000 TMT / 45 000 TMT",
      percentLabel: "(100% Gabat)",
    },
  ];

  const alerts = data?.alerts ?? [
    "Ähli kassa we bank amallary gabat geldi.",
    "Sklad galyndylary Logo Tiger bilen deňeşdirildi.",
  ];

  const tabs: { key: TigerTabKey; label: string }[] = [
    { key: "all", label: `Ähli amallar (${tabCounts.all})` },
    { key: "sales", label: `Satuwlar & Gelir (${tabCounts.sales})` },
    { key: "expenses", label: `Çykdajylar (${tabCounts.expenses})` },
    { key: "inventory", label: `Sklad galyndylary (${tabCounts.inventory})` },
    { key: "mismatched", label: `Gabat gelmedikler (${tabCounts.mismatched})` },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Logo Tiger Swerka
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Logo Tiger ERP Swerka we Hasaplaşyk
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Saýlan Mebel CRM söwdalarynyň, kassa we bank amallarynyň, sklad
          galyndylarynyň Logo Tiger ERP programmasy bilen deňeşdiriliş hasabaty.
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
              Deňeşdirilen amallar
            </Text>
            <FileSpreadsheet size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.compared_count} amal
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Gelir we çykdajy amallary
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Gabat gelýän (Takyklyk)
            </Text>
            <ShieldCheck size={18} color="#64748B" />
          </View>
          <Text
            className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight"
            numberOfLines={1}
          >
            {kpi.accuracy_label}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {kpi.matched_count} / {kpi.compared_count} amal takyk gabat geldi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Tapawut / Disbalans
            </Text>
            <CheckCircle2 size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.diff_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Tapawut ýok • Deňeşdirildi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Soňky sinhronizasiýa
            </Text>
            <RefreshCw size={18} color="#64748B" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.last_sync_short}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Awtomatiki • Online sinhron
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
            Amallar boýunça Logo Tiger Deňeşdirme Hasabaty (Swerka)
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
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-9 flex-1 min-w-[180px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Amal #, sargyt, haryt ýa-da TI..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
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
                  className={`px-2.5 h-9 rounded-[10px] border items-center justify-center ${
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

          {/* Reconciliation Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[760px] border border-slate-200 rounded-[10px] overflow-hidden">
              {/* Header */}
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

              {/* Rows */}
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
                    className={`flex-row items-center px-3.5 py-3 bg-white ${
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

        {/* Right Column (34% — Logo Tiger ERP Baglanyşyk Statusy Card) */}
        <Card
          className="w-full"
          style={isWide ? { flex: 1, minWidth: 320 } : undefined}
        >
          <Text className="text-[15.5px] font-bold text-slate-ink">
            Logo Tiger ERP Baglanyşyk Statusy
          </Text>
          <Text className="text-[12px] text-slate-muted mt-0.5">
            Ulgam Baglanyşygy
          </Text>

          {/* Green Online Status Pill */}
          <View className="self-start flex-row items-center gap-2 bg-[#ECFDF5] border border-emerald-200 rounded-full px-3 py-1.5 mt-3">
            <View className="w-2 h-2 rounded-full bg-[#10B981]" />
            <Text className="text-[12px] font-semibold text-[#047857]">
              {connection.status_pill}
            </Text>
          </View>

          {/* Metadata Rows */}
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

          {/* Action Buttons */}
          <View className="gap-2.5 mt-4">
            <Button
              label="Häzir sinhronizirle (Force Sync)"
              variant="primary"
              size="md"
              fullWidth
              loading={forceSyncMutation.isPending}
              onPress={handleForceSync}
              icon={<RefreshCw size={15} color="#FFFFFF" />}
            />
            <Button
              label="Swerka hasabatyny ugrat (Başlyga)"
              variant="secondary"
              size="md"
              fullWidth
              loading={sendReportMutation.isPending}
              onPress={handleSendReportToBoss}
              icon={<Send size={15} color="#1E293B" />}
            />
          </View>

          {/* Section: Kategoriýalar boýunça Swerka ýagdaýy */}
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

          {/* Section: Swerka Duýduryşlary */}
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
              <Button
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
