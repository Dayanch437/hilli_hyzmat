import { create } from "zustand";
import { queryClient } from "@/lib/queryClient";
import { sessionStorage } from "@/lib/storage";
import { AuthUser, UserRole } from "@/types/auth";

export const DEMO_USERS: Record<UserRole, AuthUser> = {
  BOSS: {
    id: "emp-boss-01",
    name: "Döwran S.",
    role: "BOSS",
    avatar: null,
    phone: "+993 65 10-00-01",
    titleTm: "Eýesi / Başlyk",
    shiftStart: "08:30",
    statusText: "Işde (08:30-dan bäri)",
  },
  SATYJY: {
    id: "emp-satyjy-01",
    name: "Merdan K.",
    role: "SATYJY",
    avatar: null,
    phone: "+993 65 12-34-56",
    titleTm: "Satyjy",
    shiftStart: "08:55",
    statusText: "Işde (08:55-den bäri)",
  },
  KASSIR: {
    id: "emp-kassir-01",
    name: "Aýna M.",
    role: "KASSIR",
    avatar: null,
    phone: "+993 65 22-44-66",
    titleTm: "Kassir",
    shiftStart: "08:50",
    statusText: "Işde (08:50-den bäri)",
  },
  BUHGALTER: {
    id: "emp-buhgalter-01",
    name: "Maral O.",
    role: "BUHGALTER",
    avatar: null,
    phone: "+993 65 33-55-77",
    titleTm: "Baş buhgalter",
    shiftStart: "09:00",
    statusText: "Işde (09:00-dan bäri)",
  },
  ELTIP_BERIJI: {
    id: "emp-delivery-01",
    name: "Serdar N.",
    role: "ELTIP_BERIJI",
    avatar: null,
    phone: "+993 65 44-66-88",
    titleTm: "Eltip beriji / Ussa",
    shiftStart: "08:45",
    statusText: "Ýolda / Işde (08:45-den bäri)",
  },
  HR: {
    id: "emp-hr-02",
    name: "Gözel M.",
    role: "HR",
    avatar: null,
    phone: "+993 65 77-88-99",
    titleTm: "Baş kadrlar hünärmeni",
    shiftStart: "08:50",
    statusText: "Işde (08:50-den bäri)",
  },
  SKLADCY: {
    id: "emp-skladcy-01",
    name: "Myrat B.",
    role: "SKLADCY",
    avatar: null,
    phone: "+993 65 88-99-00",
    titleTm: "Ammar müdiri / Skladçy",
    shiftStart: "08:30",
    statusText: "Işde (08:30-den bäri)",
  },
  KOMMERSIYA_DIR: {
    id: "emp-commercial-01",
    name: "Aman G.",
    role: "KOMMERSIYA_DIR",
    avatar: null,
    phone: "+993 65 90-00-02",
    titleTm: "Kommersiýa Direktory",
    shiftStart: "08:40",
    statusText: "Işde (08:40-den bäri)",
  },
  LOGISTIKACY: {
    id: "emp-logistics-01",
    name: "Begenç A.",
    role: "LOGISTIKACY",
    avatar: null,
    phone: "+993 65 91-00-03",
    titleTm: "Logistika we Import Müdiri",
    shiftStart: "08:45",
    statusText: "Işde (08:45-den bäri)",
  },
  UPJUNCILIK: {
    id: "emp-procurement-01",
    name: "Guwanç M.",
    role: "UPJUNCILIK",
    avatar: null,
    phone: "+993 65 92-00-04",
    titleTm: "Satyn Alyş we Üpjünçilik Müdiri",
    shiftStart: "08:30",
    statusText: "Işde (08:30-den bäri)",
  },
  TIGER_OPERATOR: {
    id: "emp-tiger-01",
    name: "Röwşen A.",
    role: "TIGER_OPERATOR",
    avatar: null,
    phone: "+993 65 93-00-05",
    titleTm: "Logo Tiger Operatory",
    shiftStart: "08:45",
    statusText: "Işde (08:45-den bäri)",
  },
  ONUMCILIK: {
    id: "emp-production-01",
    name: "Berdi H.",
    role: "ONUMCILIK",
    avatar: null,
    phone: "+993 65 94-00-06",
    titleTm: "Önümçilik & Ölçeg Operatory",
    shiftStart: "08:30",
    statusText: "Işde (08:30-den bäri)",
  },
};

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isHydrated: boolean;
  setSession: (token: string, user: AuthUser, rememberMe?: boolean) => Promise<void>;
  clearSession: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isHydrated: false,

  setSession: async (token, user, rememberMe = true) => {
    await sessionStorage.saveSession(token, JSON.stringify(user), rememberMe);
    set({ token, user, isHydrated: true });
  },

  clearSession: async () => {
    queryClient.clear();
    await sessionStorage.clearSession();
    set({ token: null, user: null, isHydrated: true });
  },

  hydrate: async () => {
    try {
      const { token, userJson } = await sessionStorage.loadSession();
      if (token && userJson) {
        const parsed = JSON.parse(userJson) as AuthUser;
        if (parsed?.role && parsed?.id) {
          set({ token, user: parsed, isHydrated: true });
          return;
        }
      }
    } catch {
      await sessionStorage.clearSession();
    }
    set({ token: null, user: null, isHydrated: true });
  },
}));
