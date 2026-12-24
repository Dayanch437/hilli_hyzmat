import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  MessageCircle,
  MessageSquare,
  Search,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, LoadingState } from "@/components/ui/DataState";
import { KpiCard } from "@/components/ui/KpiCard";
import {
  useSellerDirectivesQuery,
  useSubmitDirectiveReportMutation,
  useUpdateSellerDirectiveMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { DirectiveSubStep, SellerDirectiveItem } from "@/types/crm";

type DirectiveTab = "all" | "urgent" | "in_progress" | "completed";
type QuickFilter = "urgent" | "today" | "pending";

export function SellerDirectivesView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading } = useSellerDirectivesQuery();
  const updateStatusMutation = useUpdateSellerDirectiveMutation();
  const submitReportMutation = useSubmitDirectiveReportMutation();

  const [activeTab, setActiveTab] = useState<DirectiveTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter | null>(null);
  const [selectedId, setSelectedId] = useState<string>("dir-1");

  // Local editable state for the selected directive's right-hand detail panel
  const [subSteps, setSubSteps] = useState<DirectiveSubStep[]>([]);
  const [reportNote, setReportNote] = useState("");
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const items = data?.items || [];
  const summary = data?.summary || {
    total: items.length,
    urgent: items.filter((d) => d.urgent && d.status !== "Tamamlandy").length,
    in_progress: items.filter((d) => d.status === "Ýerine ýetirilýär").length,
    completed: items.filter((d) => d.status === "Tamamlandy").length,
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "urgent" && (!item.urgent || item.status === "Tamamlandy")) {
        return false;
      }
      if (activeTab === "in_progress" && item.status !== "Ýerine ýetirilýär") {
        return false;
      }
      if (activeTab === "completed" && item.status !== "Tamamlandy") {
        return false;
      }

      if (quickFilter === "urgent" && !item.urgent) return false;
      if (quickFilter === "today" && !item.isToday) return false;
      if (quickFilter === "pending" && item.status !== "Garaşylýar") return false;

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          item.text.toLowerCase().includes(q) ||
          item.author.toLowerCase().includes(q) ||
          item.deadline.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeTab, quickFilter, searchQuery]);

  const selectedDirective: SellerDirectiveItem | undefined =
    items.find((d) => d.id === selectedId) || filteredItems[0] || items[0];

  useEffect(() => {
    if (selectedDirective) {
      setSubSteps(selectedDirective.subSteps || []);
      setReportNote(selectedDirective.reportNote || "");
      setPhotoName(selectedDirective.photoProofName);
    }
  }, [selectedDirective?.id, selectedDirective?.status]);

  const handleToggleSubStep = (stepId: string) => {
    setSubSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, completed: !s.completed } : s))
    );
  };

  const handleAttachPhoto = () => {
    if (Platform.OS === "web" && fileInputRef.current) {
      fileInputRef.current.click();
      return;
    }
    const simulated = `subutnama_${Date.now().toString().slice(-4)}.jpg`;
    setPhotoName(simulated);
    setSubSteps((prev) =>
      prev.map((s) =>
        s.label.toLowerCase().includes("foto") ? { ...s, completed: true } : s
      )
    );
    showToast(`Foto subutnama goşuldy: ${simulated}`, "info");
  };

  const handleWebFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    setSubSteps((prev) =>
      prev.map((s) =>
        s.label.toLowerCase().includes("foto") ? { ...s, completed: true } : s
      )
    );
    showToast(`Foto subutnama goşuldy: ${file.name}`, "info");
  };

  const handleStatusChange = async (
    id: string,
    status: "Ýerine ýetirilýär" | "Tamamlandy"
  ) => {
    try {
      await updateStatusMutation.mutateAsync({ id, status });
      showToast(
        status === "Tamamlandy"
          ? "Görkezme tamamlandy hökmünde bellendi!"
          : "Başlyga başlandygyňyz habar berildi",
        status === "Tamamlandy" ? "success" : "info"
      );
    } catch {
      showToast("Statusy täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitReport = async (sendWhatsapp = false) => {
    if (!selectedDirective) return;
    try {
      await submitReportMutation.mutateAsync({
        id: selectedDirective.id,
        payload: {
          note:
            reportNote.trim() ||
            "Sklad barlagy tamam, Logo Tiger swerka geçirildi.",
          sub_steps: subSteps.map((s) => ({ ...s, completed: true })),
          photo_name: photoName,
          send_whatsapp: sendWhatsapp,
        },
      });
      setSubSteps((prev) => prev.map((s) => ({ ...s, completed: true })));
      showToast(
        sendWhatsapp
          ? "Hasabat WhatsApp arkaly Döwran S. (Başlyk)-a iberildi!"
          : "Tabşyryk hasabaty üstünlikli ugradyldy!",
        "success"
      );
    } catch {
      showToast("Hasabaty ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Başlygyň görkezmeleri ýüklenýär..." />;
  }

  return (
    <View className="gap-5">
      {/* Breadcrumb & Page Heading */}
      <View>
        <View className="flex-row items-center gap-1.5 mb-1">
          <Pressable
            onPress={() => router.push("/seller/dashboard" as never)}
            accessibilityRole="link"
          >
            <Text className="text-[13px] font-medium text-slate-muted">
              Esasy
            </Text>
          </Pressable>
          <ChevronRight size={14} color="#94A3B8" />
          <Text className="text-[13px] font-semibold text-slate-ink">
            Başlygyň görkezmeleri
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Başlygyň görkezmeleri we tabşyryklary
        </Text>
        <Text className="text-[13px] text-slate-muted mt-0.5">
          Döwran S. (Başlyk) tarapyndan berlen gündelik we gyssagly görkezmeler.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Jemi görkezmeler"
          value={`${summary.total} tabşyryk`}
          subtitle="Şu aý jemi berlen"
          icon={<ClipboardList size={18} color="#64748B" />}
        />
        <KpiCard
          title="Gyssagly tabşyryklar"
          value={`${summary.urgent} gyssagly`}
          subtitle="Möhleti gysga"
          icon={<AlertTriangle size={18} color="#EF4444" />}
        />
        <KpiCard
          title="Ýerine ýetirilýär"
          value={`${summary.in_progress} tabşyryk`}
          subtitle="Häzirki işler"
          icon={<Clock size={18} color="#64748B" />}
        />
        <KpiCard
          title="Tamamlananlar"
          value={`${summary.completed} tamamlandy`}
          subtitle="Wagtynda ýerine ýetirildi"
          icon={<CheckCircle2 size={18} color="#10B981" />}
        />
      </View>

      {/* Split View: Left 60% / Right 40% */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Card: Directives List */}
        <Card className="w-full lg:flex-[1.45]">
          <Text className="text-[18px] font-bold text-slate-ink mb-3">
            Görkezmeler sanawy (Tabşyryklar)
          </Text>

          {/* Underline Tabs */}
          <View className="flex-row flex-wrap gap-5 border-b border-slate-border mb-4">
            {(
              [
                { key: "all", label: `Ählisi (${summary.total})` },
                { key: "urgent", label: `Gyssagly (${summary.urgent})` },
                {
                  key: "in_progress",
                  label: `Ýerine ýetirilýär (${summary.in_progress})`,
                },
                {
                  key: "completed",
                  label: `Tamamlandy (${summary.completed})`,
                },
              ] as { key: DirectiveTab; label: string }[]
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
                    className={`text-[13px] ${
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

          {/* Search Bar + Filter Pills */}
          <View className="flex-row flex-wrap items-center gap-2 mb-4">
            <View className="flex-1 min-w-[190px] flex-row items-center border border-slate-border rounded-[10px] px-3 h-10 bg-slate-canvas">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Görkezme ýa-da möhlet boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>
            {(
              [
                { key: "urgent", label: "Gyssagly" },
                { key: "today", label: "Bugünki" },
                { key: "pending", label: "Garaşýanlar" },
              ] as { key: QuickFilter; label: string }[]
            ).map((chip) => {
              const active = quickFilter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() =>
                    setQuickFilter((prev) => (prev === chip.key ? null : chip.key))
                  }
                  className={`px-3 h-9 rounded-[8px] border items-center justify-center ${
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
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Selectable Directive Cards */}
          <View className="gap-3">
            {filteredItems.length === 0 ? (
              <EmptyState
                title="Görkezme tapylmady"
                description="Gözleg ýa-da süzgüç boýunça laýyk tabşyryk ýok."
              />
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedDirective?.id === item.id;
                const isDone = item.status === "Tamamlandy";

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSelectedId(item.id)}
                    className={`p-4 rounded-[12px] border gap-3 ${
                      isSelected
                        ? "border-brand bg-brand-light/35"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    {/* Card Header */}
                    <View className="flex-row items-start justify-between flex-wrap gap-2">
                      <View className="flex-row items-center gap-2 flex-1 min-w-[180px]">
                        <Avatar name="Döwran S." size="sm" accent />
                        <Text
                          className="text-[12px] text-slate-muted flex-1"
                          numberOfLines={1}
                        >
                          <Text className="font-semibold text-slate-ink">
                            {item.author}
                          </Text>{" "}
                          • {item.createdAt}
                        </Text>
                      </View>

                      <View className="items-end gap-1">
                        {!isDone ? (
                          <View
                            className={`flex-row items-center gap-1 px-2 py-0.5 rounded-[6px] border ${
                              item.urgent
                                ? "bg-brand-light border-brand-soft"
                                : "bg-[#EFF6FF] border-[#BFDBFE]"
                            }`}
                          >
                            {item.urgent ? (
                              <AlertTriangle size={11} color="#EF4444" />
                            ) : null}
                            <Text
                              className={`text-[11px] font-semibold ${
                                item.urgent ? "text-brand" : "text-[#1D4ED8]"
                              }`}
                            >
                              {item.urgent ? "Gyssagly" : "Adaty"} • Möhleti:{" "}
                              {item.deadline}
                            </Text>
                          </View>
                        ) : null}

                        <Badge
                          label={item.status}
                          variant={
                            isDone
                              ? "success"
                              : item.status === "Ýerine ýetirilýär"
                              ? "warning"
                              : "neutral"
                          }
                        />
                      </View>
                    </View>

                    {/* Task Quote */}
                    <Text className="text-[13px] font-medium text-slate-ink leading-5">
                      &ldquo;{item.text}&rdquo;
                    </Text>

                    {/* Quick Action Buttons for Open Cards */}
                    {!isDone && (item.urgent || isSelected) ? (
                      <View className="flex-row flex-wrap gap-2.5 pt-0.5">
                        <View className="flex-1 min-w-[140px]">
                          <Button
                            label="Gördüm / Başladym"
                            size="sm"
                            variant="secondary"
                            icon={<MessageSquare size={14} color="#1E293B" />}
                            loading={updateStatusMutation.isPending}
                            onPress={() =>
                              handleStatusChange(item.id, "Ýerine ýetirilýär")
                            }
                            fullWidth
                          />
                        </View>
                        <View className="flex-1 min-w-[160px]">
                          <Button
                            label="Ýerine ýetirdim (Check)"
                            size="sm"
                            variant="primary"
                            icon={<Check size={14} color="#FFFFFF" />}
                            loading={updateStatusMutation.isPending}
                            onPress={() =>
                              handleStatusChange(item.id, "Tamamlandy")
                            }
                            fullWidth
                          />
                        </View>
                      </View>
                    ) : null}

                    {/* WhatsApp Footer Note */}
                    {!isDone && item.sentViaWhatsApp ? (
                      <Text className="text-[11px] text-slate-muted">
                        <Text className="font-semibold text-status-success">
                          Täze!{" "}
                        </Text>
                        WhatsApp-a hem iberildi
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        {/* Right Card: Selected Directive Detail & Report */}
        <Card className="w-full lg:flex-1">
          <Text className="text-[18px] font-bold text-slate-ink">
            Saýlanan tabşyryk jikme-jik
          </Text>
          <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
            Häzirki ýerine ýetirilýän tabşyryk
          </Text>

          {!selectedDirective ? (
            <EmptyState title="Tabşyryk saýlaň" />
          ) : (
            <View className="gap-4">
              {/* Sender Header */}
              <View className="flex-row items-center gap-3 pb-3 border-b border-slate-100">
                <Avatar name="Döwran Saparow" size="md" accent />
                <View className="flex-1">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {selectedDirective.authorFullName}
                  </Text>
                  <Text className="text-[12px] text-slate-muted">
                    {selectedDirective.authorEmail}
                  </Text>
                </View>
              </View>

              {/* Full Task Description */}
              <Text className="text-[14px] text-slate-ink leading-5 font-medium">
                {selectedDirective.text}
              </Text>

              {/* Yellow Deadline Countdown Pill */}
              {selectedDirective.status !== "Tamamlandy" ? (
                <View className="flex-row items-center gap-1.5 self-start bg-[#FEF9C3] border border-[#FDE047] px-3 py-1.5 rounded-[8px]">
                  <Clock size={14} color="#A16207" />
                  <Text className="text-[12px] font-semibold text-[#A16207]">
                    Möhleti: {selectedDirective.deadline}
                    {selectedDirective.deadlineNote
                      ? ` (${selectedDirective.deadlineNote})`
                      : ""}
                  </Text>
                </View>
              ) : (
                <Badge label="Tabşyryk tamamlandy" variant="success" dot />
              )}

              {/* Interactive Sub-Steps Checklist */}
              <View className="gap-2">
                {subSteps.map((step) => (
                  <Pressable
                    key={step.id}
                    onPress={() => handleToggleSubStep(step.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: step.completed }}
                    className="flex-row items-center gap-2.5 py-1"
                  >
                    <View
                      className={`w-5 h-5 rounded-[5px] border items-center justify-center ${
                        step.completed
                          ? "bg-status-success border-status-success"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {step.completed ? (
                        <Check size={13} color="#FFFFFF" />
                      ) : null}
                    </View>
                    <Text
                      className={`text-[13px] flex-1 ${
                        step.completed
                          ? "text-slate-ink font-medium"
                          : "text-slate-600"
                      }`}
                    >
                      {step.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Hidden File Input for Web */}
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

              {/* Photo Proof Upload Button */}
              <View className="gap-2">
                <Pressable
                  onPress={handleAttachPhoto}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 border border-dashed border-slate-300 bg-slate-canvas rounded-[10px] py-3 px-4 active:bg-slate-100"
                >
                  <Camera size={16} color="#475569" />
                  <Text className="text-[13px] font-semibold text-slate-ink">
                    Foto subutnama goş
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

              {/* Report Textarea */}
              <TextInput
                value={reportNote}
                onChangeText={setReportNote}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                placeholder="Hasabat barada bellik ýazyň... (Sklad barlagy tamam, kassa swerka etdim)"
                placeholderTextColor="#94A3B8"
                className="border border-slate-border rounded-[10px] p-3 min-h-[84px] text-[13px] text-slate-ink bg-white outline-none"
              />

              {/* Submit Report & WhatsApp Action Buttons */}
              <View className="gap-2.5">
                <Button
                  label="Ýerine ýetirdim diýip hasabat ber"
                  variant="primary"
                  icon={<Check size={16} color="#FFFFFF" />}
                  loading={submitReportMutation.isPending}
                  onPress={() => handleSubmitReport(false)}
                  fullWidth
                />

                <Pressable
                  onPress={() => handleSubmitReport(true)}
                  disabled={submitReportMutation.isPending}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#ECFDF5] border border-[#86EFAC] active:bg-[#DCFCE7]"
                >
                  <MessageCircle size={16} color="#16A34A" />
                  <Text className="text-[14px] font-semibold text-[#15803D]">
                    WhatsApp arkaly habar ber
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </Card>
      </View>
    </View>
  );
}
