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
  ChevronDown,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  ListChecks,
  RefreshCw,
  Search,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { FurnitureThumb } from "@/features/warehouse/WarehouseShared";
import {
  useExportWarehouseTigerMutation,
  useSyncWarehouseTigerMutation,
  useWarehouseTigerStatusQuery,
} from "@/hooks/useWarehouseQueries";
import { useUiStore } from "@/store/uiStore";
import { WarehouseTigerTabKey } from "@/types/warehouse";

const STATUS_FILTERS = [
  { key: "all", label: "Status: Ählisi" },
  { key: "matched", label: "Status: Gabat gelýär" },
  { key: "diff", label: "Status: Tapawut bar" },
];

export function WarehouseLogoTigerView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useWarehouseTigerStatusQuery();
  const syncMutation = useSyncWarehouseTigerMutation();
  const exportMutation = useExportWarehouseTigerMutation();

  const [activeTab, setActiveTab] =
    useState<WarehouseTigerTabKey>("discrepancies");
  const [statusFilter, setStatusFilter] = useState("all");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [logModalOpen, setLogModalOpen] = useState(false);

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredRows = useMemo(() => {
    const rows = data?.rows ?? [];
    return rows.filter((row) => {
      if (statusFilter === "matched" && row.diff !== 0) return false;
      if (statusFilter === "diff" && row.diff === 0) return false;
      if (!effectiveSearch) return true;
      const hay =
        `${row.productName} ${row.sku} ${row.logoTigerCode}`.toLowerCase();
      return hay.includes(effectiveSearch);
    });
  }, [data?.rows, statusFilter, effectiveSearch]);

  const filteredWaybills = useMemo(() => {
    const source =
      activeTab === "inbound"
        ? (data?.inboundWaybills ?? [])
        : (data?.outboundWaybills ?? []);
    if (!effectiveSearch) return source;
    return source.filter((item) =>
      `${item.waybillNo} ${item.code} ${item.productName} ${item.sku} ${item.sourceOrOrder}`
        .toLowerCase()
        .includes(effectiveSearch)
    );
  }, [activeTab, data?.inboundWaybills, data?.outboundWaybills, effectiveSearch]);

  const isWaybillTab = activeTab === "inbound" || activeTab === "outbound";

  const handleSync = async (opts?: {
    toggleAutoSync?: boolean;
    verifyOnly?: boolean;
  }) => {
    try {
      const res = await syncMutation.mutateAsync(opts);
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger sinkronizasiýasynda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleExport = async () => {
    try {
      const res = await exportMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Excel hasabatyny ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Logo Tiger ERP sklad maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts, integration, autoSyncEnabled, logs } = data;

  const tabs: { key: WarehouseTigerTabKey; label: string; count: number }[] = [
    {
      key: "discrepancies",
      label: "Ähli tapawutlar",
      count: tabCounts.discrepancies,
    },
    { key: "matched", label: "Gabat gelýänler", count: tabCounts.matched },
    {
      key: "inbound",
      label: "Giriş nakladnoýlar",
      count: tabCounts.inboundWaybills,
    },
    {
      key: "outbound",
      label: "Çykyş nakladnoýlar",
      count: tabCounts.outboundWaybills,
    },
  ];

  const currentStatusLabel =
    STATUS_FILTERS.find((s) => s.key === statusFilter)?.label ??
    "Status: Ählisi";

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Logo Tiger Sklad
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Logo Tiger ERP Sklad Sinkronizasiýasy
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Logo Tiger ERP ulgamy bilen haryt galyndylarynyň, giriş-çykyş
            nakladnoýlarynyň we ammar amallarynyň deňeşdirmesi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="warehouse.logo-tiger:edit"
            label={
              autoSyncEnabled
                ? "Awtomatiki sinkronizasiýa (Açyk)"
                : "Awtomatiki sinkronizasiýa (Ýapyk)"
            }
            variant="secondary"
            icon={<RefreshCw size={14} color="#334155" />}
            onPress={() => handleSync({ toggleAutoSync: true })}
          />
          <Button requires="warehouse.logo-tiger:edit"
            label="Indi sinkronizirle (Deňeşdir)"
            icon={<RefreshCw size={14} color="#FFFFFF" />}
            loading={syncMutation.isPending}
            onPress={() => handleSync()}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Logo Tiger galyndy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.tigerStockCount} sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalTypes} görnüş mebel • Gabat gelýär
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Deňeşdirme statusy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.matchPercent}% Deň
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.discrepancyCount} tapawut • Sklad we Logo Tiger deň
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Geçirilen nakladnoý
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.syncedWaybills} nakladnoý
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky Logo Tiger resmileşdirilen
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <History size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Soňky sinkronizasiýa
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.lastSyncLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Awtomatiki her 15 minutdan
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 65% / Right 35%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%): Comparison Table */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Logo Tiger we Sklad Galyndylary Deňeşdirmesi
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

          {/* Search Bar + Status Dropdown */}
          <View className="flex-row items-center gap-3 mt-4 z-20">
            <View className="flex-1 flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Haryt ady, SKU ýa-da Logo Tiger kody boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setStatusMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-700">
                  {currentStatusLabel}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {statusMenuOpen && (
                <View className="absolute right-0 top-11 w-48 rounded-[10px] border border-[#E2E8F0] bg-white py-1 z-30 shadow-md">
                  {STATUS_FILTERS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        setStatusFilter(opt.key);
                        setStatusMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        statusFilter === opt.key ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          statusFilter === opt.key
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Table */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
          >
            <View className="min-w-[660px] flex-1">
              {isWaybillTab ? (
                <>
                  <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                    <Text className="w-[118px] text-[12px] font-semibold text-slate-600">
                      Nakladnoý / Sene
                    </Text>
                    <Text className="flex-1 min-w-[180px] text-[12px] font-semibold text-slate-600">
                      Mebel / SKU
                    </Text>
                    <Text className="w-[155px] text-[12px] font-semibold text-slate-600">
                      Üpjünçi / Sargyt
                    </Text>
                    <Text className="w-[84px] text-[12px] font-semibold text-slate-600">
                      Mukdar
                    </Text>
                    <Text className="w-[115px] text-[12px] font-semibold text-slate-600">
                      Logo Tiger
                    </Text>
                  </View>

                  {filteredWaybills.length === 0 ? (
                    <View className="py-8">
                      <EmptyState
                        title="Nakladnoý tapylmady"
                        description="Gözleg şertine laýyk gelýän nakladnoý ýok."
                      />
                    </View>
                  ) : (
                    filteredWaybills.map((wb) => (
                      <View
                        key={wb.id}
                        className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3"
                      >
                        <View className="w-[118px]">
                          <Text className="text-[12.5px] font-bold text-slate-ink">
                            {wb.waybillNo}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {wb.dateTime}
                          </Text>
                        </View>
                        <View className="flex-1 min-w-[180px] pr-2">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {wb.productName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {wb.sku} • {wb.zone}
                          </Text>
                        </View>
                        <Text
                          className="w-[155px] text-[12.5px] text-slate-600 pr-2"
                          numberOfLines={1}
                        >
                          {wb.sourceOrOrder}
                        </Text>
                        <Text
                          className={`w-[84px] text-[12.5px] font-bold ${
                            wb.type === "in"
                              ? "text-[#15803D]"
                              : "text-[#B91C1C]"
                          }`}
                        >
                          {wb.quantityText}
                        </Text>
                        <View className="w-[115px] items-start">
                          <View
                            className={`px-2.5 py-1 rounded-[6px] ${
                              wb.syncedLogoTiger
                                ? "bg-[#DCFCE7]"
                                : "bg-[#FEF3C7]"
                            }`}
                          >
                            <Text
                              className={`text-[11.5px] font-semibold ${
                                wb.syncedLogoTiger
                                  ? "text-[#15803D]"
                                  : "text-[#B45309]"
                              }`}
                            >
                              {wb.syncedLogoTiger
                                ? "✓ Geçirildi"
                                : "Garaşylýar"}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </>
              ) : (
                <>
                  <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                    <Text className="flex-1 min-w-[205px] text-[12px] font-semibold text-slate-600">
                      Mebel / SKU
                    </Text>
                    <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                      Sklad galyndy
                    </Text>
                    <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                      Logo Tiger
                    </Text>
                    <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                      Tapawut
                    </Text>
                    <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                      Soňky sink
                    </Text>
                    <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                      Status
                    </Text>
                  </View>

                  {filteredRows.length === 0 ? (
                    <View className="py-8">
                      <EmptyState
                        title="Haryt tapylmady"
                        description="Gözleg şertine laýyk gelýän Logo Tiger ýazgysy ýok."
                      />
                    </View>
                  ) : (
                    filteredRows.map((row) => (
                      <View
                        key={row.sku}
                        className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3"
                      >
                        <View className="flex-1 min-w-[205px] flex-row items-center gap-3 pr-2">
                          <FurnitureThumb type={row.iconType} />
                          <View className="flex-1">
                            <Text
                              className="text-[14px] font-semibold text-slate-ink"
                              numberOfLines={1}
                            >
                              {row.productName}
                            </Text>
                            <Text className="text-[11.5px] text-slate-muted mt-0.5">
                              {row.sku}
                            </Text>
                          </View>
                        </View>

                        <Text className="w-[100px] text-[12.5px] font-medium text-slate-ink">
                          {row.warehouseQty} sany
                        </Text>

                        <Text className="w-[88px] text-[12.5px] font-medium text-slate-ink">
                          {row.tigerQty} sany
                        </Text>

                        <Text className="w-[70px] text-[12.5px] font-semibold text-slate-700">
                          {row.diff}
                        </Text>

                        <Text className="w-[100px] text-[12px] text-slate-600">
                          {row.lastSync}
                        </Text>

                        <View className="w-[110px] items-start">
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              ✓ {row.status}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))
                  )}
                </>
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Card (35%): Integration Status & Actions */}
        <Card className={isWide ? "flex-[35] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Logo Tiger Integrasiýa Statusy & Amallar
          </Text>

          {/* Soft Green Banner */}
          <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] px-3 py-2.5 mt-4">
            <CheckCircle2 size={16} color="#059669" />
            <Text className="text-[12.5px] font-semibold text-[#065F46] flex-1">
              {integration.apiStatusText}
            </Text>
          </View>

          {/* Key-value details */}
          <View className="mt-4 gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-muted">Server</Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                {integration.server}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-muted">Sklad kody</Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                {integration.warehouseCode}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-muted">
                Sinkronizirlenen
              </Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                {integration.syncedSummary}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-muted">
                Tapawut / Säwlik
              </Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                {integration.errorSummary}
              </Text>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12.5px] text-slate-muted">
                Awtomatiki geçirme
              </Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                {integration.autoSyncText}
              </Text>
            </View>
          </View>

          {/* Stacked Action Buttons */}
          <View className="gap-2.5 mt-5">
            <Button requires="warehouse.logo-tiger:edit"
              label="Logo Tiger Galyndylaryny Barlap Tassykla"
              icon={<Check size={15} color="#FFFFFF" />}
              loading={syncMutation.isPending}
              onPress={() => handleSync({ verifyOnly: true })}
              fullWidth
            />
            <Button requires="warehouse.logo-tiger:export"
              label="Nakladnoý hasabatyny Excel (Logo) al"
              variant="secondary"
              icon={<FileSpreadsheet size={15} color="#334155" />}
              loading={exportMutation.isPending}
              onPress={handleExport}
              fullWidth
            />
            <Button
              label="Sinkronizasiýa taryhy (Log)"
              variant="secondary"
              icon={<ListChecks size={15} color="#334155" />}
              onPress={() => setLogModalOpen(true)}
              fullWidth
            />
          </View>
        </Card>
      </View>

      {/* Sync History Log Modal */}
      <ModalSheet
        visible={logModalOpen}
        title="Sinkronizasiýa taryhy (Log)"
        subtitle="Logo Tiger ERP v3 bilen geçirilen soňky amallar"
        onClose={() => setLogModalOpen(false)}
      >
        <View className="gap-2.5">
          {logs.map((entry) => (
            <View
              key={entry.id}
              className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 gap-1"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-[12px] font-semibold text-[#15803D]">
                  ✓ Üstünlikli
                </Text>
                <Text className="text-[11.5px] text-slate-muted">
                  {entry.time}
                </Text>
              </View>
              <Text className="text-[14px] text-slate-ink">{entry.message}</Text>
            </View>
          ))}
          <View className="pt-1">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setLogModalOpen(false)}
              fullWidth
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
