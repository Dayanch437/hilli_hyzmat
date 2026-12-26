import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  MessageCircle,
  Plus,
  Search,
  ShoppingCart,
  TrendingUp,
  Truck,
  UserPlus,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateSellerDiscountRequestMutation,
  useCreateSellerQuickLeadMutation,
  useCreateSellerSaleMutation,
  useInventoryQuery,
  useSellerDiscountRequestsQuery,
  useSellerSalesQuery,
} from "@/hooks/useCrmQueries";
import { apiErrorText } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  BRANCH_OPTIONS,
  BranchCode,
  ORDER_KIND_OPTIONS,
  OrderKind,
  branchLabel,
  orderKindLabel,
} from "@/types/crm";

type SalesTab = "all" | "today" | "ongoing" | "confirmed";
type PaymentFilter = "Nagt" | "Karta" | "Garaşaryna";
type SaleMode = "visit" | "sale" | "inquiry";
type PaymentApiMethod = "cash" | "card_terminal" | "installment";

const PAYMENT_OPTIONS: { value: PaymentApiMethod; label: PaymentFilter }[] = [
  { value: "cash", label: "Nagt" },
  { value: "card_terminal", label: "Karta" },
  { value: "installment", label: "Garaşaryna" },
];

const saleSchema = z.object({
  customerName: z.string().trim().min(2, "Müşderiniň adyny giriziň"),
  phone: z.string().trim().min(8, "Telefon belgisini dogry giriziň"),
  itemId: z.string().min(1, "Mebel saýlaň"),
  quantity: z.number().int().min(1).max(20),
  paymentMethod: z.enum(["cash", "card_terminal", "installment"]),
  branchCode: z.enum(["MAG-1", "MAG-2"]),
  orderKind: z.enum(["stock", "production", "custom"]),
  deliveryAddress: z.string().optional(),
  deliveryNote: z.string().optional(),
});

type SaleFormValues = z.infer<typeof saleSchema>;

export function SellerSalesView() {
  const { itemId: preselectedItemId } = useLocalSearchParams<{ itemId?: string }>();
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useSellerSalesQuery();
  const { data: inventory } = useInventoryQuery();
  const { data: discountRequests } = useSellerDiscountRequestsQuery();
  const createDiscountMutation = useCreateSellerDiscountRequestMutation();
  const createSaleMutation = useCreateSellerSaleMutation();
  const quickLeadMutation = useCreateSellerQuickLeadMutation();

  const [selectedDiscountId, setSelectedDiscountId] = useState<string | null>(null);
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountPercent, setDiscountPercent] = useState("5");
  const [discountCustomer, setDiscountCustomer] = useState("");
  const [discountReason, setDiscountReason] = useState("");

  const [activeTab, setActiveTab] = useState<SalesTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter | null>(null);
  const [branchFilter, setBranchFilter] = useState<BranchCode | null>(null);
  const [saleMode, setSaleMode] = useState<SaleMode>("sale");
  const [openDropdown, setOpenDropdown] = useState<
    "product" | "quantity" | "payment" | null
  >(null);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<SaleFormValues>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      customerName: "",
      phone: "",
      itemId: "inv-1",
      quantity: 1,
      paymentMethod: "cash",
      branchCode: "MAG-1",
      orderKind: "stock",
      deliveryAddress: "",
      deliveryNote: "",
    },
  });

  const watchedItemId = watch("itemId");
  const watchedQuantity = watch("quantity");
  const watchedPayment = watch("paymentMethod");
  const watchedBranch = watch("branchCode");
  const watchedOrderKind = watch("orderKind");

  useEffect(() => {
    if (preselectedItemId && typeof preselectedItemId === "string") {
      setValue("itemId", preselectedItemId);
      setSaleMode("sale");
    }
  }, [preselectedItemId, setValue]);

  const items = data?.items || [];
  const summary = data?.summary || {
    today_tmt: 14200,
    today_count: 2,
    plan_tmt: 25000,
    monthly_tmt: 114200,
    monthly_count: 16,
    ongoing_count: 3,
    cashier_count: 12,
    confirmed_count: 11,
  };

  const filteredItems = useMemo(() => {
    return items.filter((row) => {
      if (activeTab === "today" && !row.isToday) return false;
      if (activeTab === "ongoing" && row.bucket !== "ongoing") return false;
      if (activeTab === "confirmed" && row.bucket !== "confirmed") return false;
      if (paymentFilter && row.paymentMethod !== paymentFilter) return false;
      if (branchFilter && row.branchCode !== branchFilter) return false;

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          row.code.toLowerCase().includes(q) ||
          row.productName.toLowerCase().includes(q) ||
          row.customerName.toLowerCase().includes(q) ||
          row.customerPhone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeTab, paymentFilter, branchFilter, searchQuery]);

  const selectedProduct =
    (inventory || []).find((i) => i.id === watchedItemId) || inventory?.[0];
  const selectedPaymentLabel =
    PAYMENT_OPTIONS.find((p) => p.value === watchedPayment)?.label || "Nagt";

  const onSubmitSale = async (values: SaleFormValues) => {
    try {
      if (saleMode === "sale") {
        const addr = values.deliveryAddress?.trim() || "";
        const extraNote = values.deliveryNote?.trim() || "";
        const res = await createSaleMutation.mutateAsync({
          customer_name: values.customerName,
          phone: values.phone,
          item_id: values.itemId,
          quantity: values.quantity,
          payment_method: values.paymentMethod,
          branch_code: values.branchCode,
          order_kind: values.orderKind,
          address: addr || undefined,
          note: extraNote || undefined,
          discount_request_id: selectedDiscountId || undefined,
        });
        setSelectedDiscountId(null);
        showToast(
          `Sargyt ${res.sale.code} hasaba alyndy we Kassire ugradyldy!`,
          "success"
        );
      } else {
        await quickLeadMutation.mutateAsync({
          mode: saleMode,
          status_label:
            saleMode === "inquiry" ? "Baha sorady (Almady)" : "Müşderi geldi",
          item_id: values.itemId,
          phone: values.phone,
          customer_name: values.customerName,
        });
        showToast(
          saleMode === "inquiry"
            ? "Baha soran müşderi hasaba alyndy"
            : "Müşderi gelşi hasaba alyndy",
          "success"
        );
      }
      reset({
        customerName: "",
        phone: "",
        itemId: values.itemId,
        quantity: 1,
        paymentMethod: "cash",
        branchCode: values.branchCode,
        orderKind: "stock",
        deliveryAddress: "",
        deliveryNote: "",
      });
    } catch (err) {
      showToast(
        apiErrorText(err, "Söwdany hasaba almakda näsazlyk ýüze çykdy"),
        "error"
      );
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Satuwlar we zakazlar ýüklenýär..." />;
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
            Satuwlar & Zakazlar
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Satuwlar we Zakazlar (Meniň söwdalarym)
        </Text>
        <Text className="text-[14px] text-slate-muted mt-0.5">
          Täze söwda/zakaz hasaba almak, sargytlaryň ýagdaýyny yzarlamak we kassire geçirmek.
        </Text>
      </View>

      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu günki satuwym"
            value={formatTmt(summary.today_tmt)}
            subtitle={`${summary.today_count} sargyt • Plan: ${formatTmt(summary.plan_tmt)}`}
            icon={<TrendingUp size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Aýlyk jemi söwda"
            value={formatTmt(summary.monthly_tmt)}
            subtitle={`${summary.monthly_count} mebel satyldy • Aýlyk plan`}
            icon={<TrendingUp size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Dowam edýän zakazlar"
            value={`${summary.ongoing_count} sargyt`}
            subtitle="Eltilýän ýa-da garaşylýan"
            icon={<Truck size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Kassire geçirilen"
            value={`${summary.cashier_count} sargyt`}
            subtitle="Tassyklanan & Logo Tiger"
            icon={<CheckCircle2 size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[1.38]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Söwdalaryň we Zakazlaryň sanawy (Arhiw)
          </Text>

          <View className="flex-row flex-wrap gap-5 border-b border-slate-border mb-4">
            {(
              [
                { key: "all", label: `Ählisi (${summary.monthly_count})` },
                { key: "today", label: `Şu gün (${summary.today_count})` },
                {
                  key: "ongoing",
                  label: `Dowam edýär (${summary.ongoing_count})`,
                },
                {
                  key: "confirmed",
                  label: `Tassyklanan (${summary.confirmed_count})`,
                },
              ] as { key: SalesTab; label: string }[]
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
                    className={`text-[14px] ${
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
                placeholder="Sargyt # ýa-da müşderi boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>
            {(["Nagt", "Karta", "Garaşaryna"] as PaymentFilter[]).map((pm) => {
              const active = paymentFilter === pm;
              return (
                <Pressable
                  key={pm}
                  onPress={() =>
                    setPaymentFilter((prev) => (prev === pm ? null : pm))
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
                    {pm}
                  </Text>
                </Pressable>
              );
            })}
            {BRANCH_OPTIONS.map((br) => {
              const active = branchFilter === br.value;
              return (
                <Pressable
                  key={br.value}
                  onPress={() =>
                    setBranchFilter((prev) =>
                      prev === br.value ? null : br.value
                    )
                  }
                  className={`px-3 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
                    active
                      ? "bg-slate-ink border-slate-ink"
                      : "bg-white border-slate-border active:bg-slate-50"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      active ? "text-white" : "text-slate-ink"
                    }`}
                  >
                    {br.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[660px] flex-1">
              <View className="crm-row flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-t-[8px] border-b border-slate-border">
                <Text className="w-[62px] text-[12px] font-semibold text-slate-600">
                  Sargyt #
                </Text>
                <Text className="w-[138px] text-[12px] font-semibold text-slate-600 pr-2">
                  Mebel / Haryt
                </Text>
                <Text className="w-[122px] text-[12px] font-semibold text-slate-600 pr-2">
                  Müşderi
                </Text>
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Baha
                </Text>
                <Text className="w-[74px] text-[12px] font-semibold text-slate-600">
                  Töleg
                </Text>
                <Text className="w-[66px] text-[12px] font-semibold text-slate-600">
                  Sene
                </Text>
                <Text className="flex-1 min-w-[116px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredItems.length === 0 ? (
                <EmptyState
                  title="Sargyt tapylmady"
                  description="Gözleg ýa-da süzgüç boýunça laýyk söwda ýok."
                />
              ) : (
                filteredItems.map((row) => (
                  <View
                    key={row.id}
                    className="crm-row flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <Text className="w-[62px] text-[14px] font-bold text-slate-ink">
                      {row.code}
                    </Text>
                    <View className="w-[138px] pr-2">
                      <Text
                        className="text-[14px] font-medium text-slate-ink"
                        numberOfLines={2}
                      >
                        {row.productName}
                      </Text>
                      {row.branchCode || row.orderKind ? (
                        <Text
                          className="text-[11px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          {[
                            row.branchCode ? branchLabel(row.branchCode) : null,
                            row.orderKind ? orderKindLabel(row.orderKind) : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </Text>
                      ) : null}
                    </View>
                    <View className="w-[122px] pr-2">
                      <Text
                        className="text-[14px] font-semibold text-slate-ink"
                        numberOfLines={1}
                      >
                        {row.customerName}
                      </Text>
                      <Text
                        className="text-[11px] text-slate-muted"
                        numberOfLines={1}
                      >
                        {row.customerPhone}
                      </Text>
                    </View>
                    <Text className="w-[74px] text-[14px] font-bold text-slate-ink">
                      {formatTmt(row.amountTmt)}
                    </Text>
                    <Text className="w-[74px] text-[12px] text-slate-600">
                      {row.paymentMethod}
                    </Text>
                    <Text className="w-[66px] text-[11px] text-slate-600 pr-1">
                      {row.dateLabel}
                    </Text>
                    <View className="flex-1 min-w-[116px]">
                      <Badge
                        label={row.statusLabel}
                        variant={row.statusVariant}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        <Card className="w-full lg:flex-1">
          <Text className="text-[16px] font-bold text-slate-ink">
            + Täze söwda hasaba almak
          </Text>
          <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
            Dükana gelen müşderini we satylan mebeli hasaba alyň
          </Text>

          <View className="flex-row flex-wrap gap-2 mb-4">
            <Pressable
              onPress={() => setSaleMode("visit")}
              accessibilityRole="button"
              className={`flex-1 min-w-[100px] flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] border ${
                saleMode === "visit"
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <UserPlus
                size={13}
                color={saleMode === "visit" ? "#FFFFFF" : "#1E293B"}
              />
              <Text
                className={`text-[11px] font-semibold ${
                  saleMode === "visit" ? "text-white" : "text-slate-ink"
                }`}
              >
                Müşderi geldi
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSaleMode("sale")}
              accessibilityRole="button"
              className={`flex-1 min-w-[125px] flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-[8px] border ${
                saleMode === "sale"
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <Plus
                size={13}
                color={saleMode === "sale" ? "#FFFFFF" : "#1E293B"}
              />
              <Text
                className={`text-[11px] font-semibold ${
                  saleMode === "sale" ? "text-white" : "text-slate-ink"
                }`}
              >
                Söwda ýaz (Zakaz)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSaleMode("inquiry")}
              accessibilityRole="button"
              className={`flex-1 min-w-[125px] flex-row items-center justify-center gap-1 px-2.5 py-2 rounded-[8px] border ${
                saleMode === "inquiry"
                  ? "bg-brand border-brand"
                  : "bg-brand-light border-brand-soft active:bg-brand-soft"
              }`}
            >
              <Text
                className={`text-[11px] font-semibold ${
                  saleMode === "inquiry" ? "text-white" : "text-brand"
                }`}
              >
                + Baha sorady (Almady)
              </Text>
            </Pressable>
          </View>

          <View className="gap-3.5">
            {saleMode === "sale" ? (
              <View className="gap-2.5">
                <View>
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Magazin
                  </Text>
                  <View className="flex-row gap-2">
                    {BRANCH_OPTIONS.map((opt) => {
                      const active = watchedBranch === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setValue("branchCode", opt.value)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
                            active
                              ? "bg-slate-ink border-slate-ink"
                              : "bg-white border-slate-border active:bg-slate-50"
                          }`}
                        >
                          <Text
                            className={`text-[12px] font-semibold ${
                              active ? "text-white" : "text-slate-ink"
                            }`}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Zakaz görnüşi
                  </Text>
                  <View className="flex-row gap-2">
                    {ORDER_KIND_OPTIONS.map((opt) => {
                      const active = watchedOrderKind === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setValue("orderKind", opt.value)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center px-2 ${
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
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {watchedOrderKind === "custom" ? (
                    <Text className="text-[11px] text-slate-muted mt-1">
                      Individual zakaz: ölçeg we çyzgy üçin Zamerşige ugradylar.
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Müşderiniň ady, familiýasy
              </Text>
              <Controller
                control={control}
                name="customerName"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder="Kakageldi Orazow"
                    placeholderTextColor="#94A3B8"
                    className="border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                )}
              />
              {errors.customerName ? (
                <Text className="text-[11px] text-status-danger mt-1">
                  {errors.customerName.message}
                </Text>
              ) : null}
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Telefon belgi
              </Text>
              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder="+993 65 77-88-99"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    className="border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                )}
              />
              {errors.phone ? (
                <Text className="text-[11px] text-status-danger mt-1">
                  {errors.phone.message}
                </Text>
              ) : null}
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Saýlan mebeli
              </Text>
              <Pressable
                onPress={() =>
                  setOpenDropdown((d) => (d === "product" ? null : "product"))
                }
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

              {openDropdown === "product" ? (
                <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {(inventory || []).map((item) => {
                    const active = item.id === watchedItemId;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setValue("itemId", item.id);
                          setOpenDropdown(null);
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

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[12px] font-medium text-slate-600 mb-1">
                  Sany
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenDropdown((d) =>
                      d === "quantity" ? null : "quantity"
                    )
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 bg-white active:bg-slate-50"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {watchedQuantity} sany
                  </Text>
                  <ChevronDown size={16} color="#64748B" />
                </Pressable>
                {openDropdown === "quantity" ? (
                  <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                    {[1, 2, 3, 4, 5].map((qty) => (
                      <Pressable
                        key={qty}
                        onPress={() => {
                          setValue("quantity", qty);
                          setOpenDropdown(null);
                        }}
                        className={`px-3.5 py-2 border-b border-slate-100 ${
                          qty === watchedQuantity
                            ? "bg-brand-light"
                            : "active:bg-slate-50"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            qty === watchedQuantity
                              ? "font-semibold text-brand"
                              : "text-slate-ink"
                          }`}
                        >
                          {qty} sany
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>

              <View className="flex-1">
                <Text className="text-[12px] font-medium text-slate-600 mb-1">
                  Töleg görnüşi
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenDropdown((d) => (d === "payment" ? null : "payment"))
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 lg:h-9 bg-white active:bg-slate-50"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {selectedPaymentLabel}
                  </Text>
                  <ChevronDown size={16} color="#64748B" />
                </Pressable>
                {openDropdown === "payment" ? (
                  <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                    {PAYMENT_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.value}
                        onPress={() => {
                          setValue("paymentMethod", opt.value);
                          setOpenDropdown(null);
                        }}
                        className={`px-3.5 py-2 border-b border-slate-100 ${
                          opt.value === watchedPayment
                            ? "bg-brand-light"
                            : "active:bg-slate-50"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            opt.value === watchedPayment
                              ? "font-semibold text-brand"
                              : "text-slate-ink"
                          }`}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Eltip bermeli salgy
              </Text>
              <Controller
                control={control}
                name="deliveryAddress"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder="Mysal: 30-njy mkr, 12-nji jaý, 4-nji gat"
                    placeholderTextColor="#94A3B8"
                    className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                )}
              />
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Eltip bermek barada bellik
              </Text>
              <Controller
                control={control}
                name="deliveryNote"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                    placeholder="Gurnama wagty ýa-da goşmaça bellik..."
                    placeholderTextColor="#94A3B8"
                    className="border border-slate-border rounded-[10px] p-3 min-h-[68px] text-[14px] text-slate-ink bg-white outline-none"
                  />
                )}
              />
            </View>

            {(discountRequests ?? []).filter((d) => d.status === "approved").length >
            0 ? (
              <View className="gap-1.5">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Tassyklanan arzanladyşy ulan
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {(discountRequests ?? [])
                    .filter((d) => d.status === "approved")
                    .map((d) => {
                      const active = selectedDiscountId === d.id;
                      return (
                        <Pressable
                          key={d.id}
                          onPress={() =>
                            setSelectedDiscountId(active ? null : d.id)
                          }
                          className={`px-2.5 py-1.5 rounded-lg border ${
                            active
                              ? "bg-brand border-brand"
                              : "bg-emerald-50 border-emerald-200"
                          }`}
                        >
                          <Text
                            className={`text-[12px] font-semibold ${
                              active ? "text-white" : "text-emerald-800"
                            }`}
                          >
                            -{d.percent}% • {d.customer_name}
                          </Text>
                        </Pressable>
                      );
                    })}
                </View>
              </View>
            ) : null}

            <View className="gap-2.5 pt-1">
              <Button requires="seller.sales:edit"
                label="Söwdany hasaba al we Kassire ugrat"
                variant="primary"
                icon={<ShoppingCart size={16} color="#FFFFFF" />}
                loading={
                  createSaleMutation.isPending || quickLeadMutation.isPending
                }
                onPress={handleSubmit((vals) => onSubmitSale(vals))}
                fullWidth
              />

              <Button
                requires="seller.sales:edit"
                label="Arzanladyş sora (Kommersiýa Dir.)"
                variant="secondary"
                onPress={() => {
                  setDiscountCustomer(watch("customerName") || "");
                  setDiscountPercent("5");
                  setDiscountReason("");
                  setDiscountModalOpen(true);
                }}
                fullWidth
              />
            </View>
          </View>
        </Card>
      </View>

      <ModalSheet
        visible={discountModalOpen}
        title="Arzanladyş soramak"
        subtitle="10%-e çenli Kommersiýa direktory, ondan ýokarysyny Başlyk tassyklaýar"
        onClose={() => setDiscountModalOpen(false)}
      >
        <View className="gap-3">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Arzanladyş göterimi (%)
            </Text>
            <TextInput
              value={discountPercent}
              onChangeText={setDiscountPercent}
              keyboardType="numeric"
              placeholder="5"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Müşderiniň ady
            </Text>
            <TextInput
              value={discountCustomer}
              onChangeText={setDiscountCustomer}
              placeholder="Meselem: Serdar"
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Sebäbi
            </Text>
            <TextInput
              value={discountReason}
              onChangeText={setDiscountReason}
              placeholder="VIP müşderi ýa-da köp mukdar..."
              className="border border-slate-border rounded-[10px] px-3 h-10 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <Button
            label="Arzanladyş haýyşyny iber"
            loading={createDiscountMutation.isPending}
            onPress={async () => {
              const pct = Number(discountPercent);
              if (!watchedItemId || !Number.isFinite(pct) || pct <= 0) {
                showToast("Haryt we dogry arzanladyş göterimini giriziň", "warning");
                return;
              }
              try {
                await createDiscountMutation.mutateAsync({
                  item_id: watchedItemId,
                  quantity: watchedQuantity || 1,
                  percent: pct,
                  customer_name: discountCustomer.trim() || "Müşderi",
                  reason: discountReason.trim(),
                });
                showToast("Arzanladyş haýyşy iberildi", "success");
                setDiscountModalOpen(false);
              } catch (err) {
                showToast(
                  apiErrorText(err, "Arzanladyş haýyşy iberilip bilinmedi"),
                  "error"
                );
              }
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
