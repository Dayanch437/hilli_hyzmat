import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  MessageCircle,
  Search,
  Timer,
  X,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  useCompleteChecklistTaskMutation,
  useSellerChecklistQuery,
  useUpdateChecklistSubtasksMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { apiErrorText } from "@/lib/fileActions";
import { SellerChecklistSubTask, SellerChecklistTask } from "@/types/crm";

type ChecklistTab = "all" | "pending" | "in_progress" | "completed";
type CategoryFilter = "Möhletli" | "Düzgün boýunça" | "Sklad";

export function SellerChecklistView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useSellerChecklistQuery();
  const updateSubtasksMutation = useUpdateChecklistSubtasksMutation();
  const completeTaskMutation = useCompleteChecklistTaskMutation();

  const [activeTab, setActiveTab] = useState<ChecklistTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter | null>(
    null
  );
  const [selectedId, setSelectedId] = useState<string>("sc-4");

  const [subTasks, setSubTasks] = useState<SellerChecklistSubTask[]>([]);
  const [note, setNote] = useState("");
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const items = data?.items || [];
  const summary = data?.summary || {
    total: items.length,
    completed: items.filter((t) => t.status === "Tamamlandy").length,
    in_progress: items.filter((t) => t.status === "Işlenilýär").length,
    pending: items.filter((t) => t.status === "Garaşylýar").length,
    completion_pct: 50,
    active_task_label: "Sklad barlagy",
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "pending" && item.status !== "Garaşylýar") return false;
      if (activeTab === "in_progress" && item.status !== "Işlenilýär")
        return false;
      if (activeTab === "completed" && item.status !== "Tamamlandy")
        return false;

      if (categoryFilter && item.category !== categoryFilter) return false;

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.department.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeTab, categoryFilter, searchQuery]);

  const selectedTask: SellerChecklistTask | undefined =
    items.find((t) => t.id === selectedId) || filteredItems[0] || items[0];

  useEffect(() => {
    if (selectedTask) {
      setSubTasks(selectedTask.subTasks || []);
      setNote(selectedTask.note || "");
      setPhotoName(selectedTask.photoProofName);
    }
  }, [selectedTask?.id]);

  const handleToggleSubTask = (subId: string) => {
    if (!selectedTask) return;
    const next = subTasks.map((s) =>
      s.id === subId ? { ...s, completed: !s.completed } : s
    );
    setSubTasks(next);
    const previous = subTasks;
    updateSubtasksMutation.mutate(
      { id: selectedTask.id, sub_tasks: next },
      {
        onError: (err) => {
          setSubTasks(previous);
          showToast(apiErrorText(err, "Bellik ýatda saklanmady"), "error");
        },
      }
    );
  };

  const handleAttachPhoto = () => {
    if (Platform.OS === "web" && fileInputRef.current) {
      fileInputRef.current.click();
      return;
    }
    showToast("Surat goşmak häzirlikçe diňe web görnüşinde işleýär", "info");
  };

  const handleWebFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    showToast(`Foto subutnama goşuldy: ${file.name}`, "info");
  };

  const handleCompleteTask = async (sendWhatsapp = false) => {
    if (!selectedTask) return;
    try {
      const completedSubs = subTasks.map((s) => ({ ...s, completed: true }));
      await completeTaskMutation.mutateAsync({
        id: selectedTask.id,
        payload: {
          note:
            note.trim() ||
            "Diwanlar we krowatlar barlanyldy, sklad galyndysy tassyklandy.",
          sub_tasks: completedSubs,
          photo_name: photoName,
          send_whatsapp: sendWhatsapp,
        },
      });
      setSubTasks(completedSubs);
      showToast(
        sendWhatsapp
          ? "Tabşyryk tamamlandy we WhatsApp arkaly başlyga habar berildi!"
          : "Tabşyryk ýerine ýetirildi hökmünde bellendi!",
        "success"
      );
    } catch {
      showToast("Tabşyrygy tamamlamakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Gündelik iş porýadogy ýüklenýär..." />;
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
            Gündelik iş (Check-list)
          </Text>
        </View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Gündelik iş porýadogy (Check-list)
        </Text>
        <Text className="text-[14px] text-slate-muted mt-0.5">
          Şu günki ýerine ýetirilmeli tabşyryklar, gündelik iş tertibi we ýerine ýetiriş hasabaty.
        </Text>
      </View>

      <Grid>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Şu günki tabşyryklar"
            value={`${summary.total} tabşyryk`}
            subtitle="Şu günki jemi tabşyryk"
            icon={<ClipboardList size={18} color="#64748B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Ýerine ýetirildi"
            value={`${summary.completed} tamam`}
            subtitle={`${summary.completion_pct}% ýerine ýetirildi`}
            icon={<CheckCircle2 size={18} color="#10B981" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Häzir işlenilýär"
            value={`${summary.in_progress} dowam edýär`}
            subtitle={summary.active_task_label}
            icon={<Clock size={18} color="#F59E0B" />}
          />
        </GridItem>
        <GridItem mobile={2} tablet={4} desktop={3}>
          <KpiCard
            title="Garaşylýanlar"
            value={`${summary.pending} tabşyryk`}
            subtitle="Möhletli işler"
            icon={<Timer size={18} color="#64748B" />}
          />
        </GridItem>
      </Grid>

      <View className="crm-grid crm-split flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <Card className="w-full lg:flex-[1.38]">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Şu günki iş porýadogy (Check-list)
          </Text>

          <View className="flex-row flex-wrap gap-5 border-b border-slate-border mb-4">
            {(
              [
                { key: "all", label: `Ählisi (${summary.total})` },
                { key: "pending", label: `Garaşylýan (${summary.pending})` },
                {
                  key: "in_progress",
                  label: `Dowam edýär (${summary.in_progress})`,
                },
                {
                  key: "completed",
                  label: `Tamamlandy (${summary.completed})`,
                },
              ] as { key: ChecklistTab; label: string }[]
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
            <View className="flex-1 min-w-[180px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 bg-slate-canvas">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tabşyryk boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>
            {(["Möhletli", "Düzgün boýunça", "Sklad"] as CategoryFilter[]).map(
              (cat) => {
                const active = categoryFilter === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() =>
                      setCategoryFilter((prev) => (prev === cat ? null : cat))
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
                      {cat}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>

          <View className="gap-2.5">
            {filteredItems.length === 0 ? (
              <EmptyState
                title="Tabşyryk tapylmady"
                description="Bu süzgüç boýunça iş tapylmady."
              />
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedTask?.id === item.id;
                const isDone = item.status === "Tamamlandy";

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSelectedId(item.id)}
                    className={`p-3.5 rounded-[12px] border flex-row items-center justify-between gap-3 ${
                      isSelected
                        ? "border-brand/60 bg-brand-light/45"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-row items-start gap-3 flex-1">
                      <View
                        className={`w-5 h-5 mt-0.5 rounded-[5px] border items-center justify-center ${
                          isDone
                            ? "bg-status-success border-status-success"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {isDone ? <Check size={13} color="#FFFFFF" /> : null}
                      </View>
                      <View className="flex-1">
                        <Text
                          className={`text-[14px] font-semibold ${
                            isSelected ? "text-slate-ink" : "text-slate-ink"
                          }`}
                        >
                          {item.title}
                        </Text>
                        <Text className="text-[12px] text-slate-muted mt-0.5">
                          {item.subtitle}
                        </Text>
                      </View>
                    </View>

                    <Badge
                      label={item.status}
                      variant={
                        isDone
                          ? "success"
                          : item.status === "Işlenilýär"
                          ? "warning"
                          : "neutral"
                      }
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        <Card className="w-full lg:flex-1">
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Saýlanan tabşyryk jikme-jikligi
          </Text>

          {!selectedTask ? (
            <EmptyState title="Tabşyryk saýlaň" />
          ) : (
            <View className="gap-4">
              <View className="gap-2">
                <Text className="text-[16px] font-bold text-slate-ink leading-5">
                  {selectedTask.title}
                </Text>

                <View className="flex-row items-center flex-wrap gap-2">
                  <View
                    className={`flex-row items-center gap-1 px-2.5 py-1 rounded-[8px] border ${
                      selectedTask.status === "Tamamlandy"
                        ? "bg-[#ECFDF5] border-[#A7F3D0]"
                        : selectedTask.status === "Işlenilýär"
                        ? "bg-[#FEF9C3] border-[#FDE047]"
                        : "bg-slate-100 border-slate-border"
                    }`}
                  >
                    <Clock
                      size={12}
                      color={
                        selectedTask.status === "Tamamlandy"
                          ? "#047857"
                          : selectedTask.status === "Işlenilýär"
                          ? "#A16207"
                          : "#475569"
                      }
                    />
                    <Text
                      className={`text-[12px] font-semibold ${
                        selectedTask.status === "Tamamlandy"
                          ? "text-[#047857]"
                          : selectedTask.status === "Işlenilýär"
                          ? "text-[#A16207]"
                          : "text-slate-600"
                      }`}
                    >
                      {selectedTask.status}
                    </Text>
                  </View>
                  {selectedTask.deadlineLabel ? (
                    <Text className="text-[12px] text-slate-muted font-medium">
                      • Möhleti: {selectedTask.deadlineLabel}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 gap-1.5">
                <Text className="text-[14px] text-slate-ink">
                  <Text className="font-bold">Ugur: </Text>
                  {selectedTask.department}
                </Text>
                <Text className="text-[14px] text-slate-ink">
                  <Text className="font-bold">Gözegçi: </Text>
                  {selectedTask.supervisor}
                </Text>
                <Text className="text-[14px] text-slate-ink">
                  <Text className="font-bold">Sagat möhleti: </Text>
                  {selectedTask.deadline || "16:00"}
                </Text>
              </View>

              <View className="gap-2">
                {subTasks.map((sub) => (
                  <ActionPressable requires="seller.checklist:edit" whenDenied="disable"
                    key={sub.id}
                    onPress={() => handleToggleSubTask(sub.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: sub.completed }}
                    className="flex-row items-center justify-between py-1.5 gap-3"
                  >
                    <View className="flex-row items-center gap-2.5 flex-1">
                      <View
                        className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                          sub.completed
                            ? "bg-status-success border-status-success"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {sub.completed ? (
                          <Check size={13} color="#FFFFFF" />
                        ) : null}
                      </View>
                      <Text
                        className={`text-[14px] flex-1 ${
                          sub.completed
                            ? "text-slate-ink font-medium"
                            : "text-slate-600"
                        }`}
                      >
                        {sub.label}
                      </Text>
                    </View>
                    {sub.metaRight ? (
                      <Text className="text-[12px] font-medium text-slate-muted">
                        {sub.metaRight}
                      </Text>
                    ) : null}
                  </ActionPressable>
                ))}
              </View>

              {Platform.OS === "web" ? (
                // @ts-ignore web-only native input element
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={handleWebFileChange}
                />
              ) : null}

              <View className="gap-2">
                <Pressable
                  onPress={handleAttachPhoto}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 border border-dashed border-slate-300 bg-slate-canvas rounded-[10px] py-1.5 min-h-[44px] lg:min-h-[36px] px-4 active:bg-slate-100"
                >
                  <Camera size={16} color="#475569" />
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    Foto subutnama goş (Sklad suraty)
                  </Text>
                </Pressable>

                {photoName ? (
                  <View className="flex-row items-center justify-between bg-[#ECFDF5] border border-[#A7F3D0] rounded-[8px] px-3 py-2">
                    <Text
                      className="text-[12px] font-medium text-[#047857] flex-1 pr-2"
                      numberOfLines={1}
                    >
                      Goşuldy: {photoName}
                    </Text>
                    <Pressable
                      onPress={() => setPhotoName(undefined)}
                      accessibilityLabel="Suraty aýyr"
                    >
                      <X size={14} color="#047857" />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              <TextInput
                value={note}
                onChangeText={setNote}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                placeholder="Bellik ýazyň... (Diwanlar we krowatlar barlanyldy, şkaflar hasaplanýar)"
                placeholderTextColor="#94A3B8"
                className="border border-slate-border rounded-[10px] p-3 min-h-[84px] text-[14px] text-slate-ink bg-white outline-none"
              />

              <View className="gap-2.5">
                <Button requires="seller.checklist:edit"
                  label="Tabşyrygy ýerine ýetirdim diýip belle"
                  variant="primary"
                  icon={<Check size={16} color="#FFFFFF" />}
                  loading={completeTaskMutation.isPending}
                  onPress={() => handleCompleteTask(false)}
                  fullWidth
                />

                <ActionPressable requires="seller.checklist:edit"
                  onPress={() => handleCompleteTask(true)}
                  disabled={completeTaskMutation.isPending}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 min-h-[44px] lg:min-h-[36px] px-4 py-2.5 rounded-[10px] bg-[#ECFDF5] border border-[#86EFAC] active:bg-[#DCFCE7]"
                >
                  <MessageCircle size={16} color="#16A34A" />
                  <Text className="text-[14px] font-semibold text-[#15803D]">
                    WhatsApp arkaly habar ber
                  </Text>
                </ActionPressable>
              </View>
            </View>
          )}
        </Card>
      </View>
    </View>
  );
}
