import { create } from "zustand";
import { UserRole } from "@/types/auth";
import { RbacPermissions } from "@/store/useRbacStore";

export interface QuickEmployeeItem {
  id: string;
  authUserId?: string;
  fullName: string;
  phone: string;
  roleLabel: string;
  roleKey: UserRole;
  accentPill?: boolean;
  active: boolean;
  probation?: boolean;
  permissionsOverride?: RbacPermissions;
}

const DEFAULT_EMPLOYEE_PERMS: Record<UserRole, RbacPermissions> = {
  KOMMERSIYA_DIR: {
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
  SATYJY: {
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
  KASSIR: {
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
  SKLADCY: {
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
  ELTIP_BERIJI: {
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
  BUHGALTER: {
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
  HR: {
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
  LOGISTIKACY: {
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
  UPJUNCILIK: {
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
  BOSS: {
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
};

const INITIAL_EMPLOYEES: QuickEmployeeItem[] = [
  {
    id: "qemp-1",
    authUserId: "emp-kommersiya-01",
    fullName: "Aman Geldiýew",
    phone: "+993 65 99-00-11",
    roleLabel: "Kommersiýa Dir.",
    roleKey: "KOMMERSIYA_DIR",
    accentPill: true,
    active: true,
  },
  {
    id: "qemp-2",
    authUserId: "emp-satyjy-01",
    fullName: "Merdan Kakajanow",
    phone: "+993 65 12-34-56",
    roleLabel: "Satyjy Senior",
    roleKey: "SATYJY",
    active: true,
  },
  {
    id: "qemp-3",
    authUserId: "emp-kassir-01",
    fullName: "Aýna Meredowa",
    phone: "+993 65 22-44-66",
    roleLabel: "Kassir",
    roleKey: "KASSIR",
    active: true,
  },
  {
    id: "qemp-4",
    authUserId: "emp-skladcy-01",
    fullName: "Myrat Berdiýew",
    phone: "+993 65 88-11-22",
    roleLabel: "Skladçy",
    roleKey: "SKLADCY",
    active: true,
  },
  {
    id: "qemp-5",
    authUserId: "emp-delivery-01",
    fullName: "Serdar Nurmyradow",
    phone: "+993 65 44-66-88",
    roleLabel: "Eltip beriji",
    roleKey: "ELTIP_BERIJI",
    active: false,
  },
  {
    id: "qemp-6",
    fullName: "Jemal Saparowa",
    phone: "+993 65 18-90-12",
    roleLabel: "Satyjy",
    roleKey: "SATYJY",
    active: true,
  },
  {
    id: "qemp-7",
    authUserId: "emp-buhgalter-01",
    fullName: "Maral Orazowa",
    phone: "+993 65 33-55-77",
    roleLabel: "Buhgalter",
    roleKey: "BUHGALTER",
    active: true,
  },
  {
    id: "qemp-8",
    fullName: "Batyr Kakajanow",
    phone: "+993 65 71-22-33",
    roleLabel: "Satyjy",
    roleKey: "SATYJY",
    active: true,
    probation: true,
  },
  {
    id: "qemp-9",
    fullName: "Döwran Pirgulyýew",
    phone: "+993 63 41-55-20",
    roleLabel: "Eltip beriji",
    roleKey: "ELTIP_BERIJI",
    active: true,
  },
  {
    id: "qemp-10",
    authUserId: "emp-hr-01",
    fullName: "Selbi Ataýewa",
    phone: "+993 65 77-88-99",
    roleLabel: "Otdel Kadr",
    roleKey: "HR",
    active: true,
  },
  {
    id: "qemp-11",
    fullName: "Guwanç Rejepow",
    phone: "+993 62 30-45-18",
    roleLabel: "Kassir",
    roleKey: "KASSIR",
    active: true,
    probation: true,
  },
  {
    id: "qemp-12",
    fullName: "Aýlar Hojamowa",
    phone: "+993 64 52-19-04",
    roleLabel: "Satyjy",
    roleKey: "SATYJY",
    active: false,
  },
  {
    id: "qemp-13",
    authUserId: "emp-procurement-01",
    fullName: "Guwanç Mämmedow",
    phone: "+993 65 92-00-04",
    roleLabel: "Üpjünçilik",
    roleKey: "UPJUNCILIK",
    active: true,
  },
];

interface EmployeeQuickState {
  employees: QuickEmployeeItem[];
  setEmployees: (employees: QuickEmployeeItem[]) => void;
  toggleEmployeeStatus: (id: string) => void;
  addEmployee: (input: {
    fullName: string;
    phone: string;
    roleLabel: string;
    roleKey: UserRole;
  }) => QuickEmployeeItem;
  updateEmployee: (
    id: string,
    patch: Partial<Pick<QuickEmployeeItem, "fullName" | "phone" | "roleLabel" | "roleKey">>
  ) => void;
  setEmployeePermissions: (id: string, permissions: RbacPermissions) => void;
  getEffectivePermissions: (id: string) => RbacPermissions;
  isUserRevoked: (userId?: string, phone?: string) => boolean;
}

export const useEmployeeQuickStore = create<EmployeeQuickState>((set, get) => ({
  employees: INITIAL_EMPLOYEES,

  setEmployees: (employees) => set({ employees }),

  toggleEmployeeStatus: (id) =>
    set((state) => ({
      employees: state.employees.map((e) =>
        e.id === id ? { ...e, active: !e.active } : e
      ),
    })),

  addEmployee: (input) => {
    const created: QuickEmployeeItem = {
      id: `qemp-${Date.now()}`,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      roleLabel: input.roleLabel,
      roleKey: input.roleKey,
      accentPill: input.roleKey === "KOMMERSIYA_DIR",
      active: true,
      probation: true,
    };
    set((state) => ({
      employees: [created, ...state.employees],
    }));
    return created;
  },

  updateEmployee: (id, patch) =>
    set((state) => ({
      employees: state.employees.map((e) =>
        e.id === id ? { ...e, ...patch } : e
      ),
    })),

  setEmployeePermissions: (id, permissions) =>
    set((state) => ({
      employees: state.employees.map((e) =>
        e.id === id ? { ...e, permissionsOverride: { ...permissions } } : e
      ),
    })),

  getEffectivePermissions: (id) => {
    const emp = get().employees.find((e) => e.id === id);
    if (!emp) return { ...DEFAULT_EMPLOYEE_PERMS.SATYJY };
    return emp.permissionsOverride
      ? { ...emp.permissionsOverride }
      : { ...DEFAULT_EMPLOYEE_PERMS[emp.roleKey] };
  },

  isUserRevoked: (userId, phone) => {
    if (!userId && !phone) return false;
    const normalizedPhone = phone?.replace(/\D/g, "");
    const match = get().employees.find(
      (e) =>
        (userId && (e.id === userId || e.authUserId === userId)) ||
        (normalizedPhone && e.phone.replace(/\D/g, "") === normalizedPhone)
    );
    return match ? !match.active : false;
  },
}));
