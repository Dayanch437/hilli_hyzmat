import { create } from "zustand";
import { AccessMap, LegacyPermissions } from "@/lib/access";
import { UserRole } from "@/types/auth";

export interface QuickEmployeeItem {
  id: string;
  authUserId?: string;
  fullName: string;
  phone: string;
  roleLabel: string;
  /** Empty for a person HR added who has no panel yet. */
  roleKey: UserRole | "";
  accentPill?: boolean;
  active: boolean;
  probation?: boolean;
  /** "awaiting_boss": added by HR, cannot sign in until the Boss gives a panel. */
  accessStatus?: "granted" | "awaiting_boss";
  /** Employee id of the direct manager. null: the Boss. Missing: not set yet. */
  managerId?: string | null;
  /** Name of a panel the Boss put together for this person. */
  panelTitle?: string;
  /** Personal sections. Missing: the sections of the role apply. */
  accessOverride?: AccessMap;
  permissionsOverride?: LegacyPermissions;
}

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
    active: true,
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
  isUserRevoked: (userId?: string, phone?: string) => boolean;
}

/** Data of the mock server only. Screens read employees through the API. */
export const useEmployeeQuickStore = create<EmployeeQuickState>((_, get) => ({
  employees: INITIAL_EMPLOYEES,

  isUserRevoked: (userId, phone) => {
    const match = findDemoEmployee(get().employees, userId, phone);
    return match ? !match.active : false;
  },
}));

export function findDemoEmployee(
  employees: QuickEmployeeItem[],
  userId?: string,
  phone?: string
): QuickEmployeeItem | undefined {
  const digits = phone?.replace(/\D/g, "");
  return employees.find(
    (e) =>
      (userId && (e.id === userId || e.authUserId === userId)) ||
      (digits && e.phone.replace(/\D/g, "") === digits)
  );
}
