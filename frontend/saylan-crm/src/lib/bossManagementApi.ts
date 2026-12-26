import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/api";
import {
  BossDashboardConfigPayload,
  useBossDashboardConfig,
} from "@/store/useBossDashboardConfig";
import {
  QuickEmployeeItem,
  useEmployeeQuickStore,
} from "@/store/useEmployeeQuickStore";
import {
  RbacPermissions,
  RbacRoleItem,
  useRbacStore,
} from "@/store/useRbacStore";
import { UserRole } from "@/types/auth";

// ============================================================================
// Boss Management v2 REST API Clients
// ============================================================================

export async function fetchBossRbacRoles(): Promise<RbacRoleItem[]> {
  const res = await apiClient.get<RbacRoleItem[]>("/boss/rbac/roles");
  return res.data;
}

export async function toggleBossRbacRoleApi(
  id: string,
  enabled: boolean
): Promise<{ success: boolean; id: string; enabled: boolean }> {
  const res = await apiClient.patch<{
    success: boolean;
    id: string;
    enabled: boolean;
  }>(`/boss/rbac/roles/${encodeURIComponent(id)}/toggle`, { enabled });
  return res.data;
}

export async function updateBossRbacRolePermissionsApi(
  id: string,
  permissions: RbacPermissions
): Promise<{ success: boolean; id: string; permissions: RbacPermissions }> {
  const res = await apiClient.put<{
    success: boolean;
    id: string;
    permissions: RbacPermissions;
  }>(`/boss/rbac/roles/${encodeURIComponent(id)}/permissions`, { permissions });
  return res.data;
}

export async function createBossRbacRoleApi(payload: {
  name: string;
  permissions: RbacPermissions;
  clonedFromId?: string;
}): Promise<{ success: boolean; role: RbacRoleItem }> {
  const res = await apiClient.post<{ success: boolean; role: RbacRoleItem }>(
    "/boss/rbac/roles",
    payload
  );
  return res.data;
}

export async function deleteBossRbacRoleApi(
  id: string
): Promise<{ success: boolean; id: string }> {
  const res = await apiClient.delete<{ success: boolean; id: string }>(
    `/boss/rbac/roles/${encodeURIComponent(id)}`
  );
  return res.data;
}

export async function fetchBossQuickEmployees(
  search = ""
): Promise<QuickEmployeeItem[]> {
  const res = await apiClient.get<QuickEmployeeItem[]>("/boss/employees", {
    params: search ? { search } : undefined,
  });
  return res.data;
}

export async function createBossQuickEmployeeApi(payload: {
  fullName: string;
  phone: string;
  roleLabel: string;
  roleKey: UserRole;
}): Promise<{
  success: boolean;
  employee: QuickEmployeeItem;
  temporaryPassword?: string;
}> {
  const res = await apiClient.post<{
    success: boolean;
    employee: QuickEmployeeItem;
    temporaryPassword?: string;
  }>("/boss/employees", payload);
  return res.data;
}

export async function updateStaffMemberApi(
  id: string,
  payload: {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    role_ids?: number[];
  }
): Promise<unknown> {
  const res = await apiClient.patch(
    `/users/staff/${encodeURIComponent(id)}/`,
    payload
  );
  return res.data;
}

export async function toggleBossQuickEmployeeStatusApi(
  id: string,
  active: boolean
): Promise<{ success: boolean; id: string; active: boolean }> {
  const res = await apiClient.patch<{
    success: boolean;
    id: string;
    active: boolean;
  }>(`/boss/employees/${encodeURIComponent(id)}/toggle-status`, { active });
  return res.data;
}

export async function updateBossEmployeePermissionsApi(
  id: string,
  permissions: RbacPermissions
): Promise<{ success: boolean; id: string; permissions: RbacPermissions }> {
  const res = await apiClient.put<{
    success: boolean;
    id: string;
    permissions: RbacPermissions;
  }>(`/boss/employees/${encodeURIComponent(id)}/permissions`, { permissions });
  return res.data;
}

export async function fetchBossDashboardConfigApi(): Promise<BossDashboardConfigPayload> {
  const res = await apiClient.get<BossDashboardConfigPayload>(
    "/boss/dashboard-config"
  );
  return res.data;
}

export async function patchBossDashboardConfigApi(
  payload: Partial<BossDashboardConfigPayload>
): Promise<BossDashboardConfigPayload> {
  const res = await apiClient.patch<BossDashboardConfigPayload>(
    "/boss/dashboard-config",
    payload
  );
  return res.data;
}

// ============================================================================
// Mock Interceptor Handler (called from src/lib/mockInterceptor.ts)
// ============================================================================

function parseBody<T>(raw: unknown): T {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return (raw || {}) as T;
}

function ok<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? "Created" : "OK",
    headers: { "x-mock-fallback": "true" },
    config,
  };
}

export function resolveBossManagementMock(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  // Roles & RBAC
  if (method === "GET" && path === "/boss/rbac/roles") {
    return ok(config, useRbacStore.getState().roles);
  }

  const toggleRoleMatch = path.match(/^\/boss\/rbac\/roles\/([^/]+)\/toggle$/);
  if (method === "PATCH" && toggleRoleMatch) {
    const id = decodeURIComponent(toggleRoleMatch[1]);
    const body = parseBody<{ enabled?: boolean }>(config.data);
    return ok(config, { success: true, id, enabled: Boolean(body.enabled) });
  }

  const rolePermsMatch = path.match(
    /^\/boss\/rbac\/roles\/([^/]+)\/permissions$/
  );
  if (method === "PUT" && rolePermsMatch) {
    const id = decodeURIComponent(rolePermsMatch[1]);
    const body = parseBody<{ permissions: RbacPermissions }>(config.data);
    return ok(config, { success: true, id, permissions: body.permissions });
  }

  if (method === "POST" && path === "/boss/rbac/roles") {
    const body = parseBody<{ name: string; permissions: RbacPermissions }>(
      config.data
    );
    const activeCount = Object.values(body.permissions || {}).filter(Boolean).length;
    const role: RbacRoleItem = {
      id: `role-custom-${Date.now()}`,
      name: body.name || "Täze Panel",
      staffSummary: "0 işgär",
      grantedCount: Math.min(16, Math.max(activeCount, Math.round((activeCount / 10) * 16))),
      totalPermissions: 16,
      enabled: true,
      isCustom: true,
      permissions: body.permissions,
    };
    return ok(config, { success: true, role }, 201);
  }

  const deleteRoleMatch = path.match(/^\/boss\/rbac\/roles\/([^/]+)$/);
  if (method === "DELETE" && deleteRoleMatch) {
    const id = decodeURIComponent(deleteRoleMatch[1]);
    return ok(config, { success: true, id });
  }

  // Employees
  if (method === "GET" && path === "/boss/employees") {
    const search = String(config.params?.search || "")
      .trim()
      .toLowerCase();
    const all = useEmployeeQuickStore.getState().employees;
    const filtered = search
      ? all.filter(
          (e) =>
            e.fullName.toLowerCase().includes(search) ||
            e.roleLabel.toLowerCase().includes(search)
        )
      : all;
    return ok(config, filtered);
  }

  if (method === "POST" && path === "/boss/employees") {
    const body = parseBody<{
      fullName: string;
      phone: string;
      roleLabel: string;
      roleKey: UserRole;
    }>(config.data);
    const employee: QuickEmployeeItem = {
      id: `qemp-${Date.now()}`,
      fullName: body.fullName,
      phone: body.phone,
      roleLabel: body.roleLabel,
      roleKey: body.roleKey,
      active: true,
      probation: true,
    };
    return ok(config, { success: true, employee }, 201);
  }

  const toggleEmpMatch = path.match(
    /^\/boss\/employees\/([^/]+)\/toggle-status$/
  );
  if (method === "PATCH" && toggleEmpMatch) {
    const id = decodeURIComponent(toggleEmpMatch[1]);
    const body = parseBody<{ active?: boolean }>(config.data);
    return ok(config, { success: true, id, active: Boolean(body.active) });
  }

  const empPermsMatch = path.match(/^\/boss\/employees\/([^/]+)\/permissions$/);
  if (method === "PUT" && empPermsMatch) {
    const id = decodeURIComponent(empPermsMatch[1]);
    const body = parseBody<{ permissions: RbacPermissions }>(config.data);
    return ok(config, { success: true, id, permissions: body.permissions });
  }

  // Boss Dashboard Config
  if (method === "GET" && path === "/boss/dashboard-config") {
    const { chartType, widgets } = useBossDashboardConfig.getState();
    return ok(config, { chartType, widgets });
  }

  if (method === "PATCH" && path === "/boss/dashboard-config") {
    const body = parseBody<Partial<BossDashboardConfigPayload>>(config.data);
    const current = useBossDashboardConfig.getState();
    return ok(config, {
      chartType: body.chartType ?? current.chartType,
      widgets: body.widgets ?? current.widgets,
    });
  }

  return null;
}
