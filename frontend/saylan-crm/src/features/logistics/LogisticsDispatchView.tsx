import React, { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  CalendarClock,
  CheckCircle2,
  Package,
  Search,
  ShieldCheck,
  Truck,
  Users,
  Wrench,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateDeliveryTripMutation,
  useDispatchOrdersQuery,
  useRescheduleDeliveryMutation,
} from "@/hooks/useDispatchQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { branchLabel } from "@/types/crm";
import type { DispatchBucket, DispatchOrderItem } from "@/types/dispatch";

const BUCKET_TABS: { key: DispatchBucket | "all"; label: string }[] = [
  { key: "all", label: "Ählisi" },
  { key: "unscheduled", label: "Planlaşdyrylmadyk" },
  { key: "today", label: "Şu günki" },
  { key: "tomorrow", label: "Ertirki" },
  { key: "overdue", label: "Gijä galan" },
];

const TIME_SLOTS = ["10:00–13:00", "14:00–17:00", "17:00–20:00"];

export function LogisticsDispatchView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useDispatchOrdersQuery();
  const createTripMutation = useCreateDeliveryTripMutation();
  const rescheduleMutation = useRescheduleDeliveryMutation();

  const [bucket, setBucket] = useState<DispatchBucket | "all">("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");

  const [driverId, setDriverId] = useState<string>("");
  const [loaderIds, setLoaderIds] = useState<string[]>([]);
  const [assemblerIds, setAssemblerIds] = useState<string[]>([]);
  const [scheduledDate, setScheduledDate] = useState("2026-12-27");
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("2026-12-28");
  const [rescheduleReason, setRescheduleReason] = useState("");

  const items = data?.items ?? [];
  const crew = data?.crew ?? { drivers: [], loaders: [], assemblers: [] };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (bucket !== "all" && item.bucket !== bucket) return false;
      if (!q) return true;
      return (
        item.orderCode.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q)
      );
    });
  }, [items, bucket, search]);

  const selected: DispatchOrderItem | undefined =
    filtered.find((i) => i.id === selectedId) || filtered[0] || items[0];

  const toggleMulti = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    id: string
  ) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleAssignTrip = async () => {
    if (!selected) return;
    const chosenDriver = driverId || crew.drivers[0]?.id;
    if (!chosenDriver) {
      showToast("Woditel saýlaň", "error");
      return;
    }
    if (loaderIds.length === 0) {
      showToast("Azyndan 1 ýükçi saýlaň", "error");
      return;
    }
    if (selected.needsAssembly && assemblerIds.length === 0) {
      showToast("Bu zakaz üçin gurnaýjy gerek — gurnaýjy saýlaň", "error");
      return;
    }
    try {
      const res = await createTripMutation.mutateAsync({
        order_ids: [selected.id],
        scheduled_date: scheduledDate,
        time_slot: timeSlot,
        driver_id: chosenDriver,
        loader_ids: loaderIds,
        assembler_ids: assemblerIds,
      });
      showToast(
        res.message || `${selected.orderCode} üçin reýs we brigada bellenildi`,
        "success"
      );
    } catch (err) {
      showToast(apiErrorText(err, "Reýs döretmek başartmady"), "error");
    }
  };

  const handleReschedule = async () => {
    if (!selected || !rescheduleReason.trim()) {
      showToast("Başga güne geçirmegiň sebäbini ýazyň", "error");
      return;
    }
    try {
      const res = await rescheduleMutation.mutateAsync({
        id: selected.id,
        payload: {
          scheduled_date: rescheduleDate,
          time_slot: timeSlot,
          reason: rescheduleReason.trim(),
        },
      });
      setRescheduleOpen(false);
      setRescheduleReason("");
      showToast(res.message || "Dostawka başga güne geçirildi", "success");
    } catch (err) {
      showToast(apiErrorText(err, "Senäni üýtgetmek başartmady"), "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }
  if (isLoading || !data) {
    return <LoadingState label="Şäheriçi dostawka sanawy ýüklenýär..." />;
  }

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-1 min-w-[240px]">
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Şäheriçi Dostawka Dispetçeri
          </Text>
          <Text className="text-[14px] text-slate-muted mt-0.5">
            Her reýse Woditel, Ýükçi we Gurnaýjyny aýratyn belläň.
          </Text>
        </View>
        <View className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-slate-canvas border border-slate-border">
          <ShieldCheck size={14} color="#475569" />
          <Text className="text-[12px] font-medium text-slate-600">
            Woditel pul almaýar (töleg diňe 1 kassada)
          </Text>
        </View>
      </View>

      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Planlaşdyrylmadyk"
            value={`${items.filter((i) => i.bucket === "unscheduled").length} zakaz`}
            subtitle="Brigada garaşýar"
            icon={<Package size={18} color="#D97706" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu günki reýsler"
            value={`${items.filter((i) => i.bucket === "today").length} zakaz`}
            subtitle="Ýolda / ýüklenýär"
            icon={<Truck size={18} color="#2563EB" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Gijä galan"
            value={`${items.filter((i) => i.bucket === "overdue").length} zakaz`}
            subtitle="Gyssagly ylalaşmaly"
            icon={<CalendarClock size={18} color="#DC2626" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Elýeterli brigada"
            value={`${crew.drivers.length} / ${crew.loaders.length} / ${crew.assemblers.length}`}
            subtitle="Woditel / Ýükçi / Gurnaýjy"
            icon={<Users size={18} color="#16A34A" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[1.3]">
          <View className="flex-row flex-wrap items-center gap-2 mb-3">
            <View className="flex-1 min-w-[200px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Sargyt #, müşderi ýa-da salgy..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>
          </View>

          <View className="flex-row flex-wrap gap-2 mb-3">
            {BUCKET_TABS.map((t) => {
              const active = bucket === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setBucket(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    active
                      ? "bg-brand-light border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      active ? "text-brand" : "text-slate-600"
                    }`}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filtered.length === 0 ? (
            <EmptyState title="Dostawka tapylmady" />
          ) : (
            <View className="gap-2">
              {filtered.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSelectedId(item.id)}
                    className={`p-3.5 rounded-[12px] border ${
                      active
                        ? "bg-brand-light/50 border-brand"
                        : "bg-white border-slate-border active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1 min-w-0">
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {item.orderCode} • {item.productName}
                        </Text>
                        <Text className="text-[12px] text-slate-600 mt-0.5">
                          {item.customerName} ({item.customerPhone}) •{" "}
                          {branchLabel(item.branchCode)}
                        </Text>
                        <Text className="text-[12px] text-slate-muted mt-0.5">
                          {item.address} ({item.floorInfo} •{" "}
                          {item.hasElevator ? "Lift bar" : "Lift ýok"}) •{" "}
                          {item.boxesCount} korobka
                          {item.needsAssembly ? " • Gurnama gerek" : ""}
                        </Text>
                        {item.driverName ? (
                          <Text className="text-[11.5px] font-medium text-[#15803D] mt-1">
                            Woditel: {item.driverName} ({item.vehiclePlate})
                            {item.loaderNames?.length
                              ? ` • Ýükçi: ${item.loaderNames.join(", ")}`
                              : ""}
                            {item.assemblerNames?.length
                              ? ` • Gurnaýjy: ${item.assemblerNames.join(", ")}`
                              : ""}
                          </Text>
                        ) : null}
                      </View>
                      <Badge label={item.statusLabel} variant={item.statusVariant} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </Card>

        <Card className="w-full lg:flex-1">
          {!selected ? (
            <EmptyState title="Sargyt saýlaň" />
          ) : (
            <View className="gap-3.5">
              <View className="pb-3 border-b border-slate-100">
                <Text className="text-[16px] font-bold text-slate-ink">
                  Brigada bellemek — {selected.orderCode}
                </Text>
                <Text className="text-[12px] text-slate-muted mt-0.5">
                  {selected.customerName} • {selected.address} ({selected.floorInfo})
                </Text>
              </View>

              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Sene (ÝÝÝÝ-AA-GG)
                  </Text>
                  <TextInput
                    value={scheduledDate}
                    onChangeText={setScheduledDate}
                    className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[13px] text-slate-ink bg-white outline-none"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Wagt aralygy
                  </Text>
                  <View className="flex-row gap-1">
                    {TIME_SLOTS.map((slot) => {
                      const active = timeSlot === slot;
                      return (
                        <Pressable
                          key={slot}
                          onPress={() => setTimeSlot(slot)}
                          className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center px-1 ${
                            active
                              ? "bg-slate-ink border-slate-ink"
                              : "bg-white border-slate-border"
                          }`}
                        >
                          <Text
                            className={`text-[10.5px] font-semibold ${
                              active ? "text-white" : "text-slate-ink"
                            }`}
                            numberOfLines={1}
                          >
                            {slot.split("–")[0]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="text-[12px] font-semibold text-slate-700">
                  1. Woditel (Sürüji)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {crew.drivers.map((d) => {
                    const active = (driverId || crew.drivers[0]?.id) === d.id;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => setDriverId(d.id)}
                        className={`px-3 py-2 rounded-[8px] border ${
                          active
                            ? "bg-brand-light border-brand"
                            : "bg-white border-slate-border"
                        }`}
                      >
                        <Text
                          className={`text-[12px] font-semibold ${
                            active ? "text-brand" : "text-slate-ink"
                          }`}
                        >
                          {d.name} ({d.vehiclePlate})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="text-[12px] font-semibold text-slate-700">
                  2. Ýükçi (Aýratyn işgärler)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {crew.loaders.map((l) => {
                    const active = loaderIds.includes(l.id);
                    return (
                      <Pressable
                        key={l.id}
                        onPress={() => toggleMulti(loaderIds, setLoaderIds, l.id)}
                        className={`px-3 py-2 rounded-[8px] border ${
                          active
                            ? "bg-slate-ink border-slate-ink"
                            : "bg-white border-slate-border"
                        }`}
                      >
                        <Text
                          className={`text-[12px] font-semibold ${
                            active ? "text-white" : "text-slate-ink"
                          }`}
                        >
                          {l.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-1.5">
                <View className="flex-row items-center gap-1.5">
                  <Wrench size={13} color="#475569" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    3. Mebel gurnaýjy{" "}
                    {selected.needsAssembly ? "(Hökmany)" : "(Islege görä)"}
                  </Text>
                </View>
                <View className="flex-row flex-wrap gap-2">
                  {crew.assemblers.map((a) => {
                    const active = assemblerIds.includes(a.id);
                    return (
                      <Pressable
                        key={a.id}
                        onPress={() =>
                          toggleMulti(assemblerIds, setAssemblerIds, a.id)
                        }
                        className={`px-3 py-2 rounded-[8px] border ${
                          active
                            ? "bg-[#ECFDF5] border-[#16A34A]"
                            : "bg-white border-slate-border"
                        }`}
                      >
                        <Text
                          className={`text-[12px] font-semibold ${
                            active ? "text-[#15803D]" : "text-slate-ink"
                          }`}
                        >
                          {a.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-2 pt-2 border-t border-slate-100">
                <Button
                  requires="logistics.dispatch:approve"
                  label="Reýsi tassykla we brigada iber"
                  variant="primary"
                  icon={<CheckCircle2 size={16} color="#FFFFFF" />}
                  loading={createTripMutation.isPending}
                  onPress={handleAssignTrip}
                  fullWidth
                />
                <Button
                  requires="logistics.dispatch:edit"
                  label="Başga güne geçir"
                  variant="secondary"
                  icon={<CalendarClock size={15} color="#334155" />}
                  onPress={() => setRescheduleOpen(true)}
                  fullWidth
                />
              </View>
            </View>
          )}
        </Card>
      </View>

      <ModalSheet
        visible={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title={`Dostawkany başga güne geçirmek — ${selected?.orderCode || ""}`}
      >
        <View className="gap-3">
          <TextInput
            value={rescheduleDate}
            onChangeText={setRescheduleDate}
            placeholder="Täze sene (2026-12-28)"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={rescheduleReason}
            onChangeText={setRescheduleReason}
            placeholder="Sebäbi (mysal: Müşderi öýünde ýok)"
            multiline
            className="border border-slate-border rounded-[10px] p-3 min-h-[80px] text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button
            label="Senäni täzele"
            variant="primary"
            loading={rescheduleMutation.isPending}
            onPress={handleReschedule}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
