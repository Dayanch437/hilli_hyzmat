import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  AccessMap,
  accessPanels,
  DEFAULT_MANAGER_ROLE,
  fromLegacyPermissions,
  LegacyPermissions,
  toLegacyPermissions,
} from "@/lib/access";
import { apiClient } from "@/lib/api";
import {
  BossDashboardConfigPayload,
  useBossDashboardConfig,
} from "@/store/useBossDashboardConfig";
import {
  findDemoEmployee,
  QuickEmployeeItem,
  useEmployeeQuickStore,
} from "@/store/useEmployeeQuickStore";
import { RbacRoleItem, useRbacStore } from "@/store/useRbacStore";
import { AuthUser, ROLE_LABELS, UserRole } from "@/types/auth";

// ============================================================================
// Roles
// ============================================================================

const role = (id: string) => `/boss/rbac/roles/${encodeURIComponent(id)}`;
const employee = (id: string) => `/boss/employees/${encodeURIComponent(id)}`;

/** `access` is missing in the answer of a server that stored only the 10 old switches. */
interface SavedAccess {
  success: boolean;
  id: string;
  access?: AccessMap;
}

export async function fetchBossRbacRoles(): Promise<RbacRoleItem[]> {
  return (await apiClient.get<RbacRoleItem[]>("/boss/rbac/roles")).data;
}

export async function toggleBossRbacRoleApi(id: string, enabled: boolean): Promise<void> {
  await apiClient.patch(`${role(id)}/toggle`, { enabled });
}

export async function saveBossRoleAccessApi(id: string, access: AccessMap): Promise<SavedAccess> {
  const { data } = await apiClient.put<SavedAccess>(`${role(id)}/permissions`, {
    access,
    permissions: toLegacyPermissions(access),
  });
  return data;
}

export async function createBossRbacRoleApi(payload: {
  name: string;
  access: AccessMap;
}): Promise<{ success: boolean; role: RbacRoleItem }> {
  const { data } = await apiClient.post<{ success: boolean; role: RbacRoleItem }>(
    "/boss/rbac/roles",
    { ...payload, permissions: toLegacyPermissions(payload.access) }
  );
  return data;
}

export async function deleteBossRbacRoleApi(id: string): Promise<void> {
  await apiClient.delete(role(id));
}

/** Sections of a role, also when the server knows only the 10 old switches. */
export function roleAccess(item: RbacRoleItem | undefined): AccessMap {
  if (!item) return {};
  if (item.access) return item.access;
  return item.roleKey ? fromLegacyPermissions(item.roleKey, item.permissions ?? {}) : {};
}

// ============================================================================
// Employees
// ============================================================================

export async function fetchBossQuickEmployees(): Promise<QuickEmployeeItem[]> {
  return (await apiClient.get<QuickEmployeeItem[]>("/boss/employees")).data;
}

export async function createBossQuickEmployeeApi(payload: {
  fullName: string;
  phone: string;
  roleKey: UserRole;
  roleLabel: string;
  managerId?: string | null;
}): Promise<{ success: boolean; employee: QuickEmployeeItem; temporaryPassword?: string }> {
  return (await apiClient.post("/boss/employees", payload)).data;
}

export async function updateStaffMemberApi(
  id: string,
  payload: { first_name: string; last_name: string; phone_number: string }
): Promise<void> {
  await apiClient.patch(`/users/staff/${encodeURIComponent(id)}/`, payload);
}

export async function resetStaffPasswordApi(
  id: string,
  newPassword?: string
): Promise<{ temporary_password?: string; detail?: string }> {
  const body = newPassword ? { new_password: newPassword } : {};
  const { data } = await apiClient.post<{
    temporary_password?: string;
    detail?: string;
  }>(`/users/staff/${encodeURIComponent(id)}/reset-password/`, body);
  return data;
}

/** Role and direct manager. */
export async function assignBossEmployeeApi(
  id: string,
  payload: { roleKey: UserRole; managerId: string | null }
): Promise<void> {
  await apiClient.put(`${employee(id)}/assignment`, payload);
}

export async function toggleBossQuickEmployeeStatusApi(id: string, active: boolean): Promise<void> {
  await apiClient.patch(`${employee(id)}/toggle-status`, { active });
}

/** The first save for a person added by HR also opens the account. */
export async function saveBossEmployeeAccessApi(
  id: string,
  payload: { access: AccessMap; panelTitle?: string }
): Promise<SavedAccess & { temporaryPassword?: string }> {
  return (
    await apiClient.put(`${employee(id)}/permissions`, {
      ...payload,
      permissions: toLegacyPermissions(payload.access),
    })
  ).data;
}

/** Back to the sections of the role. */
export async function resetBossEmployeeAccessApi(id: string): Promise<void> {
  await apiClient.delete(`${employee(id)}/permissions`);
}

export function employeeAccess(emp: QuickEmployeeItem, roles: RbacRoleItem[]): AccessMap {
  if (emp.accessOverride) return emp.accessOverride;
  if (!emp.roleKey) return {};
  if (emp.permissionsOverride) return fromLegacyPermissions(emp.roleKey, emp.permissionsOverride);
  return roleAccess(roles.find((r) => r.roleKey === emp.roleKey && !r.isCustom));
}

/**
 * Direct manager. When none is saved, the only active person of the usual manager role;
 * with several of them nobody is guessed and the person stands under the Boss.
 * A person with a panel of their own name (a Tiger operator) is not the head of that role.
 */
export function managerOf(emp: QuickEmployeeItem, all: QuickEmployeeItem[]): string | null {
  if (emp.managerId !== undefined) {
    return all.some((e) => e.id === emp.managerId) ? emp.managerId : null;
  }
  const managerRole = emp.roleKey ? DEFAULT_MANAGER_ROLE[emp.roleKey] : null;
  const candidates = all.filter((e) => e.active && !e.panelTitle && e.roleKey === managerRole && e.id !== emp.id);
  return candidates.length === 1 ? candidates[0].id : null;
}

/** Everyone below a person, so that a circle of managers cannot be chosen. */
export function subordinatesOf(id: string, all: QuickEmployeeItem[]): Set<string> {
  const found = new Set<string>();
  const queue = [id];
  while (queue.length) {
    const current = queue.pop();
    for (const e of all) {
      if (!found.has(e.id) && e.id !== id && managerOf(e, all) === current) {
        found.add(e.id);
        queue.push(e.id);
      }
    }
  }
  return found;
}

// ============================================================================
// Home page of the Boss
// ============================================================================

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
// Mock server (called from src/lib/mockInterceptor.ts)
// ============================================================================

function parseBody<T>(raw: unknown): T {
  if (typeof raw !== "string") return (raw || {}) as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return {} as T;
  }
}

function ok<T>(config: InternalAxiosRequestConfig, data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? "Created" : "OK",
    headers: { "x-mock-fallback": "true" },
    config,
  };
}

const patchRole = (id: string, patch: Partial<RbacRoleItem>) =>
  useRbacStore.setState((s) => ({
    roles: s.roles.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  }));

const patchEmployee = (id: string, patch: Partial<QuickEmployeeItem>) =>
  useEmployeeQuickStore.setState((s) => ({
    employees: s.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
  }));

/** HR form -> a person without a panel who waits for the Boss. */
export function addDemoAwaitingEmployee(id: string, fullName: string, phone: string, title: string) {
  const item: QuickEmployeeItem = {
    id, fullName, phone, roleLabel: title, roleKey: "", active: true, accessStatus: "awaiting_boss",
  };
  useEmployeeQuickStore.setState((s) => ({ employees: [item, ...s.employees] }));
}

/** What the real server adds to /auth/login and /auth/me. */
export function withDemoAccess(user: AuthUser): AuthUser {
  if (user.role === "BOSS") return user;
  const { employees } = useEmployeeQuickStore.getState();
  const emp = findDemoEmployee(employees, user.id, user.phone);
  const { roles } = useRbacStore.getState();
  const access = emp
    ? employeeAccess(emp, roles)
    : roleAccess(roles.find((r) => r.roleKey === user.role));
  return { ...user, access, panels: accessPanels(access) };
}

export function resolveBossManagementMock(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  if (path === "/boss/dashboard-config") {
    const { chartType, widgets } = useBossDashboardConfig.getState();
    const body = method === "PATCH" ? parseBody<Partial<BossDashboardConfigPayload>>(config.data) : {};
    return ok(config, { chartType, widgets, ...body });
  }

  if (path === "/boss/rbac/roles" && method === "GET") {
    const { employees } = useEmployeeQuickStore.getState();
    return ok(
      config,
      useRbacStore.getState().roles.map((r) => ({
        ...r,
        staffSummary: `${employees.filter((e) => e.roleKey === r.roleKey && !r.isCustom).length} işgär`,
      }))
    );
  }
  if (path === "/boss/rbac/roles" && method === "POST") {
    const body = parseBody<{ name: string; access: AccessMap }>(config.data);
    const created: RbacRoleItem = {
      id: `role-${Date.now()}`,
      name: body.name,
      staffSummary: "0 işgär",
      enabled: true,
      isCustom: true,
      access: body.access,
    };
    useRbacStore.setState((s) => ({ roles: [created, ...s.roles] }));
    return ok(config, { success: true, role: created }, 201);
  }
  const roleMatch = path.match(/^\/boss\/rbac\/roles\/([^/]+)(?:\/(toggle|permissions))?$/);
  if (roleMatch) {
    const id = decodeURIComponent(roleMatch[1]);
    const body = parseBody<{ enabled?: boolean; access?: AccessMap }>(config.data);
    if (roleMatch[2] === "toggle") patchRole(id, { enabled: Boolean(body.enabled) });
    else if (roleMatch[2] === "permissions") patchRole(id, { access: body.access });
    else if (method === "DELETE") {
      useRbacStore.setState((s) => ({ roles: s.roles.filter((r) => r.id !== id) }));
    } else return null;
    return ok(config, { success: true, id, ...body });
  }

  if (path === "/boss/employees" && method === "GET") {
    return ok(config, useEmployeeQuickStore.getState().employees);
  }
  if (path === "/boss/employees" && method === "POST") {
    const body = parseBody<Pick<QuickEmployeeItem, "fullName" | "phone" | "roleKey" | "roleLabel" | "managerId">>(config.data);
    const created: QuickEmployeeItem = { ...body, id: `qemp-${Date.now()}`, active: true, probation: true };
    useEmployeeQuickStore.setState((s) => ({ employees: [created, ...s.employees] }));
    return ok(config, { success: true, employee: created }, 201);
  }
  const empMatch = path.match(/^\/boss\/employees\/([^/]+)\/(toggle-status|permissions|assignment)$/);
  if (empMatch) {
    const id = decodeURIComponent(empMatch[1]);
    const body = parseBody<{
      active?: boolean; access?: AccessMap; panelTitle?: string; roleKey?: UserRole; managerId?: string | null;
    }>(config.data);
    if (empMatch[2] === "toggle-status") patchEmployee(id, { active: Boolean(body.active) });
    else if (empMatch[2] === "assignment") {
      patchEmployee(id, {
        managerId: body.managerId,
        ...(body.roleKey && { roleKey: body.roleKey, roleLabel: ROLE_LABELS[body.roleKey] }),
      });
    } else if (method === "DELETE") {
      patchEmployee(id, { accessOverride: undefined, panelTitle: undefined });
    } else {
      const { employees } = useEmployeeQuickStore.getState();
      const current = employees.find((e) => e.id === id);
      const roleKey = current?.roleKey || accessPanels(body.access ?? {})[0];
      patchEmployee(id, {
        accessOverride: body.access,
        panelTitle: body.panelTitle,
        accessStatus: "granted",
        roleKey: roleKey ?? "",
        ...(!current?.roleKey && roleKey && { roleLabel: ROLE_LABELS[roleKey] }),
      });
    }
    return ok(config, { success: true, id, ...body });
  }
  const staffMatch = path.match(/^\/users\/staff\/([^/]+)\/?$/);
  if (staffMatch && method === "PATCH") {
    const body = parseBody<{ first_name: string; last_name: string; phone_number: string }>(config.data);
    patchEmployee(decodeURIComponent(staffMatch[1]), {
      fullName: `${body.first_name} ${body.last_name}`.trim(),
      phone: body.phone_number,
    });
    return ok(config, { success: true });
  }

  return null;
}
