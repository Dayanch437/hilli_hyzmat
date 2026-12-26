import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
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
import { Grid, GridItem } from "@/components/ui/Grid";
import { KpiCard } from "@/components/ui/KpiCard";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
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

const directiveSchema = z.object({
  assignee: z.string().min(1, "Işgäri saýlaň"),
  text: z.string().min(6, "Görkezme teksti azyndan 6 harp bolmaly"),
  deadline: z.string().min(4, "Möhleti giriziň"),
});

type DirectiveForm = z.infer<typeof directiveSchema>;

const ALL_STAFF = { id: "all", label: "Ähli işgärler" };
const SHARE_COLORS = ["#991B1B", "#7C8BA1", "#F59E0B", "#CBD5E1"];

export function BossOverview() {
  const { data: dashboard, isLoading, refetch } = useBossDashboardQuery();
  const employeesQuery = useQuery({
    queryKey: ["boss-quick-employees"],
    queryFn: () => fetchBossQuickEmployees(),
  });
  const assigneeOptions = [
    ALL_STAFF,
    ...(employeesQuery.data ?? [])
      .filter((e) => e.active)
      .map((e) => ({ id: e.id, label: `${e.fullName} (${e.roleLabel})` })),
  ];
  const { data: attendance, isLoading: attLoading } = useAttendanceQuery();
  const { data: weeklySales } = useWeeklySalesQuery();
  const { data: vehicles } = useVehiclesQuery();
  const createDirectiveMutation = useCreateBossDirectiveMutation();
  const showToast = useUiStore((s) => s.showToast);
  const { chartType, widgets } = useBossDashboardConfig();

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
        await createDirectiveMutation.mutateAsync({
          employee_id: selectedOption?.id || "all",
          text: values.text,
          priority: "urgent",
          deadline: values.deadline,
          whatsapp_sync: viaWhatsApp,
        });
        showToast(
          viaWhatsApp
            ? `Görkezme panele iberildi (${values.assignee}). WhatsApp ugradyşy entek birikdirilmedi.`
            : `Görkezme panele iberildi (${values.assignee})`,
          "success"
        );
        reset({ assignee: values.assignee, text: "", deadline: "16:00" });
      } catch {
        showToast("Görkezme ibermekde näsazlyk ýüze çykdy", "error");
      }
    })();

  const maxWeeklyAmount = Math.max(
    1,
    ...(weeklySales ?? []).map((d) => d.amount)
  );

  if (isLoading) return <LoadingState label="Başlyk paneli ýüklenýär..." />;
  if (!dashboard) return <ErrorState onRetry={() => refetch()} />;
  const kpi = dashboard.kpi;
  const shares = dashboard.category_share ?? [];

  return (
    <Grid>
      {/* Row 1: Small KPI Cards (2-up mobile, 4-up tablet & desktop) */}
      <GridItem mobile={2} tablet={2} desktop={3}>
        <KpiCard
          title="Şu günki satuw"
          value={formatTmt(kpi.sales_today)}
          delta={
            kpi.sales_delta_percent === undefined
              ? undefined
              : `${kpi.sales_delta_percent > 0 ? "+" : ""}${kpi.sales_delta_percent}%`
          }
          deltaPositive={(kpi.sales_delta_percent ?? 0) >= 0}
          subtitle="Logo Tiger"
          icon={<TrendingUp size={16} color="#64748B" />}
        />
      </GridItem>
      <GridItem mobile={2} tablet={2} desktop={3}>
        <KpiCard
          title="Gelen müşderiler"
          value={kpi.customers ? String(kpi.customers.total) : "-"}
          subtitle={
            kpi.customers
              ? `${kpi.customers.bought} satyn aldy • ${kpi.customers.asked} sorady`
              : "Maglumat ýok"
          }
          icon={<Users size={16} color="#64748B" />}
        />
      </GridItem>
      <GridItem mobile={2} tablet={2} desktop={3}>
        <KpiCard
          title="Işdäki işgärler"
          value={`${staffOnline} / ${staffTotal}`}
          subtitle={`${onTimeStaffCount} wagtynda • ${lateStaffCount} gijikdi`}
          icon={<BadgeCheck size={16} color="#64748B" />}
        />
      </GridItem>
      <GridItem mobile={2} tablet={2} desktop={3}>
        <KpiCard
          title="Ýerine ýetirilen"
          value={
            kpi.tasks?.total
              ? `${Math.round((kpi.tasks.done / kpi.tasks.total) * 100)}%`
              : "-"
          }
          subtitle={
            kpi.tasks
              ? `${kpi.tasks.done}/${kpi.tasks.total} tabşyryk`
              : "Maglumat ýok"
          }
          icon={<ListChecks size={16} color="#64748B" />}
        />
      </GridItem>

      {widgets.profitKpi && (
        <GridItem
          mobile={widgets.hrVacancies ? 2 : 4}
          tablet={widgets.hrVacancies ? 4 : 8}
          desktop={widgets.hrVacancies ? 6 : 12}
        >
          <KpiCard
            title="Arassa girdeji"
            value={
              kpi.month_net_profit === undefined
                ? "-"
                : formatTmt(kpi.month_net_profit)
            }
            delta={
              kpi.month_margin_percent === undefined
                ? undefined
                : `${kpi.month_margin_percent}%`
            }
            deltaPositive
            subtitle="şu aýky marža"
            icon={<Wallet size={16} color="#64748B" />}
          />
        </GridItem>
      )}
      {widgets.hrVacancies && (
        <GridItem
          mobile={widgets.profitKpi ? 2 : 4}
          tablet={widgets.profitKpi ? 4 : 8}
          desktop={widgets.profitKpi ? 6 : 12}
        >
          <KpiCard
            title="Açyk wezipeler"
            value={
              kpi.open_positions === undefined
                ? "-"
                : `${kpi.open_positions} açyk`
            }
            subtitle="Kadrlar bölüminiň wakansiýalary"
            icon={<Briefcase size={16} color="#64748B" />}
          />
        </GridItem>
      )}

      {/* Row 2: Large Panel (8 cols desktop) + Side Panel (4 cols desktop) */}
      {widgets.directivesBox && (
        <GridItem mobile={4} tablet={8} desktop={8}>
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink">
              Görkezme bermek
            </Text>
            <Text className="text-[14px] text-slate-muted mt-0.5 mb-3">
              Işgärlere gündelik tabşyryk ugratmak
            </Text>

            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Işgäri saýlaň
            </Text>
            <Pressable
              onPress={() => setAssigneePickerOpen((p) => !p)}
              accessibilityRole="button"
              accessibilityLabel="Işgäri saýlaň"
              className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] bg-white mb-2"
            >
              <View className="flex-row items-center gap-2">
                <Users size={15} color="#64748B" />
                <Text className="text-[14px] text-slate-ink font-medium">
                  {currentAssignee}
                </Text>
              </View>
              <ChevronDown size={15} color="#64748B" />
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
                    className={`px-3 py-2.5 border-b border-slate-100 ${
                      opt.label === currentAssignee
                        ? "bg-brand-light"
                        : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[14px] ${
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

            <Text className="text-[12px] font-medium text-slate-600 mb-1 mt-1">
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
                  className="border border-slate-border rounded-[10px] p-3 text-[16px] lg:text-[14px] text-slate-ink bg-white min-h-[78px] outline-none"
                  style={{ textAlignVertical: "top" }}
                />
              )}
            />
            {errors.text ? (
              <Text className="text-[12px] text-status-danger mt-1">
                {errors.text.message}
              </Text>
            ) : null}

            <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] bg-white mt-2.5">
              <Clock size={15} color="#64748B" />
              <Text className="text-[14px] text-slate-muted ml-2">Möhleti:</Text>
              <Controller
                control={control}
                name="deadline"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    className="flex-1 min-w-0 ml-2 text-[16px] lg:text-[14px] font-semibold text-slate-ink outline-none"
                  />
                )}
              />
            </View>

            <Grid className="mt-3">
              <GridItem mobile={2} tablet={4} desktop={6}>
                <Button
                  label="Panele iber"
                  icon={<Send size={15} color="#FFFFFF" />}
                  loading={createDirectiveMutation.isPending}
                  onPress={() => submitDirective(false)}
                  fullWidth
                />
              </GridItem>
              <GridItem mobile={2} tablet={4} desktop={6}>
                <Button
                  label="WhatsApp"
                  variant="whatsapp"
                  icon={<MessageCircle size={15} color="#FFFFFF" />}
                  loading={createDirectiveMutation.isPending}
                  onPress={() => submitDirective(true)}
                  fullWidth
                />
              </GridItem>
            </Grid>
          </Card>
        </GridItem>
      )}

      {widgets.attendanceTable && (
        <GridItem mobile={4} tablet={8} desktop={4}>
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink">
              Gelýän-gidýän wagty
            </Text>
            <Text className="text-[14px] text-slate-muted mt-0.5 mb-3">
              Şu günki işgär gatnaşygy
            </Text>

            {attLoading ? (
              <LoadingState />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ minWidth: "100%" }}
              >
                <View className="w-full min-w-[300px]">
                  <View className="flex-row items-center bg-slate-canvas px-2.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] mb-1">
                    <Text className="flex-[1.3] text-[12px] font-semibold text-slate-600">
                      Işgär
                    </Text>
                    <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                      Wezipe
                    </Text>
                    <Text className="w-[48px] text-[12px] font-semibold text-slate-600">
                      Geldi
                    </Text>
                    <Text className="w-[78px] text-right text-[12px] font-semibold text-slate-600">
                      Status
                    </Text>
                  </View>

                  {liveStaff.slice(0, 4).map((row) => (
                    <View
                      key={row.id}
                      className="flex-row items-center px-2.5 min-h-[44px] lg:min-h-[36px] py-1.5 border-b border-slate-100"
                    >
                      <View className="flex-[1.3] flex-row items-center gap-2 pr-1 min-w-0">
                        <Avatar name={row.employeeName} size="sm" />
                        <Text
                          className="text-[14px] font-medium text-slate-ink flex-1"
                          numberOfLines={1}
                        >
                          {row.employeeName.split(" ")[0]}
                        </Text>
                      </View>
                      <Text
                        className="flex-1 text-[14px] text-slate-600"
                        numberOfLines={1}
                      >
                        {row.role}
                      </Text>
                      <Text className="w-[48px] text-[14px] font-medium text-slate-ink">
                        {row.checkIn}
                      </Text>
                      <View className="w-[78px] items-end">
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
              </ScrollView>
            )}
          </Card>
        </GridItem>
      )}

      {/* Row 3: Sales Chart (8 cols desktop) + GPS Map (4 cols desktop) */}
      {widgets.salesChart && (
        <GridItem mobile={4} tablet={4} desktop={8}>
          <Card>
            <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Satuw & Logo Tiger Arhiwi
              </Text>
              <View className="bg-slate-canvas border border-slate-border px-2.5 py-1 rounded-[8px]">
                <Text className="text-[11px] font-medium text-slate-muted">
                  Sinhr: 10 min öň
                </Text>
              </View>
            </View>

            {chartType === "bar" && (
              <View className="gap-2.5 min-h-[240px] justify-center">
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
                    <View key={item.day} className="flex-row items-center gap-2.5">
                      <Text className="w-9 text-[12px] font-medium text-slate-600">
                        {item.day}
                      </Text>
                      <View className="flex-1 h-5 bg-slate-100 rounded-[5px] overflow-hidden justify-center">
                        <View
                          className={`h-full rounded-[5px] ${barColor}`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </View>
                      <Text
                        className={`w-[70px] text-right text-[12px] ${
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
              <View className="items-center min-h-[240px] justify-center">
                <Svg width="100%" height={240} viewBox="0 0 420 200">
                  {(() => {
                    const list = weeklySales || [];
                    if (list.length === 0) return null;
                    const stepX = 360 / Math.max(1, list.length - 1);
                    const pts = list.map((d, idx) => ({
                      x: 30 + idx * stepX,
                      y: 160 - Math.round((d.amount / maxWeeklyAmount) * 120),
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
                              y={186}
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
              <View className="flex-row flex-wrap items-center justify-center gap-6 min-h-[240px] py-2">
                <Svg width={160} height={160} viewBox="0 0 150 150">
                  {(() => {
                    const slices = shares.map((s, i) => ({
                      ...s,
                      color: SHARE_COLORS[i % SHARE_COLORS.length],
                    }));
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
                      <Text className="text-[14px] text-slate-700 w-[124px]">
                        {item.label}
                      </Text>
                      <Text className="text-[14px] font-bold text-slate-ink">
                        {item.pct}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </Card>
        </GridItem>
      )}

      {widgets.gpsMap && (
        <GridItem mobile={4} tablet={4} desktop={4}>
          <Card>
            <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Eltip beriji ulaglar (GPS)
              </Text>
              <Badge
                label={`Janly GPS • ${vehicleList.length}`}
                variant="success"
                dot
              />
            </View>

            <View className="rounded-[12px] border border-slate-border bg-[#EEF2F6] overflow-hidden min-h-[240px] p-3 justify-between relative">
              <View className="bg-white/95 border border-slate-border rounded-[10px] p-2.5 max-w-[200px] relative z-10">
                <Text className="text-[12px] font-bold text-slate-ink">
                  Ulaglar
                </Text>
                <Text className="text-[10.5px] text-slate-muted mt-0.5">
                  {vehicleList.length} Aktiw • {vehiclesInTransit} ýolda •{" "}
                  {vehiclesInstalling} gurnamada
                </Text>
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
                        <View className="flex-row items-center gap-1.5 flex-1 min-w-0">
                          <Truck
                            size={13}
                            color={isSelected ? "#991B1B" : "#10B981"}
                          />
                          <Text
                            className="text-[12px] font-bold text-slate-ink flex-1"
                            numberOfLines={1}
                          >
                            {v.code} ({v.driver})
                          </Text>
                        </View>
                        <Text className="text-[10.5px] font-semibold text-status-success">
                          {v.speedLabel}
                        </Text>
                      </View>
                      <Text
                        className="text-[11px] text-slate-muted mt-0.5"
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
        </GridItem>
      )}
    </Grid>
  );
}
