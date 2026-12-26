import React, { useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  Box,
  ChevronRight,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Search,
  Tag,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  useInventoryDetailQuery,
  useInventoryQuery,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { printDocument, openWhatsApp } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

type CategoryTabKey =
  | "all"
  | "Ýumşak mebel"
  | "Ýatylýan mebel"
  | "Aşhana mebeli"
  | "Şkaflar";
type StatusFilterKey = "in_stock" | "low_stock" | "on_sale";

const CATEGORY_TABS: { key: CategoryTabKey; label: string }[] = [
  { key: "all", label: "Ähli mebeller" },
  { key: "Ýumşak mebel", label: "Ýumşak mebeller" },
  { key: "Ýatylýan mebel", label: "Ýatylýan mebeller" },
  { key: "Aşhana mebeli", label: "Aşhana mebelleri" },
  { key: "Şkaflar", label: "Şkaflar" },
];

export function SellerInventoryView() {
  const showToast = useUiStore((s) => s.showToast);

  const [categoryTab, setCategoryTab] = useState<CategoryTabKey>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterKey | null>(null);
  const [selectedCode, setSelectedCode] = useState<string>("M-1024");

  const { data: items, isLoading, refetch } = useInventoryQuery({
    category: categoryTab === "all" ? "" : categoryTab,
    search: searchQuery,
    status: statusFilter || "",
  });

  const { data: detailData } = useInventoryDetailQuery(selectedCode);

  // The KPI row counts the whole stock, not the filtered list.
  const { data: stockAll = [] } = useInventoryQuery();
  const list = items || [];
  const selectedItem =
    detailData ||
    list.find((i) => (i.code || i.id) === selectedCode) ||
    list[0];

  const handleOrderSelected = () => {
    if (!selectedItem) return;
    router.push(`/seller/sales?itemId=${encodeURIComponent(selectedItem.id)}` as never);
  };

  const handlePrintPriceTag = () => { if (!selectedItem) return; printDocument(selectedItem.name, [{ facts: [["Kod", selectedItem.code || selectedItem.sku], ["Bahasy", formatTmt(selectedItem.promoPriceTmt || selectedItem.priceTmt)], ["Reňki", selectedItem.color], ["Ölçegi", selectedItem.dimensions], ["Material", selectedItem.material]] }]); };

  const handleShareWhatsApp = () => { if (!selectedItem) return; openWhatsApp(`${selectedItem.name}\nKod: ${selectedItem.code || selectedItem.sku}\nBahasy: ${formatTmt(selectedItem.promoPriceTmt || selectedItem.priceTmt)}`); };

  if (!items && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !items) {
    return <LoadingState label="Sklad we bahalar ýüklenýär..." />;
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
            Sklad & Bahalar
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Sklad we Bahalar (Haryt galyndylary & Bahalar)
        </Text>
        <Text className="text-[14px] text-slate-muted mt-0.5">
          Salondaky we esasy skladaky mebel galyndylary, baha sanawlary, aksiýalar we haryt jikme-jikleri.
        </Text>
      </View>

      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Jemi haryt görnüşi"
            value={`${stockAll.length} görnüş`}
            subtitle="Skladlarda bar bolan mebeller"
            icon={<Box size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Jemi bar bolan haryt"
            value={`${stockAll.reduce((n, i) => n + i.stock, 0)} sany`}
            subtitle="Salonda we esasy skladda"
            icon={<Package size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Azalan harytlar"
            value={`${stockAll.filter((i) => i.stock < 2).length} mebel`}
            subtitle="Galyndysy < 2 sany • Sargyt edilmeli"
            icon={<AlertTriangle size={18} color="#F59E0B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Aksiýadaky mebeller"
            value={`${stockAll.filter((i) => i.onSale).length} haryt`}
            subtitle="Arzanladyş we täze bahalar"
            icon={<Tag size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[1.6]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Sklad galyndylary we Baha sanawy
          </Text>

          <View className="flex-row flex-wrap gap-4 border-b border-slate-border mb-4">
            {CATEGORY_TABS.map((tab) => {
              const active = categoryTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setCategoryTab(tab.key)}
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
            <View className="flex-1 min-w-[200px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Mebel ady, kod ýa-da kategoriýa boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>
            {(
              [
                { key: "in_stock", label: "Skladda bar" },
                { key: "low_stock", label: "Az galdy" },
                { key: "on_sale", label: "Aksiýadakylar" },
              ] as { key: StatusFilterKey; label: string }[]
            ).map((pill) => {
              const active = statusFilter === pill.key;
              return (
                <Pressable
                  key={pill.key}
                  onPress={() =>
                    setStatusFilter((prev) =>
                      prev === pill.key ? null : pill.key
                    )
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
                    {pill.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[700px] flex-1">
              <View className="crm-row flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-t-[8px] border-b border-slate-border">
                <Text className="w-[62px] text-[12px] font-semibold text-slate-600">
                  Kod
                </Text>
                <Text className="w-[155px] text-[12px] font-semibold text-slate-600 pr-2">
                  Mebel ady
                </Text>
                <Text className="w-[96px] text-[12px] font-semibold text-slate-600 pr-2">
                  Kategoriýa
                </Text>
                <Text className="w-[66px] text-[12px] font-semibold text-slate-600">
                  Salon
                </Text>
                <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                  Esasy Sklad
                </Text>
                <Text className="w-[58px] text-[12px] font-semibold text-slate-600">
                  Jemi
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Bahasy
                </Text>
                <Text className="flex-1 min-w-[94px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {list.length === 0 ? (
                <EmptyState
                  title="Mebel tapylmady"
                  description="Gözleg ýa-da süzgüç boýunça haryt tapylmady."
                />
              ) : (
                list.map((item) => {
                  const itemCode = item.code || item.sku;
                  const isSelected =
                    (selectedItem?.code || selectedItem?.sku) === itemCode;
                  const isLow = Boolean(item.lowStock || item.stock < 2);

                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setSelectedCode(itemCode)}
                      className={`crm-row flex-row items-center px-3 py-3 border-b ${
                        isSelected
                          ? "bg-brand-light/60 border-brand/40"
                          : "bg-white border-slate-100 active:bg-slate-50"
                      }`}
                    >
                      <Text className="w-[62px] text-[12px] font-bold text-slate-ink">
                        {itemCode}
                      </Text>
                      <Text
                        className="w-[155px] text-[14px] font-medium text-slate-ink pr-2"
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>
                      <Text
                        className="w-[96px] text-[12px] text-slate-600 pr-2"
                        numberOfLines={2}
                      >
                        {item.category}
                      </Text>
                      <Text className="w-[66px] text-[12px] text-slate-ink">
                        {item.showroomStock ?? 1} sany
                      </Text>
                      <Text className="w-[88px] text-[12px] text-slate-600 pr-1">
                        {item.warehouseStock ?? Math.max(0, item.stock - 1)} sany
                        {item.warehouseLabel ? `\n(${item.warehouseLabel})` : ""}
                      </Text>
                      <Text className="w-[58px] text-[12px] font-semibold text-slate-ink">
                        {item.stock} sany
                      </Text>
                      <Text className="w-[82px] text-[12px] font-bold text-slate-ink">
                        {formatTmt(item.priceTmt)}
                      </Text>
                      <View className="flex-1 min-w-[94px]">
                        <Badge
                          label={isLow ? "Az galdy" : "Skladda bar"}
                          variant={isLow ? "warning" : "success"}
                        />
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        <Card className="w-full lg:flex-1">
          <Text className="text-[16px] font-bold text-slate-ink mb-4">
            Saýlanan mebel jikme-jikleri & Surat
          </Text>

          {!selectedItem ? (
            <EmptyState title="Mebel saýlaň" />
          ) : (
            <View className="gap-4">
              <View className="flex-row items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <View className="flex-1">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    Saýlanan mebel maglumaty
                  </Text>
                  <Text className="text-[12px] text-slate-muted mt-1 leading-4">
                    Kod: {selectedItem.code || selectedItem.sku} —{" "}
                    {selectedItem.name}
                  </Text>
                </View>
                <View className="items-center w-[108px]">
                  <Image
                    source={require("../../../assets/images/login-hero.jpg")}
                    style={{ width: 108, height: 70, borderRadius: 8 }}
                    resizeMode="cover"
                    accessibilityLabel={selectedItem.name}
                  />
                  <Text
                    className="text-[10px] text-slate-muted text-center mt-1"
                    numberOfLines={2}
                  >
                    {selectedItem.name}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5">
                <View className="flex-row justify-between gap-3">
                  <Text className="text-[12px] text-slate-muted">
                    Kategoriýa:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.categoryDetail || selectedItem.category}
                  </Text>
                </View>

                <View className="flex-row justify-between gap-3">
                  <Text className="text-[12px] text-slate-muted">Bahasy:</Text>
                  <Text className="text-[12px] font-bold text-slate-ink text-right flex-1">
                    {formatTmt(selectedItem.priceTmt)}
                    {selectedItem.promoPriceTmt ? (
                      <Text className="text-brand font-bold">
                        {" "}
                        (Aksiýada: {formatTmt(selectedItem.promoPriceTmt)})
                      </Text>
                    ) : null}
                  </Text>
                </View>

                <View className="flex-row justify-between gap-3">
                  <Text className="text-[12px] text-slate-muted">
                    Garaşaryna / Kredit:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.installmentPlan || "-"}
                  </Text>
                </View>

                <View className="flex-row justify-between gap-3">
                  <Text className="text-[12px] text-slate-muted">Ölçegi:</Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.dimensions || "-"}
                  </Text>
                </View>

                <View className="flex-row justify-between gap-3">
                  <Text className="text-[12px] text-slate-muted">Material:</Text>
                  <Text className="text-[12px] font-semibold text-slate-ink text-right flex-1">
                    {selectedItem.material || "-"}
                  </Text>
                </View>
              </View>

              <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 gap-1.5">
                <Text className="text-[12px] font-semibold text-slate-muted mb-0.5">
                  Galyndylar (Anyk):
                </Text>
                <View className="flex-row justify-between">
                  <Text className="text-[12px] text-slate-ink">
                    • Sergi zaly (Salon):
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {selectedItem.showroomStock ?? 1} sany
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-[12px] text-slate-ink">
                    • Esasy Sklad-1:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {selectedItem.warehouseLabel === "Sklad-2"
                      ? 0
                      : selectedItem.warehouseStock ?? 0}{" "}
                    sany
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-[12px] text-slate-ink">
                    • Sklad-2:
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    {selectedItem.warehouse2Stock ?? 0} sany
                  </Text>
                </View>
                <View className="flex-row justify-between pt-1 border-t border-slate-200 mt-1">
                  <Text className="text-[12px] font-bold text-slate-ink">
                    • Jemi elýeterli:
                  </Text>
                  <Text className="text-[12px] font-bold text-slate-ink">
                    {selectedItem.stock} sany
                  </Text>
                </View>
              </View>

              <View className="gap-2.5">
                <Button
                  label="Söwda ýazmak / Zakaz etmek"
                  variant="primary"
                  icon={<Plus size={16} color="#FFFFFF" />}
                  onPress={handleOrderSelected}
                  fullWidth
                />

                <Button requires="seller.inventory:export"
                  label="Baha tagtasyny (Prais) çap et"
                  variant="secondary"
                  icon={<Printer size={15} color="#1E293B" />}
                  onPress={handlePrintPriceTag}
                  fullWidth
                />

                <Pressable
                  onPress={handleShareWhatsApp}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 min-h-[44px] lg:min-h-[36px] px-4 py-2.5 rounded-[10px] bg-[#ECFDF5] border border-[#86EFAC] active:bg-[#DCFCE7]"
                >
                  <MessageCircle size={16} color="#16A34A" />
                  <Text className="text-[14px] font-semibold text-[#15803D]">
                    Müşderä maglumat ugrat
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </Card>
      </View>
    </View>
  );
}
