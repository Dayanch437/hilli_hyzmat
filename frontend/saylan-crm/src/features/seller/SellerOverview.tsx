import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  MessageSquare,
  Plus,
  Search,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  useCreateSellerQuickLeadMutation,
  useInventoryQuery,
  useSellerDashboardQuery,
  useSellerDirectivesQuery,
  useSellerTasksQuery,
  useUpdateSellerDirectiveMutation,
  useUpdateSellerTaskMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { apiErrorText } from "@/lib/fileActions";
import { ChecklistItem } from "@/types/crm";

type SaleMode = "visit" | "sale" | "inquiry";

const SALE_STATUS_OPTIONS: { mode: SaleMode; label: string }[] = [
  { mode: "sale", label: "Satyn aldy" },
  { mode: "inquiry", label: "Baha sorady (Almady)" },
  { mode: "visit", label: "Dükana geldi" },
];

export function SellerOverview() {
  const user = useAuthStore((s) => s.user);
  const showToast = useUiStore((s) => s.showToast);

  const { data: dashboard, isLoading: dashboardLoading, refetch } = useSellerDashboardQuery();
  const { data: sellerDirectives } = useSellerDirectivesQuery();
  const { data: tasksData } = useSellerTasksQuery();
  const { data: inventory } = useInventoryQuery();

  const quickLeadMutation = useCreateSellerQuickLeadMutation();
  const updateTaskMutation = useUpdateSellerTaskMutation();
  const updateDirectiveMutation = useUpdateSellerDirectiveMutation();

  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [stockSearch, setStockSearch] = useState("");
  const [saleMode, setSaleMode] = useState<SaleMode>("sale");
  const [selectedProductId, setSelectedProductId] = useState("inv-1");
  const [customerPhone, setCustomerPhone] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  useEffect(() => {
    if (tasksData) {
      setChecklist(tasksData);
    }
  }, [tasksData]);

  const sellerDirectiveList = sellerDirectives?.items || [];
  const primaryDirective =
    sellerDirectiveList.find((d) => d.status !== "Tamamlandy" && d.urgent) ||
    sellerDirectiveList.find((d) => d.status !== "Tamamlandy") ||
    sellerDirectiveList[0];

  const completedTasks = checklist.filter((c) => c.completed).length;
  const totalTasks = checklist.length || 6;
  const completionPct = Math.round((completedTasks / totalTasks) * 100);

  const toggleChecklist = (id: string) => {
    const current = checklist.find((item) => item.id === id);
    const nextCompleted = !current?.completed;
    const previous = checklist;
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: nextCompleted,
              completedAt: nextCompleted ? "Häzir tamam" : undefined,
            }
          : item
      )
    );
    updateTaskMutation.mutate(
      { id, payload: { completed: nextCompleted } },
      {
        onError: (err) => {
          setChecklist(previous);
          showToast(apiErrorText(err, "Bellik ýatda saklanmady"), "error");
        },
      }
    );
  };

  const handleDirectiveStatus = async (
    nextStatus: "Ýerine ýetirilýär" | "Tamamlandy"
  ) => {
    if (!primaryDirective) return;
    try {
      await updateDirectiveMutation.mutateAsync({
        id: primaryDirective.id,
        status: nextStatus,
      });
      if (nextStatus === "Tamamlandy") {
        showToast("Görkezme tamamlandy hökmünde bellendi!", "success");
      } else {
        showToast("Başlyga başlandygyňyz habar berildi", "info");
      }
    } catch {
      showToast("Statusy täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const selectedProduct =
    (inventory || []).find((i) => i.id === selectedProductId) || inventory?.[0];

  const selectedStatusLabel =
    SALE_STATUS_OPTIONS.find((o) => o.mode === saleMode)?.label || "Satyn aldy";

  const filteredInventory = (inventory || []).filter((item) => {
    const q = stockSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const handleRegisterCustomer = async () => {
    const phone = customerPhone.trim();
    if (phone.length < 6) {
      showToast("Müşderiniň telefon belgisini dogry giriziň", "error");
      return;
    }

    const formattedPhone = phone.startsWith("+993") ? phone : `+993 ${phone}`;

    try {
      await quickLeadMutation.mutateAsync({
        mode: saleMode,
        status_label: selectedStatusLabel,
        item_id: selectedProduct?.id || "inv-1",
        phone: formattedPhone,
        customer_name: "Müşderi",
      });
      if (saleMode === "sale" && selectedProduct) {
        showToast(
          `${selectedProduct.name} (${formatTmt(selectedProduct.priceTmt)}) kassire iberildi`,
          "success"
        );
      } else {
        showToast(
          saleMode === "inquiry"
            ? "Baha soran müşderi hasaba alyndy"
            : "Müşderi gelşi hasaba alyndy",
          "success"
        );
      }
      setCustomerPhone("");
    } catch {
      showToast("Maglumat ýazmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!dashboard && !dashboardLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (dashboardLoading || !dashboard) {
    return <LoadingState label="Satyjy paneli ýüklenýär..." />;
  }

  const salesToday = dashboard.sales_today;
  const soldCount = dashboard.sold_count;
  const planTmt = dashboard.plan_tmt ?? 0;
  const customersServed = dashboard.customers_served;
  const boughtCount = dashboard.bought_count ?? 0;
  const inquiryCount = dashboard.inquiry_count ?? 0;
  const bonusEarned = dashboard.bonus_earned;
  const bonusToday = dashboard.bonus_today_tmt ?? 0;

  return (
    <View className="gap-3 lg:gap-4">
      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Meniň şu günki satuwym"
            value={formatTmt(salesToday)}
            subtitle={`${soldCount} mebel satyldy • Plan: ${formatTmt(planTmt)}`}
            icon={<TrendingUp size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Müşderi hasabaty"
            value={`${customersServed} müşderi`}
            subtitle={`${boughtCount} satyn aldy • ${inquiryCount} baha sorady`}
            icon={<Users size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Gündelik tabşyryklar"
            value={`${completedTasks} / ${totalTasks} tamam`}
            subtitle={`${completionPct}% ýerine ýetirildi`}
            icon={<CheckCircle2 size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Gazanylan bonus (Şu aý)"
            value={formatTmt(bonusEarned)}
            subtitle={`+${formatTmt(bonusToday)} şu günki söwdadan`}
            icon={<Award size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4">
        <Card
          padded={false}
          className="flex-1 overflow-hidden border-t-[3px] border-t-brand"
        >
          <View className="crm-row bg-brand-light/70 px-5 py-3.5 border-b border-brand-soft flex-row items-center justify-between flex-wrap gap-2">
            <Text className="text-[16px] font-bold text-brand">
              Başlygyň täze görkezmesi
            </Text>
            <View className="flex-row items-center gap-1.5 bg-white border border-brand-soft px-2.5 py-1 rounded-[8px]">
              <AlertTriangle size={13} color="#EF4444" />
              <Text className="text-[12px] font-semibold text-brand">
                Gyssagly • Möhleti: {primaryDirective?.deadline || "-"}
              </Text>
            </View>
          </View>

          <View className="p-5 gap-4">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-3">
                <Avatar name="Döwran S." accent />
                <View>
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {primaryDirective?.author || "Başlyk"}
                  </Text>
                  <Text className="text-[12px] text-slate-muted">
                    {primaryDirective?.createdAt || "Görkezme ýok"}
                  </Text>
                </View>
              </View>
              {primaryDirective ? (
                <Badge
                  label={primaryDirective.status}
                  variant={
                    primaryDirective.status === "Tamamlandy"
                      ? "success"
                      : primaryDirective.status === "Ýerine ýetirilýär"
                      ? "warning"
                      : "danger"
                  }
                />
              ) : null}
            </View>

            <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-4">
              <Text className="text-[14px] text-slate-ink leading-5">
                &ldquo;
                {primaryDirective?.text ||
                  "Sagat 14:00-a çenli sklad galyndylaryny barlap, Logo Tiger swerka ediň we satyjy hasabatyny tamamlaň."}
                &rdquo;
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[155px]">
                <Button requires="seller.directives:edit"
                  label="Gördüm / Başladym"
                  variant="secondary"
                  icon={<MessageSquare size={15} color="#1E293B" />}
                  loading={updateDirectiveMutation.isPending}
                  onPress={() => handleDirectiveStatus("Ýerine ýetirilýär")}
                  fullWidth
                />
              </View>
              <View className="flex-1 min-w-[155px]">
                <Button requires="seller.directives:edit"
                  label="Ýerine ýetirdim (Check)"
                  variant="primary"
                  icon={<CheckCircle2 size={16} color="#FFFFFF" />}
                  loading={updateDirectiveMutation.isPending}
                  onPress={() => handleDirectiveStatus("Tamamlandy")}
                  fullWidth
                />
              </View>
            </View>

            <Text className="text-[12px] text-center text-slate-muted">
              <Text className="font-semibold text-status-success">Täze! </Text>
              WhatsApp-a hem iberildi
            </Text>
          </View>
        </Card>

        <Card className="flex-1">
          <Text className="text-[16px] font-semibold text-slate-ink">
            Gündelik iş porýadogy (Check-list)
          </Text>
          <Text className="text-[14px] text-slate-muted mt-0.5 mb-4">
            Şu günki ýerine ýetirilmeli işler
          </Text>

          <View className="gap-1">
            {checklist.map((item) => (
              <ActionPressable requires="seller.checklist:edit" whenDenied="disable"
                key={item.id}
                onPress={() => toggleChecklist(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.completed }}
                className="crm-row flex-row items-center justify-between py-2.5 px-2 rounded-[8px] border-b border-slate-100 active:bg-slate-50 gap-3"
              >
                <View className="flex-row items-center gap-3 flex-1">
                  <View
                    className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                      item.completed
                        ? "bg-status-success border-status-success"
                        : "bg-white border-slate-300"
                    }`}
                  >
                    {item.completed ? <Check size={13} color="#FFFFFF" /> : null}
                  </View>
                  <Text
                    className={`text-[14px] flex-1 ${
                      item.completed
                        ? "text-slate-muted line-through"
                        : "text-slate-ink font-medium"
                    }`}
                  >
                    {item.title}
                  </Text>
                </View>
                <Text className="text-[11px] text-slate-muted">
                  {item.completedAt || item.note || ""}
                </Text>
              </ActionPressable>
            ))}
          </View>
        </Card>
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4">
        <Card className="flex-1">
          <Text className="text-[16px] font-semibold text-slate-ink">
            Müşderi hasaba almak & Täze satuw
          </Text>
          <Text className="text-[14px] text-slate-muted mt-0.5 mb-4">
            Dükana gelen müşderini bellige al
          </Text>

          <View className="flex-row flex-wrap gap-2 mb-4">
            <Pressable
              onPress={() => setSaleMode("visit")}
              accessibilityRole="button"
              className={`flex-1 min-w-[120px] flex-row items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border ${
                saleMode === "visit"
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <UserPlus
                size={14}
                color={saleMode === "visit" ? "#FFFFFF" : "#1E293B"}
              />
              <Text
                className={`text-[12px] font-semibold ${
                  saleMode === "visit" ? "text-white" : "text-slate-ink"
                }`}
              >
                Müşderi geldi
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSaleMode("sale")}
              accessibilityRole="button"
              className={`flex-1 min-w-[135px] flex-row items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border ${
                saleMode === "sale"
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <Plus
                size={14}
                color={saleMode === "sale" ? "#FFFFFF" : "#1E293B"}
              />
              <Text
                className={`text-[12px] font-semibold ${
                  saleMode === "sale" ? "text-white" : "text-slate-ink"
                }`}
              >
                Söwda ýaz (Zakaz)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSaleMode("inquiry")}
              accessibilityRole="button"
              className={`flex-1 min-w-[140px] flex-row items-center justify-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border ${
                saleMode === "inquiry"
                  ? "bg-brand border-brand"
                  : "bg-brand-light border-brand-soft active:bg-brand-soft"
              }`}
            >
              <Text
                className={`text-[12px] font-semibold ${
                  saleMode === "inquiry" ? "text-white" : "text-brand"
                }`}
              >
                + Baha sorady (Almady)
              </Text>
            </Pressable>
          </View>

          <View className="flex-col sm:flex-row gap-3 mb-4">
            <View className="flex-1">
              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Saýlan mebeli
              </Text>
              <Pressable
                onPress={() => {
                  setProductDropdownOpen((v) => !v);
                  setStatusDropdownOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 bg-white active:bg-slate-50"
              >
                <Text
                  className="text-[14px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {selectedProduct
                    ? `${selectedProduct.name} (${formatTmt(selectedProduct.priceTmt)})`
                    : "Mebel saýlaň"}
                </Text>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>

              {productDropdownOpen ? (
                <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {(inventory || []).map((item) => {
                    const active = item.id === selectedProduct?.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setSelectedProductId(item.id);
                          setProductDropdownOpen(false);
                        }}
                        className={`crm-row px-3.5 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                          active ? "bg-brand-light" : "active:bg-slate-50"
                        }`}
                      >
                        <Text
                          className={`text-[12px] flex-1 pr-2 ${
                            active
                              ? "font-semibold text-brand"
                              : "font-medium text-slate-ink"
                          }`}
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                        <Text className="text-[12px] font-semibold text-slate-600">
                          {formatTmt(item.priceTmt)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <View className="flex-1">
              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Söwda statusy
              </Text>
              <Pressable
                onPress={() => {
                  setStatusDropdownOpen((v) => !v);
                  setProductDropdownOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 bg-white active:bg-slate-50"
              >
                <Text
                  className="text-[14px] font-medium text-slate-ink flex-1 pr-2"
                  numberOfLines={1}
                >
                  {selectedStatusLabel}
                </Text>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>

              {statusDropdownOpen ? (
                <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {SALE_STATUS_OPTIONS.map((opt) => {
                    const active = opt.mode === saleMode;
                    return (
                      <Pressable
                        key={opt.mode}
                        onPress={() => {
                          setSaleMode(opt.mode);
                          setStatusDropdownOpen(false);
                        }}
                        className={`px-3.5 py-2.5 border-b border-slate-100 ${
                          active ? "bg-brand-light" : "active:bg-slate-50"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            active
                              ? "font-semibold text-brand"
                              : "font-medium text-slate-ink"
                          }`}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </View>

          <View className="flex-col sm:flex-row sm:items-end gap-3">
            <View className="flex-1">
              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Müşderi telefony
              </Text>
              <TextInput
                value={customerPhone}
                onChangeText={setCustomerPhone}
                placeholder="+993 6..."
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                className="border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
              />
            </View>
            <View className="flex-1">
              <Button requires="seller.dashboard:edit"
                label="+ Müşderini hasaba al"
                loading={quickLeadMutation.isPending}
                onPress={handleRegisterCustomer}
                fullWidth
              />
            </View>
          </View>
        </Card>

        <Card className="flex-1">
          <Text className="text-[16px] font-semibold text-slate-ink">
            Sklad & Bahalar (Çalt gözleg)
          </Text>

          <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas mt-3 mb-3">
            <Search size={16} color="#94A3B8" />
            <TextInput
              value={stockSearch}
              onChangeText={setStockSearch}
              placeholder="Mebel ady ýa-da kod boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
            />
          </View>

          <View className="flex-row bg-slate-canvas px-3 py-2 rounded-[8px] mb-1">
            <Text className="flex-[1.6] text-[12px] font-semibold text-slate-600">
              Mebel
            </Text>
            <Text className="flex-1 text-[12px] font-semibold text-slate-600">
              Sklad
            </Text>
            <Text className="w-[92px] text-right text-[12px] font-semibold text-slate-600">
              Baha
            </Text>
          </View>

          {filteredInventory.length === 0 ? (
            <EmptyState title="Mebel tapylmady" />
          ) : (
            (stockSearch.trim() ? filteredInventory : filteredInventory.slice(0, 4)).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  setSelectedProductId(item.id);
                  showToast(`${item.name} söwda üçin saýlandy`, "info");
                }}
                className="crm-row flex-row items-center px-3 py-2.5 border-b border-slate-100 active:bg-slate-50"
              >
                <Text
                  className="flex-[1.6] text-[14px] font-medium text-slate-ink pr-2"
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text className="flex-1 text-[12px] text-slate-600">
                  {item.stock} sany{" "}
                  {item.lowStock ? (
                    <Text className="text-status-danger font-semibold">
                      (Az galdy)
                    </Text>
                  ) : item.color === "Çal" ? (
                    "bar (Çal)"
                  ) : (
                    "bar"
                  )}
                </Text>
                <Text className="w-[92px] text-right text-[14px] font-bold text-slate-ink">
                  {formatTmt(item.priceTmt)}
                </Text>
              </Pressable>
            ))
          )}
        </Card>
      </View>
    </View>
  );
}
