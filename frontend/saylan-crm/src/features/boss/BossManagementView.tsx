import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  Check,
  KeyRound,
  LayoutGrid,
  Pencil,
  PieChart,
  Plus,
  Search,
  Shield,
  TrendingUp,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  createBossQuickEmployeeApi,
  createBossRbacRoleApi,
  deleteBossRbacRoleApi,
  fetchBossDashboardConfigApi,
  fetchBossQuickEmployees,
  fetchBossRbacRoles,
  patchBossDashboardConfigApi,
  toggleBossQuickEmployeeStatusApi,
  toggleBossRbacRoleApi,
  updateBossEmployeePermissionsApi,
  updateBossRbacRolePermissionsApi,
  updateStaffMemberApi,
} from "@/lib/bossManagementApi";
import {
  BossChartType,
  BossDashboardWidgets,
  CHART_TYPE_LABELS,
  useBossDashboardConfig,
} from "@/store/useBossDashboardConfig";
import {
  QuickEmployeeItem,
  useEmployeeQuickStore,
} from "@/store/useEmployeeQuickStore";
import {
  RBAC_LEFT_PERMISSIONS,
  RBAC_RIGHT_PERMISSIONS,
  RbacPermissionKey,
  RbacPermissions,
  useRbacStore,
} from "@/store/useRbacStore";
import { apiErrorText } from "@/lib/fileActions";
import { ErrorState } from "@/components/ui/DataState";
import { useUiStore } from "@/store/uiStore";
import { ROLE_LABELS, UserRole } from "@/types/auth";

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
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      className={`w-10 h-5 rounded-full p-0.5 justify-center ${
        value ? "bg-[#10B981] items-end" : "bg-[#CBD5E1] items-start"
      } ${disabled ? "opacity-50" : ""}`}
    >
      <View className="w-4 h-4 rounded-full bg-white shadow-sm" />
    </Pressable>
  );
}

const ASSIGNABLE_ROLES: { key: UserRole; label: string }[] = [
  { key: "KOMMERSIYA_DIR", label: "Kommersiýa Dir." },
  { key: "SATYJY", label: "Satyjy" },
  { key: "KASSIR", label: "Kassir" },
  { key: "BUHGALTER", label: "Buhgalter" },
  { key: "SKLADCY", label: "Skladçy" },
  { key: "ELTIP_BERIJI", label: "Eltip beriji" },
  { key: "HR", label: "Otdel Kadr" },
  { key: "LOGISTIKACY", label: "Logistikaçy" },
];

const EMPTY_PERMS: RbacPermissions = {
  salesOrders: true,
  pricesDiscounts: false,
  logoTigerErp: false,
  warehouseStock: false,
  cashRegister: false,
  accountingPayroll: false,
  createEdit: true,
  exportExcelPdf: false,
  deleteData: false,
  createPanel: false,
};

export function BossManagementView() {
  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const {
    roles,
    selectedTarget,
    setRoles,
    toggleRoleEnabled,
    selectRole,
    selectEmployeeOverride,
    updateRolePermissions,
    deleteRole,
  } = useRbacStore();

  const {
    employees,
    setEmployees,
    toggleEmployeeStatus,
    addEmployee,
    updateEmployee,
    setEmployeePermissions,
    getEffectivePermissions,
  } = useEmployeeQuickStore();

  const { chartType, widgets, setChartType, toggleWidget, setConfig } =
    useBossDashboardConfig();

  const queryClient = useQueryClient();

  const rolesQuery = useQuery({
    queryKey: ["boss-rbac-roles"],
    queryFn: fetchBossRbacRoles,
  });
  const employeesQuery = useQuery({
    queryKey: ["boss-quick-employees"],
    queryFn: () => fetchBossQuickEmployees(),
  });
  const configQuery = useQuery({
    queryKey: ["boss-dashboard-config"],
    queryFn: fetchBossDashboardConfigApi,
  });

  useEffect(() => {
    if (Array.isArray(rolesQuery.data) && rolesQuery.data.length > 0) {
      setRoles(rolesQuery.data);
    }
  }, [rolesQuery.data, setRoles]);

  useEffect(() => {
    if (Array.isArray(employeesQuery.data)) {
      setEmployees(employeesQuery.data);
    }
  }, [employeesQuery.data, setEmployees]);

  useEffect(() => {
    if (configQuery.data?.chartType && configQuery.data?.widgets) {
      setConfig(configQuery.data);
    }
  }, [configQuery.data, setConfig]);

  const toggleRoleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      toggleBossRbacRoleApi(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const saveRolePermsMutation = useMutation({
    mutationFn: ({ id, perms }: { id: string; perms: RbacPermissions }) =>
      updateBossRbacRolePermissionsApi(id, perms),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const createRoleMutation = useMutation({
    mutationFn: createBossRbacRoleApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const deleteRoleMutation = useMutation({
    mutationFn: deleteBossRbacRoleApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const createEmpMutation = useMutation({
    mutationFn: createBossQuickEmployeeApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-quick-employees"] });
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const updateEmpMutation = useMutation({
    mutationFn: ({
      id,
      first_name,
      last_name,
      phone_number,
    }: {
      id: string;
      first_name: string;
      last_name: string;
      phone_number: string;
    }) => updateStaffMemberApi(id, { first_name, last_name, phone_number }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-quick-employees"] });
    },
  });
  const toggleEmpMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      toggleBossQuickEmployeeStatusApi(id, active),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-quick-employees"] });
      queryClient.invalidateQueries({ queryKey: ["boss-rbac-roles"] });
    },
  });
  const saveEmpPermsMutation = useMutation({
    mutationFn: ({ id, perms }: { id: string; perms: RbacPermissions }) =>
      updateBossEmployeePermissionsApi(id, perms),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-quick-employees"] });
    },
  });
  const patchDashboardMutation = useMutation({
    mutationFn: patchBossDashboardConfigApi,
  });

  const [roleTab, setRoleTab] = useState<"all" | "custom">("all");
  const [empSearch, setEmpSearch] = useState("");
  const [draftPerms, setDraftPerms] = useState<RbacPermissions>(
    roles[0]?.permissions || EMPTY_PERMS
  );

  const [addEmpOpen, setAddEmpOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<QuickEmployeeItem | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    fullName: string;
    phone: string;
    temporaryPassword: string;
  } | null>(null);
  const [allEmpOpen, setAllEmpOpen] = useState(false);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [empNameInput, setEmpNameInput] = useState("");
  const [empPhoneInput, setEmpPhoneInput] = useState("+993 65 ");
  const [empRoleKey, setEmpRoleKey] = useState<UserRole>("SATYJY");

  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<RbacPermissions>({
    ...EMPTY_PERMS,
  });

  // Sync draft permissions whenever the selected Role or Employee Override changes
  useEffect(() => {
    if (selectedTarget.type === "role") {
      const targetRole = roles.find((r) => r.id === selectedTarget.roleId);
      if (targetRole) {
        setDraftPerms({ ...targetRole.permissions });
      }
    } else {
      setDraftPerms(getEffectivePermissions(selectedTarget.employeeId));
    }
  }, [selectedTarget, roles, getEffectivePermissions]);

  const activeRolesCount = roles.filter((r) => r.enabled).length;
  const customRolesCount = roles.filter((r) => r.isCustom).length;
  const activeEmployeesCount = employees.filter((e) => e.active).length;
  const disabledEmployeesCount = employees.length - activeEmployeesCount;
  const probationCount = employees.filter((e) => e.probation).length;
  const enabledWidgetsCount = Object.values(widgets).filter(Boolean).length;

  const qGlobal = globalSearch.trim().toLowerCase();

  const visibleRoles = useMemo(() => {
    const base =
      roleTab === "custom" ? roles.filter((r) => r.isCustom) : roles;
    const filtered = qGlobal
      ? base.filter(
          (r) =>
            r.name.toLowerCase().includes(qGlobal) ||
            r.staffSummary.toLowerCase().includes(qGlobal)
        )
      : base;
    // Match 6 compact rows on default view while keeping all custom roles visible
    return roleTab === "all" && !qGlobal ? filtered.slice(0, 6) : filtered;
  }, [roles, roleTab, qGlobal]);

  const filteredEmployees = useMemo(() => {
    const q = (empSearch || globalSearch).trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.roleLabel.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q)
    );
  }, [employees, empSearch, globalSearch]);

  const activeTargetBadgeLabel = useMemo(() => {
    if (selectedTarget.type === "role") {
      return (
        roles.find((r) => r.id === selectedTarget.roleId)?.name ||
        "Kommersiýa Direktory"
      );
    }
    return `${selectedTarget.employeeName} (Şahsy)`;
  }, [selectedTarget, roles]);

  const activeRoleRecord =
    selectedTarget.type === "role"
      ? roles.find((r) => r.id === selectedTarget.roleId) || null
      : null;

  const createRole = async (
    name: string,
    permissions: RbacPermissions,
    clonedFromId?: string
  ) => {
    try {
      const { role } = await createRoleMutation.mutateAsync({
        name,
        permissions,
        clonedFromId,
      });
      const current = useRbacStore.getState().roles;
      if (!current.some((r) => r.id === role.id)) setRoles([role, ...current]);
      showToast(`"${role.name}" döredildi`, "success");
      return true;
    } catch (err) {
      showToast(apiErrorText(err, "Täze rol döredip bolmady"), "error");
      return false;
    }
  };

  const handleToggleRole = (roleId: string, name: string, currentEnabled: boolean) => {
    const nextEnabled = !currentEnabled;
    toggleRoleEnabled(roleId);
    toggleRoleMutation.mutate(
      { id: roleId, enabled: nextEnabled },
      {
        onSuccess: () =>
          showToast(
            nextEnabled ? `${name} paneli açyldy` : `${name} paneli öçürildi`,
            nextEnabled ? "success" : "warning"
          ),
        onError: (err) => {
          toggleRoleEnabled(roleId);
          showToast(apiErrorText(err, "Paneli üýtgedip bolmady"), "error");
        },
      }
    );
  };

  const handleToggleEmployee = (emp: QuickEmployeeItem) => {
    const nextActive = !emp.active;
    toggleEmployeeStatus(emp.id);
    toggleEmpMutation.mutate(
      { id: emp.id, active: nextActive },
      {
        onSuccess: () => showToast(
      nextActive
        ? `${emp.fullName} ulgam girişi açyldy`
        : `${emp.fullName} sessiýasy we girişi ýapyldy`,
      nextActive ? "success" : "warning"
        ),
        onError: (err) => {
          toggleEmployeeStatus(emp.id);
          showToast(apiErrorText(err, "Işgäriň girişini üýtgedip bolmady"), "error");
        },
      }
    );
  };

  const handleSelectChartType = (nextType: BossChartType) => {
    const previous = chartType;
    setChartType(nextType);
    patchDashboardMutation.mutate(
      { chartType: nextType, widgets },
      {
        onSuccess: () => showToast(`Esasy panel diagrammasy: ${CHART_TYPE_LABELS[nextType]}`, "info"),
        onError: (err) => {
          setChartType(previous);
          showToast(apiErrorText(err, "Diagrammany üýtgedip bolmady"), "error");
        },
      }
    );
  };

  const handleToggleWidget = (key: keyof BossDashboardWidgets, label: string) => {
    const nextWidgets = { ...widgets, [key]: !widgets[key] };
    toggleWidget(key);
    patchDashboardMutation.mutate(
      { chartType, widgets: nextWidgets },
      {
        onSuccess: () => showToast(
      nextWidgets[key]
        ? `"${label}" Esasy panelde görkezilýär`
        : `"${label}" Esasy panelden gizlendi`,
      "info"
        ),
        onError: (err) => {
          toggleWidget(key);
          showToast(apiErrorText(err, "Widjeti üýtgedip bolmady"), "error");
        },
      }
    );
  };

  const handleSaveMatrix = async () => {
    const target = selectedTarget;
    const perms = draftPerms;
    try {
      if (target.type === "role") {
        await saveRolePermsMutation.mutateAsync({ id: target.roleId, perms });
        updateRolePermissions(target.roleId, perms);
      } else {
        await saveEmpPermsMutation.mutateAsync({ id: target.employeeId, perms });
        setEmployeePermissions(target.employeeId, perms);
      }
      showToast(`${activeTargetBadgeLabel} hukuklary ýatda saklandy`, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Hukuklary ýatda saklap bolmady"), "error");
    }
  };

  const handleCloneSelectedRole = async () => {
    if (selectedTarget.type !== "role") {
      showToast("Kopiýalamak üçin çep tablisadan bir rol saýlaň", "info");
      return;
    }
    if (!activeRoleRecord) return;
    await createRole(
      `${activeRoleRecord.name} (Kopiýa)`,
      activeRoleRecord.permissions,
      activeRoleRecord.id
    );
  };

  const handleRequestDeleteRole = () => {
    if (selectedTarget.type !== "role" || !activeRoleRecord) {
      showToast("Pozmak üçin öz döreden paneliňizi saýlaň", "info");
      return;
    }
    if (!activeRoleRecord.isCustom || activeRoleRecord.isCore) {
      showToast("Esasy ulgam rollaryny pozup bolmaýar", "error");
      return;
    }
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDeleteRole = async () => {
    if (!activeRoleRecord) return;
    const { id, name } = activeRoleRecord;
    setDeleteConfirmOpen(false);
    try {
      await deleteRoleMutation.mutateAsync(id);
      deleteRole(id);
      showToast(`"${name}" paneli pozuldy`, "warning");
    } catch (err) {
      showToast(apiErrorText(err, "Paneli pozup bolmady"), "error");
    }
  };

  const handleOpenAddEmp = () => {
    setEditingEmp(null);
    setEmpNameInput("");
    setEmpPhoneInput("+993 65 ");
    setEmpRoleKey("SATYJY");
    setAddEmpOpen(true);
  };

  const handleOpenEditEmp = (emp: QuickEmployeeItem) => {
    setEditingEmp(emp);
    setEmpNameInput(emp.fullName);
    setEmpPhoneInput(emp.phone);
    setEmpRoleKey(emp.roleKey);
    setAddEmpOpen(true);
  };

  const handleSaveEmployeeModal = async () => {
    const trimmedName = empNameInput.trim();
    const trimmedPhone = empPhoneInput.trim();
    if (!trimmedName || trimmedPhone.length < 8) {
      showToast("Işgäriň adyny we telefon belgisini dogry giriziň", "error");
      return;
    }
    const roleLabel =
      ASSIGNABLE_ROLES.find((r) => r.key === empRoleKey)?.label ||
      ROLE_LABELS[empRoleKey];

    if (editingEmp) {
      const nameParts = trimmedName.split(/\s+/);
      const first_name = nameParts[0] || trimmedName;
      const last_name = nameParts.slice(1).join(" ");
      try {
        await updateEmpMutation.mutateAsync({
          id: editingEmp.id,
          first_name,
          last_name,
          phone_number: trimmedPhone,
        });
        updateEmployee(editingEmp.id, {
          fullName: trimmedName,
          phone: trimmedPhone,
          roleKey: empRoleKey,
          roleLabel,
        });
        showToast(`${trimmedName} maglumatlary täzelendi`, "success");
        setAddEmpOpen(false);
      } catch (err: any) {
        const msg =
          err?.response?.data?.detail ||
          err?.response?.data?.phone_number?.[0] ||
          "Işgär maglumatlaryny täzeläp bolmady";
        showToast(msg, "error");
      }
      return;
    }

    try {
      const res = await createEmpMutation.mutateAsync({
        fullName: trimmedName,
        phone: trimmedPhone,
        roleKey: empRoleKey,
        roleLabel,
      });
      if (res.employee) {
        addEmployee({
          fullName: res.employee.fullName || trimmedName,
          phone: res.employee.phone || trimmedPhone,
          roleKey: res.employee.roleKey || empRoleKey,
          roleLabel: res.employee.roleLabel || roleLabel,
        });
      }
      setAddEmpOpen(false);
      if (res.temporaryPassword) {
        setCreatedCredentials({
          fullName: res.employee?.fullName || trimmedName,
          phone: res.employee?.phone || trimmedPhone,
          temporaryPassword: res.temporaryPassword,
        });
      } else {
        showToast(`${trimmedName} sanawa goşuldy`, "success");
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.phone?.[0] ||
        "Täze işgär goşup bolmady";
      showToast(msg, "error");
    }
  };

  const handleCreateCustomRoleSubmit = async () => {
    if (!newRoleName.trim()) {
      showToast("Täze rol ýa-da panel adyny giriziň", "error");
      return;
    }
    const ok = await createRole(newRoleName.trim(), newRolePerms);
    if (!ok) return;
    setNewRoleName("");
    setNewRolePerms({ ...EMPTY_PERMS });
    setCreateRoleOpen(false);
  };

  const leftWidgets: { key: keyof BossDashboardWidgets; label: string }[] = [
    { key: "salesChart", label: "Satuw & Logo Tiger diagramma" },
    { key: "attendanceTable", label: "Gündelik gelip-gitmek" },
    { key: "profitKpi", label: "Arassa girdeji & Marža" },
  ];

  const rightWidgets: { key: keyof BossDashboardWidgets; label: string }[] = [
    { key: "gpsMap", label: "Real-time GPS karta" },
    { key: "directivesBox", label: "Görkezme bermek blogy" },
    { key: "hrVacancies", label: "Kadrlar & Wakansiýa" },
  ];

  const toggleDraftPerm = (key: RbacPermissionKey) => {
    setDraftPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Without this the page would keep showing the built-in role and staff list.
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

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-col lg:flex-row lg:items-center justify-between gap-3">
        <View className="flex-1">
          <Text className="text-[22px] md:text-[20px] font-bold text-slate-ink tracking-tight">
            Dolandyryş Merkezi — Panel, Rollaryň we Hukuklaryň Gözegçiligi
          </Text>
          <Text className="text-[14px] text-slate-muted mt-1">
            Başlyk paneliniň diagrammalaryny sazlamak, rollary açyp-öçürmek, täze panel döretmek we işgär hukuklaryny (RBAC) dolandyrmak.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button
            label="Täze işgär goş"
            variant="secondary"
            size="sm"
            icon={<Plus size={15} color="#1E293B" />}
            onPress={handleOpenAddEmp}
          />
          <Button
            label="Täze Rol / Panel döret"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setCreateRoleOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[205px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Aktiw rollar & paneller
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {activeRolesCount} / {roles.length} açyk
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Özbaşdak panel döredip bolýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[205px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi işgärler
            </Text>
            <Users size={17} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {employees.length} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {activeEmployeesCount} aktiw • {probationCount} synag möhletinde
          </Text>
        </Card>

        <Card className="flex-1 min-w-[205px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Esasy panel widžetleri
            </Text>
            <LayoutGrid size={17} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1.5 tracking-tight">
            {enabledWidgetsCount} / 6 açyk
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Diagramma: {CHART_TYPE_LABELS[chartType]}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[205px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-600">
              Hukuk goragy (RBAC)
            </Text>
            <Shield size={17} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1.5 tracking-tight">
            100% Aktiw
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Logo Tiger & Kassa gözegçilikde
          </Text>
        </Card>
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4 items-stretch">
        <View className="w-full lg:flex-[54] gap-3 lg:gap-4">
          <Card className="gap-3">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Rollaryň we Panelleriň Dolandyryşy (Aç / Öçür)
            </Text>

            <View className="flex-row items-center gap-5 border-b border-slate-border">
              <Pressable
                onPress={() => setRoleTab("all")}
                accessibilityRole="tab"
                accessibilityState={{ selected: roleTab === "all" }}
                className={`pb-2.5 border-b-2 ${
                  roleTab === "all" ? "border-brand" : "border-transparent"
                }`}
              >
                <Text
                  className={`text-[12.5px] ${
                    roleTab === "all"
                      ? "font-semibold text-brand"
                      : "font-medium text-slate-muted"
                  }`}
                >
                  Rollar & Paneller ({roles.length})
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setRoleTab("custom")}
                accessibilityRole="tab"
                accessibilityState={{ selected: roleTab === "custom" }}
                className={`pb-2.5 border-b-2 ${
                  roleTab === "custom" ? "border-brand" : "border-transparent"
                }`}
              >
                <Text
                  className={`text-[12.5px] ${
                    roleTab === "custom"
                      ? "font-semibold text-brand"
                      : "font-medium text-slate-muted"
                  }`}
                >
                  Öz döreden panellerim ({customRolesCount})
                </Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="min-w-[540px] flex-1">
                <View className="flex-row items-center bg-slate-canvas px-3 py-2 rounded-[8px] mb-1">
                  <Text className="flex-[1.5] text-[11.5px] font-semibold text-slate-600">
                    Rol / Panel
                  </Text>
                  <Text className="w-[110px] text-[11.5px] font-semibold text-slate-600">
                    Işgärler
                  </Text>
                  <Text className="w-[88px] text-[11.5px] font-semibold text-slate-600">
                    Hukuklar
                  </Text>
                  <Text className="w-[112px] text-[11.5px] font-semibold text-slate-600">
                    Status (Aç/Öçür)
                  </Text>
                  <Text className="w-[64px] text-right text-[11.5px] font-semibold text-slate-600">
                    Hereket
                  </Text>
                </View>

                {visibleRoles.map((role) => {
                  const isSelected =
                    selectedTarget.type === "role" &&
                    selectedTarget.roleId === role.id;
                  return (
                    <Pressable
                      key={role.id}
                      onPress={() => selectRole(role.id)}
                      className={`crm-row flex-row items-center px-3 py-2.5 border-b border-slate-100 border-l-[3px] ${
                        isSelected
                          ? "bg-brand-light/70 border-l-brand"
                          : "bg-white border-l-transparent"
                      }`}
                    >
                      <Text
                        className="flex-[1.5] text-[12.5px] font-semibold text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {role.name}
                      </Text>
                      <Text
                        className="w-[110px] text-[12px] text-slate-600 pr-1"
                        numberOfLines={1}
                      >
                        {role.staffSummary}
                      </Text>
                      <Text className="w-[88px] text-[12px] text-slate-600">
                        {role.grantedCount} / {role.totalPermissions} hukuk
                      </Text>
                      <View className="w-[112px] flex-row items-center gap-2">
                        <PillSwitch
                          value={role.enabled}
                          disabled={role.roleKey === "BOSS"}
                          accessibilityLabel={`${role.name} status`}
                          onToggle={() =>
                            handleToggleRole(role.id, role.name, role.enabled)
                          }
                        />
                        {!role.enabled && (
                          <Text className="text-[11px] font-medium text-slate-muted">
                            Öçürilen
                          </Text>
                        )}
                      </View>
                      <View className="w-[64px] items-end">
                        <Pressable
                          onPress={() => selectRole(role.id)}
                          accessibilityRole="button"
                          className={`px-2.5 py-1 rounded-[7px] border ${
                            isSelected
                              ? "border-brand bg-white"
                              : "border-brand/40 bg-white active:bg-brand-light"
                          }`}
                        >
                          <Text className="text-[11.5px] font-semibold text-brand">
                            Sazla
                          </Text>
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </Card>

          <Card className="gap-4">
            <View className="flex-row items-center justify-between flex-wrap gap-2">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Başlyk Panelini Sazlamak (Widžetler we Diagrammalar)
              </Text>
              <View className="bg-slate-canvas border border-slate-border px-2.5 py-1 rounded-full">
                <Text className="text-[11px] font-medium text-slate-muted">
                  Esasy sahypada görünýänler
                </Text>
              </View>
            </View>

            <View className="gap-2">
              <Text className="text-[12px] font-medium text-slate-600">
                Diagramma görnüşi:
              </Text>
              <View className="flex-row flex-wrap gap-2.5">
                {(
                  [
                    {
                      key: "bar" as BossChartType,
                      label: "Sütün (Bar)",
                      icon: (c: string) => <BarChart3 size={14} color={c} />,
                    },
                    {
                      key: "line" as BossChartType,
                      label: "Çyzyk (Line)",
                      icon: (c: string) => <TrendingUp size={14} color={c} />,
                    },
                    {
                      key: "pie" as BossChartType,
                      label: "Tegelek (Pie)",
                      icon: (c: string) => <PieChart size={14} color={c} />,
                    },
                  ]
                ).map((item) => {
                  const active = chartType === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => handleSelectChartType(item.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`flex-1 min-w-[120px] flex-row items-center justify-center gap-2 py-1.5 min-h-[44px] lg:min-h-[36px] px-3 rounded-[9px] border ${
                        active
                          ? "border-brand bg-brand-light"
                          : "border-slate-border bg-white active:bg-slate-50"
                      }`}
                    >
                      {item.icon(active ? "#991B1B" : "#475569")}
                      <Text
                        className={`text-[12.5px] ${
                          active
                            ? "font-semibold text-brand"
                            : "font-medium text-slate-700"
                        }`}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="flex-col sm:flex-row gap-3 pt-1">
              <View className="flex-1 gap-3">
                {leftWidgets.map((w) => (
                  <Pressable
                    key={w.key}
                    onPress={() => handleToggleWidget(w.key, w.label)}
                    className="flex-row items-center gap-2.5"
                  >
                    <PillSwitch
                      value={widgets[w.key]}
                      accessibilityLabel={w.label}
                      onToggle={() => handleToggleWidget(w.key, w.label)}
                    />
                    <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                      {w.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View className="flex-1 gap-3">
                {rightWidgets.map((w) => (
                  <Pressable
                    key={w.key}
                    onPress={() => handleToggleWidget(w.key, w.label)}
                    className="flex-row items-center gap-2.5"
                  >
                    <PillSwitch
                      value={widgets[w.key]}
                      accessibilityLabel={w.label}
                      onToggle={() => handleToggleWidget(w.key, w.label)}
                    />
                    <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                      {w.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </Card>
        </View>

        <View className="w-full lg:flex-[46] gap-3 lg:gap-4">
          <Card className="gap-3">
            <View className="flex-row items-center justify-between flex-wrap gap-2">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Işgärler Sanawy we Çalt Dolandyryş ({employees.length})
              </Text>
              <View className="flex-row items-center gap-2">
                <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[8px] px-2.5 h-8 w-[170px]">
                  <Search size={13} color="#94A3B8" />
                  <TextInput
                    value={empSearch}
                    onChangeText={setEmpSearch}
                    placeholder="Işgär ady ýa-da rol gözle..."
                    placeholderTextColor="#94A3B8"
                    className="flex-1 min-w-0 ml-1.5 text-[11.5px] text-slate-ink outline-none"
                  />
                </View>
                <Pressable
                  onPress={handleOpenAddEmp}
                  accessibilityRole="button"
                  className="flex-row items-center gap-1 bg-brand active:bg-brand-hover rounded-[8px] px-2.5 h-8"
                >
                  <Plus size={13} color="#FFFFFF" />
                  <Text className="text-[12px] font-semibold text-white">Goş</Text>
                </Pressable>
              </View>
            </View>

            <View className="divide-y divide-slate-100">
              {filteredEmployees.slice(0, 5).map((emp, idx) => {
                const isSelectedEmp =
                  (selectedTarget.type === "employee" &&
                    selectedTarget.employeeId === emp.id) ||
                  (selectedTarget.type === "role" &&
                    selectedTarget.roleId === "role-kommersiya" &&
                    idx === 0 &&
                    emp.roleKey === "KOMMERSIYA_DIR");

                return (
                  <View
                    key={emp.id}
                    className={`flex-row items-center justify-between gap-2 px-2.5 py-2.5 rounded-[8px] ${
                      isSelectedEmp ? "bg-brand-light/70" : "bg-white"
                    }`}
                  >
                    <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
                      <Avatar name={emp.fullName} size="sm" />
                      <Text
                        className="text-[12.5px] font-semibold text-slate-ink flex-shrink"
                        numberOfLines={1}
                      >
                        {emp.fullName}
                      </Text>
                      <View
                        className={`px-2 py-0.5 rounded-full ${
                          emp.accentPill
                            ? "bg-brand-soft"
                            : "bg-slate-100 border border-slate-200/80"
                        }`}
                      >
                        <Text
                          className={`text-[10.5px] font-semibold ${
                            emp.accentPill ? "text-brand" : "text-slate-600"
                          }`}
                          numberOfLines={1}
                        >
                          {emp.roleLabel}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-center gap-2">
                      <PillSwitch
                        value={emp.active}
                        accessibilityLabel={`${emp.fullName} aktiw ýagdaýy`}
                        onToggle={() => handleToggleEmployee(emp)}
                      />
                      <Pressable
                        onPress={() => handleOpenEditEmp(emp)}
                        accessibilityRole="button"
                        accessibilityLabel={`${emp.fullName} üýtget`}
                        className="w-7 h-7 rounded-[7px] border border-slate-border bg-white items-center justify-center active:bg-slate-50"
                      >
                        <Pencil size={13} color="#475569" />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          selectEmployeeOverride(
                            emp.id,
                            emp.fullName,
                            emp.roleLabel
                          )
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`${emp.fullName} hukuklary`}
                        className={`w-7 h-7 rounded-[7px] border items-center justify-center ${
                          selectedTarget.type === "employee" &&
                          selectedTarget.employeeId === emp.id
                            ? "border-brand bg-brand-light"
                            : "border-slate-border bg-white active:bg-slate-50"
                        }`}
                      >
                        <KeyRound
                          size={13}
                          color={
                            selectedTarget.type === "employee" &&
                            selectedTarget.employeeId === emp.id
                              ? "#991B1B"
                              : "#475569"
                          }
                        />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>

            <View className="flex-row items-center justify-between pt-2 border-t border-slate-100">
              <Text className="text-[12px] text-slate-muted">
                {activeEmployeesCount} aktiw • {disabledEmployeesCount} öçürilen
              </Text>
              <Pressable
                onPress={() => setAllEmpOpen(true)}
                accessibilityRole="button"
                className="flex-row items-center gap-1 py-1"
              >
                <Text className="text-[12.5px] font-semibold text-brand">
                  Ähli işgärleri aç
                </Text>
                <ArrowRight size={14} color="#991B1B" />
              </Pressable>
            </View>
          </Card>

          <Card className="gap-4">
            <View className="flex-row items-center justify-between flex-wrap gap-2">
              <Text className="text-[16px] font-semibold text-slate-ink">
                Hukuklar Matrisasy (RBAC)
              </Text>
              <View className="bg-brand-light border border-brand-soft px-3 py-1 rounded-full">
                <Text className="text-[11.5px] font-semibold text-brand">
                  {activeTargetBadgeLabel}
                </Text>
              </View>
            </View>

            <View className="flex-col sm:flex-row gap-3">
              <View className="flex-1 gap-2.5">
                {RBAC_LEFT_PERMISSIONS.map((perm) => (
                  <Pressable
                    key={perm.key}
                    onPress={() => toggleDraftPerm(perm.key)}
                    className="flex-row items-center gap-2.5"
                  >
                    <PillSwitch
                      value={draftPerms[perm.key]}
                      accessibilityLabel={perm.label}
                      onToggle={() => toggleDraftPerm(perm.key)}
                    />
                    <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                      {perm.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View className="flex-1 gap-2.5">
                {RBAC_RIGHT_PERMISSIONS.map((perm) => (
                  <Pressable
                    key={perm.key}
                    onPress={() => toggleDraftPerm(perm.key)}
                    className="flex-row items-center gap-2.5"
                  >
                    <PillSwitch
                      value={draftPerms[perm.key]}
                      accessibilityLabel={perm.label}
                      onToggle={() => toggleDraftPerm(perm.key)}
                    />
                    <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                      {perm.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="flex-row gap-2.5 pt-1">
              <View className="flex-1">
                <Button
                  label="Ýatda sakla"
                  size="sm"
                  icon={<Check size={14} color="#FFFFFF" />}
                  onPress={handleSaveMatrix}
                  fullWidth
                />
              </View>
              <View className="flex-1">
                <Button
                  label="Kopiýala"
                  variant="secondary"
                  size="sm"
                  onPress={handleCloneSelectedRole}
                  fullWidth
                />
              </View>
              <View className="flex-1">
                <Button
                  label="Poz"
                  variant="secondary"
                  size="sm"
                  onPress={handleRequestDeleteRole}
                  fullWidth
                />
              </View>
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={addEmpOpen}
        title={editingEmp ? "Işgär maglumatlaryny üýtget" : "Täze işgär goş"}
        subtitle="Işgäriň ady, telefon belgisi we panel roly"
        onClose={() => setAddEmpOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Ady, familiýasy
            </Text>
            <TextInput
              value={empNameInput}
              onChangeText={setEmpNameInput}
              placeholder="Meselem: Batyr Kakajanow"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>

          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Telefon belgi
            </Text>
            <TextInput
              value={empPhoneInput}
              onChangeText={setEmpPhoneInput}
              placeholder="+993 65 12-34-56"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>

          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
              Rol / Panel
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {ASSIGNABLE_ROLES.map((r) => {
                const active = r.key === empRoleKey;
                return (
                  <Pressable
                    key={r.key}
                    onPress={() => setEmpRoleKey(r.key)}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-brand-light border-brand"
                        : "bg-slate-canvas border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-medium ${
                        active ? "text-brand font-semibold" : "text-slate-700"
                      }`}
                    >
                      {r.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Button
            label={editingEmp ? "Üýtgeşmeleri ýatda sakla" : "Işgäri goş"}
            onPress={handleSaveEmployeeModal}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={createRoleOpen}
        title="Täze Rol / Panel döret"
        subtitle="Özbaşdak panel adyny we başlangyç hukuklaryny saýlaň"
        onClose={() => setCreateRoleOpen(false)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Rol ýa-da Panel ady
            </Text>
            <TextInput
              value={newRoleName}
              onChangeText={setNewRoleName}
              placeholder="Meselem: Marketing & SMM Paneli"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>

          <View className="gap-2">
            <Text className="text-[12px] font-semibold text-slate-ink">
              Başlangyç hukuklar (RBAC)
            </Text>
            {[...RBAC_LEFT_PERMISSIONS, ...RBAC_RIGHT_PERMISSIONS].map((p) => (
              <Pressable
                key={p.key}
                onPress={() =>
                  setNewRolePerms((prev) => ({
                    ...prev,
                    [p.key]: !prev[p.key],
                  }))
                }
                className="flex-row items-center gap-2.5 py-0.5"
              >
                <PillSwitch
                  value={newRolePerms[p.key]}
                  accessibilityLabel={p.label}
                  onToggle={() =>
                    setNewRolePerms((prev) => ({
                      ...prev,
                      [p.key]: !prev[p.key],
                    }))
                  }
                />
                <Text className="text-[12.5px] text-slate-700">{p.label}</Text>
              </Pressable>
            ))}
          </View>

          <Button
            label="Paneli döret"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={handleCreateCustomRoleSubmit}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={allEmpOpen}
        title={`Ähli işgärler (${employees.length})`}
        subtitle={`${activeEmployeesCount} aktiw • ${disabledEmployeesCount} öçürilen`}
        onClose={() => setAllEmpOpen(false)}
      >
        <View className="gap-2.5">
          {employees.map((emp) => (
            <View
              key={emp.id}
              className="flex-row items-center justify-between gap-2 p-2.5 rounded-[10px] border border-slate-border bg-white"
            >
              <View className="flex-row items-center gap-2.5 flex-1">
                <Avatar name={emp.fullName} size="sm" />
                <View className="flex-1">
                  <Text className="text-[14px] font-semibold text-slate-ink">
                    {emp.fullName}
                  </Text>
                  <Text className="text-[11px] text-slate-muted">
                    {emp.roleLabel} • {emp.phone}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-2">
                <PillSwitch
                  value={emp.active}
                  accessibilityLabel={`${emp.fullName} aktiw`}
                  onToggle={() => handleToggleEmployee(emp)}
                />
                <Pressable accessibilityLabel="Şahsy hukuklary aç"
                  onPress={() => {
                    setAllEmpOpen(false);
                    selectEmployeeOverride(emp.id, emp.fullName, emp.roleLabel);
                  }}
                  className="w-7 h-7 rounded-[7px] border border-slate-border items-center justify-center"
                >
                  <KeyRound size={13} color="#991B1B" />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(createdCredentials)}
        title="Täze işgär döredildi"
        subtitle="Wagtlaýyn parol diňe bir gezek görkezilýär. Işgäre bermek üçin belläp alyň."
        onClose={() => setCreatedCredentials(null)}
      >
        {createdCredentials && (
          <View className="gap-3">
            <View className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 gap-2">
              <View className="flex-row justify-between">
                <Text className="text-[12px] text-slate-500">Işgär:</Text>
                <Text className="text-[14px] font-semibold text-slate-900">
                  {createdCredentials.fullName}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[12px] text-slate-500">Login (Telefon):</Text>
                <Text selectable className="text-[14px] font-semibold text-slate-900">
                  {createdCredentials.phone}
                </Text>
              </View>
              <View className="flex-row justify-between items-center pt-1.5 border-t border-slate-200">
                <Text className="text-[12px] text-slate-500">Wagtlaýyn parol:</Text>
                <Text
                  selectable
                  className="text-[16px] font-bold text-brand tracking-wider"
                >
                  {createdCredentials.temporaryPassword}
                </Text>
              </View>
            </View>
            <Button
              label="Belläp aldym, ýap"
              variant="primary"
              onPress={() => setCreatedCredentials(null)}
              fullWidth
            />
          </View>
        )}
      </ModalSheet>

      <ModalSheet
        visible={deleteConfirmOpen}
        title="Paneli pozmak"
        subtitle={`"${activeRoleRecord?.name || ""}" panelini pozmak isleýärsiňizmi?`}
        onClose={() => setDeleteConfirmOpen(false)}
      >
        <View className="gap-3.5">
          <Text className="text-[14px] text-slate-600 leading-5">
            Bu özbaşdak panel we onuň hukuk sazlamalary hemişelik pozular.
          </Text>
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                onPress={() => setDeleteConfirmOpen(false)}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                label="Hawa, poz"
                variant="danger"
                onPress={handleConfirmDeleteRole}
                fullWidth
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
