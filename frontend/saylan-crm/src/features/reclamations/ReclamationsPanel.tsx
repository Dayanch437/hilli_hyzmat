import React, { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  ReclamationFaultStage,
  ReclamationItem,
  ReclamationKind,
  useCreateReclamationMutation,
  useReclamationsQuery,
  useResolveReclamationMutation,
} from "@/hooks/useReclamationQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { BRANCH_OPTIONS, BranchCode, branchLabel } from "@/types/crm";

const KIND_OPTIONS: { value: ReclamationKind; label: string }[] = [
  { value: "damage", label: "Brak / Döwük" },
  { value: "missing_part", label: "Detal ýetmeýär" },
  { value: "wrong_item", label: "Ýalňyş reňk / haryt" },
  { value: "return", label: "Gaýtaryş" },
];

const FAULT_STAGES: { value: ReclamationFaultStage; label: string }[] = [
  { value: "production", label: "Önümçilik" },
  { value: "warehouse", label: "Sklad" },
  { value: "loading", label: "Ýükleme" },
  { value: "transit", label: "Ýolda" },
  { value: "assembly", label: "Gurnama" },
];

function kindLabel(k: ReclamationKind): string {
  return KIND_OPTIONS.find((o) => o.value === k)?.label ?? k;
}

function faultLabel(s?: ReclamationFaultStage): string {
  if (!s) return "—";
  return FAULT_STAGES.find((o) => o.value === s)?.label ?? s;
}

export function ReclamationsPanel() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useReclamationsQuery();
  const createMutation = useCreateReclamationMutation();
  const resolveMutation = useResolveReclamationMutation();

  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "resolved">(
    "all"
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<ReclamationItem | null>(
    null
  );
  const [resolutionNote, setResolutionNote] = useState("");

  const [orderCode, setOrderCode] = useState("");
  const [branchCode, setBranchCode] = useState<BranchCode>("MAG-1");
  const [customerName, setCustomerName] = useState("");
  const [productName, setProductName] = useState("");
  const [kind, setKind] = useState<ReclamationKind>("damage");
  const [faultStage, setFaultStage] =
    useState<ReclamationFaultStage>("transit");
  const [description, setDescription] = useState("");

  const items = data?.items ?? [];

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (statusFilter === "open") return item.status !== "resolved";
        if (statusFilter === "resolved") return item.status === "resolved";
        return true;
      }),
    [items, statusFilter]
  );

  const handleCreate = async () => {
    if (!orderCode.trim() || !description.trim()) {
      showToast("Sargyt belgisini we problema beýanyny giriziň", "error");
      return;
    }
    try {
      const res = await createMutation.mutateAsync({
        order_code: orderCode.trim(),
        branch_code: branchCode,
        customer_name: customerName.trim() || "Müşderi",
        product_name: productName.trim() || "Mebel",
        kind,
        fault_stage: faultStage,
        description: description.trim(),
      });
      setCreateOpen(false);
      setOrderCode("");
      setCustomerName("");
      setProductName("");
      setDescription("");
      showToast(`Reklamasiýa ${res.reclamation.code} açyldy`, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Reklamasiýa açmak başartmady"), "error");
    }
  };

  const handleResolve = async () => {
    if (!resolveTarget || !resolutionNote.trim()) {
      showToast("Çözüw belligini ýazyň", "error");
      return;
    }
    try {
      await resolveMutation.mutateAsync({
        id: resolveTarget.id,
        resolution_note: resolutionNote.trim(),
      });
      showToast(`${resolveTarget.code} çözüldi diýip ýapyldy`, "success");
      setResolveTarget(null);
      setResolutionNote("");
    } catch (err) {
      showToast(apiErrorText(err, "Ýapmak başartmady"), "error");
    }
  };

  if (!data && !isLoading) return <ErrorState onRetry={() => refetch()} />;
  if (isLoading || !data) {
    return <LoadingState label="Reklamasiýalar ýüklenýär..." />;
  }

  return (
    <View className="gap-3">
      <Card>
        <View className="flex-row flex-wrap items-center justify-between gap-2.5 mb-3">
          <View className="flex-row flex-wrap gap-2">
            {(
              [
                { key: "all" as const, label: `Ählisi (${items.length})` },
                {
                  key: "open" as const,
                  label: `Açyk (${items.filter((i) => i.status !== "resolved").length})`,
                },
                {
                  key: "resolved" as const,
                  label: `Çözüldi (${items.filter((i) => i.status === "resolved").length})`,
                },
              ]
            ).map((t) => {
              const active = statusFilter === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setStatusFilter(t.key)}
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

          <Button
            label="Täze reklamasiýa"
            variant="primary"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateOpen(true)}
          />
        </View>

        {filtered.length === 0 ? (
          <EmptyState
            title="Reklamasiýa ýok"
            description="Saýlanan süzgüç boýunça brak ýa-da şikaýat ýazgysy ýok."
          />
        ) : (
          <View className="gap-2.5">
            {filtered.map((item) => {
              const resolved = item.status === "resolved";
              return (
                <View
                  key={item.id}
                  className="p-3.5 rounded-[12px] border border-slate-border bg-white gap-2"
                >
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <View className="flex-row items-center gap-2 flex-wrap">
                        <AlertTriangle
                          size={14}
                          color={resolved ? "#16A34A" : "#DC2626"}
                        />
                        <Text className="text-[13px] font-bold text-slate-ink">
                          {item.code} • {item.orderCode}
                        </Text>
                        <Text className="text-[12px] text-slate-muted">
                          {branchLabel(item.branchCode)} • {kindLabel(item.kind)} •
                          Etap: {faultLabel(item.faultStage)}
                        </Text>
                      </View>
                      <Text className="text-[14px] font-semibold text-slate-ink mt-1">
                        {item.productName} — {item.customerName}
                      </Text>
                      <Text className="text-[13px] text-slate-600 mt-0.5">
                        {item.description}
                      </Text>
                      {item.resolutionNote ? (
                        <Text className="text-[12px] text-[#15803D] font-medium mt-1">
                          Çözüw: {item.resolutionNote}
                        </Text>
                      ) : null}
                    </View>
                    <Badge
                      label={resolved ? "Çözüldi" : "Açyk"}
                      variant={resolved ? "success" : "danger"}
                    />
                  </View>

                  {!resolved ? (
                    <View className="flex-row justify-end pt-1 border-t border-slate-100">
                      <Button
                        label="Çözüldi diýip ýap"
                        variant="secondary"
                        icon={<CheckCircle2 size={14} color="#15803D" />}
                        onPress={() => setResolveTarget(item)}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <ModalSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Täze reklamasiýa açmak"
        subtitle="Brak, ýetmeýän detal ýa-da müşderi gaýtaryşyny belläň"
      >
        <View className="gap-3">
          <View className="flex-row gap-2">
            {BRANCH_OPTIONS.map((b) => {
              const active = branchCode === b.value;
              return (
                <Pressable
                  key={b.value}
                  onPress={() => setBranchCode(b.value)}
                  className={`flex-1 h-10 rounded-[8px] border items-center justify-center ${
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
                    {b.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={orderCode}
            onChangeText={setOrderCode}
            placeholder="Sargyt belgisi (mysal: #1024) *"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={customerName}
            onChangeText={setCustomerName}
            placeholder="Müşderiniň ady"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <TextInput
            value={productName}
            onChangeText={setProductName}
            placeholder="Mebel ady"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />

          <View className="flex-row flex-wrap gap-1.5">
            {KIND_OPTIONS.map((opt) => {
              const active = kind === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setKind(opt.value)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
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

          <View className="gap-1">
            <Text className="text-[12px] font-medium text-slate-600">
              Haýsy etapda ýüze çykdy?
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {FAULT_STAGES.map((st) => {
                const active = faultStage === st.value;
                return (
                  <Pressable
                    key={st.value}
                    onPress={() => setFaultStage(st.value)}
                    className={`px-2.5 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-slate-ink border-slate-ink"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[11.5px] font-semibold ${
                        active ? "text-white" : "text-slate-ink"
                      }`}
                    >
                      {st.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Problemanyň beýany *"
            placeholderTextColor="#94A3B8"
            multiline
            className="border border-slate-border rounded-[10px] p-3 min-h-[80px] text-[14px] text-slate-ink bg-white outline-none"
          />

          <Button
            label="Reklamasiýany aç"
            variant="primary"
            loading={createMutation.isPending}
            onPress={handleCreate}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Çözüw ýazmak — ${resolveTarget?.code || ""}`}
      >
        <View className="gap-3">
          <TextInput
            value={resolutionNote}
            onChangeText={setResolutionNote}
            placeholder="Näme edildi? (mysal: Täze detal iberildi we gurnaldy) *"
            placeholderTextColor="#94A3B8"
            multiline
            className="border border-slate-border rounded-[10px] p-3 min-h-[80px] text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button
            label="Çözüldi diýip ýap"
            variant="primary"
            loading={resolveMutation.isPending}
            onPress={handleResolve}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
