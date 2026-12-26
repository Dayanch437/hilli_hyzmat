import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  CheckCircle2,
  ClipboardCheck,
  Factory,
  FileText,
  PackageCheck,
  Plus,
  Ruler,
  Search,
  Upload,
} from "lucide-react-native";
import { AppShell, NavItem } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { FileField } from "@/components/ui/FileField";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateProductionOrderMutation,
  useProductionOrdersQuery,
  useUpdateProductionStageMutation,
  useUploadProductionDrawingMutation,
} from "@/hooks/useProductionQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { BRANCH_OPTIONS, BranchCode, branchLabel } from "@/types/crm";
import {
  PRODUCTION_STAGES,
  ProductionStage,
  stageMeta,
} from "@/types/production";

const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Önümçilik & Ölçeg",
    icon: (c) => <Factory size={18} color={c} />,
  },
];

export function ProductionDashboardView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useProductionOrdersQuery("all");
  const createMutation = useCreateProductionOrderMutation();
  const stageMutation = useUpdateProductionStageMutation();
  const drawingMutation = useUploadProductionDrawingMutation();

  const [stageFilter, setStageFilter] = useState<ProductionStage | "all">("all");
  const [branchFilter, setBranchFilter] = useState<BranchCode | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>("");

  const [dimensionsDraft, setDimensionsDraft] = useState("");
  const [materialsDraft, setMaterialsDraft] = useState("");
  const [drawingFile, setDrawingFile] = useState<File | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newBranch, setNewBranch] = useState<BranchCode>("MAG-1");
  const [newKind, setNewKind] = useState<"custom" | "production">("custom");
  const [newCustomer, setNewCustomer] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newProduct, setNewProduct] = useState("");
  const [newDimensions, setNewDimensions] = useState("");
  const [newMaterials, setNewMaterials] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (stageFilter !== "all" && item.stage !== stageFilter) return false;
      if (branchFilter !== "all" && item.branchCode !== branchFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.orderCode.toLowerCase().includes(q) ||
        item.productName.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q)
      );
    });
  }, [items, stageFilter, branchFilter, searchQuery]);

  const selected =
    filtered.find((i) => i.id === selectedId) ||
    items.find((i) => i.id === selectedId) ||
    filtered[0] ||
    items[0];

  useEffect(() => {
    if (!selected) return;
    setDimensionsDraft(selected.dimensionsSpec || "");
    setMaterialsDraft(selected.materialNotes || "");
    setDrawingFile(null);
  }, [selected?.id, selected?.dimensionsSpec, selected?.materialNotes]);

  const counts = useMemo(() => {
    let measuring = 0;
    let inWork = 0;
    let qc = 0;
    let handed = 0;
    for (const item of items) {
      if (item.stage === "measuring") measuring += 1;
      else if (item.stage === "qc_passed") qc += 1;
      else if (item.stage === "handed_to_warehouse") handed += 1;
      else inWork += 1;
    }
    return { measuring, inWork, qc, handed };
  }, [items]);

  const handleSaveDetails = async () => {
    if (!selected) return;
    try {
      await stageMutation.mutateAsync({
        id: selected.id,
        payload: {
          stage: selected.stage,
          dimensions_spec: dimensionsDraft.trim(),
          material_notes: materialsDraft.trim(),
        },
      });
      showToast(`${selected.code} ölçeg we material maglumaty ýatda saklandy`, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Ýatda saklamak başartmady"), "error");
    }
  };

  const handleAdvanceStage = async () => {
    if (!selected) return;
    const meta = stageMeta(selected.stage);
    if (!meta.nextStage) return;
    try {
      await stageMutation.mutateAsync({
        id: selected.id,
        payload: {
          stage: meta.nextStage,
          dimensions_spec: dimensionsDraft.trim(),
          material_notes: materialsDraft.trim(),
        },
      });
      showToast(
        `${selected.code} → ${stageMeta(meta.nextStage).label}`,
        "success"
      );
    } catch (err) {
      showToast(apiErrorText(err, "Etapy üýtgetmek başartmady"), "error");
    }
  };

  const handleUploadDrawing = async () => {
    if (!selected || !drawingFile) return;
    try {
      await drawingMutation.mutateAsync({ id: selected.id, file: drawingFile });
      setDrawingFile(null);
      showToast("Çyzgy / ölçeg faýly ýüklendi", "success");
    } catch (err) {
      showToast(apiErrorText(err, "Çyzgy ýüklemek başartmady"), "error");
    }
  };

  const handleCreate = async () => {
    if (!newCustomer.trim() || !newProduct.trim()) {
      showToast("Müşderiniň adyny we mebel adyny giriziň", "error");
      return;
    }
    try {
      const res = await createMutation.mutateAsync({
        branch_code: newBranch,
        order_kind: newKind,
        customer_name: newCustomer.trim(),
        customer_phone: newPhone.trim(),
        product_name: newProduct.trim(),
        dimensions_spec: newDimensions.trim() || undefined,
        material_notes: newMaterials.trim() || undefined,
        due_date: newDueDate.trim() || undefined,
      });
      setSelectedId(res.order.id);
      setCreateOpen(false);
      setNewCustomer("");
      setNewPhone("");
      setNewProduct("");
      setNewDimensions("");
      setNewMaterials("");
      setNewDueDate("");
      showToast(`Önümçilik buýrugy ${res.order.code} döredildi`, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Buýruk döretmek başartmady"), "error");
    }
  };

  const selectedMeta = selected ? stageMeta(selected.stage) : null;
  const currentStageIndex = selected
    ? PRODUCTION_STAGES.findIndex((s) => s.key === selected.stage)
    : -1;

  return (
    <AppShell
      navItems={NAV_ITEMS}
      activeKey="dashboard"
      onSelectNav={() => {}}
      panelTitle="Önümçilik & Individual Zakazlar"
      searchPlaceholder="PRD #, zakaz ýa-da müşderi gözleg..."
    >
      {!data && !isLoading ? (
        <ErrorState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <LoadingState label="Önümçilik we individual zakazlar ýüklenýär..." />
      ) : (
        <View className="gap-3 lg:gap-4">
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <View className="flex-1 min-w-[240px]">
              <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
                Önümçilik we Individual Zakazlar
              </Text>
              <Text className="text-[14px] text-slate-muted mt-0.5">
                Ölçeg (Zamer), çyzgy tassyklama, kesim, ýygnaýyş, OTK we 1 Merkezi Sklada tabşyrmak.
              </Text>
            </View>
            <Button
              requires="production.dashboard:edit"
              label="Täze önümçilik buýrugy"
              variant="primary"
              icon={<Plus size={16} color="#FFFFFF" />}
              onPress={() => setCreateOpen(true)}
            />
          </View>

          <Grid>
            <GridItem mobile={2} tablet={4} desktop={3}>
              <KpiCard
                title="Ölçegde (Zamer)"
                value={`${counts.measuring} zakaz`}
                subtitle="Zamerşik / Dizaýner nobaty"
                icon={<Ruler size={18} color="#D97706" />}
              />
            </GridItem>
            <GridItem mobile={2} tablet={4} desktop={3}>
              <KpiCard
                title="Önümçilikde"
                value={`${counts.inWork} zakaz`}
                subtitle="Çyzgy, kesim we ýygnaýyş"
                icon={<Factory size={18} color="#2563EB" />}
              />
            </GridItem>
            <GridItem mobile={2} tablet={4} desktop={3}>
              <KpiCard
                title="OTK geçdi"
                value={`${counts.qc} zakaz`}
                subtitle="Sklada tabşyrmaga taýýar"
                icon={<ClipboardCheck size={18} color="#16A34A" />}
              />
            </GridItem>
            <GridItem mobile={2} tablet={4} desktop={3}>
              <KpiCard
                title="Sklada tabşyryldy"
                value={`${counts.handed} zakaz`}
                subtitle="1 Merkezi Sklad kabul etdi"
                icon={<PackageCheck size={18} color="#64748B" />}
              />
            </GridItem>
          </Grid>

          <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
            <Card className="w-full lg:flex-[1.35]">
              <View className="flex-row flex-wrap items-center gap-2 mb-3">
                <View className="flex-1 min-w-[200px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas">
                  <Search size={15} color="#94A3B8" />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="PRD #, sargyt # ýa-da müşderi..."
                    placeholderTextColor="#94A3B8"
                    className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
                  />
                </View>
                {(
                  [
                    { value: "all" as const, label: "Ähli magazin" },
                    ...BRANCH_OPTIONS,
                  ]
                ).map((br) => {
                  const active = branchFilter === br.value;
                  return (
                    <Pressable
                      key={br.value}
                      onPress={() => setBranchFilter(br.value)}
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
                        {br.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-3"
              >
                <View className="flex-row gap-2 pb-1">
                  <Pressable
                    onPress={() => setStageFilter("all")}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: stageFilter === "all" }}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      stageFilter === "all"
                        ? "bg-brand-light border-brand"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        stageFilter === "all" ? "text-brand" : "text-slate-600"
                      }`}
                    >
                      Ählisi ({items.length})
                    </Text>
                  </Pressable>
                  {PRODUCTION_STAGES.map((st) => {
                    const active = stageFilter === st.key;
                    const count = items.filter((i) => i.stage === st.key).length;
                    return (
                      <Pressable
                        key={st.key}
                        onPress={() => setStageFilter(st.key)}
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
                          {st.shortLabel} ({count})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>

              {filtered.length === 0 ? (
                <EmptyState
                  title="Buýruk tapylmady"
                  description="Saýlanan etap ýa-da magazin boýunça önümçilik zakazy ýok."
                />
              ) : (
                <View className="gap-2">
                  {filtered.map((item) => {
                    const meta = stageMeta(item.stage);
                    const isSelected = selected?.id === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setSelectedId(item.id)}
                        className={`p-3.5 rounded-[12px] border ${
                          isSelected
                            ? "bg-brand-light/50 border-brand"
                            : "bg-white border-slate-border active:bg-slate-50"
                        }`}
                      >
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1 min-w-0">
                            <View className="flex-row items-center gap-2 flex-wrap">
                              <Text className="text-[13px] font-bold text-slate-ink">
                                {item.code}
                              </Text>
                              <Text className="text-[12px] text-slate-muted">
                                {item.orderCode} • {branchLabel(item.branchCode)} •{" "}
                                {item.orderKind === "custom"
                                  ? "Individual"
                                  : "Öz önümçilik"}
                              </Text>
                            </View>
                            <Text
                              className="text-[15px] font-semibold text-slate-ink mt-1"
                              numberOfLines={1}
                            >
                              {item.productName}
                            </Text>
                            <Text className="text-[12px] text-slate-muted mt-0.5">
                              {item.customerName} ({item.customerPhone}) • Möhlet:{" "}
                              {item.dueDate || "—"}
                            </Text>
                          </View>
                          <Badge label={meta.shortLabel} variant={meta.variant} />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Card>

            <Card className="w-full lg:flex-1">
              {!selected || !selectedMeta ? (
                <EmptyState title="Önümçilik buýrugyny saýlaň" />
              ) : (
                <View className="gap-4">
                  <View className="flex-row items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <View className="flex-1">
                      <Text className="text-[16px] font-bold text-slate-ink">
                        {selected.code} — {selected.productName}
                      </Text>
                      <Text className="text-[12px] text-slate-muted mt-0.5">
                        {selected.customerName} • {selected.customerPhone} •{" "}
                        {branchLabel(selected.branchCode)}
                      </Text>
                    </View>
                    <Badge
                      label={selectedMeta.shortLabel}
                      variant={selectedMeta.variant}
                    />
                  </View>

                  <View className="gap-1.5">
                    <Text className="text-[12px] font-semibold text-slate-600">
                      Önümçilik zynjyry
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {PRODUCTION_STAGES.map((st, idx) => {
                        const done = idx < currentStageIndex;
                        const active = idx === currentStageIndex;
                        return (
                          <View
                            key={st.key}
                            className={`px-2.5 py-1 rounded-[8px] border ${
                              active
                                ? "bg-brand border-brand"
                                : done
                                ? "bg-[#ECFDF5] border-[#86EFAC]"
                                : "bg-slate-canvas border-slate-border"
                            }`}
                          >
                            <Text
                              className={`text-[11px] font-semibold ${
                                active
                                  ? "text-white"
                                  : done
                                  ? "text-[#15803D]"
                                  : "text-slate-muted"
                              }`}
                            >
                              {idx + 1}. {st.shortLabel}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  <View className="gap-2.5">
                    <View>
                      <Text className="text-[12px] font-medium text-slate-600 mb-1">
                        Ölçeg maglumatlary (Zamer)
                      </Text>
                      <TextInput
                        value={dimensionsDraft}
                        onChangeText={setDimensionsDraft}
                        multiline
                        numberOfLines={3}
                        placeholder="Mysal: Ini 280 sm × Boýy 240 sm × Çuňlugy 60 sm, çep burç..."
                        placeholderTextColor="#94A3B8"
                        className="border border-slate-border rounded-[10px] p-3 text-[13px] text-slate-ink bg-white min-h-[76px] outline-none"
                      />
                    </View>

                    <View>
                      <Text className="text-[12px] font-medium text-slate-600 mb-1">
                        Material we furnitura bellikleri
                      </Text>
                      <TextInput
                        value={materialsDraft}
                        onChangeText={setMaterialsDraft}
                        multiline
                        numberOfLines={2}
                        placeholder="MDF 18mm ak mat, Blum petlýa, gara tutawaç..."
                        placeholderTextColor="#94A3B8"
                        className="border border-slate-border rounded-[10px] p-3 text-[13px] text-slate-ink bg-white min-h-[60px] outline-none"
                      />
                    </View>

                    <Button
                      requires="production.dashboard:edit"
                      label="Ölçeg we materialy ýatda sakla"
                      variant="secondary"
                      loading={stageMutation.isPending}
                      onPress={handleSaveDetails}
                      fullWidth
                    />
                  </View>

                  <View className="pt-2 border-t border-slate-100 gap-2">
                    {selected.drawingName ? (
                      <View className="flex-row items-center gap-2 bg-slate-canvas border border-slate-border rounded-[10px] px-3 py-2">
                        <FileText size={15} color="#475569" />
                        <Text
                          className="text-[12px] font-medium text-slate-ink flex-1"
                          numberOfLines={1}
                        >
                          Çyzgy: {selected.drawingName}
                        </Text>
                      </View>
                    ) : null}

                    <FileField
                      label="Çyzgy / Zamer faýly (PDF ýa-da surat)"
                      accept=".pdf,.jpg,.jpeg,.png"
                      file={drawingFile}
                      onChange={setDrawingFile}
                    />
                    {drawingFile ? (
                      <Button
                        requires="production.dashboard:edit"
                        label="Çyzgyny ugrat"
                        variant="secondary"
                        icon={<Upload size={15} color="#1E293B" />}
                        loading={drawingMutation.isPending}
                        onPress={handleUploadDrawing}
                        fullWidth
                      />
                    ) : null}
                  </View>

                  {selectedMeta.nextStage && selectedMeta.nextActionLabel ? (
                    <View className="pt-2 border-t border-slate-100">
                      <Button
                        requires="production.dashboard:approve"
                        label={selectedMeta.nextActionLabel}
                        variant="primary"
                        icon={<CheckCircle2 size={16} color="#FFFFFF" />}
                        loading={stageMutation.isPending}
                        onPress={handleAdvanceStage}
                        fullWidth
                      />
                    </View>
                  ) : (
                    <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#86EFAC] rounded-[10px] p-3">
                      <PackageCheck size={16} color="#15803D" />
                      <Text className="text-[13px] font-semibold text-[#15803D]">
                        Taýýar önüm 1 Merkezi Sklada tabşyryldy.
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </Card>
          </View>
        </View>
      )}

      <ModalSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Täze önümçilik / individual zakaz"
        subtitle="Ölçeg (Zamer) ýa-da öz önümçilik buýrugyny açyň"
      >
        <View className="gap-3">
          <View className="flex-row gap-2">
            {BRANCH_OPTIONS.map((opt) => {
              const active = newBranch === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setNewBranch(opt.value)}
                  className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row gap-2">
            {(
              [
                { value: "custom" as const, label: "Individual zakaz" },
                { value: "production" as const, label: "Öz önümçilik" },
              ]
            ).map((opt) => {
              const active = newKind === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setNewKind(opt.value)}
                  className={`flex-1 h-11 lg:h-9 rounded-[8px] border items-center justify-center ${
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={newCustomer}
            onChangeText={setNewCustomer}
            placeholder="Müşderiniň ady *"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={newPhone}
            onChangeText={setNewPhone}
            placeholder="Telefon belgi (+993...)"
            placeholderTextColor="#94A3B8"
            keyboardType="phone-pad"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={newProduct}
            onChangeText={setNewProduct}
            placeholder="Mebel ady (mysal: Aşhana garnitury 3.2m) *"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={newDimensions}
            onChangeText={setNewDimensions}
            placeholder="Başlangyç ölçeg bellikleri"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={newMaterials}
            onChangeText={setNewMaterials}
            placeholder="Material / reňk islegi"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={newDueDate}
            onChangeText={setNewDueDate}
            placeholder="Taýýar bolmaly sene (mysal: 2027-01-10)"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />

          <Button
            label="Buýrugy döret"
            variant="primary"
            loading={createMutation.isPending}
            onPress={handleCreate}
            fullWidth
          />
        </View>
      </ModalSheet>
    </AppShell>
  );
}
