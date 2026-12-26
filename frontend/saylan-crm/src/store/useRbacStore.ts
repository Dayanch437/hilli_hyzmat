import { create } from "zustand";
import { AccessMap, fullPanelAccess, LegacyPermissions } from "@/lib/access";
import { ROLE_PANEL_TITLES, UserRole } from "@/types/auth";

export interface RbacRoleItem {
  id: string;
  roleKey?: UserRole;
  name: string;
  staffSummary: string;
  enabled: boolean;
  isCustom: boolean;
  isCore?: boolean;
  /** Sections of this role. Missing while the server knows only `permissions`. */
  access?: AccessMap;
  permissions?: LegacyPermissions;
}

const DEMO_ROLES: [string, UserRole][] = [
  ["role-kommersiya", "KOMMERSIYA_DIR"],
  ["role-satyjy", "SATYJY"],
  ["role-kassir", "KASSIR"],
  ["role-buhgalter", "BUHGALTER"],
  ["role-skladcy", "SKLADCY"],
  ["role-eltip", "ELTIP_BERIJI"],
  ["role-hr", "HR"],
  ["role-logistikacy", "LOGISTIKACY"],
  ["role-upjuncilik", "UPJUNCILIK"],
  ["role-tiger-operator", "TIGER_OPERATOR"],
  ["role-onumcilik", "ONUMCILIK"],
];

interface RbacState {
  roles: RbacRoleItem[];
}

/** Data of the mock server only. Screens read roles through the API. */
export const useRbacStore = create<RbacState>(() => ({
  roles: DEMO_ROLES.map(([id, roleKey]) => ({
    id,
    roleKey,
    name: ROLE_PANEL_TITLES[roleKey],
    staffSummary: "",
    enabled: true,
    isCustom: false,
    isCore: true,
    access: fullPanelAccess(roleKey),
  })),
}));

export function isDemoRoleEnabled(roleKey: UserRole): boolean {
  return useRbacStore.getState().roles.find((r) => r.roleKey === roleKey)?.enabled ?? true;
}
