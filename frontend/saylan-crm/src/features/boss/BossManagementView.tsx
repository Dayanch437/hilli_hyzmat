import React, { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, Pencil, Plus, RotateCcw, Search } from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { AccessComposer } from "@/features/boss/management/AccessComposer";
import { EmployeeForm, EmployeeFormValues } from "@/features/boss/management/EmployeeForm";
import { ReportingLines } from "@/features/boss/management/ReportingLines";
import { AccessMap, accessSummary } from "@/lib/access";
import {
  assignBossEmployeeApi,
  createBossQuickEmployeeApi,
  createBossRbacRoleApi,
  deleteBossRbacRoleApi,
  employeeAccess,
  fetchBossDashboardConfigApi,
  fetchBossQuickEmployees,
  fetchBossRbacRoles,
  managerOf,
  patchBossDashboardConfigApi,
  resetBossEmployeeAccessApi,
  resetStaffPasswordApi,
  roleAccess,
  saveBossEmployeeAccessApi,
  saveBossRoleAccessApi,
  toggleBossQuickEmployeeStatusApi,
  toggleBossRbacRoleApi,
  updateStaffMemberApi,
} from "@/lib/bossManagementApi";
import { apiErrorText } from "@/lib/fileActions";
import { useAuthStore } from "@/store/authStore";
import {
  BossChartType,
  BossDashboardConfigPayload,
  BossDashboardWidgets,
  CHART_TYPE_LABELS,
  useBossDashboardConfig,
} from "@/store/useBossDashboardConfig";
import { QuickEmployeeItem } from "@/store/useEmployeeQuickStore";
import { RbacRoleItem } from "@/store/useRbacStore";
import { useUiStore } from "@/store/uiStore";
import { ROLE_LABELS } from "@/types/auth";

const ROLES_KEY = ["boss-rbac-roles"];
const EMPLOYEES_KEY = ["boss-quick-employees"];
const VISIBLE_EMPLOYEES = 8;

const WIDGETS: { key: keyof BossDashboardWidgets; label: string }[] = [
  { key: "salesChart", label: "Satuw we Logo Tiger diagrammasy" },
  { key: "attendanceTable", label: "Gündelik gelip-gitmek" },
  { key: "profitKpi", label: "Arassa girdeji we marža" },
  { key: "gpsMap", label: "GPS karta" },
  { key: "directivesBox", label: "Görkezme bermek" },
  { key: "hrVacancies", label: "Kadrlar we wakansiýalar" },
];

/** The list may be scrolled down when a person is opened. */
function scrollToTop(node: View | null) {
  if (Platform.OS === "web") (node as unknown as HTMLElement | null)?.scrollIntoView();
}

type Target = { type: "role" | "employee"; id: string };

function PillSwitch({
  value,
  onToggle,
  disabled = false,
  accessibilityLabel,
}: {
  value: boolean;
  onToggle: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      hitSlop={12}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      className={`w-10 h-5 rounded-full p-0.5 justify-center ${
        value ? "bg-[#047857] items-end" : "bg-slate-400 items-start"
      } ${disabled ? "opacity-50" : ""}`}
    >
      <View className="w-4 h-4 rounded-full bg-white" />
    </Pressable>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card className="flex-1 min-w-[205px]">
      <Text className="text-[14px] font-medium text-slate-600">{label}</Text>
      <Text className="text-[20px] font-bold text-slate-ink mt-1.5 tracking-tight">{value}</Text>
      <Text className="text-[12px] text-slate-muted mt-1">{note}</Text>
    </Card>
  );
}

const canonical = (map: AccessMap) =>
  JSON.stringify(Object.entries(map).filter(([, a]) => a.length).sort(([a], [b]) => a.localeCompare(b)));

export function BossManagementView() {
  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);
  const bossName = useAuthStore((s) => s.user?.name ?? "Başlyk");
  const queryClient = useQueryClient();

  const rolesQuery = useQuery({ queryKey: ROLES_KEY, queryFn: fetchBossRbacRoles });
  // HR may add a person at any time, and that person waits for the Boss.
  const employeesQuery = useQuery({
    queryKey: EMPLOYEES_KEY,
    queryFn: fetchBossQuickEmployees,
    refetchInterval: 60_000,
  });
  const configQuery = useQuery({
    queryKey: ["boss-dashboard-config"],
    queryFn: fetchBossDashboardConfigApi,
  });
  const { chartType, widgets, setConfig } = useBossDashboardConfig();

  useEffect(() => {
    if (configQuery.data?.chartType && configQuery.data?.widgets) setConfig(configQuery.data);
  }, [configQuery.data, setConfig]);

  // The Boss's own role has every right and is not edited here.
  const roles = useMemo(
    () => (rolesQuery.data ?? []).filter((r) => r.roleKey !== "BOSS"),
    [rolesQuery.data]
  );
  const employees = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data]);
  const waiting = employees.filter((e) => e.accessStatus === "awaiting_boss");

  const [target, setTarget] = useState<Target | null>(null);
  const [draft, setDraft] = useState<AccessMap>({});
  const [panelTitle, setPanelTitle] = useState("");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [form, setForm] = useState<{ employee: QuickEmployeeItem | null } | null>(null);
  const [roleName, setRoleName] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<RbacRoleItem | null>(null);
  const [credentials, setCredentials] = useState<{
    fullName: string;
    phone: string;
    temporaryPassword: string;
  } | null>(null);

  const targetRole = target?.type === "role" ? roles.find((r) => r.id === target.id) : undefined;
  const targetEmployee =
    target?.type === "employee" ? employees.find((e) => e.id === target.id) : undefined;
  const targetName = targetRole?.name ?? targetEmployee?.fullName;

  const saved = useMemo(
    () => (targetEmployee ? employeeAccess(targetEmployee, roles) : roleAccess(targetRole)),
    [targetEmployee, targetRole, roles]
  );
  const savedKey = canonical(saved);
  const savedTitle = targetEmployee?.panelTitle ?? "";
  useEffect(() => {
    setDraft(saved);
    setPanelTitle(savedTitle);
    // `saved` gets a new identity on every refetch; its content is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id, savedKey, savedTitle]);
  const isAwaiting = targetEmployee?.accessStatus === "awaiting_boss";
  const changed = canonical(draft) !== savedKey || panelTitle.trim() !== savedTitle;
  const summary = accessSummary(draft);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
      queryClient.invalidateQueries({ queryKey: EMPLOYEES_KEY }),
    ]);

  const action = useMutation({
    mutationFn: async (run: () => Promise<string | void>) => {
      const message = await run();
      await refresh();
      return message;
    },
    onSuccess: (message) => {
      if (message) showToast(message, "success");
    },
    onError: (err) => showToast(apiErrorText(err, "Ýatda saklap bolmady"), "error"),
  });
  const run = (fn: () => Promise<string | void>) => action.mutate(fn);

  const configMutation = useMutation({ mutationFn: patchBossDashboardConfigApi });
  const saveConfig = (next: BossDashboardConfigPayload) => {
    const previous = { chartType, widgets };
    setConfig(next);
    configMutation.mutate(next, {
      onError: (err) => {
        setConfig(previous);
        showToast(apiErrorText(err, "Esasy sahypany üýtgedip bolmady"), "error");
      },
    });
  };

  const saveAccess = () =>
    run(async () => {
      if (!target) return;
      const res =
        target.type === "role"
          ? await saveBossRoleAccessApi(target.id, draft)
          : await saveBossEmployeeAccessApi(target.id, {
              access: draft,
              panelTitle: panelTitle.trim() || undefined,
            });
      const password = (res as { temporaryPassword?: string }).temporaryPassword;
      if (password && targetEmployee) {
        setCredentials({
          fullName: targetEmployee.fullName,
          phone: targetEmployee.phone,
          temporaryPassword: password,
        });
      }
      if (!res.access) {
        showToast(
          "Serwer diňe umumy rugsatlary saklady. Bölüm boýunça rugsat backend täzelenenden soň işlär.",
          "warning"
        );
        return;
      }
      return isAwaiting
        ? `${targetName} indi ulgama girip bilýär`
        : `${targetName}: rugsatlar saklandy`;
    });

  const submitEmployee = (values: EmployeeFormValues) => {
    const editing = form?.employee;
    run(async () => {
      if (!editing) {
        if (!values.roleKey) return;
        const res = await createBossQuickEmployeeApi({
          ...values,
          roleKey: values.roleKey,
          roleLabel: ROLE_LABELS[values.roleKey],
        });
        setForm(null);
        setTarget({ type: "employee", id: res.employee.id });
        if (res.temporaryPassword) {
          setCredentials({
            fullName: res.employee.fullName,
            phone: res.employee.phone,
            temporaryPassword: res.temporaryPassword,
          });
        }
        return `${values.fullName} goşuldy. Indi panelini barlaň.`;
      }
      if (values.fullName !== editing.fullName || values.phone !== editing.phone) {
        const [first, ...last] = values.fullName.split(/\s+/);
        await updateStaffMemberApi(editing.id, {
          first_name: first,
          last_name: last.join(" "),
          phone_number: values.phone,
        });
      }
      const managerChanged = values.managerId !== managerOf(editing, employees);
      if (values.roleKey && (values.roleKey !== editing.roleKey || managerChanged)) {
        await assignBossEmployeeApi(editing.id, {
          roleKey: values.roleKey,
          managerId: values.managerId,
        });
      }
      setForm(null);
      return `${values.fullName}: maglumatlar täzelendi`;
    });
  };

  if (rolesQuery.isError || employeesQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          rolesQuery.refetch();
          employeesQuery.refetch();
        }}
      />
    );
  }
  if (!rolesQuery.data || !employeesQuery.data) {
    return <LoadingState label="Işgärler we rugsatlar ýüklenýär..." />;
  }

  const q = (search || globalSearch).trim().toLowerCase();
  const matching = [...waiting, ...employees.filter((e) => !waiting.includes(e))].filter(
    (e) =>
      !q ||
      [e.fullName, e.roleLabel, e.phone, e.panelTitle ?? ""].some((v) => v.toLowerCase().includes(q))
  );
  const visible = showAll || q ? matching : matching.slice(0, VISIBLE_EMPLOYEES);
  const activeCount = employees.filter((e) => e.active).length;
  const customRoles = roles.filter((r) => r.isCustom);

  // One person or role at a time, in place of the lists.
  const composer = target && targetName && (
    <View ref={scrollToTop} className="gap-3 lg:gap-4">
      <View className="flex-row">
        <Button
          label="Işgärler sanawyna"
          variant="secondary"
          icon={<ArrowLeft size={15} color="#1E293B" />}
          onPress={() => setTarget(null)}
        />
      </View>
      <Card className="gap-4">
        <View className="flex-row items-start justify-between flex-wrap gap-3">
          <View className="flex-1 min-w-[220px]">
            <Text className="text-[16px] font-semibold text-slate-ink">
              {targetName}
            </Text>
            <Text className="text-[13px] text-slate-muted mt-0.5">
              {targetEmployee
                ? `${summary.sections} bölüm açyk. Diňe şu işgäre degişli. "Üýtgetmek" täze ýazgy goşmagy hem açýar.`
                : targetRole?.isCustom
                ? `${summary.sections} bölüm açyk. Işgärlere panel berende nusga hökmünde ulanylýar.`
                : `${summary.sections} bölüm açyk. Şahsy paneli ýok ähli işgärlere degişli. "Üýtgetmek" täze ýazgy goşmagy hem açýar.`}
            </Text>
          </View>
            <View className="flex-row flex-wrap gap-2">
              {targetRole?.isCustom && (
                <Button label="Roly poz" variant="secondary" onPress={() => setDeleting(targetRole)} />
              )}
              {targetEmployee && (targetEmployee.accessOverride || targetEmployee.permissionsOverride) && targetEmployee.roleKey ? (
                <Button
                  label="Rolyň paneline gaýtar"
                  variant="secondary"
                  onPress={() =>
                    run(async () => {
                      await resetBossEmployeeAccessApi(targetEmployee.id);
                      return `${targetEmployee.fullName}: rolunyň rugsatlaryna gaýtaryldy`;
                    })
                  }
                />
              ) : null}
              {changed && (
                <Button
                  label="Ýatyr"
                  variant="secondary"
                  onPress={() => {
                    setDraft(saved);
                    setPanelTitle(savedTitle);
                  }}
                />
              )}
              <Button
                label={isAwaiting ? "Paneli ber" : "Rugsatlary sakla"}
                disabled={(!changed && !isAwaiting) || summary.sections === 0}
                loading={action.isPending}
                onPress={saveAccess}
              />
            </View>
        </View>

        {targetEmployee && (
          <View className="flex-col lg:flex-row lg:items-end gap-3">
            <View className="w-full lg:w-[300px]">
              <Text className="text-[12px] font-medium text-slate-600 mb-1">Paneliň ady (hökman däl)</Text>
              <TextInput
                value={panelTitle}
                onChangeText={setPanelTitle}
                placeholder={targetEmployee.roleLabel}
                placeholderTextColor="#94A3B8"
                accessibilityLabel="Paneliň ady"
                className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
              />
            </View>
            {customRoles.length > 0 && (
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="text-[13px] text-slate-600">Nusgadan al:</Text>
                {customRoles.map((r) => (
                  <Button
                    key={r.id}
                    label={r.name}
                    variant="secondary"
                    onPress={() => setDraft(roleAccess(r))}
                  />
                ))}
              </View>
            )}
          </View>
        )}

        <AccessComposer key={target.id} access={draft} onChange={setDraft} />

        {(changed || isAwaiting) && summary.sections > 0 && (
          <Button
            label={isAwaiting ? "Paneli ber" : "Rugsatlary sakla"}
            loading={action.isPending}
            onPress={saveAccess}
          />
        )}
      </Card>
    </View>
  );

  return (
    <View className="gap-3 lg:gap-4">
      {composer || (
        <>
      <View className="flex-col lg:flex-row lg:items-center justify-between gap-3">
        <View className="flex-1">
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Işgärler we rugsatlar
          </Text>
          <Text className="text-[14px] text-slate-muted mt-1">
            Her işgäriň panelini, bölümlerini we kime tabyndygyny diňe siz kesgitleýärsiňiz.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button
            label="Täze rol"
            variant="secondary"
            icon={<Plus size={15} color="#1E293B" />}
            onPress={() => setRoleName("")}
          />
          <Button
            label="Täze işgär"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setForm({ employee: null })}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Stat
          label="Işgärler"
          value={`${employees.length}`}
          note={`${activeCount} açyk, ${employees.length - activeCount} öçürilen`}
        />
        <Stat
          label="Panel garaşýan"
          value={`${waiting.length}`}
          note="HR goşdy, heniz girip bilmeýär"
        />
        <Stat
          label="Şahsy panelli"
          value={`${employees.filter((e) => e.accessOverride || e.permissionsOverride).length}`}
          note="Rolundan tapawutly rugsatly"
        />
        <Stat
          label="Rollar"
          value={`${roles.length}`}
          note={`${roles.filter((r) => r.enabled).length} açyk, ${customRoles.length} siziň döredeniňiz`}
        />
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4 items-stretch">
        <Card className="gap-3">
          <View className="flex-row items-center justify-between flex-wrap gap-2">
            <Text className="text-[16px] font-semibold text-slate-ink">Işgärler</Text>
            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-2.5 h-11 lg:h-9 w-full sm:w-[220px]">
              <Search size={14} color="#64748B" />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Ady, roly ýa telefony"
                placeholderTextColor="#94A3B8"
                accessibilityLabel="Işgär gözle"
                className="flex-1 min-w-0 ml-1.5 text-[14px] text-slate-ink outline-none"
              />
            </View>
          </View>

          <View>
            {visible.length === 0 && <EmptyState title="Beýle işgär tapylmady" />}
            {visible.map((emp) => {
              const isWaiting = emp.accessStatus === "awaiting_boss";
              return (
                <View
                  key={emp.id}
                  className="crm-row flex-row items-center gap-2 px-2 py-1 border-b border-slate-100"
                >
                  <Avatar name={emp.fullName} size="sm" />
                  <View className="flex-1 min-w-0">
                    <Text className="text-[14px] font-medium text-slate-ink" numberOfLines={1}>
                      {emp.fullName}
                    </Text>
                    <Text className="text-[12px] text-slate-muted" numberOfLines={1}>
                      {emp.panelTitle || emp.roleLabel}
                    </Text>
                  </View>
                  {isWaiting ? (
                    <Badge label="Panel garaşýar" variant="warning" />
                  ) : (
                    <PillSwitch
                      value={emp.active}
                      accessibilityLabel={`${emp.fullName}: ulgama girişi`}
                      onToggle={() =>
                        run(async () => {
                          await toggleBossQuickEmployeeStatusApi(emp.id, !emp.active);
                          return `${emp.fullName}: giriş ${emp.active ? "ýapyldy" : "açyldy"}`;
                        })
                      }
                    />
                  )}
                  <Pressable
                    onPress={() =>
                      run(async () => {
                        const res = await resetStaffPasswordApi(emp.id);
                        if (res.temporary_password) {
                          setCredentials({
                            fullName: emp.fullName,
                            phone: emp.phone,
                            temporaryPassword: res.temporary_password,
                          });
                        }
                        return `${emp.fullName}: täze wagtlaýyn parol döredildi`;
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${emp.fullName}: paroly täzele`}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
                  >
                    <RotateCcw size={15} color="#0F766E" />
                  </Pressable>
                  <Pressable
                    onPress={() => setForm({ employee: emp })}
                    accessibilityRole="button"
                    accessibilityLabel={`${emp.fullName}: maglumatlaryny üýtget`}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
                  >
                    <Pencil size={15} color="#475569" />
                  </Pressable>
                  <Pressable
                    onPress={() => setTarget({ type: "employee", id: emp.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`${emp.fullName}: paneli we rugsatlary`}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
                  >
                    <KeyRound size={15} color="#991B1B" />
                  </Pressable>
                </View>
              );
            })}
          </View>
          {!q && matching.length > VISIBLE_EMPLOYEES && (
            <Button
              label={showAll ? "Gysgalt" : `Hemmesini görkez (${matching.length})`}
              variant="secondary"
              onPress={() => setShowAll((v) => !v)}
            />
          )}
        </Card>

        <Card className="gap-3">
          <Text className="text-[16px] font-semibold text-slate-ink">Rollar</Text>
          <View>
            {roles.map((r) => {
              const { sections } = accessSummary(roleAccess(r));
              return (
                <View
                  key={r.id}
                  className="crm-row flex-row items-center gap-2 px-2 py-1 border-b border-slate-100"
                >
                  <View className="flex-1 min-w-0">
                    <Text className="text-[14px] font-medium text-slate-ink" numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text className="text-[12px] text-slate-muted" numberOfLines={1}>
                      {sections} bölüm{r.isCustom ? ", nusga" : `, ${r.staffSummary}`}
                    </Text>
                  </View>
                  {!r.isCustom && (
                    <PillSwitch
                      value={r.enabled}
                      accessibilityLabel={`${r.name}: açyk`}
                      onToggle={() =>
                        run(async () => {
                          await toggleBossRbacRoleApi(r.id, !r.enabled);
                          return `${r.name} ${r.enabled ? "ýapyldy" : "açyldy"}`;
                        })
                      }
                    />
                  )}
                  <Pressable
                    onPress={() => setTarget({ type: "role", id: r.id })}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.name}: rugsatlary`}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
                  >
                    <KeyRound size={15} color="#991B1B" />
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Card>
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4 items-stretch">
        <Card className="gap-2">
          <Text className="text-[16px] font-semibold text-slate-ink">Kim kime tabyn</Text>
          <ReportingLines
            bossName={bossName}
            employees={employees.filter((e) => e.accessStatus !== "awaiting_boss")}
            onEdit={(employee) => setForm({ employee })}
          />
        </Card>

        <Card className="gap-3">
          <Text className="text-[16px] font-semibold text-slate-ink">Siziň esasy sahypaňyz</Text>
          <View className="flex-row flex-wrap gap-2">
            {(Object.keys(CHART_TYPE_LABELS) as BossChartType[]).map((key) => (
              <Pressable
                key={key}
                onPress={() => saveConfig({ chartType: key, widgets })}
                accessibilityRole="radio"
                accessibilityState={{ checked: chartType === key }}
                className={`flex-1 min-w-[110px] items-center justify-center min-h-[44px] lg:min-h-[36px] px-3 rounded-[8px] border ${
                  chartType === key ? "border-brand bg-brand-light" : "border-slate-border bg-white"
                }`}
              >
                <Text
                  className={`text-[13px] ${
                    chartType === key ? "font-semibold text-brand" : "text-slate-700"
                  }`}
                >
                  {CHART_TYPE_LABELS[key]}
                </Text>
              </Pressable>
            ))}
          </View>
          {WIDGETS.map((w) => (
            <View key={w.key} className="crm-row flex-row items-center justify-between gap-3">
              <Text className="text-[14px] text-slate-700 flex-1">{w.label}</Text>
              <PillSwitch
                value={widgets[w.key]}
                accessibilityLabel={w.label}
                onToggle={() =>
                  saveConfig({ chartType, widgets: { ...widgets, [w.key]: !widgets[w.key] } })
                }
              />
            </View>
          ))}
        </Card>
      </View>

        </>
      )}

      <ModalSheet
        visible={form !== null}
        title={form?.employee ? "Işgäriň maglumatlary" : "Täze işgär"}
        subtitle="Soňra bölümlerini we rugsatlaryny saýlarsyňyz"
        onClose={() => setForm(null)}
      >
        {form && (
          <EmployeeForm
            key={form.employee?.id ?? "new"}
            employee={form.employee}
            employees={employees}
            bossName={bossName}
            saving={action.isPending}
            onSubmit={submitEmployee}
          />
        )}
      </ModalSheet>

      <ModalSheet
        visible={roleName !== null}
        title="Täze rol"
        subtitle="Işgärlere panel berende nusga hökmünde ulanylýar"
        onClose={() => setRoleName(null)}
      >
        <View className="gap-3.5">
          <TextInput
            value={roleName ?? ""}
            onChangeText={setRoleName}
            placeholder="Roluň ady"
            placeholderTextColor="#94A3B8"
            accessibilityLabel="Roluň ady"
            className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button
            label="Döret we bölümlerini saýla"
            disabled={!roleName?.trim()}
            loading={action.isPending}
            onPress={() =>
              run(async () => {
                const { role } = await createBossRbacRoleApi({
                  name: (roleName ?? "").trim(),
                  access: {},
                });
                setRoleName(null);
                setTarget({ type: "role", id: role.id });
                return `"${role.name}" döredildi. Bölümlerini saýlaň.`;
              })
            }
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={deleting !== null}
        title="Roly pozmak"
        subtitle={deleting ? `"${deleting.name}" hemişelik pozular` : undefined}
        onClose={() => setDeleting(null)}
      >
        <View className="gap-3.5">
          <Text className="text-[14px] text-slate-600">
            Şu nusgadan öň berlen şahsy paneller üýtgemeýär.
          </Text>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button label="Ýatyr" variant="secondary" onPress={() => setDeleting(null)} />
            <Button
              label="Poz"
              variant="danger"
              loading={action.isPending}
              onPress={() =>
                run(async () => {
                  if (!deleting) return;
                  await deleteBossRbacRoleApi(deleting.id);
                  setDeleting(null);
                  setTarget(null);
                  return `"${deleting.name}" pozuldy`;
                })
              }
            />
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={credentials !== null}
        title="Giriş maglumatlary"
        subtitle="Parol diňe bir gezek görkezilýär. Işgäre bermek üçin belläp alyň."
        onClose={() => setCredentials(null)}
      >
        {credentials && (
          <View className="gap-3">
            <Text className="text-[14px] text-slate-ink">{credentials.fullName}</Text>
            <Text selectable className="text-[14px] text-slate-ink">
              Login: {credentials.phone}
            </Text>
            <Text selectable className="text-[16px] font-bold text-slate-ink">
              Parol: {credentials.temporaryPassword}
            </Text>
            <Button label="Belläp aldym" onPress={() => setCredentials(null)} fullWidth />
          </View>
        )}
      </ModalSheet>
    </View>
  );
}
