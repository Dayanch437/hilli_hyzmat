import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  AlertTriangle,
  Camera,
  Check,
  ClipboardCheck,
  History,
  Lightbulb,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  useCashierChecklistQuery,
  useCompleteCashierChecklistMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { CashierChecklistSubStep, CashierChecklistTask } from "@/types/crm";

export function CashierChecklistView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierChecklistQuery();
  const completeMutation = useCompleteCashierChecklistMutation();

  const [phaseTab, setPhaseTab] = useState("all");
  const [selectedId, setSelectedId] = useState<string>("cchk-5");
  const [draftSubSteps, setDraftSubSteps] = useState<CashierChecklistSubStep[]>(
    []
  );
  const [noteInput, setNoteInput] = useState("");
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [problemModalOpen, setProblemModalOpen] = useState(false);
  const [problemText, setProblemText] = useState("");

  const items = data?.items ?? [];

  const filteredItems = useMemo(() => {
    if (phaseTab === "all") return items;
    return items.filter((item) => item.phase === phaseTab);
  }, [items, phaseTab]);

  const selectedTask: CashierChecklistTask | undefined = useMemo(() => {
    const byId = items.find((i) => i.id === selectedId);
    if (byId) return byId;
    return filteredItems[0] ?? items[0];
  }, [items, filteredItems, selectedId]);

  useEffect(() => {
    if (selectedTask) {
      setDraftSubSteps(selectedTask.subSteps.map((s) => ({ ...s })));
      setNoteInput(selectedTask.note || "");
      setPhotoName(selectedTask.photoName || null);
    }
  }, [selectedTask?.id, selectedTask?.status]);

  const toggleSubStep = (subId: string) => {
    setDraftSubSteps((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, completed: !s.completed } : s))
    );
  };

  const handleCompleteTask = async () => {
    if (!selectedTask) return;
    try {
      await completeMutation.mutateAsync({
        id: selectedTask.id,
        payload: {
          note: noteInput.trim() || undefined,
          photo_name: photoName || undefined,
          sub_steps: draftSubSteps,
        },
      });
      showToast(
        `"${selectedTask.shortTitle}" üstünlikli ýerine ýetirildi diýip bellendi`,
        "success"
      );
    } catch {
      showToast("Tabşyrygy tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleReportProblem = () => {
    if (!problemText.trim()) {
      showToast("Näsazlygyň düşündirişini ýazyň", "error");
      return;
    }
    setProblemText("");
    setProblemModalOpen(false);
    showToast(
      "Näsazlyk barada habarnama Başlyga we Buhgaltere ugradyldy",
      "warning"
    );
  };

  if (isLoading && !data) {
    return <LoadingState label="Kassa check-list ýüklenýär..." />;
  }

  const summary = data?.summary ?? {
    completed: 4,
    total: 6,
    completion_pct: 67,
    pending: 2,
    opening_status: "Tamamlandy",
    opening_subtitle: "Sagat 08:55-de tassyklanyldy",
    sync_status: "100% tassyklanan",
    sync_subtitle: "Ähli tölegler we Logo Tiger deň",
    closing_status: "Garaşylýar",
    closing_subtitle: "Z-Atçotdan öň ýerine ýetirilmeli",
    counts: { all: 6, morning: 2, midday: 2, closing: 2 },
  };

  const renderStatusPill = (status: CashierChecklistTask["status"]) => {
    if (status === "Tamamlandy") {
      return (
        <View className="bg-[#DEF7EC] px-2.5 py-1 rounded-[6px]">
          <Text className="text-[11px] font-semibold text-[#047857]">
            Tamamlandy
          </Text>
        </View>
      );
    }
    if (status === "Işlenilýär") {
      return (
        <View className="bg-[#FEF3C7] px-2.5 py-1 rounded-[6px]">
          <Text className="text-[11px] font-semibold text-[#B45309]">
            Işlenilýär
          </Text>
        </View>
      );
    }
    return (
      <View className="bg-slate-100 px-2.5 py-1 rounded-[6px]">
        <Text className="text-[11px] font-semibold text-slate-600">
          Garaşylýar
        </Text>
      </View>
    );
  };

  return (
    <View className="gap-5">
      {/* Row 1: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Şu günki check-list"
          value={`${summary.completed} / ${summary.total} tamam`}
          subtitle={`${summary.completion_pct}% ýerine ýetirildi • ${summary.pending} garaşýar`}
          icon={<ClipboardCheck size={18} color="#64748B" />}
        />

        {/* Card 2: Green value text */}
        <Card className="flex-1 min-w-[210px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-medium text-slate-600 flex-1"
              numberOfLines={1}
            >
              Kassa açylyş barlagy
            </Text>
            <History size={18} color="#64748B" />
          </View>
          <Text className="text-[24px] font-bold text-[#10B981] mt-2 tracking-tight">
            {summary.opening_status}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {summary.opening_subtitle}
          </Text>
        </Card>

        <KpiCard
          title="Swerka we amallar"
          value={summary.sync_status}
          subtitle={summary.sync_subtitle}
          icon={<ShieldCheck size={18} color="#64748B" />}
        />

        <KpiCard
          title="Kassa ýapylyş barlagy"
          value={summary.closing_status}
          subtitle={summary.closing_subtitle}
          icon={<Lock size={18} color="#64748B" />}
        />
      </View>

      {/* Row 2: Split View (Left 60% / Right 40%) */}
      <View className="flex-col xl:flex-row gap-5 items-start">
        {/* Left Card: Daily Cash Checklist */}
        <Card className="w-full xl:flex-[60]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3">
            Gündelik kassa barlag sanawy (Check-list)
          </Text>

          <StatusTabs
            activeKey={phaseTab}
            onChange={setPhaseTab}
            tabs={[
              { key: "all", label: "Hemmesi", count: summary.counts.all },
              { key: "morning", label: "Irdenki", count: summary.counts.morning },
              {
                key: "midday",
                label: "Günüň dowamynda",
                count: summary.counts.midday,
              },
              {
                key: "closing",
                label: "Agşamky / Ýapylyş",
                count: summary.counts.closing,
              },
            ]}
          />

          <View className="mt-4 gap-2.5">
            {filteredItems.map((task) => {
              const isSelected = selectedTask?.id === task.id;
              const isDone = task.status === "Tamamlandy";
              return (
                <Pressable
                  key={task.id}
                  onPress={() => setSelectedId(task.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  className={`rounded-[12px] px-4 py-3.5 border flex-row items-center justify-between gap-3 ${
                    isSelected
                      ? "border-[#FCA5A5] bg-[#FDF2F2]"
                      : "border-slate-border bg-white active:bg-slate-50"
                  }`}
                >
                  <View className="flex-row items-start gap-3 flex-1">
                    <View
                      className={`w-[18px] h-[18px] rounded-[5px] border items-center justify-center mt-0.5 ${
                        isDone
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {isDone ? <Check size={12} color="#FFFFFF" /> : null}
                    </View>
                    <View className="flex-1">
                      <Text className="text-[13.5px] font-semibold text-slate-ink leading-snug">
                        {task.title}
                      </Text>
                      <Text className="text-[12px] text-slate-muted mt-0.5">
                        {task.subtitle}
                      </Text>
                    </View>
                  </View>

                  {renderStatusPill(task.status)}
                </Pressable>
              );
            })}
          </View>

          <Text className="text-[12px] text-slate-muted mt-4">
            Gündelik kassa düzgünine laýyklykda {summary.completed} /{" "}
            {summary.total} iş ýerine ýetirildi
          </Text>
        </Card>

        {/* Right Card: Checklist Detail & Actions */}
        <Card className="w-full xl:flex-[40]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Check-list jikme-jikligi & Amallar
          </Text>

          {!selectedTask ? (
            <EmptyState
              title="Tabşyryk saýlanmady"
              description="Jikme-jik görmek üçin sanawdan bir tabşyryk saýlaň."
            />
          ) : (
            <View>
              {/* Task Header + Status Pill */}
              <View className="flex-row items-center justify-between gap-2 flex-wrap mb-2">
                <Text className="text-[15px] font-bold text-slate-ink flex-1">
                  {selectedTask.shortTitle}
                </Text>
                {selectedTask.status === "Tamamlandy" ? (
                  <View className="flex-row items-center gap-1 bg-[#DEF7EC] border border-[#A7F3D0] px-2.5 py-1 rounded-[6px]">
                    <Check size={12} color="#047857" />
                    <Text className="text-[11px] font-semibold text-[#047857]">
                      Tamamlandy
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row items-center gap-1 bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-1 rounded-[6px]">
                    <AlertTriangle size={12} color="#B45309" />
                    <Text className="text-[11px] font-semibold text-[#B45309]">
                      Garaşylýar
                    </Text>
                  </View>
                )}
              </View>

              {/* Metadata */}
              <Text className="text-[12px] text-slate-muted leading-5">
                Wezipe: {selectedTask.roleLabel} • Möhleti:{" "}
                {selectedTask.deadlineLabel}
              </Text>
              <Text className="text-[12.5px] text-slate-600 mt-1.5 leading-5">
                Maksat: {selectedTask.goal}
              </Text>

              {/* Sub-steps Checkboxes */}
              <View className="mt-4 gap-2.5">
                {draftSubSteps.map((step) => (
                  <Pressable
                    key={step.id}
                    onPress={() => toggleSubStep(step.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: step.completed }}
                    className="flex-row items-center gap-2.5 py-0.5"
                  >
                    <View
                      className={`w-[17px] h-[17px] rounded-[4px] border items-center justify-center ${
                        step.completed
                          ? "bg-[#10B981] border-[#10B981]"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {step.completed ? <Check size={11} color="#FFFFFF" /> : null}
                    </View>
                    <Text
                      className={`text-[13px] flex-1 ${
                        step.completed
                          ? "text-slate-muted line-through"
                          : "text-slate-ink"
                      }`}
                    >
                      {step.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Photo Dropzone */}
              <Pressable
                onPress={() => {
                  const file = "kassa-seyf-17122026.jpg";
                  setPhotoName(file);
                  showToast(`Surat berkidildi: ${file}`, "info");
                }}
                accessibilityRole="button"
                className="mt-4 border border-dashed border-slate-300 bg-slate-canvas rounded-[10px] p-4 items-center justify-center active:bg-slate-100"
              >
                {photoName ? (
                  <View className="flex-row items-center gap-2">
                    <Camera size={16} color="#10B981" />
                    <Text className="text-[12.5px] font-semibold text-[#047857]">
                      {photoName}
                    </Text>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation?.();
                        setPhotoName(null);
                      }}
                      className="p-1"
                    >
                      <X size={14} color="#64748B" />
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <View className="flex-row items-center gap-2">
                      <Camera size={16} color="#475569" />
                      <Text className="text-[13px] font-semibold text-slate-ink">
                        Kassa hasabaty / seýf fotosyny ýükle
                      </Text>
                    </View>
                    <Text className="text-[11px] text-slate-muted mt-1">
                      Maksimum 5 MB, JPEG / PNG
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Cashier Notes Textarea */}
              <Text className="text-[13px] font-semibold text-slate-ink mt-4 mb-1.5">
                Kassir bellikleri:
              </Text>
              <TextInput
                value={noteInput}
                onChangeText={setNoteInput}
                placeholder="Bellik ýa-da düşündiriş ýazyň..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={2}
                className="border border-slate-border bg-white rounded-[10px] px-3 py-2.5 min-h-[54px] text-[13px] text-slate-ink outline-none"
              />

              {/* Action Buttons */}
              <View className="flex-row flex-wrap gap-2.5 mt-4">
                <View className="flex-1 min-w-[190px]">
                  <Button
                    label={
                      selectedTask.status === "Tamamlandy"
                        ? "Ýerine ýetirildi"
                        : "Tabşyrygy ýerine ýetirildi diýip belle"
                    }
                    icon={<Check size={14} color="#FFFFFF" />}
                    disabled={selectedTask.status === "Tamamlandy"}
                    loading={completeMutation.isPending}
                    onPress={handleCompleteTask}
                    fullWidth
                  />
                </View>
                <Button
                  label="Problem barada habar ber"
                  variant="secondary"
                  onPress={() => setProblemModalOpen(true)}
                />
              </View>

              {/* Bottom Tip Box */}
              <View className="mt-4 bg-slate-canvas border border-slate-border rounded-[10px] p-3 flex-row items-start gap-2.5">
                <Lightbulb size={15} color="#64748B" style={{ marginTop: 1 }} />
                <Text className="text-[12px] text-slate-600 leading-[18px] flex-1">
                  Gündelik check-listiň doly tamamlanmagy kassiriň aýlyk KPI we
                  bonus hasabyna täsir edýär.
                </Text>
              </View>
            </View>
          )}
        </Card>
      </View>

      {/* Report Problem Modal */}
      <ModalSheet
        visible={problemModalOpen}
        title="Problem barada habar ber"
        subtitle="Näsazlyk Başlyga we Baş buhgaltere gyssagly iberiler"
        onClose={() => setProblemModalOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={problemText}
            onChangeText={setProblemText}
            placeholder="Mesele: POS terminal baglanmaýar, çek printeri ýa-da kassa tapawudy..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={3}
            className="border border-slate-border rounded-[10px] p-3 min-h-[84px] text-[14px] text-slate-ink"
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                onPress={() => setProblemModalOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Habarnama iber"
                variant="danger"
                onPress={handleReportProblem}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
