import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  ArrowLeftRight,
  BadgeDollarSign,
  CheckCircle2,
  Database,
  FileText,
  Plus,
  RefreshCw,
  ShoppingBag,
  Tag,
  Users,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  TigerContractQueueItem,
  TigerCustomerQueueItem,
  TigerFinanceQueueItem,
  TigerMovementQueueItem,
  TigerPriceQueueItem,
  TigerQueueAnyItem,
  TigerQueueTab,
  TigerSaleQueueItem,
  useMarkTigerEnteredMutation,
  useProposeTigerPriceMutation,
  useTigerQueueQuery,
} from "@/hooks/useTigerOperatorQueries";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

const TABS: {
  key: TigerQueueTab;
  label: string;
  ficheLabel: string;
  icon: (color: string) => React.ReactNode;
}[] = [
  {
    key: "sales",
    label: "Satuwlar",
    ficheLabel: "Logo Tiger faktura belgisi",
    icon: (c) => <ShoppingBag size={16} color={c} />,
  },
  {
    key: "movements",
    label: "Ammar",
    ficheLabel: "Ammar fiş belgisi",
    icon: (c) => <ArrowLeftRight size={16} color={c} />,
  },
  {
    key: "finance",
    label: "Buhgalteriýa",
    ficheLabel: "Maliýe fiş belgisi",
    icon: (c) => <BadgeDollarSign size={16} color={c} />,
  },
  {
    key: "prices",
    label: "Bahalar",
    ficheLabel: "Baha sanawy / fiş belgisi",
    icon: (c) => <Tag size={16} color={c} />,
  },
  {
    key: "customers",
    label: "Müşderiler",
    ficheLabel: "Logo Tiger hasap kody",
    icon: (c) => <Users size={16} color={c} />,
  },
  {
    key: "contracts",
    label: "Şertnamalar",
    ficheLabel: "Şertnama belgisi",
    icon: (c) => <FileText size={16} color={c} />,
  },
];

function extractErrorMessage(err: unknown): string {
  const axiosErr = err as {
    response?: { data?: { detail?: string; item_code?: string[] | string } };
    message?: string;
  };
  const data = axiosErr?.response?.data;
  if (data?.detail) return data.detail;
  if (Array.isArray(data?.item_code) && data.item_code[0]) return data.item_code[0];
  if (typeof data?.item_code === "string") return data.item_code;
  return axiosErr?.message ?? "Ýalňyşlyk ýüze çykdy";
}

function formatMoney(v: number | string | null | undefined): string {
  const num = Number(v ?? 0);
  if (!Number.isFinite(num)) return "0 TMT";
  return `${num.toLocaleString("ru-RU")} TMT`;
}

export function TigerOperatorDashboardView() {
  const user = useAuthStore((s) => s.user);
  const showToast = useUiStore((s) => s.showToast);
  const search = useUiStore((s) => s.searchQuery);

  const [activeTab, setActiveTab] = useState<TigerQueueTab>("sales");
  const [showEntered, setShowEntered] = useState(false);

  const [selectedItem, setSelectedItem] = useState<TigerQueueAnyItem | null>(null);
  const [ficheNo, setFicheNo] = useState("");

  const [priceModalOpen, setPriceModalOpen] = useState(false);
  const [priceItemCode, setPriceItemCode] = useState("");
  const [priceNewValue, setPriceNewValue] = useState("");
  const [priceNote, setPriceNote] = useState("");

  const salesCount = useTigerQueueQuery("sales", false).data?.count ?? 0;
  const movementsCount = useTigerQueueQuery("movements", false).data?.count ?? 0;
  const financeCount = useTigerQueueQuery("finance", false).data?.count ?? 0;
  const pricesCount = useTigerQueueQuery("prices", false).data?.count ?? 0;
  const customersCount = useTigerQueueQuery("customers", false).data?.count ?? 0;
  const contractsCount = useTigerQueueQuery("contracts", false).data?.count ?? 0;

  const counts: Record<TigerQueueTab, number> = {
    sales: salesCount,
    movements: movementsCount,
    finance: financeCount,
    prices: pricesCount,
    customers: customersCount,
    contracts: contractsCount,
  };

  const totalWaiting =
    salesCount +
    movementsCount +
    financeCount +
    pricesCount +
    customersCount +
    contractsCount;

  const activeQuery = useTigerQueueQuery(activeTab, showEntered);
  const enterMutation = useMarkTigerEnteredMutation(activeTab);
  const proposePriceMutation = useProposeTigerPriceMutation();

  const currentTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  const filteredItems = useMemo(() => {
    const rows = activeQuery.data?.results ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
  }, [activeQuery.data?.results, search]);

  const navItems: NavItem[] = [
    {
      key: "dashboard",
      label: "Tiger Nobaty",
      icon: (color) => <Database size={18} color={color} />,
      badgeCount: totalWaiting > 0 ? totalWaiting : undefined,
      badgeVariant: "solid",
    },
  ];

  const handleConfirmEnter = async () => {
    if (!selectedItem || !ficheNo.trim()) {
      showToast("Fiş/kod belgisini giriziň", "warning");
      return;
    }
    try {
      await enterMutation.mutateAsync({
        id: selectedItem.id,
        ficheNo: ficheNo.trim(),
      });
      showToast(`${selectedItem.code} Logo Tiger-a girizildi`, "success");
      setSelectedItem(null);
      setFicheNo("");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const handleProposePrice = async () => {
    const parsedPrice = Number(priceNewValue.replace(",", "."));
    if (!priceItemCode.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast("Haryt koduny we dogry bahany giriziň", "warning");
      return;
    }
    try {
      await proposePriceMutation.mutateAsync({
        item_code: priceItemCode.trim(),
        new_price: parsedPrice,
        note: priceNote.trim(),
      });
      showToast("Täze baha teklibi Kommersiýa direktoryna iberildi", "success");
      setPriceModalOpen(false);
      setPriceItemCode("");
      setPriceNewValue("");
      setPriceNote("");
    } catch (err) {
      showToast(extractErrorMessage(err), "error");
    }
  };

  const renderRowDetails = (row: TigerQueueAnyItem) => {
    if (activeTab === "sales") {
      const s = row as TigerSaleQueueItem;
      return (
        <View className="gap-1">
          <Text className="text-[14px] font-semibold text-slate-900">
            {s.item_name} ({s.item_code}) × {s.quantity} {s.unit}
          </Text>
          <Text className="text-[12px] text-slate-600">
            Müşderi: {s.customer_name} {s.customer_phone ? `• ${s.customer_phone}` : ""}
          </Text>
          <Text className="text-[12px] text-slate-500">
            Satyjy: {s.seller} • Kassir: {s.cashier} • {s.payment_method}
            {s.discount_percent ? ` • Arzanladyş: ${s.discount_percent}%` : ""}
          </Text>
          <Text className="text-[13px] font-bold text-brand mt-0.5">
            {formatMoney(s.amount)}
          </Text>
        </View>
      );
    }

    if (activeTab === "movements") {
      const m = row as TigerMovementQueueItem;
      return (
        <View className="gap-1">
          <Text className="text-[14px] font-semibold text-slate-900">
            {m.direction === "in" ? "Giriş" : "Çykyş"}: {m.item_name} ({m.item_code}) × {m.quantity}
          </Text>
          <Text className="text-[12px] text-slate-600">
            Çeşme: {m.source || "—"} {m.waybill_no ? `• Nakladnoý: ${m.waybill_no}` : ""}
          </Text>
          <Text className="text-[12px] text-slate-500">
            Döreden: {m.created_by}
          </Text>
        </View>
      );
    }

    if (activeTab === "finance") {
      const f = row as TigerFinanceQueueItem;
      return (
        <View className="gap-1">
          <Text className="text-[14px] font-semibold text-slate-900">
            {f.kind}: {f.description || f.category || "Maliýe ýazgysy"}
          </Text>
          <Text className="text-[12px] text-slate-600">
            Hasap: {f.account || "—"}
            {f.to_account ? ` → ${f.to_account}` : ""}
            {f.counterparty ? ` • Kontragent: ${f.counterparty}` : ""}
          </Text>
          <Text className="text-[13px] font-bold text-brand mt-0.5">
            {formatMoney(f.amount)}
          </Text>
        </View>
      );
    }

    if (activeTab === "prices") {
      const p = row as TigerPriceQueueItem;
      return (
        <View className="gap-1">
          <Text className="text-[14px] font-semibold text-slate-900">
            {p.item_name} ({p.item_code})
          </Text>
          <Text className="text-[13px] text-slate-700">
            {formatMoney(p.old_price)} →{" "}
            <Text className="font-bold text-brand">{formatMoney(p.new_price)}</Text>
          </Text>
          {p.note ? (
            <Text className="text-[12px] text-slate-500">Bellik: {p.note}</Text>
          ) : null}
        </View>
      );
    }

    if (activeTab === "customers") {
      const c = row as TigerCustomerQueueItem;
      return (
        <View className="gap-1">
          <Text className="text-[14px] font-semibold text-slate-900">
            {c.name} {c.company_name ? `(${c.company_name})` : ""}
          </Text>
          <Text className="text-[12px] text-slate-600">
            Tel: {c.phone || "—"} • Görnüşi: {c.kind || "—"} • Şäher: {c.city || "—"}
          </Text>
        </View>
      );
    }

    const ct = row as TigerContractQueueItem;
    return (
      <View className="gap-1">
        <Text className="text-[14px] font-semibold text-slate-900">
          {ct.customer_name} • {ct.contract_type}
        </Text>
        <Text className="text-[12px] text-slate-600">
          Meýilleşdirilen jemi: {formatMoney(ct.planned_amount)} • Arzanladyş:{" "}
          {ct.discount_percent}%
        </Text>
      </View>
    );
  };

  return (
    <AppShell
      navItems={navItems}
      activeKey="dashboard"
      onSelectNav={() => {}}
      panelTitle="Logo Tiger Operator Paneli"
      showSearch
      searchPlaceholder="Kod, haryt ýa-da müşderi gözle..."
      useProfileDropdown
      activeNavStyle="solid"
      statusPillText={user?.statusText}
    >
      <ScrollView className="flex-1" contentContainerStyle={{ padding: 20, gap: 16 }}>
        {/* Header bar */}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View>
            <Text className="text-[20px] font-bold text-slate-900">
              Logo Tiger Nobaty
            </Text>
            <Text className="text-[13px] text-slate-500 mt-0.5">
              Jemi garaşýan ýazgylar: {totalWaiting}
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Button
              label="Baha teklip et"
              variant="secondary"
              size="sm"
              icon={<Plus size={15} color="#0F172A" />}
              onPress={() => setPriceModalOpen(true)}
            />
            <Button
              label="Täzele"
              variant="ghost"
              size="sm"
              icon={<RefreshCw size={15} color="#334155" />}
              onPress={() => activeQuery.refetch()}
            />
          </View>
        </View>

        {/* Queue tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {TABS.map((tab) => {
            const isActive = tab.key === activeTab;
            const count = counts[tab.key];
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-row items-center gap-2 px-3.5 py-2 rounded-xl border ${
                  isActive
                    ? "bg-brand border-brand"
                    : "bg-white border-slate-200"
                }`}
              >
                {tab.icon(isActive ? "#FFFFFF" : "#475569")}
                <Text
                  className={`text-[13px] font-semibold ${
                    isActive ? "text-white" : "text-slate-700"
                  }`}
                >
                  {tab.label}
                </Text>
                {count > 0 ? (
                  <View
                    className={`px-1.5 py-0.5 rounded-full ${
                      isActive ? "bg-white/20" : "bg-brand/10"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        isActive ? "text-white" : "text-brand"
                      }`}
                    >
                      {count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Filter toggle */}
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => setShowEntered(false)}
            className={`px-3 py-1.5 rounded-lg border ${
              !showEntered
                ? "bg-slate-900 border-slate-900"
                : "bg-white border-slate-200"
            }`}
          >
            <Text
              className={`text-[12px] font-semibold ${
                !showEntered ? "text-white" : "text-slate-600"
              }`}
            >
              Garaşýanlar ({counts[activeTab]})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowEntered(true)}
            className={`px-3 py-1.5 rounded-lg border ${
              showEntered
                ? "bg-slate-900 border-slate-900"
                : "bg-white border-slate-200"
            }`}
          >
            <Text
              className={`text-[12px] font-semibold ${
                showEntered ? "text-white" : "text-slate-600"
              }`}
            >
              Girizilenler
            </Text>
          </Pressable>
        </View>

        {/* Queue list */}
        {activeQuery.isLoading ? (
          <LoadingState label="Logo Tiger nobaty ýüklenýär..." />
        ) : activeQuery.isError ? (
          <ErrorState
            message={extractErrorMessage(activeQuery.error)}
            onRetry={() => activeQuery.refetch()}
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title={showEntered ? "Girizilen ýazgy ýok" : "Garaşýan ýazgy ýok"}
            description={
              showEntered
                ? "Bu bölümde heniz girizilen ýazgy ýok."
                : "Ähli ýazgylar Logo Tiger-a girizildi."
            }
          />
        ) : (
          <View className="gap-3">
            {filteredItems.map((row) => (
              <View
                key={`${activeTab}-${row.id}`}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex-row flex-wrap items-center justify-between gap-3"
              >
                <View className="flex-1 min-w-[240px] gap-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-[12px] font-bold text-slate-500">
                      {row.code}
                    </Text>
                    {row.tiger_fiche_no ? (
                      <View className="flex-row items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 size={12} color="#059669" />
                        <Text className="text-[11px] font-semibold text-emerald-700">
                          Tiger: {row.tiger_fiche_no}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {renderRowDetails(row)}
                </View>

                {!row.tiger_entered_at ? (
                  <Button
                    label="Tiger-a girizildi"
                    size="sm"
                    onPress={() => {
                      setSelectedItem(row);
                      setFicheNo("");
                    }}
                  />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Mark as entered modal */}
      <ModalSheet
        visible={Boolean(selectedItem)}
        title="Logo Tiger-a girizildi"
        subtitle={
          selectedItem
            ? `${selectedItem.code} üçin ${currentTabMeta.ficheLabel.toLowerCase()} giriziň`
            : ""
        }
        onClose={() => setSelectedItem(null)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              {currentTabMeta.ficheLabel}
            </Text>
            <TextInput
              value={ficheNo}
              onChangeText={setFicheNo}
              placeholder="Meselem: F-2026-00412"
              placeholderTextColor="#94A3B8"
              autoFocus
              className="border border-slate-300 rounded-xl px-3.5 h-11 text-[14px] text-slate-900 bg-white"
            />
          </View>
          <View className="flex-row justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setSelectedItem(null)}
            />
            <Button
              label="Tassykla"
              loading={enterMutation.isPending}
              onPress={handleConfirmEnter}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Propose price modal */}
      <ModalSheet
        visible={priceModalOpen}
        title="Täze baha teklip et"
        subtitle="Kommersiýa direktory tassyklandan soň bahalar nobatyna düşer"
        onClose={() => setPriceModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Haryt kody (SKU)
            </Text>
            <TextInput
              value={priceItemCode}
              onChangeText={setPriceItemCode}
              placeholder="Meselem: S1"
              placeholderTextColor="#94A3B8"
              className="border border-slate-300 rounded-xl px-3.5 h-11 text-[14px] text-slate-900 bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Täze baha (TMT)
            </Text>
            <TextInput
              value={priceNewValue}
              onChangeText={setPriceNewValue}
              placeholder="9000"
              keyboardType="numeric"
              placeholderTextColor="#94A3B8"
              className="border border-slate-300 rounded-xl px-3.5 h-11 text-[14px] text-slate-900 bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Bellik (hökmany däl)
            </Text>
            <TextInput
              value={priceNote}
              onChangeText={setPriceNote}
              placeholder="Sebäbi ýa-da düşündiriş..."
              placeholderTextColor="#94A3B8"
              className="border border-slate-300 rounded-xl px-3.5 h-11 text-[14px] text-slate-900 bg-white"
            />
          </View>
          <View className="flex-row justify-end gap-2 mt-1">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setPriceModalOpen(false)}
            />
            <Button
              label="Teklip iber"
              loading={proposePriceMutation.isPending}
              onPress={handleProposePrice}
            />
          </View>
        </View>
      </ModalSheet>
    </AppShell>
  );
}
