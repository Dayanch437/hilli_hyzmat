import { create } from "zustand";
import { UserRole } from "@/types/auth";

export type RbacPermissionKey =
  | "salesOrders"
  | "pricesDiscounts"
  | "logoTigerErp"
  | "warehouseStock"
  | "cashRegister"
  | "accountingPayroll"
  | "createEdit"
  | "exportExcelPdf"
  | "deleteData"
  | "createPanel";

export type RbacPermissions = Record<RbacPermissionKey, boolean>;

export interface RbacRoleItem {
  id: string;
  roleKey?: UserRole;
  name: string;
  staffSummary: string;
  grantedCount: number;
  totalPermissions: number;
  enabled: boolean;
  isCustom: boolean;
  isCore?: boolean;
  permissions: RbacPermissions;
}

export type RbacTarget =
  | { type: "role"; roleId: string }
  | {
      type: "employee";
      employeeId: string;
      employeeName: string;
      roleLabel: string;
    };

export const RBAC_LEFT_PERMISSIONS: { key: RbacPermissionKey; label: string }[] = [
  { key: "salesOrders", label: "Satuwlar & Sargytlar" },
  { key: "pricesDiscounts", label: "Bahalar & Arzanladyş" },
  { key: "logoTigerErp", label: "Logo Tiger ERP" },
  { key: "warehouseStock", label: "Sklad galyndylary" },
  { key: "cashRegister", label: "Kassa & Nagt pul" },
];

export const RBAC_RIGHT_PERMISSIONS: { key: RbacPermissionKey; label: string }[] = [
  { key: "accountingPayroll", label: "Buhgalteriýa & Aýlyk" },
  { key: "createEdit", label: "Goşmak / Üýtgetmek" },
  { key: "exportExcelPdf", label: "Excel / PDF ýüklemek" },
  { key: "deleteData", label: "Maglumat pozmak" },
  { key: "createPanel", label: "Täze panel döretmek" },
];

export function countGrantedPermissions(perms: RbacPermissions, baseOffset = 0): number {
  const active = Object.values(perms).filter(Boolean).length;
  return Math.min(16, active + baseOffset);
}

const INITIAL_ROLES: RbacRoleItem[] = [
  {
    id: "role-kommersiya",
    roleKey: "KOMMERSIYA_DIR",
    name: "Kommersiýa Direktory",
    staffSummary: "1 işgär (Aman G.)",
    grantedCount: 14,
    totalPermissions: 16,
    enabled: true,
    isCustom: true,
    permissions: {
      salesOrders: true,
      pricesDiscounts: true,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: false,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-satyjy",
    roleKey: "SATYJY",
    name: "Satyjy Paneli",
    staffSummary: "3 işgär",
    grantedCount: 8,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: true,
      pricesDiscounts: true,
      logoTigerErp: false,
      warehouseStock: true,
      cashRegister: false,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: false,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-kassir",
    roleKey: "KASSIR",
    name: "Kassir & Kassa",
    staffSummary: "2 işgär",
    grantedCount: 7,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: true,
      pricesDiscounts: false,
      logoTigerErp: true,
      warehouseStock: false,
      cashRegister: true,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-buhgalter",
    roleKey: "BUHGALTER",
    name: "Buhgalter & Maliýe",
    staffSummary: "1 işgär",
    grantedCount: 11,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: true,
      pricesDiscounts: false,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: true,
      accountingPayroll: true,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-skladcy",
    roleKey: "SKLADCY",
    name: "Skladçy & Ammar",
    staffSummary: "1 işgär",
    grantedCount: 9,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: false,
      pricesDiscounts: false,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: false,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-eltip",
    roleKey: "ELTIP_BERIJI",
    name: "Eltip beriji & Ussa",
    staffSummary: "2 işgär",
    grantedCount: 5,
    totalPermissions: 16,
    enabled: false,
    isCustom: false,
    isCore: true,
    permissions: {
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
    },
  },
  {
    id: "role-hr",
    roleKey: "HR",
    name: "Otdel Kadr (HR)",
    staffSummary: "1 işgär",
    grantedCount: 10,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: false,
      pricesDiscounts: false,
      logoTigerErp: false,
      warehouseStock: false,
      cashRegister: false,
      accountingPayroll: true,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-logistikacy",
    roleKey: "LOGISTIKACY",
    name: "Logistikaçy & Import",
    staffSummary: "1 işgär (Begenç A.)",
    grantedCount: 10,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: false,
      pricesDiscounts: false,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: false,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-upjuncilik",
    roleKey: "UPJUNCILIK",
    name: "Üpjünçilik & Satyn Alyş",
    staffSummary: "1 işgär (Guwanç M.)",
    grantedCount: 10,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: false,
      pricesDiscounts: true,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: false,
      accountingPayroll: false,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: false,
      createPanel: false,
    },
  },
  {
    id: "role-boss",
    roleKey: "BOSS",
    name: "Başlyk (Eýesi)",
    staffSummary: "1 işgär (Döwran S.)",
    grantedCount: 16,
    totalPermissions: 16,
    enabled: true,
    isCustom: false,
    isCore: true,
    permissions: {
      salesOrders: true,
      pricesDiscounts: true,
      logoTigerErp: true,
      warehouseStock: true,
      cashRegister: true,
      accountingPayroll: true,
      createEdit: true,
      exportExcelPdf: true,
      deleteData: true,
      createPanel: true,
    },
  },
];

interface RbacState {
  roles: RbacRoleItem[];
  selectedTarget: RbacTarget;
  setRoles: (roles: RbacRoleItem[]) => void;
  toggleRoleEnabled: (roleId: string) => void;
  selectRole: (roleId: string) => void;
  selectEmployeeOverride: (
    employeeId: string,
    employeeName: string,
    roleLabel: string
  ) => void;
  updateRolePermissions: (roleId: string, permissions: RbacPermissions) => void;
  createCustomRole: (
    name: string,
    permissions: RbacPermissions,
    staffSummary?: string
  ) => RbacRoleItem;
  cloneRole: (roleId: string) => RbacRoleItem | null;
  deleteRole: (roleId: string) => boolean;
  isRoleEnabled: (roleKey: UserRole) => boolean;
}

export const useRbacStore = create<RbacState>((set, get) => ({
  roles: INITIAL_ROLES,
  selectedTarget: { type: "role", roleId: "role-kommersiya" },

  setRoles: (roles) => set({ roles }),

  toggleRoleEnabled: (roleId) =>
    set((state) => ({
      roles: state.roles.map((r) =>
        r.id === roleId && r.roleKey !== "BOSS"
          ? { ...r, enabled: !r.enabled }
          : r
      ),
    })),

  selectRole: (roleId) => set({ selectedTarget: { type: "role", roleId } }),

  selectEmployeeOverride: (employeeId, employeeName, roleLabel) =>
    set({
      selectedTarget: {
        type: "employee",
        employeeId,
        employeeName,
        roleLabel,
      },
    }),

  updateRolePermissions: (roleId, permissions) =>
    set((state) => ({
      roles: state.roles.map((r) => {
        if (r.id !== roleId) return r;
        const activeCount = Object.values(permissions).filter(Boolean).length;
        return {
          ...r,
          permissions: { ...permissions },
          grantedCount: Math.min(16, Math.max(activeCount, Math.round((activeCount / 10) * 16))),
        };
      }),
    })),

  createCustomRole: (name, permissions, staffSummary = "0 işgär") => {
    const activeCount = Object.values(permissions).filter(Boolean).length;
    const created: RbacRoleItem = {
      id: `role-custom-${Date.now()}`,
      name: name.trim(),
      staffSummary,
      grantedCount: Math.min(16, Math.max(activeCount, Math.round((activeCount / 10) * 16))),
      totalPermissions: 16,
      enabled: true,
      isCustom: true,
      permissions: { ...permissions },
    };
    set((state) => ({
      roles: [created, ...state.roles],
      selectedTarget: { type: "role", roleId: created.id },
    }));
    return created;
  },

  cloneRole: (roleId) => {
    const source = get().roles.find((r) => r.id === roleId);
    if (!source) return null;
    const cloned: RbacRoleItem = {
      ...source,
      id: `role-custom-${Date.now()}`,
      roleKey: undefined,
      name: `${source.name} (Kopiýa)`,
      staffSummary: "0 işgär",
      enabled: true,
      isCustom: true,
      isCore: false,
      permissions: { ...source.permissions },
    };
    set((state) => ({
      roles: [cloned, ...state.roles],
      selectedTarget: { type: "role", roleId: cloned.id },
    }));
    return cloned;
  },

  deleteRole: (roleId) => {
    const target = get().roles.find((r) => r.id === roleId);
    if (!target || !target.isCustom || target.isCore) return false;
    set((state) => {
      const next = state.roles.filter((r) => r.id !== roleId);
      return {
        roles: next,
        selectedTarget: {
          type: "role",
          roleId: next[0]?.id || "role-satyjy",
        },
      };
    });
    return true;
  },

  isRoleEnabled: (roleKey) => {
    if (roleKey === "BOSS") return true;
    const found = get().roles.find((r) => r.roleKey === roleKey);
    return found ? found.enabled : true;
  },
}));
