import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Check,
  ChevronDown,
  FileText,
  Package,
  PackageCheck,
  Phone,
  Printer,
  ScanBarcode,
  Search,
  Truck,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useDispatchLoadingOrderMutation,
  useUpdateLoadingChecklistMutation,
  useWarehouseLoadingQuery,
} from "@/hooks/useWarehouseQueries";
import { printDocument, callPhone } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  WarehouseLoadingOrder,
  WarehouseLoadingStatus,
  WarehouseLoadingTabKey,
} from "@/types/warehouse";

const VEHICLE_FILTERS = [
  { key: "all", label: "Ähli ulaglar" },
  { key: "10-AG-345", label: "Serdar N. (10-AG-345)" },
  { key: "12-AG-118", label: "Döwlet G. (12-AG-118)" },
];

function renderLoadingStatusBadge(status: WarehouseLoadingStatus) {
  if (status === "Taýýarlanýar") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Taýýarlanýar
        </Text>
      </View>
    );
  }
  if (status === "Bron edildi") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          Bron edildi
        </Text>
      </View>
    );
  }
  if (status === "Garaşylýar") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
        <Text className="text-[11.5px] font-semibold text-[#475569]">
          Garaşylýar
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        Ýüklendi ✓
      </Text>
    </View>
  );
}

export function WarehouseLoadingView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useWarehouseLoadingQuery();
  const checklistMutation = useUpdateLoadingChecklistMutation();
  const dispatchMutation = useDispatchLoadingOrderMutation();

  const [activeTab, setActiveTab] = useState<WarehouseLoadingTabKey>("all");
  const [selectedVehicle, setSelectedVehicle] = useState("all");
  const [vehicleMenuOpen, setVehicleMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("1024");
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [scanCode, setScanCode] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    const all = data?.orders ?? [];
    return all.filter((order) => {
      if (activeTab === "preparing" && order.status !== "Taýýarlanýar") {
        return false;
      }
      if (
        activeTab === "reserved" &&
        order.status !== "Bron edildi" &&
        order.status !== "Garaşylýar"
      ) {
        return false;
      }
      if (activeTab === "loaded" && order.status !== "Ýüklendi ✓") {
        return false;
      }
      if (
        selectedVehicle !== "all" &&
        order.vehiclePlate !== selectedVehicle
      ) {
        return false;
      }
      if (effectiveSearch) {
        const hay =
          `${order.orderCode} ${order.title} ${order.sku} ${order.driverName} ${order.customerLabel} ${order.vehiclePlate}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    });
  }, [data?.orders, activeTab, selectedVehicle, effectiveSearch]);

  useEffect(() => {
    if (filteredOrders.length === 0) return;
    if (!filteredOrders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(filteredOrders[0].id);
    }
  }, [filteredOrders, selectedOrderId]);

  const selectedOrder: WarehouseLoadingOrder | null =
    filteredOrders.find((o) => o.id === selectedOrderId) ??
    filteredOrders[0] ??
    null;

  const handleToggleChecklist = async (
    orderId: string,
    itemId: string,
    nextChecked: boolean
  ) => {
    try {
      await checklistMutation.mutateAsync({
        id: orderId,
        payload: { itemId, checked: nextChecked },
      });
    } catch {
      showToast("Barlag sanawyny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleDispatch = async (order: WarehouseLoadingOrder) => {
    try {
      const res = await dispatchMutation.mutateAsync(order.id);
      showToast(res.message, "success");
    } catch {
      showToast("Ýüklemäni tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleScanVerify = () => {
    const code = scanCode.trim().toLowerCase();
    if (!code) {
      showToast("Sargyt ýa-da SKU koduny giriziň", "error");
      return;
    }
    const found = (data?.orders ?? []).find(
      (o) =>
        o.orderCode.toLowerCase().includes(code) ||
        o.sku.toLowerCase().includes(code) ||
        o.id.toLowerCase() === code
    );
    if (found) {
      setSelectedOrderId(found.id);
      setScannerModalOpen(false);
      setScanCode("");
      showToast(`${found.orderCode} (${found.sku}) tapyldy we saýlandy`, "success");
    } else {
      showToast(`"${scanCode}" boýunça sargyt tapylmady`, "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Sargyt ýükleme sanawy ýüklenýär..." />
      </View>
    );
  }

  const { kpi, tabCounts } = data;

  const tabs: { key: WarehouseLoadingTabKey; label: string; count: number }[] =
    [
      { key: "all", label: "Ählisi", count: tabCounts.all },
      { key: "preparing", label: "Taýýarlanýar", count: tabCounts.preparing },
      { key: "reserved", label: "Bron edildi", count: tabCounts.reserved },
      { key: "loaded", label: "Ýüklendi", count: tabCounts.loaded },
    ];

  const currentVehicleLabel =
    VEHICLE_FILTERS.find((v) => v.key === selectedVehicle)?.label ??
    "Ähli ulaglar";

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sargyt ýüklemek
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Sargyt Ýüklemek we Eltip Berişe Taýýarlyk
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Tassyklanan sargytlary toplamak, ýükleme barlagy, nakladnoý
            taýýarlamak we eltip berijilere tabşyrmak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="warehouse.loading:export"
            label="Ýükleme sanawyny çap et (PDF)"
            variant="secondary"
            icon={<Printer size={15} color="#334155" />}
            onPress={() => printDocument("Ýükleme sanawy", [{ table: { headers: ["Sargyt","Haryt","Sany","Zona","Sürüji","Ulag","Müşderi","Salgy","Status"], rows: filteredOrders.map((r) => [r.orderCode, r.title, r.piecesText, r.zone, r.driverName, r.vehiclePlate, r.customerLabel, r.address, r.status]) } }])}
          />
          <Button
            label="Barcode / QR Skanerle"
            icon={<ScanBarcode size={15} color="#FFFFFF" />}
            onPress={() => setScannerModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Package size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ýüklenmeli sargytlar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingOrders} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Eltip berijilere tabşyrylmaly
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <PackageCheck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Taýýarlanan (Gaplanan)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.packedOrders} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Polkadan çykaryldy, gaplandy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ýüklenen (Şu gün)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.loadedToday} sargyt
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ulaglara ýüklendi • Ýolda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Birikdirilen ulaglar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.assignedVehicles} ulag
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Toyota HiAce • Serdar, Döwlet
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 54% / Right 46%) */}
      <View className={`crm-grid crm-half ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (54%): Selectable Order Cards */}
        <Card className={isWide ? "flex-[54] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Ýüklemäge Garaşýan Sargytlar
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

          {/* Search + Vehicle Dropdown */}
          <View className="flex-row items-center gap-3 mt-4 z-20">
            <View className="flex-1 flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Sargyt #, müşderi, eltip beriji ýa-da SKU boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setVehicleMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-700">
                  {currentVehicleLabel}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {vehicleMenuOpen && (
                <View className="absolute right-0 top-11 w-48 rounded-[10px] border border-[#E2E8F0] bg-white py-1 z-30 shadow-md">
                  {VEHICLE_FILTERS.map((v) => (
                    <Pressable
                      key={v.key}
                      onPress={() => {
                        setSelectedVehicle(v.key);
                        setVehicleMenuOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        selectedVehicle === v.key ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          selectedVehicle === v.key
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {v.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Order Cards List */}
          <View className="gap-3 mt-4">
            {filteredOrders.length === 0 ? (
              <View className="py-8">
                <EmptyState
                  title="Sargyt tapylmady"
                  description="Saýlanan filtr ýa-da gözleg şertine laýyk sargyt ýok."
                />
              </View>
            ) : (
              filteredOrders.map((order) => {
                const isSelected = selectedOrder?.id === order.id;
                return (
                  <Pressable
                    key={order.id}
                    onPress={() => setSelectedOrderId(order.id)}
                    accessibilityRole="button"
                    className={`rounded-[12px] p-3.5 border ${
                      isSelected
                        ? "bg-[#FEF2F2] border-[#991B1B] border-l-[3px]"
                        : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <Text className="text-[14px] font-bold text-slate-ink flex-1">
                        {order.title}
                      </Text>
                      {renderLoadingStatusBadge(order.status)}
                    </View>
                    <Text className="text-[12px] text-slate-600 mt-1.5">
                      {order.sku} • {order.piecesText} • {order.zone}
                    </Text>
                    <Text className="text-[12px] text-slate-muted mt-1">
                      Eltip beriji: {order.driverName} ({order.vehiclePlate})
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        {/* Right Card (46%): Loading Detail & Check-list */}
        <Card className={isWide ? "flex-[46] rounded-[12px]" : "rounded-[12px]"}>
          {!selectedOrder ? (
            <View className="py-8">
              <EmptyState
                title="Sargyt saýlanmady"
                description="Ýükleme jikme-jikligini görmek üçin çep tarapdan sargyt saýlaň."
              />
            </View>
          ) : (
            <View className="gap-4">
              {/* Header */}
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[16px] font-bold text-slate-ink flex-1">
                  Ýükleme Jikme-jikligi — {selectedOrder.orderCode}
                </Text>
                {renderLoadingStatusBadge(selectedOrder.status)}
              </View>

              {/* Soft Info Box */}
              <View className="rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 gap-2.5">
                <View className="flex-row items-start gap-3">
                  <Text className="w-[110px] text-[12.5px] text-slate-muted">
                    Müşderi
                  </Text>
                  <Text className="flex-1 text-[14px] font-semibold text-slate-ink">
                    {selectedOrder.customerLabel}
                  </Text>
                </View>

                <View className="flex-row items-start gap-3">
                  <Text className="w-[110px] text-[12.5px] text-slate-muted">
                    Salgy
                  </Text>
                  <Text className="flex-1 text-[14px] text-slate-ink">
                    {selectedOrder.address}
                  </Text>
                </View>

                <View className="flex-row items-start gap-3">
                  <Text className="w-[110px] text-[12.5px] text-slate-muted">
                    Ulag / Eltip beriji
                  </Text>
                  <Text className="flex-1 text-[14px] font-medium text-slate-ink">
                    {selectedOrder.driverName} • {selectedOrder.vehicleLabel}
                  </Text>
                </View>

                <View className="flex-row items-start gap-3">
                  <Text className="w-[110px] text-[12.5px] text-slate-muted">
                    Sklad ýeri
                  </Text>
                  <Text className="flex-1 text-[14px] font-medium text-slate-ink">
                    {selectedOrder.shelfDetail}
                  </Text>
                </View>

                <View className="flex-row items-start gap-3">
                  <Text className="w-[110px] text-[12.5px] text-slate-muted">
                    Töleg ýagdaýy
                  </Text>
                  <Text className="flex-1 text-[14px] font-semibold text-[#15803D]">
                    {selectedOrder.paymentStatusText}
                  </Text>
                </View>
              </View>

              {/* Check-list */}
              <View className="gap-2.5">
                <Text className="text-[14px] font-bold text-slate-ink">
                  Ýükleme Barlag Sanawy (Check-list)
                </Text>

                <View className="gap-2.5">
                  {selectedOrder.checklist.map((item) => (
                    <ActionPressable requires="warehouse.loading:edit" whenDenied="disable"
                      key={item.id}
                      onPress={() =>
                        handleToggleChecklist(
                          selectedOrder.id,
                          item.id,
                          !item.checked
                        )
                      }
                      accessibilityRole="checkbox"
                      className="flex-row items-center gap-2.5 py-0.5"
                    >
                      <View
                        className={`w-5 h-5 rounded-[5px] items-center justify-center border ${
                          item.checked
                            ? "bg-[#15803D] border-[#15803D]"
                            : "bg-white border-[#CBD5E1]"
                        }`}
                      >
                        {item.checked && <Check size={13} color="#FFFFFF" />}
                      </View>
                      <Text
                        className={`text-[14px] flex-1 ${
                          item.checked
                            ? "font-medium text-slate-ink"
                            : "text-slate-600"
                        }`}
                      >
                        {item.label}
                      </Text>
                    </ActionPressable>
                  ))}
                </View>
              </View>

              {/* Dashed Driver Confirmation Note Box */}
              <View className="rounded-[10px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-3">
                <Text className="text-[12.5px] text-slate-600">
                  {selectedOrder.driverConfirmText}
                </Text>
              </View>

              {/* Action Buttons */}
              <View className="gap-2.5">
                <Button requires="warehouse.loading:approve"
                  label={
                    selectedOrder.status === "Ýüklendi ✓"
                      ? "Ulaga ýüklendi ✓"
                      : "Ulaga ýüklendi diýip belle"
                  }
                  icon={<Check size={15} color="#FFFFFF" />}
                  loading={dispatchMutation.isPending}
                  disabled={selectedOrder.status === "Ýüklendi ✓"}
                  onPress={() => handleDispatch(selectedOrder)}
                  fullWidth
                />

                <View className="flex-row gap-2.5">
                  <View className="flex-1">
                    <Button requires="warehouse.loading:export"
                      label="Nakladnoý çap et (PDF)"
                      variant="secondary"
                      icon={<FileText size={14} color="#334155" />}
                      onPress={() => printDocument(`Nakladnoý ${selectedOrder.orderCode}`, [{ facts: [["Haryt", selectedOrder.title], ["SKU", selectedOrder.sku], ["Sany", selectedOrder.piecesText], ["Müşderi", selectedOrder.customerLabel], ["Salgy", selectedOrder.address], ["Sürüji", selectedOrder.driverName], ["Ulag", `${selectedOrder.vehicleLabel} ${selectedOrder.vehiclePlate}`], ["Töleg", selectedOrder.paymentStatusText]] }])}
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Eltip berijä jaň et"
                      variant="secondary"
                      icon={<Phone size={14} color="#334155" />}
                      onPress={() => callPhone(selectedOrder.driverPhone)}
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            </View>
          )}
        </Card>
      </View>

      {/* Barcode / QR Scanner Modal */}
      <ModalSheet
        visible={scannerModalOpen}
        title="Barcode / QR Skanerle"
        subtitle="Ýüklenýän sargydyň SKU ýa-da # belgisini skanirläň"
        onClose={() => setScannerModalOpen(false)}
      >
        <View className="gap-4">
          <View className="items-center py-4 rounded-[12px] bg-[#F8FAFC] border border-dashed border-[#CBD5E1] gap-2">
            <ScanBarcode size={42} color="#991B1B" />
            <Text className="text-[14px] text-slate-600">
              Mysal: #1024, #1025 ýa-da SKU-402
            </Text>
          </View>
          <TextInput
            value={scanCode}
            onChangeText={setScanCode}
            placeholder="Sargyt # ýa-da SKU giriziň..."
            placeholderTextColor="#94A3B8"
            className="border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-[#F8FAFC]"
          />
          <View className="flex-row flex-wrap justify-end gap-2.5">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setScannerModalOpen(false)}
            />
            <Button label="Barla we saýla" onPress={handleScanVerify} />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
