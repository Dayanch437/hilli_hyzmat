import React, { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import {
  Award,
  ClipboardCheck,
  Package,
  Plus,
  Search,
  ShoppingCart,
  TrendingUp,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useBonusesQuery,
  useCreateSellerSaleMutation,
  useInventoryQuery,
  useSellerDashboardQuery,
  useSellerSalesQuery,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

// ============================================================================
// 1. Satuwlar & Zakazlar (/seller/sales)
// ============================================================================
export function SellerSalesView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data: dashboard } = useSellerDashboardQuery();
  const { data: sales, isLoading } = useSellerSalesQuery();
  const { data: inventory } = useInventoryQuery();
  const createSaleMutation = useCreateSellerSaleMutation();

  const [tab, setTab] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("+993 65 ");
  const [selectedItemId, setSelectedItemId] = useState("inv-1");
  const [paymentMethod, setPaymentMethod] = useState<
    "cash" | "card_terminal" | "card_online" | "installment"
  >("cash");

  const list = sales?.items || [];
  const filtered =
    tab === "all" ? list : list.filter((o) => o.bucket === tab);

  const handleCreateSale = async () => {
    if (customerPhone.trim().length < 8) {
      showToast("Müşderiniň telefon belgisini dogry giriziň", "error");
      return;
    }
    const item = (inventory || []).find((i) => i.id === selectedItemId) || inventory?.[0];
    if (!item) return;

    try {
      await createSaleMutation.mutateAsync({
        customer_name: customerName.trim() || "Müşderi",
        phone: customerPhone.trim(),
        item_id: item.id,
        quantity: 1,
        payment_method: paymentMethod,
        note: "Satuwlar sahypasyndan döredildi",
      });
      setModalOpen(false);
      setCustomerName("");
      setCustomerPhone("+993 65 ");
      showToast(`${item.name} (${formatTmt(item.priceTmt)}) kassire iberildi`, "success");
    } catch {
      showToast("Satuw döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !sales) {
    return <LoadingState label="Satuwlar ýüklenýär..." />;
  }

  const salesToday = dashboard?.sales_today ?? 14200;
  const planTmt = dashboard?.plan_tmt ?? 25000;
  const planPct = Math.min(100, Math.round((salesToday / planTmt) * 100));

  return (
    <View className="gap-5">
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Şu günki jemi satuwym"
          value={formatTmt(salesToday)}
          subtitle={`Plan: ${formatTmt(planTmt)} (${planPct}%)`}
          icon={<TrendingUp size={18} color="#64748B" />}
        />
        <KpiCard
          title="Resmileşdirilen zakazlar"
          value={`${list.length} sargyt`}
          subtitle={`${list.filter((s) => s.bucket === "confirmed").length} tölenen • ${list.filter((s) => s.bucket === "ongoing").length} kassirde`}
          icon={<ShoppingCart size={18} color="#64748B" />}
        />
      </View>

      <Card>
        <View className="flex-row items-center justify-between flex-wrap gap-3 mb-4">
          <View>
            <Text className="text-[20px] font-bold text-slate-ink">
              Satuwlar & Zakazlar
            </Text>
            <Text className="text-[13px] text-slate-muted">
              Satyjy tarapyndan kassire iberilen we tassyklanan sargytlar
            </Text>
          </View>
          <Button
            label="Täze satuw"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setModalOpen(true)}
          />
        </View>

        <StatusTabs
          activeKey={tab}
          onChange={setTab}
          tabs={[
            { key: "all", label: "Ählisi", count: list.length },
            {
              key: "ongoing",
              label: "Kassire iberildi",
              count: list.filter((s) => s.bucket === "ongoing").length,
            },
            {
              key: "confirmed",
              label: "Tassyklandy",
              count: list.filter((s) => s.bucket === "confirmed").length,
            },
          ]}
        />

        <View className="gap-3 mt-4">
          {filtered.length === 0 ? (
            <EmptyState title="Satuw tapylmady" />
          ) : (
            filtered.map((order) => (
              <View
                key={order.id}
                className="p-3.5 rounded-[10px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
              >
                <View className="flex-1 min-w-[200px]">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {order.code} • {order.productName}
                  </Text>
                  <Text className="text-[12px] text-slate-muted mt-0.5">
                    {order.customerName} • {order.customerPhone} • {order.paymentMethod} • {order.dateLabel}
                  </Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {formatTmt(order.amountTmt)}
                  </Text>
                  <Badge
                    label={order.statusLabel}
                    variant={order.statusVariant}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </Card>

      <ModalSheet
        visible={modalOpen}
        title="Täze satuw (Zakaz)"
        subtitle="Müşderiniň saýlan mebelini kassire ugradyň"
        onClose={() => setModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Müşderiniň ady
            </Text>
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Mysal: Aman B."
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Telefon belgisi
            </Text>
            <TextInput
              value={customerPhone}
              onChangeText={setCustomerPhone}
              placeholder="+993 65 12-34-56"
              keyboardType="phone-pad"
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
              Saýlan mebeli
            </Text>
            <View className="gap-1.5">
              {(inventory || []).slice(0, 5).map((item) => {
                const active = item.id === selectedItemId;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSelectedItemId(item.id)}
                    className={`px-3 py-2.5 rounded-[8px] border flex-row items-center justify-between ${
                      active
                        ? "bg-brand-light border-brand"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[13px] ${
                        active ? "font-semibold text-brand" : "text-slate-ink"
                      }`}
                    >
                      {item.name}
                    </Text>
                    <Text className="text-[13px] font-bold text-slate-ink">
                      {formatTmt(item.priceTmt)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
              Töleg görnüşi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {[
                { key: "cash" as const, label: "Nagt" },
                { key: "card_terminal" as const, label: "Karta terminal" },
                { key: "card_online" as const, label: "Karta (Onlaýn)" },
              ].map((m) => (
                <Pressable
                  key={m.key}
                  onPress={() => setPaymentMethod(m.key)}
                  className={`px-3 py-2 rounded-[8px] border ${
                    paymentMethod === m.key
                      ? "bg-brand border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      paymentMethod === m.key ? "text-white" : "text-slate-ink"
                    }`}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Button
            label="Kassire iber"
            loading={createSaleMutation.isPending}
            onPress={handleCreateSale}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}

// ============================================================================
// 4. Sklad & Bahalar (/seller/inventory)
// ============================================================================
export function SellerInventoryView() {
  const { data: inventory, isLoading } = useInventoryQuery();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Ählisi");

  if (isLoading && !inventory) {
    return <LoadingState label="Sklad galyndylary ýüklenýär..." />;
  }

  const items = inventory || [];
  const categories = ["Ählisi", ...Array.from(new Set(items.map((i) => i.category)))];

  const filtered = items.filter((item) => {
    const matchCategory = category === "Ählisi" || item.category === category;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.color.toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">
            Sklad & Bahalar
          </Text>
          <Text className="text-[13px] text-slate-muted">
            Logo Tiger bilen sinhronizirlenen ammar galyndylary we häzirki bahalar
          </Text>
        </View>
        <Badge label={`${items.length} görnüş`} variant="info" />
      </View>

      <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 bg-slate-canvas mb-3">
        <Search size={16} color="#94A3B8" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Mebel ady, SKU ýa-da reňki boýunça gözleg..."
          placeholderTextColor="#94A3B8"
          className="flex-1 ml-2 text-[14px] text-slate-ink outline-none"
        />
      </View>

      <View className="flex-row flex-wrap gap-2 mb-4">
        {categories.map((cat) => {
          const active = cat === category;
          return (
            <Pressable
              key={cat}
              onPress={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-[8px] border ${
                active
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <Text
                className={`text-[12px] font-semibold ${
                  active ? "text-white" : "text-slate-ink"
                }`}
              >
                {cat}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-2.5">
        {filtered.length === 0 ? (
          <EmptyState title="Mebel tapylmady" />
        ) : (
          filtered.map((item) => (
            <View
              key={item.id}
              className="p-3.5 rounded-[10px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
            >
              <View className="flex-row items-center gap-3 flex-1 min-w-[200px]">
                <View className="w-10 h-10 rounded-[10px] bg-slate-canvas border border-slate-border items-center justify-center">
                  <Package size={18} color="#475569" />
                </View>
                <View className="flex-1">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {item.name}
                  </Text>
                  <Text className="text-[12px] text-slate-muted">
                    {item.sku} • {item.category} • {item.color}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-3">
                <Badge
                  label={`${item.stock} sany ${item.lowStock ? "(Az galdy)" : "bar"}`}
                  variant={item.lowStock ? "warning" : "success"}
                />
                <Text className="text-[15px] font-bold text-slate-ink min-w-[92px] text-right">
                  {formatTmt(item.priceTmt)}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </Card>
  );
}

// ============================================================================
// 5. Meniň bonuslarym (/seller/bonuses)
// ============================================================================
export function SellerBonusesView() {
  const user = useAuthStore((s) => s.user);
  const { data: dashboard } = useSellerDashboardQuery();
  const { data: bonuses, isLoading } = useBonusesQuery();

  if (isLoading && !bonuses) {
    return <LoadingState label="Bonus maglumatlary ýüklenýär..." />;
  }

  const sellerName = user?.name || "Merdan K.";
  const myBonuses = (bonuses || []).filter((b) => b.employeeName === sellerName);
  const displayList = myBonuses.length > 0 ? myBonuses : bonuses || [];
  const bonusEarned = dashboard?.bonus_earned ?? 1200;
  const bonusToday = dashboard?.bonus_today_tmt ?? 350;
  const salesToday = dashboard?.sales_today ?? 14200;
  const planTmt = dashboard?.plan_tmt ?? 25000;
  const planPct = Math.min(100, Math.round((salesToday / planTmt) * 100));

  return (
    <View className="gap-5">
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Gazanylan bonus (Şu aý)"
          value={formatTmt(bonusEarned)}
          subtitle={`+${formatTmt(bonusToday)} şu günki söwdadan`}
          icon={<Award size={18} color="#64748B" />}
        />
        <KpiCard
          title="Gündelik satuw meýilnamasy"
          value={`${planPct}%`}
          subtitle={`${formatTmt(salesToday)} / ${formatTmt(planTmt)}`}
          icon={<ClipboardCheck size={18} color="#64748B" />}
        />
      </View>

      <Card>
        <Text className="text-[20px] font-bold text-slate-ink mb-1">
          Meniň bonus taryhym
        </Text>
        <Text className="text-[13px] text-slate-muted mb-4">
          Satuw we meýilnama boýunça hasaplanan bonus tölegleri
        </Text>

        <View className="gap-3">
          {displayList.length === 0 ? (
            <EmptyState title="Bonus ýazgysy ýok" />
          ) : (
            displayList.map((b) => (
              <View
                key={b.id}
                className="p-3.5 rounded-[10px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
              >
                <View className="flex-1 min-w-[200px]">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {b.reason}
                  </Text>
                  <Text className="text-[12px] text-slate-muted mt-0.5">
                    {b.employeeName} • {b.date}
                  </Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <Text className="text-[15px] font-bold text-status-success">
                    +{formatTmt(b.amountTmt)}
                  </Text>
                  <Badge
                    label={b.status}
                    variant={b.status === "Tölenen" ? "success" : "warning"}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </Card>
    </View>
  );
}

// ============================================================================
// 6. Sazlamalar (/seller/settings)
// ============================================================================
export function SellerSettingsView() {
  const user = useAuthStore((s) => s.user);
  const showToast = useUiStore((s) => s.showToast);

  const [whatsappNotif, setWhatsappNotif] = useState(true);
  const [lowStockAlert, setLowStockAlert] = useState(true);
  const [autoSyncPrices, setAutoSyncPrices] = useState(true);

  return (
    <View className="gap-5">
      <Card>
        <Text className="text-[20px] font-bold text-slate-ink mb-4">
          Satyjy profili we iş smenasy
        </Text>
        <View className="flex-row items-center gap-4 flex-wrap">
          <Avatar name={user?.name || "Merdan K."} size="lg" accent />
          <View className="flex-1 min-w-[200px]">
            <Text className="text-[18px] font-bold text-slate-ink">
              {user?.name || "Merdan K."} (Satyjy)
            </Text>
            <Text className="text-[13px] text-slate-muted mt-0.5">
              {user?.phone || "+993 65 12-34-56"} • ID: {user?.id || "emp-satyjy-01"}
            </Text>
            <View className="mt-2">
              <Badge
                label={user?.statusText || "Işde (08:55-den bäri)"}
                variant="success"
                dot
              />
            </View>
          </View>
        </View>
      </Card>

      <Card>
        <Text className="text-[18px] font-bold text-slate-ink mb-1">
          Habarnama we ulgam sazlamalary
        </Text>
        <Text className="text-[13px] text-slate-muted mb-4">
          Satyjy paneliniň gündelik iş sazlamalary
        </Text>

        <View className="gap-3">
          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[14px] font-semibold text-slate-ink">
                WhatsApp görkezme habarnamalary
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Başlykdan täze görkezme gelende WhatsApp duýduryşy almak
              </Text>
            </View>
            <Switch
              value={whatsappNotif}
              onValueChange={setWhatsappNotif}
              trackColor={{ false: "#CBD5E1", true: "#10B981" }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[14px] font-semibold text-slate-ink">
                Sklad az galdy duýduryşy
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Mebel sany 2-den az galanda reňkli duýduryş görkezmek
              </Text>
            </View>
            <Switch
              value={lowStockAlert}
              onValueChange={setLowStockAlert}
              trackColor={{ false: "#CBD5E1", true: "#10B981" }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[14px] font-semibold text-slate-ink">
                Logo Tiger baha sinhronizasiýasy
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Sklad we bahalary awtomatiki täzeläp durmak
              </Text>
            </View>
            <Switch
              value={autoSyncPrices}
              onValueChange={setAutoSyncPrices}
              trackColor={{ false: "#CBD5E1", true: "#10B981" }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View className="pt-2">
            <Button
              label="Sazlamalary ýatda sakla"
              onPress={() =>
                showToast("Satyjy sazlamalary üstünlikli ýatda saklandy", "success")
              }
            />
          </View>
        </View>
      </Card>
    </View>
  );
}
