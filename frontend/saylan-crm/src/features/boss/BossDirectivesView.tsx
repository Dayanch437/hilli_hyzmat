import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  MessageCircle,
  Send,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { useCreateBossDirectiveMutation } from "@/hooks/useCrmQueries";
import { fetchBossQuickEmployees } from "@/lib/bossManagementApi";
import { useUiStore } from "@/store/uiStore";
import { Directive, StatusVariant } from "@/types/crm";

const directiveFormSchema = z.object({
  assignee: z.string().min(1, "Işgär ýa-da bölümi saýlaň"),
  text: z.string().min(6, "Görkezme teksti azyndan 6 harp bolmaly"),
  priority: z.enum(["normal", "urgent"]),
  deadline: z.string().min(4, "Möhleti giriziň"),
});

type DirectiveFormValues = z.infer<typeof directiveFormSchema>;

const DEPARTMENT_RECIPIENTS = [
  { id: "all", label: "Ähli işgärler", role: "Ähli bölümler" },
  { id: "dept-satyjy", label: "Satyjylar", role: "Satyjy bölümi" },
  { id: "dept-kassir", label: "Kassir", role: "Kassa bölümi" },
  { id: "dept-delivery", label: "Eltip beriji", role: "Eltip bermek" },
  { id: "dept-warehouse", label: "Sklad", role: "Ammar bölümi" },
  { id: "dept-accountant", label: "Buhgalter", role: "Buhgalteriýa" },
  { id: "dept-commercial", label: "Kommersiýa bölümi", role: "Kommersiýa" },
  { id: "dept-logistics", label: "Logistika", role: "Logistika" },
  { id: "dept-hr", label: "Otdel Kadr", role: "HR bölümi" },
];

const QUICK_DEPT_CHIPS = ["Satyjylar", "Kassir", "Eltip beriji"];

interface BossDirectivesViewProps {
  directives: Directive[];
  onCreateDirective: (directive: Directive) => void;
  onMarkComplete: (id: string) => void;
}

type FilterKey = "all" | "urgent" | "Ýerine ýetirilýär" | "Tamamlandy" | "Gijikdi";

function statusToBadgeVariant(status: Directive["status"]): StatusVariant {
  if (status === "Tamamlandy") return "success";
  if (status === "Ýerine ýetirilýär" || status === "Garaşýar") return "warning";
  if (status === "Gijikdi") return "danger";
  return "info";
}

export function BossDirectivesView({
  directives,
  onCreateDirective,
  onMarkComplete,
}: BossDirectivesViewProps) {
  const createDirectiveMutation = useCreateBossDirectiveMutation();
  const showToast = useUiStore((s) => s.showToast);

  const employeesQuery = useQuery({
    queryKey: ["boss-quick-employees"],
    queryFn: () => fetchBossQuickEmployees(),
  });

  const recipientOptions = useMemo(() => {
    const staffOptions = (employeesQuery.data ?? [])
      .filter((e) => e.active)
      .map((e) => ({
        id: e.id,
        label: e.fullName,
        role: e.roleLabel || e.roleKey,
      }));
    return [...DEPARTMENT_RECIPIENTS, ...staffOptions];
  }, [employeesQuery.data]);

  const [activeTab, setActiveTab] = useState<FilterKey>("all");
  const [pickerOpen, setPickerOpen] = useState(false);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<DirectiveFormValues>({
    resolver: zodResolver(directiveFormSchema),
    defaultValues: {
      assignee: "Ähli işgärler",
      text: "Täze gelen MDF ýatylýan otag toplumynyň bahalaryny saýta giriziň we suratlaryny goýuň.",
      priority: "urgent",
      deadline: "16:00",
    },
  });

  const selectedAssignee = watch("assignee");
  const selectedPriority = watch("priority");

  const totalCount = directives.length;
  const inProgressCount = directives.filter(
    (d) =>
      d.status === "Ýerine ýetirilýär" ||
      d.status === "Garaşýar" ||
      d.status === "Gördüm"
  ).length;
  const completedCount = directives.filter(
    (d) => d.status === "Tamamlandy"
  ).length;
  const overdueCount = directives.filter((d) => d.status === "Gijikdi").length;
  const urgentCount = directives.filter((d) => d.urgent).length;

  const filteredDirectives = directives.filter((item) => {
    if (activeTab === "all") return true;
    if (activeTab === "urgent") return item.urgent;
    if (activeTab === "Ýerine ýetirilýär") {
      return (
        item.status === "Ýerine ýetirilýär" ||
        item.status === "Garaşýar" ||
        item.status === "Gördüm"
      );
    }
    return item.status === activeTab;
  });

  const submitDirective = (viaWhatsApp: boolean) =>
    handleSubmit(async (values) => {
      const matched = recipientOptions.find((o) => o.label === values.assignee);
      try {
        const res = await createDirectiveMutation.mutateAsync({
          employee_id: matched?.id || "all",
          text: values.text,
          priority: values.priority,
          deadline: values.deadline,
          whatsapp_sync: viaWhatsApp,
        });
        const created: Directive = {
          id: res.directive?.id || `dir-${Date.now()}`,
          assignee: values.assignee,
          assigneeRole: matched?.role || "Bölüm",
          text: values.text,
          deadline: values.deadline,
          createdAt: "Häzir",
          author: "Döwran S. (Başlyk)",
          urgent: values.priority === "urgent",
          status: "Garaşýar",
          sentViaWhatsApp: false,
        };
        onCreateDirective(created);
        showToast(
          viaWhatsApp
            ? `Görkezme panele iberildi (${values.assignee}). WhatsApp ugradyşy entek işjeň däl.`
            : `Görkezme panele üstünlikli iberildi (${values.assignee})`,
          "success"
        );
        reset({
          assignee: values.assignee,
          text: "",
          priority: values.priority,
          deadline: "16:00",
        });
      } catch (err: any) {
        const msg =
          err?.response?.data?.employee_id?.[0] ||
          err?.response?.data?.detail ||
          "Görkezme ibermekde näsazlyk ýüze çykdy";
        showToast(msg, "error");
      }
    })();

  const filterTabs: { key: FilterKey; label: string; count: number }[] = [
    { key: "all", label: "Ählisi", count: totalCount },
    { key: "urgent", label: "Gyssagly", count: urgentCount },
    { key: "Ýerine ýetirilýär", label: "Ýerine ýetirilýär", count: inProgressCount },
    { key: "Tamamlandy", label: "Tamamlandy", count: completedCount },
    { key: "Gijikdi", label: "Gijikdi", count: overdueCount },
  ];

  return (
    <View className="gap-5">
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Görkezmeler</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Tabşyryklar & Gözegçilik
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Görkezmeler we Tabşyryklar
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Işgärlere gündelik görkezmeleri bermek, statusyny yzarlamak we WhatsApp arkaly ugratmak.
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[190px]">
          <Text className="text-[13px] font-medium text-slate-600">
            Jemi görkezmeler
          </Text>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {totalCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu günki jemi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <Text className="text-[13px] font-medium text-slate-600">
            Ýerine ýetirilýär
          </Text>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {inProgressCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Dowam edýänler
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Tamamlandy
            </Text>
            <View className="bg-[#DEF7EC] px-2 py-0.5 rounded-[6px]">
              <Text className="text-[11px] font-bold text-[#047857]">
                +{completedCount}
              </Text>
            </View>
          </View>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {completedCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ýerine ýetirildi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[190px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Gijikdi
            </Text>
            <View className="bg-[#FDE8E8] px-2 py-0.5 rounded-[6px]">
              <Text className="text-[11px] font-bold text-[#DC2626]">
                {overdueCount}
              </Text>
            </View>
          </View>
          <Text className="text-[28px] font-bold text-slate-ink mt-1.5">
            {overdueCount}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Möhleti geçenler
          </Text>
        </Card>
      </View>

      <View className="flex-col lg:flex-row gap-5 items-start">
        <Card className="w-full lg:flex-[38]">
          <Text className="text-[17px] font-semibold text-slate-ink">
            Täze görkezme döretmek
          </Text>
          <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
            Işgärlere gündelik täze tabşyryk bermek
          </Text>

          <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
            Işgär ýa-da bölümi saýlaň
          </Text>
          <Pressable
            onPress={() => setPickerOpen((p) => !p)}
            accessibilityRole="button"
            accessibilityLabel="Işgär ýa-da bölümi saýlaň"
            className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3 h-11 bg-white"
          >
            <View className="flex-row items-center gap-2">
              <Users size={16} color="#64748B" />
              <Text className="text-[13px] font-medium text-slate-ink">
                {selectedAssignee}
              </Text>
            </View>
            <ChevronDown size={16} color="#64748B" />
          </Pressable>

          {pickerOpen && (
            <View className="border border-slate-border rounded-[10px] bg-white mt-1.5 overflow-hidden">
              {recipientOptions.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    setValue("assignee", opt.label);
                    setPickerOpen(false);
                  }}
                  className={`px-3 py-2.5 border-b border-slate-100 flex-row items-center justify-between ${
                    opt.label === selectedAssignee ? "bg-brand-light" : "bg-white"
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      opt.label === selectedAssignee
                        ? "font-semibold text-brand"
                        : "text-slate-ink"
                    }`}
                  >
                    {opt.label}
                  </Text>
                  <Text className="text-[11px] text-slate-muted">{opt.role}</Text>
                </Pressable>
              ))}
            </View>
          )}

          <View className="flex-row flex-wrap gap-2 mt-2.5 mb-4">
            {QUICK_DEPT_CHIPS.map((dept) => {
              const active = selectedAssignee === dept;
              return (
                <Pressable
                  key={dept}
                  onPress={() => setValue("assignee", dept)}
                  accessibilityRole="button"
                  className={`px-3 py-1 rounded-[8px] border ${
                    active
                      ? "bg-brand-light border-brand"
                      : "bg-slate-canvas border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      active ? "text-brand" : "text-slate-600"
                    }`}
                  >
                    {dept}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
            Görkezme teksti
          </Text>
          <Controller
            control={control}
            name="text"
            render={({ field: { onChange, value } }) => (
              <TextInput
                value={value}
                onChangeText={onChange}
                multiline
                numberOfLines={4}
                placeholder="Görkezme tekstini ýazyň..."
                placeholderTextColor="#94A3B8"
                className="border border-slate-border rounded-[10px] p-3 text-[13px] text-slate-ink bg-white min-h-[96px] outline-none leading-5"
                style={{ textAlignVertical: "top" }}
              />
            )}
          />
          {errors.text ? (
            <Text className="text-[12px] text-status-danger mt-1">
              {errors.text.message}
            </Text>
          ) : null}

          <View className="flex-row gap-3 mt-4">
            <View className="flex-1">
              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Wajyplygy
              </Text>
              <View className="flex-row rounded-[10px] border border-slate-border p-1 bg-slate-canvas gap-1">
                <Pressable
                  onPress={() => setValue("priority", "normal")}
                  accessibilityRole="button"
                  className={`flex-1 py-2 rounded-[7px] items-center justify-center ${
                    selectedPriority === "normal" ? "bg-white shadow-sm" : ""
                  }`}
                >
                  <Text
                    className={`text-[12px] font-semibold ${
                      selectedPriority === "normal"
                        ? "text-slate-ink"
                        : "text-slate-muted"
                    }`}
                  >
                    Adaty
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setValue("priority", "urgent")}
                  accessibilityRole="button"
                  className={`flex-1 py-2 rounded-[7px] flex-row items-center justify-center gap-1 ${
                    selectedPriority === "urgent" ? "bg-[#EF4444]" : ""
                  }`}
                >
                  <AlertTriangle
                    size={12}
                    color={selectedPriority === "urgent" ? "#FFFFFF" : "#64748B"}
                  />
                  <Text
                    className={`text-[12px] font-semibold ${
                      selectedPriority === "urgent"
                        ? "text-white"
                        : "text-slate-muted"
                    }`}
                  >
                    Gyssagly
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="w-[130px]">
              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Möhleti
              </Text>
              <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 h-[42px] bg-white">
                <Clock size={15} color="#64748B" />
                <Controller
                  control={control}
                  name="deadline"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="16:00"
                      placeholderTextColor="#94A3B8"
                      className="flex-1 ml-2 text-[13px] font-semibold text-slate-ink outline-none"
                    />
                  )}
                />
              </View>
            </View>
          </View>

          <View className="flex-row gap-2.5 mt-5">
            <View className="flex-1">
              <Button
                label="Panele iber"
                icon={<Send size={15} color="#FFFFFF" />}
                loading={createDirectiveMutation.isPending}
                onPress={() => submitDirective(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="WhatsApp ugrat"
                variant="whatsapp"
                icon={<MessageCircle size={15} color="#FFFFFF" />}
                loading={createDirectiveMutation.isPending}
                onPress={() => submitDirective(true)}
                fullWidth
              />
            </View>
          </View>
        </Card>

        <Card className="w-full lg:flex-[62]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3">
            Berlen görkezmeler we Statuslar
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-4"
            contentContainerStyle={{ gap: 20 }}
          >
            {filterTabs.map((t) => {
              const active = t.key === activeTab;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setActiveTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`pb-2.5 border-b-2 ${
                    active ? "border-brand" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[13px] ${
                      active
                        ? "font-semibold text-brand"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {t.label} ({t.count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="gap-3">
            {filteredDirectives.length === 0 ? (
              <EmptyState
                title="Bu süzgüçde görkezme ýok"
                description="Başga status saýlaň ýa-da çep tarapdan täze görkezme dörediň."
              />
            ) : (
              filteredDirectives.map((item) => (
                <View
                  key={item.id}
                  className="flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[12px] border border-slate-border bg-white"
                >
                  <View className="flex-row items-center gap-3 sm:w-[150px]">
                    <Avatar name={item.assignee} size="sm" />
                    <View className="flex-1">
                      <Text
                        className="text-[13px] font-semibold text-slate-ink"
                        numberOfLines={1}
                      >
                        {item.assignee}
                      </Text>
                      <Text
                        className="text-[11px] text-slate-muted"
                        numberOfLines={1}
                      >
                        {item.assigneeRole}
                      </Text>
                    </View>
                  </View>

                  <Text className="flex-1 text-[13px] text-slate-700 leading-5">
                    {item.text}
                  </Text>

                  <View className="flex-row items-center justify-end gap-2.5">
                    <Text className="text-[12px] font-medium text-slate-600">
                      {item.deadline}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (item.status !== "Tamamlandy") {
                          onMarkComplete(item.id);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.assignee} görkezmesini tamamlandy belle`}
                      className="p-0.5"
                    >
                      <CheckCircle2
                        size={18}
                        color={item.status === "Tamamlandy" ? "#10B981" : "#22C55E"}
                      />
                    </Pressable>
                    <View className="min-w-[106px] items-end">
                      <Badge
                        label={item.status}
                        variant={statusToBadgeVariant(item.status)}
                      />
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>
      </View>
    </View>
  );
}
