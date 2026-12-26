import React, { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import Svg, { Circle, Path, Polyline, Text as SvgText } from "react-native-svg";
import {
  BadgeCheck,
  Briefcase,
  ChevronDown,
  Clock,
  ListChecks,
  MessageCircle,
  Send,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { KpiCard } from "@/components/ui/KpiCard";
import { LoadingState } from "@/components/ui/DataState";
import {
  useAttendanceQuery,
  useBossDashboardQuery,
  useCreateBossDirectiveMutation,
  useVehiclesQuery,
  useWeeklySalesQuery,
} from "@/hooks/useCrmQueries";
import { fetchBossQuickEmployees } from "@/lib/bossManagementApi";
import { formatTmt } from "@/lib/format";
import { useBossDashboardConfig } from "@/store/useBossDashboardConfig";
import { useUiStore } from "@/store/uiStore";
import { Directive } from "@/types/crm";

const directiveSchema = z.object({
  assignee: z.string().min(1, "Işgäri saýlaň"),
  text: z.string().min(6, "Görkezme teksti azyndan 6 harp bolmaly"),
  deadline: z.string().min(4, "Möhleti giriziň"),
});

type DirectiveForm = z.infer<typeof directiveSchema>;

const DEPARTMENT_ASSIGNEE_OPTIONS = [
  { id: "all", label: "Ähli işgärler" },
  { id: "dept-satyjy", label: "Satyjylar" },
  { id: "dept-kassir", label: "Kassir" },
  { id: "dept-delivery", label: "Eltip beriji" },
  { id: "dept-warehouse", label: "Sklad" },
  { id: "dept-accountant", label: "Buhgalter" },
];

interface BossOverviewProps {
  onCreateDirective: (directive: Directive) => void;
}

export function BossOverview({ onCreateDirective }: BossOverviewProps) {
  const { data: dashboard } = useBossDashboardQuery();
  const { data: attendance, isLoading: attLoading } = useAttendanceQuery();
  const { data: weeklySales } = useWeeklySalesQuery();
  const { data: vehicles } = useVehiclesQuery();
  const employeesQuery = useQuery({
    queryKey: ["boss-quick-employees"],
    queryFn: () => fetchBossQuickEmployees(),
  });
  const createDirectiveMutation = useCreateBossDirectiveMutation();
  const showToast = useUiStore((s) => s.showToast);
  const { chartType, widgets } = useBossDashboardConfig();

  const assigneeOptions = useMemo(() => {
    const staffOptions = (employeesQuery.data ?? [])
      .filter((e) => e.active)
      .map((e) => ({
        id: e.id,
        label: `${e.fullName} (${e.roleLabel || e.roleKey})`,
      }));
    return [...DEPARTMENT_ASSIGNEE_OPTIONS, ...staffOptions];
  }, [employeesQuery.data]);

  const liveStaff = dashboard?.live_staff || attendance || [];
  const staffOnline =
    dashboard?.kpi.staff_online.online ??
    liveStaff.filter((s) => s.status !== "Ýok").length;
  const staffTotal = dashboard?.kpi.staff_online.total ?? liveStaff.length;
  const onTimeStaffCount = liveStaff.filter((s) => s.status === "Wagtynda").length;
  const lateStaffCount = liveStaff.filter((s) => s.status === "Gijikdi").length;
  const vehicleList = vehicles || [];
  const vehiclesInTransit = vehicleList.filter((v) => v.status === "Ýolda").length;
  const vehiclesInstalling = vehicleList.filter(
    (v) => v.status === "Gurnamada"
  ).length;

  const [assigneePickerOpen, setAssigneePickerOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("veh-1");

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DirectiveForm>({
    resolver: zodResolver(directiveSchema),
    defaultValues: {
      assignee: "Ähli işgärler",
      text: "",
      deadline: "14:00",
    },
  });

  const currentAssignee = watch("assignee");

  const submitDirective = (viaWhatsApp: boolean) =>
    handleSubmit(async (values) => {
      const selectedOption = assigneeOptions.find(
        (opt) => opt.label === values.assignee
      );
      try {
        const res = await createDirectiveMutation.mutateAsync({
          employee_id: selectedOption?.id || "all",
          text: values.text,
          priority: "urgent",
          deadline: values.deadline,
          whatsapp_sync: viaWhatsApp,
        });
        const newDirective: Directive = {
          id: res.directive?.id || `dir-${Date.now()}`,
          assignee: values.assignee,
          assigneeRole:
            values.assignee === "Ähli işgärler" ? "Ähli bölümler" : "Işgär",
          text: values.text,
          deadline: values.deadline,
          createdAt: "Häzir",
          author: "Döwran S. (Başlyk)",
          urgent: true,
          status: "Garaşýar",
          sentViaWhatsApp: false,
        };
        onCreateDirective(newDirective);
        showToast(
          viaWhatsApp
            ? `Görkezme panele iberildi (${values.assignee}). WhatsApp ugradyşy entek işjeň däl.`
            : `Görkezme panele iberildi (${values.assignee})`,
          "success"
        );
        reset({ assignee: values.assignee, text: "", deadline: "16:00" });
      } catch (err: any) {
        const msg =
          err?.response?.data?.employee_id?.[0] ||
          err?.response?.data?.detail ||
          "Görkezme ibermekde näsazlyk ýüze çykdy";
        showToast(msg, "error");
      }
    })();

  const maxWeeklyAmount = Math.max(
    1,
    ...(weeklySales?.map((d) => d.amount) || [0])
  );

  return (
    <View className="gap-5">
      <View className="flex-row flex-wrap gap-4">
        <KpiCard
          title="Şu günki satuw (Logo Tiger)"
          value={
            dashboard ? formatTmt(dashboard.kpi.sales_today) : "—"
          }
          subtitle="Logo Tiger boýunça şu günki jemi"
          icon={<TrendingUp size={18} color="#64748B" />}
        />
        <KpiCard
          title="Soňky satuw fakturalary"
          value={dashboard ? String(dashboard.recent_sales.length) : "—"}
          subtitle="Logo Tiger soňky 10 sargyt"
          icon={<Users size={18} color="#64748B" />}
        />
        <KpiCard
          title="Işdäki işgärler"
          value={`${staffOnline} / ${staffTotal}`}
          subtitle={`${onTimeStaffCount} wagtynda • ${lateStaffCount} gijikdi`}
          icon={<BadgeCheck size={18} color="#64748B" />}
        />
        <KpiCard
          title="Açyk görkezmeler"
          value={dashboard ? String(dashboard.kpi.pending_directives) : "—"}
          subtitle="tamamlanmadyk tabşyryklar"
          icon={<ListChecks size={18} color="#64748B" />}
        />
        {widgets.profitKpi && (
          <KpiCard
            title="Arassa girdeji (şu gün)"
            value={dashboard ? formatTmt(dashboard.kpi.net_profit) : "—"}
            subtitle="satuw minus haryt bahasy"
            icon={<Wallet size={18} color="#64748B" />}
          />
        )}
        {widgets.hrVacancies && (
          <KpiCard
            title="Açyk wezipeler"
            value="—"
            subtitle="HR moduly birikdirilende görkeziler"
            icon={<Briefcase size={18} color="#64748B" />}
          />
        )}
      </View>

      <View className="flex-col lg:flex-row gap-5 items-stretch">
        <View className="w-full lg:flex-[65] gap-5">
          {widgets.directivesBox && (
            <Card>
              <Text className="text-[18px] font-semibold text-slate-ink">
                Görkezme bermek
              </Text>
              <Text className="text-[13px] text-slate-muted mt-0.5 mb-4">
                Işgärlere gündelik tabşyryk ugratmak
              </Text>

              <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                Işgäri saýlaň
              </Text>
              <Pressable
                onPress={() => setAssigneePickerOpen((p) => !p)}
                accessibilityRole="button"
                accessibilityLabel="Işgäri saýlaň"
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 bg-white mb-2"
              >
                <View className="flex-row items-center gap-2">
                  <Users size={16} color="#64748B" />
                  <Text className="text-[14px] text-slate-ink font-medium">
                    {currentAssignee}
                  </Text>
                </View>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>

              {assigneePickerOpen && (
                <View className="border border-slate-border rounded-[10px] bg-white mb-3 overflow-hidden">
                  {assigneeOptions.map((opt) => (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        setValue("assignee", opt.label);
                        setAssigneePickerOpen(false);
                      }}
                      className={`px-3.5 py-2.5 border-b border-slate-100 ${
                        opt.label === currentAssignee
                          ? "bg-brand-light"
                          : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[13px] ${
                          opt.label === currentAssignee
                            ? "font-semibold text-brand"
                            : "text-slate-ink"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <Text className="text-[12px] font-medium text-slate-600 mb-1.5 mt-1">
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
                    numberOfLines={3}
                    placeholder="Tabşyryk tekstini ýazyň (mysal: 14:00-a çenli sklad swerka)..."
                    placeholderTextColor="#94A3B8"
                    className="border border-slate-border rounded-[10px] p-3 text-[14px] text-slate-ink bg-white min-h-[84px] outline-none"
                    style={{ textAlignVertical: "top" }}
                  />
                )}
              />
              {errors.text ? (
                <Text className="text-[12px] text-status-danger mt-1">
                  {errors.text.message}
                </Text>
              ) : null}

              <View className="flex-row items-center border border-slate-border rounded-[10px] px-3.5 h-11 bg-white mt-3">
                <Clock size={16} color="#64748B" />
                <Text className="text-[13px] text-slate-muted ml-2">Möhleti:</Text>
                <Controller
                  control={control}
                  name="deadline"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      className="flex-1 ml-2 text-[14px] font-semibold text-slate-ink outline-none"
                    />
                  )}
                />
              </View>

              <View className="flex-row flex-wrap gap-3 mt-4">
                <View className="flex-1 min-w-[145px]">
                  <Button
                    label="Panele iber"
                    icon={<Send size={16} color="#FFFFFF" />}
                    loading={createDirectiveMutation.isPending}
                    onPress={() => submitDirective(false)}
                    fullWidth
                  />
                </View>
                <View className="flex-1 min-w-[145px]">
                  <Button
                    label="WhatsApp ugrat"
                    variant="whatsapp"
                    icon={<MessageCircle size={16} color="#FFFFFF" />}
                    loading={createDirectiveMutation.isPending}
                    onPress={() => submitDirective(true)}
                    fullWidth
                  />
                </View>
              </View>
            </Card>
          )}

          {widgets.salesChart && (
            <Card>
              <View className="flex-row items-center justify-between flex-wrap gap-2 mb-4">
                <Text className="text-[18px] font-semibold text-slate-ink">
                  Satuw & Logo Tiger Arhiwi
                </Text>
                <View className="bg-slate-canvas border border-slate-border px-2.5 py-1 rounded-[8px]">
                  <Text className="text-[11px] font-medium text-slate-muted">
                    Logo Tiger sinhr: 10 min öň
                  </Text>
                </View>
              </View>

              {chartType === "bar" && (
                <View className="gap-3">
                  {(weeklySales || []).map((item) => {
                    const widthPct = Math.max(
                      20,
                      Math.round((item.amount / maxWeeklyAmount) * 100)
                    );
                    const barColor = item.highlight
                      ? "bg-brand"
                      : item.day === "Siş"
                      ? "bg-[#7C8BA1]"
                      : item.day === "Pen"
                      ? "bg-[#A8B5C4]"
                      : item.day === "Ýek"
                      ? "bg-[#CBD5E1]"
                      : item.day === "Anna"
                      ? "bg-[#C77D84]"
                      : "bg-[#D99B9B]";

                    return (
                      <View key={item.day} className="flex-row items-center gap-3">
                        <Text className="w-10 text-[12px] font-medium text-slate-600">
                          {item.day}
                        </Text>
                        <View className="flex-1 h-5 bg-slate-100 rounded-[5px] overflow-hidden justify-center">
                          <View
                            className={`h-full rounded-[5px] ${barColor}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </View>
                        <Text
                          className={`w-[74px] text-right text-[12px] ${
                            item.highlight
                              ? "font-bold text-slate-ink"
                              : "font-medium text-slate-600"
                          }`}
                        >
                          {item.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {chartType === "line" && (
                <View className="items-center">
                  <Svg width="100%" height={180} viewBox="0 0 420 180">
                    {(() => {
                      const list = weeklySales || [];
                      if (list.length === 0) return null;
                      const stepX = 360 / Math.max(1, list.length - 1);
                      const pts = list.map((d, idx) => ({
                        x: 30 + idx * stepX,
                        y: 145 - Math.round((d.amount / maxWeeklyAmount) * 110),
                        day: d.day,
                        label: d.label,
                        highlight: d.highlight,
                      }));
                      const polylinePoints = pts
                        .map((p) => `${p.x},${p.y}`)
                        .join(" ");
                      return (
                        <>
                          <Polyline
                            points={polylinePoints}
                            fill="none"
                            stroke="#991B1B"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {pts.map((p) => (
                            <React.Fragment key={p.day}>
                              <Circle
                                cx={p.x}
                                cy={p.y}
                                r={p.highlight ? 6 : 4.5}
                                fill={p.highlight ? "#991B1B" : "#FFFFFF"}
                                stroke="#991B1B"
                                strokeWidth="2.5"
                              />
                              <SvgText
                                x={p.x}
                                y={p.y - 10}
                                fontSize="9.5"
                                fontWeight="600"
                                fill="#1E293B"
                                textAnchor="middle"
                              >
                                {p.label.replace(" TMT", "")}
                              </SvgText>
                              <SvgText
                                x={p.x}
                                y={170}
                                fontSize="10.5"
                                fill="#64748B"
                                textAnchor="middle"
                              >
                                {p.day}
                              </SvgText>
                            </React.Fragment>
                          ))}
                        </>
                      );
                    })()}
                  </Svg>
                </View>
              )}

              {chartType === "pie" && (
                <View className="flex-row flex-wrap items-center justify-center gap-6 py-2">
                  <Svg width={150} height={150} viewBox="0 0 150 150">
                    {(() => {
                      const slices = [
                        { label: "Myhman otagy", pct: 42, color: "#991B1B" },
                        { label: "Ýatylýan otag", pct: 28, color: "#7C8BA1" },
                        { label: "Aşhana", pct: 18, color: "#F59E0B" },
                        { label: "Şkaflar", pct: 12, color: "#CBD5E1" },
                      ];
                      const r = 52;
                      const c = 2 * Math.PI * r;
                      let offset = 0;
                      return slices.map((s) => {
                        const dash = (s.pct / 100) * c;
                        const el = (
                          <Circle
                            key={s.label}
                            cx={75}
                            cy={75}
                            r={r}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={22}
                            strokeDasharray={`${dash} ${c - dash}`}
                            strokeDashoffset={-offset}
                            rotation={-90}
                            origin="75, 75"
                          />
                        );
                        offset += dash;
                        return el;
                      });
                    })()}
                    <SvgText
                      x={75}
                      y={72}
                      fontSize="12"
                      fontWeight="700"
                      fill="#1E293B"
                      textAnchor="middle"
                    >
                      285.4K
                    </SvgText>
                    <SvgText
                      x={75}
                      y={86}
                      fontSize="9"
                      fill="#64748B"
                      textAnchor="middle"
                    >
                      TMT
                    </SvgText>
                  </Svg>
                  <View className="gap-2">
                    {[
                      { label: "Myhman otagy", pct: "42%", color: "bg-brand" },
                      { label: "Ýatylýan otag", pct: "28%", color: "bg-[#7C8BA1]" },
                      { label: "Aşhana mebelleri", pct: "18%", color: "bg-[#F59E0B]" },
                      { label: "Şkaflar & beýl.", pct: "12%", color: "bg-[#CBD5E1]" },
                    ].map((item) => (
                      <View key={item.label} className="flex-row items-center gap-2">
                        <View className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                        <Text className="text-[12px] text-slate-700 w-[120px]">
                          {item.label}
                        </Text>
                        <Text className="text-[12px] font-bold text-slate-ink">
                          {item.pct}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </Card>
          )}
        </View>

        <View className="w-full lg:flex-[35] gap-5">
          {widgets.attendanceTable && (
            <Card>
              <Text className="text-[18px] font-semibold text-slate-ink">
                Gelýän-gidýän wagty
              </Text>
              <Text className="text-[13px] text-slate-muted mt-0.5 mb-4">
                Şu günki işgär gatnaşygy
              </Text>

              {attLoading ? (
                <LoadingState />
              ) : (
                <View>
                  <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
                    <Text className="flex-[1.4] text-[12px] font-semibold text-slate-600">
                      Işgär
                    </Text>
                    <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                      Wezipe
                    </Text>
                    <Text className="w-[50px] text-[12px] font-semibold text-slate-600">
                      Geldi
                    </Text>
                    <Text className="w-[82px] text-right text-[12px] font-semibold text-slate-600">
                      Status
                    </Text>
                  </View>

                  {liveStaff.slice(0, 4).map((row) => (
                    <View
                      key={row.id}
                      className="flex-row items-center px-3 py-3 border-b border-slate-100"
                    >
                      <View className="flex-[1.4] flex-row items-center gap-2 pr-1 min-w-0">
                        <Avatar name={row.employeeName} size="sm" />
                        <Text
                          className="text-[13px] font-medium text-slate-ink flex-1"
                          numberOfLines={1}
                        >
                          {row.employeeName.split(" ")[0]}
                        </Text>
                      </View>
                      <Text
                        className="flex-1 text-[12px] text-slate-600"
                        numberOfLines={1}
                      >
                        {row.role}
                      </Text>
                      <Text className="w-[50px] text-[12px] font-medium text-slate-ink">
                        {row.checkIn}
                      </Text>
                      <View className="w-[82px] items-end">
                        <Badge
                          label={row.status}
                          variant={
                            row.status === "Wagtynda"
                              ? "success"
                              : row.status === "Gijikdi"
                              ? "danger"
                              : "neutral"
                          }
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          )}

          {widgets.gpsMap && (
            <Card>
              <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3.5">
                <Text className="text-[16px] font-semibold text-slate-ink">
                  Eltip beriji ulaglar (GPS)
                </Text>
                <Badge
                  label={`Janly GPS • ${vehicleList.length} Aktiw`}
                  variant="success"
                  dot
                />
              </View>

              <View className="rounded-[12px] border border-slate-border bg-[#EEF2F6] overflow-hidden min-h-[250px] p-3 justify-between relative">
                <View pointerEvents="none" className="absolute inset-0">
                  <Svg width="100%" height="100%" viewBox="0 0 360 240">
                    <Path
                      d="M 0 65 L 360 55 M 0 135 L 360 155 M 0 200 L 360 190"
                      stroke="#FFFFFF"
                      strokeWidth="6"
                      opacity="0.8"
                    />
                    <Path
                      d="M 90 0 L 110 240 M 225 0 L 210 240 M 305 0 L 320 240"
                      stroke="#FFFFFF"
                      strokeWidth="5"
                      opacity="0.75"
                    />
                    <Path
                      d="M 140 165 Q 195 145 235 80"
                      stroke="#10B981"
                      strokeWidth="3"
                      strokeDasharray="6 4"
                      fill="none"
                    />
                    <Path
                      d="M 235 80 Q 260 135 280 180"
                      stroke="#F59E0B"
                      strokeWidth="3"
                      fill="none"
                    />
                    <Circle
                      cx="140"
                      cy="165"
                      r="7"
                      fill="#10B981"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <Circle
                      cx="235"
                      cy="80"
                      r="7"
                      fill="#F59E0B"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <Circle
                      cx="280"
                      cy="180"
                      r="7"
                      fill="#991B1B"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                  </Svg>
                </View>

                <View className="bg-white/95 border border-slate-border rounded-[10px] p-2.5 max-w-[205px] relative z-10">
                  <Text className="text-[12px] font-bold text-slate-ink">
                    Aşgabat şäheri kartasy
                  </Text>
                  <Text className="text-[10px] text-slate-muted mt-0.5">
                    {vehicleList.length} Aktiw • {vehiclesInTransit} ýolda •{" "}
                    {vehiclesInstalling} gurnamada
                  </Text>
                  <View className="mt-2 gap-1">
                    {vehicleList.map((v) => {
                      const active = v.id === selectedVehicleId;
                      return (
                        <Pressable
                          key={v.id}
                          onPress={() => setSelectedVehicleId(v.id)}
                          className={`flex-row items-center gap-1.5 px-1.5 py-0.5 rounded-[5px] ${
                            active ? "bg-brand-light" : "bg-transparent"
                          }`}
                        >
                          <View
                            className={`w-2 h-2 rounded-full ${
                              v.status === "Ýolda"
                                ? "bg-status-success"
                                : v.status === "Aktiw"
                                ? "bg-status-warning"
                                : "bg-brand"
                            }`}
                          />
                          <Text
                            className="text-[11px] font-medium text-slate-ink"
                            numberOfLines={1}
                          >
                            {v.driver} ({v.zone.split(" ")[0]})
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="gap-1.5 mt-3 relative z-10">
                  {vehicleList.map((v) => {
                    const isSelected = v.id === selectedVehicleId;
                    return (
                      <Pressable
                        key={v.id}
                        onPress={() => setSelectedVehicleId(v.id)}
                        className={`bg-white/95 border rounded-[8px] px-2.5 py-1.5 ${
                          isSelected ? "border-brand" : "border-slate-border"
                        }`}
                      >
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="flex-row items-center gap-1.5 flex-1">
                            <Truck
                              size={13}
                              color={isSelected ? "#991B1B" : "#10B981"}
                            />
                            <Text
                              className="text-[11px] font-bold text-slate-ink"
                              numberOfLines={1}
                            >
                              {v.code} ({v.driver})
                            </Text>
                          </View>
                          <Text className="text-[10px] font-semibold text-status-success">
                            {v.speedLabel}
                          </Text>
                        </View>
                        <Text
                          className="text-[10px] text-slate-muted mt-0.5"
                          numberOfLines={1}
                        >
                          {v.vehicle} • {v.zone}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </Card>
          )}
        </View>
      </View>
    </View>
  );
}
