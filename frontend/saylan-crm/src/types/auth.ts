import type { AccessMap } from "@/lib/access";

export type UserRole =
  | "BOSS"
  | "SATYJY"
  | "KASSIR"
  | "BUHGALTER"
  | "ELTIP_BERIJI"
  | "HR"
  | "SKLADCY"
  | "KOMMERSIYA_DIR"
  | "LOGISTIKACY"
  | "UPJUNCILIK"
  | "TIGER_OPERATOR"
  | "ONUMCILIK";

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string | null;
  phone: string;
  titleTm: string;
  shiftStart?: string;
  statusText?: string;
  panels?: UserRole[];
  permissions?: Record<string, boolean>;
  /** Sections and actions given by the Boss. Missing: the server does not send them yet. */
  access?: AccessMap;
  mustChangePassword?: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResponse {
  success: boolean;
  token: string;
  user: AuthUser;
}

export const ROLE_ROUTES: Record<UserRole, string> = {
  BOSS: "/boss/dashboard",
  SATYJY: "/seller/dashboard",
  KASSIR: "/cashier/dashboard",
  BUHGALTER: "/accountant/dashboard",
  ELTIP_BERIJI: "/delivery/dashboard",
  HR: "/hr/dashboard",
  SKLADCY: "/warehouse/dashboard",
  KOMMERSIYA_DIR: "/commercial/dashboard",
  LOGISTIKACY: "/logistics/dashboard",
  UPJUNCILIK: "/procurement/dashboard",
  TIGER_OPERATOR: "/tiger-operator/dashboard",
  ONUMCILIK: "/production/dashboard",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  BOSS: "Başlyk (Eýesi)",
  SATYJY: "Satyjy",
  KASSIR: "Kassir",
  BUHGALTER: "Buhgalter",
  ELTIP_BERIJI: "Eltip beriji / Ussa",
  HR: "Otdel Kadr",
  SKLADCY: "Skladçy",
  KOMMERSIYA_DIR: "Kommersiýa Dir.",
  LOGISTIKACY: "Logistikaçy",
  UPJUNCILIK: "Üpjünçilik",
  TIGER_OPERATOR: "Tiger Operatory",
  ONUMCILIK: "Önümçilik / Zamer",
};

export const ROLE_PANEL_TITLES: Record<UserRole, string> = {
  BOSS: "Başlyk Paneli",
  SATYJY: "Satyjy Paneli",
  KASSIR: "Kassir Paneli",
  BUHGALTER: "Buhgalter Paneli",
  ELTIP_BERIJI: "Eltip beriji / Ussa Paneli",
  HR: "Kadrlar Bölümi (HR)",
  SKLADCY: "Sklad & Ammar Paneli",
  KOMMERSIYA_DIR: "Kommersiýa Direktory Paneli",
  LOGISTIKACY: "Logistika we Import Paneli",
  UPJUNCILIK: "Üpjünçilik we Satyn Alyş Paneli",
  TIGER_OPERATOR: "Logo Tiger Operator Paneli",
  ONUMCILIK: "Önümçilik & Individual Zakaz Paneli",
};
