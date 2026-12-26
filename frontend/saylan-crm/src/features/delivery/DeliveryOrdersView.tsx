import React, { useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Box,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Fuel,
  Hourglass,
  Map as MapIcon,
  MessageSquare,
  PenLine,
  Phone,
  Plus,
  Route,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react-native";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCaptureDeliverySignatureMutation,
  useCompleteDeliveryOrderMutation,
  useDeliveryOrdersQuery,
  useUpdateDeliveryOrderStepMutation,
} from "@/hooks/useCrmQueries";
import {
  useCompleteAssemblyMutation,
  useConfirmTripLoadMutation,
  useLogTripFuelMutation,
} from "@/hooks/useDispatchQueries";
import { apiErrorText, callPhone, sendSms } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { DeliveryOrder } from "@/types/crm";
import type { DeliveryCrewRole } from "@/types/dispatch";

type OrdersFilterTab = "all" | "pending" | "in_transit" | "completed";

export function DeliveryOrdersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data: ordersData, isLoading, refetch } = useDeliveryOrdersQuery();
  const stepMutation = useUpdateDeliveryOrderStepMutation();
  const completeMutation = useCompleteDeliveryOrderMutation();
  const signatureMutation = useCaptureDeliverySignatureMutation();
  const confirmLoadMutation = useConfirmTripLoadMutation();
  const fuelLogMutation = useLogTripFuelMutation();
  const completeAssemblyMutation = useCompleteAssemblyMutation();

  const [crewRole, setCrewRole] = useState<DeliveryCrewRole>("driver");
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [fuelLiters, setFuelLiters] = useState("");
  const [odometerEnd, setOdometerEnd] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<OrdersFilterTab>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("del-1024");

  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [signatureMethod, setSignatureMethod] = useState<
    "Gol çekdir" | "Skanirle"
  >("Gol çekdir");
  const [signerName, setSignerName] = useState("");

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueText, setIssueText] = useState("");

  const orders = ordersData ?? [];

  const completedCount = orders.filter((o) => o.status === "Gurnaldy").length;
  const inTransitCount = orders.filter((o) => o.status === "Ýolda").length;
  const pendingCount = orders.filter(
    (o) => o.status === "Ammarda" || o.status === "Ýüklenen"
  ).length;
  const totalDistanceKm = orders.reduce((sum, o) => sum + o.distanceKm, 0);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (
        activeTab === "pending" &&
        order.status !== "Ammarda" &&
        order.status !== "Ýüklenen"
      ) {
        return false;
      }
      if (activeTab === "in_transit" && order.status !== "Ýolda") {
        return false;
      }
      if (activeTab === "completed" && order.status !== "Gurnaldy") {
        return false;
      }
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.productName.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.address.toLowerCase().includes(q)
      );
    });
  }, [orders, activeTab, searchQuery]);

  const selectedOrder: DeliveryOrder | null = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  const handleUploadPhoto = async () => {
    if (!selectedOrder) return;
    try {
      const res = await stepMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: { step: "photo_uploaded" },
      });
      setPhotoModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Suraty ýüklemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSaveSignature = async () => {
    if (!selectedOrder) return;
    const resolvedSigner = signerName.trim() || selectedOrder.customerName;
    try {
      const res = await signatureMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: {
          signerName: resolvedSigner,
          method: signatureMethod,
        },
      });
      setSignatureModalOpen(false);
      setSignerName("");
      showToast(res.message, "success");
    } catch {
      showToast("Müşderi goluny saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCompleteOrder = async () => {
    if (!selectedOrder) return;
    try {
      const res = await completeMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: {},
      });
      showToast(res.message, "success");
    } catch {
      showToast("Sargydy tamamlamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitIssue = () => {
    if (!issueText.trim()) {
      showToast("Bellik ýa-da problemany ýazyň", "error");
      return;
    }
    setIssueModalOpen(false);
    setIssueText("");
    showToast(
      `Sargyt ${selectedOrder?.code ?? ""} boýunça bellik ugradyldy`,
      "info"
    );
  };

  if (!ordersData && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading) {
    return (
      <View className="py-12">
        <LoadingState label="Şu günki sargytlar ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: OrdersFilterTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli sargytlar", count: orders.length },
    { key: "pending", label: "Garaşýar", count: pendingCount },
    { key: "in_transit", label: "Ýolda", count: inTransitCount },
    { key: "completed", label: "Tamamlandy", count: completedCount },
  ];

  const isLoadedDone = Boolean(selectedOrder?.loadedAt);
  const isDepartedDone =
    selectedOrder?.status === "Ýolda" || selectedOrder?.status === "Gurnaldy";
  const isInstallingCurrent = selectedOrder?.status === "Ýolda";
  const isInstalledDone = selectedOrder?.status === "Gurnaldy";
  const isPhotoDone = Boolean(selectedOrder?.hasPhotoProof);
  const isSignatureDone = Boolean(selectedOrder?.signatureCaptured);

  return (
    <View className="gap-3 lg:gap-4">
      <Card className="rounded-[12px]">
        <View className="flex-row flex-wrap items-center justify-between gap-2.5">
          <View className="flex-row flex-wrap items-center gap-2">
            {(
              [
                { key: "driver" as const, label: "Woditel (Sürüji)" },
                { key: "loader" as const, label: "Ýükçi" },
                { key: "assembler" as const, label: "Mebel gurnaýjy" },
              ]
            ).map((r) => {
              const active = crewRole === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setCrewRole(r.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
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
                    {r.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row flex-wrap items-center gap-2">
            {crewRole === "driver" ? (
              <Button
                label="Benzin / Km ýaz"
                variant="secondary"
                icon={<Fuel size={14} color="#334155" />}
                onPress={() => setFuelModalOpen(true)}
              />
            ) : null}
            {crewRole === "loader" && selectedOrder ? (
              <Button
                label="Ýüklenendigini tassykla"
                variant="primary"
                icon={<Check size={14} color="#FFFFFF" />}
                loading={confirmLoadMutation.isPending}
                onPress={async () => {
                  try {
                    const res = await confirmLoadMutation.mutateAsync(
                      selectedOrder.id
                    );
                    showToast(
                      res.message || `${selectedOrder.code} ýüklendi diýip tassyklandy`,
                      "success"
                    );
                  } catch (err) {
                    showToast(
                      apiErrorText(err, "Ýükleme tassyklamasy başartmady"),
                      "error"
                    );
                  }
                }}
              />
            ) : null}
            {crewRole === "assembler" && selectedOrder ? (
              <Button
                label="Gurnama tamamlandy"
                variant="primary"
                icon={<Wrench size={14} color="#FFFFFF" />}
                loading={completeAssemblyMutation.isPending}
                onPress={async () => {
                  try {
                    const res = await completeAssemblyMutation.mutateAsync({
                      orderId: selectedOrder.id,
                    });
                    showToast(
                      res.message || `${selectedOrder.code} gurnamasy tamamlandy`,
                      "success"
                    );
                  } catch (err) {
                    showToast(
                      apiErrorText(err, "Gurnama tassyklamasy başartmady"),
                      "error"
                    );
                  }
                }}
              />
            ) : null}
            <View className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-slate-canvas border border-slate-border">
              <ShieldCheck size={13} color="#475569" />
              <Text className="text-[11.5px] font-medium text-slate-600">
                Müşderiden pul alynmaýar
              </Text>
            </View>
          </View>
        </View>
      </Card>

      <ModalSheet
        visible={fuelModalOpen}
        onClose={() => setFuelModalOpen(false)}
        title="Benzin we Kilometr hasabaty"
      >
        <View className="gap-3">
          <TextInput
            value={fuelLiters}
            onChangeText={setFuelLiters}
            placeholder="Benzin (litr) *"
            keyboardType="numeric"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={odometerEnd}
            onChangeText={setOdometerEnd}
            placeholder="Kilometr (odometr görkezijisi)"
            keyboardType="numeric"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button
            label="Ýatda sakla"
            variant="primary"
            loading={fuelLogMutation.isPending}
            onPress={async () => {
              const liters = Number(fuelLiters);
              if (!liters || liters <= 0) {
                showToast("Benzin möçberini dogry giriziň", "error");
                return;
              }
              try {
                const res = await fuelLogMutation.mutateAsync({
                  tripId: selectedOrder?.id || "current",
                  payload: {
                    fuel_liters: liters,
                    odometer_end: odometerEnd ? Number(odometerEnd) : undefined,
                  },
                });
                setFuelModalOpen(false);
                setFuelLiters("");
                setOdometerEnd("");
                showToast(res.message || "Benzin hasabaty ýazyldy", "success");
              } catch (err) {
                showToast(
                  apiErrorText(err, "Benzin hasabatyny ýazmak başartmady"),
                  "error"
                );
              }
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Jemi sargyt
            </Text>
            <Truck size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {orders.length} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {completedCount} tamam • {inTransitCount} ýolda • {pendingCount}{" "}
            garaşýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Ýüklenen mebeller
            </Text>
            <Box size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            4 toplum mebel
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Diwan, krowat, şkaf, aşhana
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Gurnalan mebeller
            </Text>
            <Camera size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {completedCount} tamam
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Foto subutnamalar tassyklanan
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Gündelik marşrut / Ýol
            </Text>
            <Route size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {totalDistanceKm} km
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Aşgabat şäheri • Toyota HiAce
          </Text>
        </Card>
      </View>

      <View
        className="crm-grid crm-half gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        <Card className="flex-1 rounded-[12px]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Sargytlaryň sanawy
          </Text>

          <View className="flex-row items-center gap-2 bg-[#F8FAFC] border border-slate-border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] mb-3.5">
            <Search size={16} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Müşderi, salgy ýa-da sargyt # boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 text-[14px] text-slate-ink py-2"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3.5"
          >
            <View className="flex-row items-center gap-3 lg:gap-4">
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
                      className={`text-[14px] ${
                        isActive
                          ? "font-semibold text-brand"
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

          <View className="gap-3">
            {filteredOrders.length === 0 ? (
              <EmptyState title="Gözleg boýunça sargyt tapylmady" />
            ) : (
              filteredOrders.map((order) => {
                const isSelected = order.id === selectedOrder?.id;
                return (
                  <Pressable
                    key={order.id}
                    onPress={() => setSelectedOrderId(order.id)}
                    className={`p-3.5 rounded-[12px] border flex-row items-center justify-between gap-3 ${
                      isSelected
                        ? "border-brand bg-[#FEF2F2]/75"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-1 gap-0.5">
                      <Text
                        className="text-[14px] font-bold text-slate-ink"
                        numberOfLines={1}
                      >
                        Sargyt {order.code} • {order.productName}
                      </Text>
                      <Text
                        className="text-[12.5px] text-slate-600"
                        numberOfLines={1}
                      >
                        Müşderi: {order.customerName} • {order.customerPhone}
                      </Text>
                      <Text
                        className="text-[12px] text-slate-muted"
                        numberOfLines={1}
                      >
                        Salgy: {order.address}
                        {order.id === "del-1024" ? ` (${order.floorInfo})` : ""}
                      </Text>
                    </View>

                    <View className="items-end gap-1.5">
                      {order.timeWindow ? (
                        <View className="flex-row items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]/70">
                          <Clock size={12} color="#B45309" />
                          <Text className="text-[11.5px] font-semibold text-[#B45309]">
                            {order.timeWindow}
                          </Text>
                        </View>
                      ) : null}

                      {order.status === "Ýolda" ? (
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
                          <Text className="text-[11.5px] font-semibold text-[#B45309]">
                            Ýolda (Eltilýär)
                          </Text>
                        </View>
                      ) : order.status === "Gurnaldy" ? (
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                          <Text className="text-[11.5px] font-semibold text-[#15803D]">
                            Gurnaldy & Tamamlandy
                          </Text>
                        </View>
                      ) : (
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
                          <Text className="text-[11.5px] font-semibold text-slate-600">
                            Ammarda (Ýüklenmeli)
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        <Card className="flex-1 rounded-[12px]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Sargyt jikme-jikligi — {selectedOrder?.code ?? ""}
          </Text>

          {selectedOrder ? (
            <View className="gap-4">
              <View className="bg-[#F8FAFC] border border-slate-border rounded-[12px] p-4 gap-3">
                <View className="flex-row items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-border">
                  <Text className="text-[16px] font-bold text-slate-ink flex-1">
                    Sargyt {selectedOrder.code} — {selectedOrder.productName} (
                    {selectedOrder.colorVariant})
                  </Text>
                  {selectedOrder.status === "Ýolda" ? (
                    <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
                      <Text className="text-[11.5px] font-semibold text-[#B45309]">
                        Ýolda / Eltilýär
                      </Text>
                    </View>
                  ) : selectedOrder.status === "Gurnaldy" ? (
                    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                      <Text className="text-[11.5px] font-semibold text-[#15803D]">
                        Gurnaldy & Tamamlandy
                      </Text>
                    </View>
                  ) : (
                    <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
                      <Text className="text-[11.5px] font-semibold text-slate-600">
                        Ammarda (Ýüklenmeli)
                      </Text>
                    </View>
                  )}
                </View>

                <View className="flex-row items-center justify-between flex-wrap gap-2">
                  <Text className="text-[14px] text-slate-600 flex-1 min-w-[200px]">
                    <Text className="font-semibold text-slate-ink">
                      Müşderi:
                    </Text>{" "}
                    {selectedOrder.customerName} ({selectedOrder.customerPhone})
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => callPhone(selectedOrder.customerPhone)}
                      className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                    >
                      <Phone size={13} color="#475569" />
                      <Text className="text-[12px] font-medium text-slate-ink">
                        Jaň et
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => sendSms(selectedOrder.customerPhone)}
                      className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                    >
                      <MessageSquare size={13} color="#475569" />
                      <Text className="text-[12px] font-medium text-slate-ink">
                        SMS iber
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View className="flex-row items-center justify-between flex-wrap gap-2">
                  <Text className="text-[14px] text-slate-600 flex-1 min-w-[200px]">
                    <Text className="font-semibold text-slate-ink">Salgy:</Text>{" "}
                    Aşgabat, {selectedOrder.address} ({selectedOrder.floorInfo})
                  </Text>
                  <Pressable
                    onPress={() => router.push("/delivery/route" as never)}
                    className="flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                  >
                    <MapIcon size={13} color="#475569" />
                    <Text className="text-[12px] font-medium text-slate-ink">
                      Kartada görkez
                    </Text>
                  </Pressable>
                </View>

                <Text className="text-[14px] text-slate-600">
                  <Text className="font-semibold text-slate-ink">Haryt:</Text>{" "}
                  {selectedOrder.productDetails ||
                    `${selectedOrder.productName} (${selectedOrder.colorVariant})`}
                </Text>
              </View>

              <View className="px-1">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-[19px] h-[19px] rounded-[5px] border items-center justify-center ${
                        isLoadedDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isLoadedDone ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[14px] font-medium text-slate-ink flex-1">
                      Ammardan mebeli ýükledim
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {selectedOrder.loadedAt || "Garaşylýar"}
                  </Text>
                </View>

                <View className="ml-[9px] h-3.5 w-[1.5px] bg-slate-200 my-0.5" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-[19px] h-[19px] rounded-[5px] border items-center justify-center ${
                        isDepartedDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isDepartedDone ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[14px] font-medium text-slate-ink flex-1">
                      Ýola çykdym (Müşderä jaň edildi)
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {selectedOrder.departedAt || "Garaşylýar"}
                  </Text>
                </View>

                <View className="ml-[9px] h-3.5 w-[1.5px] bg-slate-200 my-0.5" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    {isInstalledDone ? (
                      <View className="w-[19px] h-[19px] rounded-[5px] bg-[#10B981] border border-[#10B981] items-center justify-center">
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      </View>
                    ) : isInstallingCurrent ? (
                      <View className="w-[19px] h-[19px] items-center justify-center">
                        <Hourglass size={16} color="#D97706" />
                      </View>
                    ) : (
                      <View className="w-[19px] h-[19px] rounded-[5px] bg-white border border-slate-300" />
                    )}
                    <Text
                      className={`text-[14px] flex-1 ${
                        isInstallingCurrent
                          ? "font-bold text-slate-ink"
                          : isInstalledDone
                          ? "font-medium text-slate-ink"
                          : "text-slate-600"
                      }`}
                    >
                      Müşderiniň öýünde gurnamak
                    </Text>
                  </View>
                  <Text
                    className={`text-[12.5px] ml-2 ${
                      isInstallingCurrent
                        ? "font-semibold text-[#D97706]"
                        : "text-slate-muted"
                    }`}
                  >
                    {isInstalledDone
                      ? selectedOrder.installedAt || "Tamam"
                      : isInstallingCurrent
                      ? "Häzirki ädim"
                      : "Garaşylýar"}
                  </Text>
                </View>

                <View className="ml-[9px] h-3.5 w-[1.5px] bg-slate-200 my-0.5" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-[19px] h-[19px] rounded-[5px] border items-center justify-center ${
                        isPhotoDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isPhotoDone ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[14px] text-slate-600 flex-1">
                      Gurnalan mebeliň suratyny ýüklemek
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {isPhotoDone
                      ? selectedOrder.photoUploadedAt ||
                        `${selectedOrder.photoCount} surat`
                      : "Garaşylýar"}
                  </Text>
                </View>

                <View className="ml-[9px] h-3.5 w-[1.5px] bg-slate-200 my-0.5" />

                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3 flex-1">
                    <View
                      className={`w-[19px] h-[19px] rounded-[5px] border items-center justify-center ${
                        isSignatureDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isSignatureDone ? (
                        <Check size={12} color="#FFFFFF" strokeWidth={2.8} />
                      ) : null}
                    </View>
                    <Text className="text-[14px] text-slate-600 flex-1">
                      Müşderiden kabul ediş goly
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-muted ml-2">
                    {isSignatureDone
                      ? selectedOrder.signatureAt || "Tamam"
                      : "Garaşylýar"}
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap gap-3">
                <View className="flex-1 min-w-[200px] border border-slate-border rounded-[12px] p-3.5 bg-white gap-2.5">
                  <View className="flex-row items-center gap-2">
                    <Camera size={16} color="#475569" />
                    <Text
                      className="text-[12.5px] font-semibold text-slate-ink flex-1"
                      numberOfLines={1}
                    >
                      Gurnalan mebeliň suratyny ýükle
                    </Text>
                  </View>
                  <ActionPressable requires="delivery.orders:edit"
                    onPress={() => setPhotoModalOpen(true)}
                    className="border border-dashed border-slate-300 bg-[#F8FAFC] rounded-[8px] py-1.5 min-h-[44px] lg:min-h-[36px] px-3 flex-row items-center justify-center gap-1.5 active:bg-slate-100"
                  >
                    <Plus size={14} color="#475569" />
                    <Text className="text-[12px] font-medium text-slate-ink">
                      {isPhotoDone
                        ? `Surat goş (${selectedOrder.photoCount} bar)`
                        : "Surat goş"}
                    </Text>
                  </ActionPressable>
                </View>

                <ActionPressable requires="delivery.orders:edit"
                  onPress={() => {
                    setSignerName(selectedOrder.customerName);
                    setSignatureModalOpen(true);
                  }}
                  className="flex-1 min-w-[200px] border border-slate-border rounded-[12px] p-3.5 bg-white justify-center active:bg-slate-50"
                >
                  <View className="flex-row items-start gap-2.5">
                    <PenLine size={16} color="#475569" />
                    <View className="flex-1">
                      <Text className="text-[14px] font-semibold text-slate-ink">
                        Müşderi goluny al
                      </Text>
                      <Text className="text-[12px] text-slate-muted mt-0.5">
                        {isSignatureDone
                          ? `✓ Gol alyndy (${selectedOrder.signatureAt || "Tamam"})`
                          : "(Skanirle / Gol çekdir)"}
                      </Text>
                    </View>
                  </View>
                </ActionPressable>
              </View>

              <View className="flex-row flex-wrap gap-3 pt-1">
                <ActionPressable requires="delivery.orders:edit"
                  onPress={handleCompleteOrder}
                  disabled={isInstalledDone || completeMutation.isPending}
                  className={`flex-[1.35] min-w-[200px] min-h-[44px] lg:min-h-[36px] px-4 py-2.5 rounded-[10px] bg-brand flex-row items-center justify-center gap-2 ${
                    isInstalledDone || completeMutation.isPending
                      ? "opacity-55"
                      : "active:opacity-90"
                  }`}
                >
                  <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
                  <Text className="text-[14px] font-semibold text-white">
                    Gurnadym & Tamamladym
                  </Text>
                </ActionPressable>

                <Pressable
                  onPress={() => setIssueModalOpen(true)}
                  className="flex-1 min-w-[165px] min-h-[44px] lg:min-h-[36px] px-4 py-2.5 rounded-[10px] border border-slate-border bg-white items-center justify-center active:bg-slate-50"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    Bellik goş / Problem bar
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <EmptyState title="Sargyt saýlaň" />
          )}
        </Card>
      </View>

      <ModalSheet
        visible={photoModalOpen}
        title="Gurnalan mebeliň suratyny ýüklemek"
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.productName}`
            : ""
        }
        onClose={() => setPhotoModalOpen(false)}
      >
        <View className="gap-4 items-center py-2">
          <View className="w-full h-36 rounded-[12px] border-2 border-dashed border-slate-300 bg-[#F8FAFC] items-center justify-center gap-2">
            <Camera size={30} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Gurnalan mebeliň suratyny saýlaň ýa-da düşüriň
            </Text>
            <Text className="text-[11.5px] text-slate-muted">
              JPG / PNG • GPS we wagt belligi awtomatiki goşular
            </Text>
          </View>
          <Button requires="delivery.orders:edit"
            label="Suraty tassykla we ulgama ýükle"
            icon={<CheckCircle2 size={16} color="#FFFFFF" />}
            loading={stepMutation.isPending}
            onPress={handleUploadPhoto}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={signatureModalOpen}
        title="Müşderiden kabul ediş goly"
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.customerName}`
            : ""
        }
        onClose={() => setSignatureModalOpen(false)}
      >
        <View className="gap-4 py-1">
          <View className="flex-row gap-2">
            {(["Gol çekdir", "Skanirle"] as const).map((method) => {
              const active = signatureMethod === method;
              return (
                <Pressable
                  key={method}
                  onPress={() => setSignatureMethod(method)}
                  className={`flex-1 py-1.5 min-h-[44px] lg:min-h-[36px] px-3 rounded-[10px] border items-center ${
                    active
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[14px] font-semibold ${
                      active ? "text-brand" : "text-slate-600"
                    }`}
                  >
                    {method}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Kabul eden müşderiniň ady
            </Text>
            <TextInput
              value={signerName}
              onChangeText={setSignerName}
              placeholder="Müşderiniň ady"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="h-28 rounded-[12px] border-2 border-dashed border-slate-300 bg-[#F8FAFC] items-center justify-center gap-1.5">
            <PenLine size={24} color="#991B1B" />
            <Text className="text-[12.5px] text-slate-muted">
              {signatureMethod === "Gol çekdir"
                ? "Ekranda müşderiniň goluny tassyklaň"
                : "Kagyz nakladnoýdaky goly skanirläň"}
            </Text>
          </View>

          <Button requires="delivery.orders:edit"
            label="Goly tassykla we sakla"
            loading={signatureMutation.isPending}
            onPress={handleSaveSignature}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={issueModalOpen}
        title="Bellik goş / Problem habar ber"
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.productName}`
            : ""
        }
        onClose={() => setIssueModalOpen(false)}
      >
        <View className="gap-4 py-1">
          <TextInput
            value={issueText}
            onChangeText={setIssueText}
            placeholder="Mesele ýa-da goşmaça belligi ýazyň (mysal: lift işlemeýär, goşmaça bölek gerek)..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="border border-slate-border rounded-[10px] p-3 text-[14px] text-slate-ink bg-[#F8FAFC] min-h-[100px]"
          />
          <Button label="Belligi ugrat" onPress={handleSubmitIssue} fullWidth />
        </View>
      </ModalSheet>
    </View>
  );
}
