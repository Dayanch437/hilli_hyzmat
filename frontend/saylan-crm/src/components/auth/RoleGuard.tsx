import React, { useEffect, useRef } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { LoadingState } from "@/components/ui/DataState";
import { useAuthMeQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";
import { useEmployeeQuickStore } from "@/store/useEmployeeQuickStore";
import { useRbacStore } from "@/store/useRbacStore";
import { useUiStore } from "@/store/uiStore";
import { ROLE_ROUTES, UserRole } from "@/types/auth";

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { token, user, isHydrated, clearSession } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const roles = useRbacStore((s) => s.roles);
  const employees = useEmployeeQuickStore((s) => s.employees);
  const redirectedRef = useRef(false);
  // Sync authenticated profile with GET /api/v1/auth/me when a token exists
  useAuthMeQuery();

  const isRolePanelEnabled = user
    ? user.role === "BOSS" ||
      (roles.find((r) => r.roleKey === user.role)?.enabled ?? true)
    : false;

  const isUserRevoked = user
    ? useEmployeeQuickStore.getState().isUserRevoked(user.id, user.phone)
    : false;

  const isAuthorized = Boolean(
    token &&
      user &&
      allowedRoles.includes(user.role) &&
      isRolePanelEnabled &&
      !isUserRevoked
  );

  useEffect(() => {
    if (!isHydrated) return;

    if (isAuthorized) {
      redirectedRef.current = false;
      return;
    }

    if (redirectedRef.current) return;
    redirectedRef.current = true;

    if (!token || !user) {
      router.replace("/login");
      return;
    }

    if (isUserRevoked) {
      showToast("Hasabyňyz wagtlaýynça bloklandy", "error");
      clearSession().finally(() => router.replace("/login"));
      return;
    }

    if (!isRolePanelEnabled) {
      showToast("Bu panel wagtlaýynça ýapyk", "warning");
      clearSession().finally(() => router.replace("/login"));
      return;
    }

    showToast("Bu sahypa girmäge ygtyýaryňyz ýok", "error");
    router.replace(ROLE_ROUTES[user.role]);
  }, [
    isHydrated,
    isAuthorized,
    isRolePanelEnabled,
    isUserRevoked,
    token,
    user,
    roles,
    employees,
    clearSession,
    showToast,
  ]);

  if (!isHydrated || !isAuthorized) {
    return (
      <View className="flex-1 bg-slate-canvas items-center justify-center">
        <LoadingState label="Ygtyýarlyk barlanýar..." />
      </View>
    );
  }

  return <>{children}</>;
}
