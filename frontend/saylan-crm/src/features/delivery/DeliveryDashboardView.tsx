import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Box,
  Camera,
  Check,
  CheckCircle2,
  Route,
  Truck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useDeliveryDashboardQuery,
  useToggleDeliveryChecklistMutation,
  useUpdateDeliveryOrderStepMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { DeliveryOrder, DeliveryOrderStepAction } from "@/types/crm";

type OrderTabKey = "all" | "in_transit" | "pending" | "completed";

export function DeliveryDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;
  const isDesktopGrid = width >= 1024;
  const isTabletGrid = width >= 680;

  const showToast = useUiStore((s) => s.showToast);

  const { data: dashboard, isLoading } = useDeliveryDashboardQuery();
  const stepMutation = useUpdateDeliveryOrderStepMutation();
  const checklistMutation = useToggleDeliveryChecklistMutation();

  const [activeTab, setActiveTab] = useState<OrderTabKey>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("del-1024");
  const [photoUploadOrder, setPhotoUploadOrder] =
    useState<DeliveryOrder | null>(null);
  const [photoPreviewOrder, setPhotoPreviewOrder] =
    useState<DeliveryOrder | null>(null);

  const orders = dashboard?.orders ?? [];
  const checklist = dashboard?.checklist ?? [];
  const kpi = dashboard?.kpi;

  const activeOrder = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  const filteredOrders = useMemo(() => {
    if (activeTab === "all") return orders;
    if (activeTab === "in_transit") {
      return orders.filter((o) => o.status === "Ýolda");
    }
    if (activeTab === "pending") {
      return orders.filter((o) => o.status === "Ýüklenen");
    }
    return orders.filter((o) => o.status === "Gurnaldy");
  }, [orders, activeTab]);

  // Order checklist items so the 3-column grid places the 3 completed items in the left/middle top positions
  // matching eltipberiji1.jpeg (Col1: dc-1, dc-3 | Col2: dc-2, dc-4 | Col3: dc-5, dc-6)
  const checklistColumns = useMemo(() => {
    const byId = new Map(checklist.map((item) => [item.id, item]));
    const col1 = [byId.get("dc-1"), byId.get("dc-3")].filter(Boolean);
    const col2 = [byId.get("dc-2"), byId.get("dc-4")].filter(Boolean);
    const col3 = [byId.get("dc-5"), byId.get("dc-6")].filter(Boolean);
    if (col1.length + col2.length + col3.length === checklist.length) {
      return [col1, col2, col3];
    }
    const perCol = Math.ceil(checklist.length / 3);
    return [
      checklist.slice(0, perCol),
      checklist.slice(perCol, perCol * 2),
      checklist.slice(perCol * 2),
    ];
  }, [checklist]);

  const handleOrderStep = async (
    orderId: string,
    step: DeliveryOrderStepAction
  ) => {
    try {
      const res = await stepMutation.mutateAsync({
        orderId,
        payload: { step },
      });
      setSelectedOrderId(orderId);
      if (step === "photo_uploaded") {
        setPhotoUploadOrder(null);
      }
      showToast(res.message, step === "departed" ? "info" : "success");
    } catch {
      showToast("Sargyt statusyny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    try {
      await checklistMutation.mutateAsync(itemId);
    } catch {
      showToast("Check-list ýagdaýyny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !dashboard || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Eltip beriji paneli ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: OrderTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli sargytlar", count: kpi.todayTotalOrders },
    { key: "in_transit", label: "Ýolda", count: kpi.inTransitOrders },
    { key: "pending", label: "Garaşýan", count: kpi.pendingOrders },
    { key: "completed", label: "Tamamlanan", count: kpi.completedOrders },
  ];

  const isLoadedDone = Boolean(activeOrder?.loadedAt);
  const isDepartedDone =
    activeOrder?.status === "Ýolda" || activeOrder?.status === "Gurnaldy";
  const isInstalledDone = activeOrder?.status === "Gurnaldy";

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Şu günki eltip bermeler
            </Text>
            <Truck size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.todayTotalOrders} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.completedOrders} gurnaldy • {kpi.inTransitOrders} ýolda •{" "}
            {kpi.pendingOrders} garaşýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Ýüklenen mebeller
            </Text>
            <Box size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.loadedFurnitureSets} toplumdaky mebel
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.loadedFurnitureSummary}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Gurnalan mebeller (Foto)
            </Text>
            <Camera size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.installedPhotoCount} tamam
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Müşderi tarapyndan tassyklanan
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Gündelik marşrut / Ýol
            </Text>
            <Route size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.dailyDistanceKm} km
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.vehicleRouteSummary}
          </Text>
        </Card>
      </View>

      {/* Row 2: Middle Section — Left 64% / Right 36% */}
      <View
        className="gap-5"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Card (64%): Today's Deliveries & Orders Table */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 64 } : undefined}
        >
          <Text className="text-[18px] font-bold text-slate-ink mb-3">
            Şu günki eltip bermeler we sargytlar
          </Text>

          {/* Underline Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3"
          >
            <View className="flex-row items-center gap-5">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    className={`pb-2.5 border-b-2 ${
                      isActive ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-[13px] ${
                        isActive
                          ? "font-semibold text-slate-ink"
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Structured Orders Table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 640, width: "100%" }}>
              {/* Table Header */}
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5 rounded-t-[8px]">
                <Text className="w-[74px] text-[12px] font-semibold text-slate-ink">
                  Sargyt #
                </Text>
                <Text className="flex-[1.35] min-w-[130px] text-[12px] font-semibold text-slate-ink pr-2">
                  Mebel
                </Text>
                <Text className="flex-[1.2] min-w-[125px] text-[12px] font-semibold text-slate-ink pr-2">
                  Müşderi / Telefon
                </Text>
                <Text className="flex-[1.4] min-w-[140px] text-[12px] font-semibold text-slate-ink pr-2">
                  Salgy
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-ink">
                  Status
                </Text>
                <Text className="w-[126px] text-[12px] font-semibold text-slate-ink text-right">
                  Hereket
                </Text>
              </View>

              {/* Table Rows */}
              {filteredOrders.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Bu bölümde sargyt ýok" />
                </View>
              ) : (
                filteredOrders.map((order) => {
                  const isSelected = order.id === activeOrder?.id;
                  return (
                    <Pressable
                      key={order.id}
                      onPress={() => setSelectedOrderId(order.id)}
                      className={`flex-row items-center px-3 py-3 border-b border-slate-100 ${
                        isSelected ? "bg-[#FEF2F2]/40" : "bg-transparent"
                      }`}
                    >
                      <Text className="w-[74px] text-[13px] font-semibold text-slate-ink">
                        {order.code}
                      </Text>

                      <Text
                        className="flex-[1.35] min-w-[130px] text-[13px] font-medium text-slate-ink pr-2"
                        numberOfLines={2}
                      >
                        {order.productName}
                      </Text>

                      <View className="flex-[1.2] min-w-[125px] pr-2">
                        <Text
                          className="text-[13px] font-medium text-slate-ink"
                          numberOfLines={1}
                        >
                          {order.customerName}
                        </Text>
                        <Text
                          className="text-[11.5px] text-slate-muted"
                          numberOfLines={1}
                        >
                          {order.customerPhone}
                        </Text>
                      </View>

                      <Text
                        className="flex-[1.4] min-w-[140px] text-[12.5px] text-slate-600 pr-2"
                        numberOfLines={2}
                      >
                        {order.address}
                      </Text>

                      <View className="w-[100px] items-start">
                        {order.status === "Ýolda" ? (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
                            <Text className="text-[11.5px] font-semibold text-[#B45309]">
                              Ýolda
                            </Text>
                          </View>
                        ) : order.status === "Ýüklenen" ? (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
                            <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
                              Ýüklenen
                            </Text>
                          </View>
                        ) : (
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                            <Text className="text-[11.5px] font-semibold text-[#15803D]">
                              Gurnaldy ✓
                            </Text>
                          </View>
                        )}
                      </View>

                      <View className="w-[126px] flex-row items-center justify-end gap-1.5">
                        {order.status === "Ýolda" ? (
                          <>
                            <Pressable
                              onPress={() => setSelectedOrderId(order.id)}
                              className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                            >
                              <Text className="text-[12px] font-medium text-slate-ink">
                                Ýolda
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setSelectedOrderId(order.id)}
                              className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                            >
                              <Text className="text-[12px] font-medium text-slate-ink">
                                Gör
                              </Text>
                            </Pressable>
                          </>
                        ) : order.status === "Ýüklenen" ? (
                          <>
                            <Pressable
                              onPress={() =>
                                handleOrderStep(order.id, "departed")
                              }
                              disabled={stepMutation.isPending}
                              className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                            >
                              <Text className="text-[12px] font-medium text-slate-ink">
                                Ýola çyk
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setSelectedOrderId(order.id)}
                              className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                            >
                              <Text className="text-[12px] font-medium text-slate-ink">
                                Gör
                              </Text>
                            </Pressable>
                          </>
                        ) : (
                          <Pressable
                            onPress={() => setPhotoPreviewOrder(order)}
                            className="px-2 py-1"
                          >
                            <Text className="text-[12.5px] font-medium text-[#2563EB]">
                              Foto bar
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Card (36%): Active Delivery & Installation */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 36 } : undefined}
        >
          <Text className="text-[18px] font-bold text-slate-ink mb-3">
            Aktiw eltip berme & Gurnamak
          </Text>

          {activeOrder ? (
            <View className="gap-4">
              {/* Order Summary Box */}
              <View className="bg-[#F8FAFC] border border-slate-border rounded-[12px] p-3.5">
                <Text className="text-[15px] font-bold text-slate-ink pb-2.5 border-b border-slate-border">
                  Aktiw: Sargyt {activeOrder.code}
                </Text>
                <View className="gap-1.5 pt-2.5">
                  <Text className="text-[13px] text-slate-600">
                    Müşderi:{" "}
                    <Text className="font-medium text-slate-ink">
                      {activeOrder.customerName}
                    </Text>{" "}
                    • Telefony:{" "}
                    <Text className="font-medium text-slate-ink">
                      {activeOrder.customerPhone}
                    </Text>
                  </Text>
                  <Text className="text-[13px] text-slate-600">
                    Salgy: Aşgabat, {activeOrder.address} (
                    {activeOrder.floorInfo})
                  </Text>
                  <Text className="text-[13px] text-slate-600">
                    Mebel: {activeOrder.productName} ({activeOrder.colorVariant})
                  </Text>
                </View>
              </View>

              {/* Vertical Stepper Checklist */}
              <View className="px-0.5">
                {/* Step 1 */}
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                        isLoadedDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isLoadedDone ? (
                        <Check size={13} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[13.5px] font-medium text-slate-ink flex-1">
                      Ammardan mebeli ýükledim
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {activeOrder.loadedAt || "09:15"}
                  </Text>
                </View>

                <View className="ml-[9px] h-4 w-[1.5px] bg-slate-200 my-0.5" />

                {/* Step 2 */}
                <Pressable
                  onPress={() => {
                    if (!isDepartedDone) {
                      handleOrderStep(activeOrder.id, "departed");
                    }
                  }}
                  className="flex-row items-center justify-between"
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                        isDepartedDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isDepartedDone ? (
                        <Check size={13} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[13.5px] font-medium text-slate-ink flex-1">
                      Ýola çykdym (Müşderä jaň edildi)
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {activeOrder.departedAt || "—"}
                  </Text>
                </Pressable>

                <View className="ml-[9px] h-4 w-[1.5px] bg-slate-200 my-0.5" />

                {/* Step 3 */}
                <Pressable
                  onPress={() => {
                    if (!isInstalledDone) {
                      handleOrderStep(activeOrder.id, "installed");
                    }
                  }}
                  className="flex-row items-center justify-between"
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                        isInstalledDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isInstalledDone ? (
                        <Check size={13} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text
                      className={`text-[13.5px] flex-1 ${
                        isInstalledDone
                          ? "font-medium text-slate-ink"
                          : "font-normal text-slate-600"
                      }`}
                    >
                      Müşderiniň öýünde gurnamak
                    </Text>
                  </View>
                  {activeOrder.installedAt ? (
                    <Text className="text-[12.5px] text-slate-muted ml-2">
                      {activeOrder.installedAt}
                    </Text>
                  ) : null}
                </Pressable>
              </View>

              {/* Action Buttons Row */}
              <View className="flex-row flex-wrap gap-2.5 pt-1">
                <Pressable
                  onPress={() => setPhotoUploadOrder(activeOrder)}
                  className="flex-1 min-w-[165px] min-h-[40px] px-3 py-2 rounded-[10px] border border-slate-border bg-white flex-row items-center justify-center gap-2 active:bg-slate-50"
                >
                  <Camera size={15} color="#475569" />
                  <Text
                    className="text-[12.5px] font-medium text-slate-ink"
                    numberOfLines={1}
                  >
                    Gurnalan mebeliň suratyny ýükle
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleOrderStep(activeOrder.id, "installed")}
                  disabled={isInstalledDone || stepMutation.isPending}
                  className={`flex-1 min-w-[160px] min-h-[40px] px-3 py-2 rounded-[10px] bg-brand flex-row items-center justify-center gap-1.5 ${
                    isInstalledDone || stepMutation.isPending
                      ? "opacity-55"
                      : "active:opacity-90"
                  }`}
                >
                  <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                  <Text
                    className="text-[12.5px] font-semibold text-white"
                    numberOfLines={1}
                  >
                    Gurnadym & Tamamladym
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <EmptyState title="Aktiw sargyt saýlanmady" />
          )}
        </Card>
      </View>

      {/* Row 3: Bottom Full-Width Daily Checklist & Monitoring Card */}
      <Card className="rounded-[12px]">
        <View className="flex-row items-start justify-between flex-wrap gap-2 mb-4">
          <View>
            <Text className="text-[17px] font-bold text-slate-ink">
              Gündelik eltip beriji check-list & Gözegçilik
            </Text>
            <Text className="text-[12.5px] text-slate-muted mt-0.5">
              Eltip berme we gurnama täze iş belligi
            </Text>
          </View>

          <Text className="text-[12.5px] text-slate-muted pt-1">
            Müşderi kanagatlylygy:{" "}
            <Text className="font-bold text-[#10B981]">
              {kpi.satisfactionPct}%
            </Text>
            {"  •  "}Şu günki bonus:{" "}
            <Text className="font-bold text-[#10B981]">
              +{kpi.todayBonusTmt} TMT
            </Text>
          </Text>
        </View>

        {/* 3-Column Checkbox Grid */}
        <View
          className="gap-x-7 gap-y-3"
          style={{
            flexDirection: isDesktopGrid ? "row" : isTabletGrid ? "row" : "column",
            flexWrap: isDesktopGrid ? "nowrap" : "wrap",
          }}
        >
          {checklistColumns.map((col, colIndex) => (
            <View
              key={`col-${colIndex}`}
              className="gap-3"
              style={
                isDesktopGrid
                  ? { flex: 1 }
                  : isTabletGrid
                  ? { width: "47%" }
                  : { width: "100%" }
              }
            >
              {col.map((item) => {
                if (!item) return null;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleToggleChecklist(item.id)}
                    className="flex-row items-center justify-between gap-2 py-0.5"
                  >
                    <View className="flex-row items-center gap-2.5 flex-1">
                      <View
                        className={`w-[18px] h-[18px] rounded-[4px] border items-center justify-center ${
                          item.completed
                            ? "bg-[#10B981] border-[#10B981]"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {item.completed ? (
                          <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                        ) : null}
                      </View>
                      <Text
                        className={`text-[13px] flex-1 ${
                          item.completed
                            ? "text-slate-ink font-medium"
                            : "text-slate-600"
                        }`}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>
                    </View>
                    {item.completedAt ? (
                      <Text className="text-[12px] text-slate-muted ml-2">
                        {item.completedAt}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </Card>

      {/* Photo Proof Upload Modal */}
      <ModalSheet
        visible={Boolean(photoUploadOrder)}
        title="Gurnalan mebeliň suratyny ýüklemek"
        subtitle={
          photoUploadOrder
            ? `${photoUploadOrder.code} • ${photoUploadOrder.productName}`
            : ""
        }
        onClose={() => setPhotoUploadOrder(null)}
      >
        <View className="gap-4 items-center py-3">
          <View className="w-full h-36 rounded-[12px] border-2 border-dashed border-slate-300 bg-[#F8FAFC] items-center justify-center gap-2">
            <Camera size={30} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Gurnalan mebeliň suratyny saýlaň ýa-da düşüriň
            </Text>
            <Text className="text-[11.5px] text-slate-muted">
              JPG / PNG • GPS we wagt belligi awtomatiki goşular
            </Text>
          </View>
          <Button
            label="Suraty tassykla we ulgama ýükle"
            icon={<CheckCircle2 size={16} color="#FFFFFF" />}
            loading={stepMutation.isPending}
            onPress={() =>
              photoUploadOrder &&
              handleOrderStep(photoUploadOrder.id, "photo_uploaded")
            }
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Photo Proof Preview Modal */}
      <ModalSheet
        visible={Boolean(photoPreviewOrder)}
        title="Foto subutnama tassyknamasy"
        subtitle={
          photoPreviewOrder
            ? `${photoPreviewOrder.code} • ${photoPreviewOrder.productName}`
            : ""
        }
        onClose={() => setPhotoPreviewOrder(null)}
      >
        {photoPreviewOrder ? (
          <View className="gap-3.5 py-2">
            <View className="p-4 rounded-[12px] bg-[#F8FAFC] border border-slate-border gap-1.5">
              <Text className="text-[14px] font-semibold text-slate-ink">
                Müşderi: {photoPreviewOrder.customerName} (
                {photoPreviewOrder.customerPhone})
              </Text>
              <Text className="text-[13px] text-slate-600">
                Salgy: {photoPreviewOrder.address}
              </Text>
              <Text className="text-[13px] font-medium text-[#15803D]">
                ✓ {photoPreviewOrder.photoCount} sany foto subutnama ýüklenen we
                müşderi tarapyndan tassyklanan
              </Text>
            </View>
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setPhotoPreviewOrder(null)}
              fullWidth
            />
          </View>
        ) : null}
      </ModalSheet>
    </View>
  );
}
