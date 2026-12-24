import React, { useEffect, useRef } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { LoadingState } from "@/components/ui/DataState";
import { useAuthMeQuery } from "@/hooks/useCrmQueries";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { ROLE_ROUTES, UserRole } from "@/types/auth";

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { token, user, isHydrated } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const redirectedRef = useRef(false);
  // Sync authenticated profile with GET /api/v1/auth/me when a token exists
  useAuthMeQuery();

  const isAuthorized = Boolean(
    token && user && allowedRoles.includes(user.role)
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

    showToast("Bu sahypa girmäge ygtyýaryňyz ýok", "error");
    router.replace(ROLE_ROUTES[user.role]);
  }, [isHydrated, isAuthorized, token, user, showToast]);

  if (!isHydrated || !isAuthorized) {
    return (
      <View className="flex-1 bg-slate-canvas items-center justify-center">
        <LoadingState label="Ygtyýarlyk barlanýar..." />
      </View>
    );
  }

  return <>{children}</>;
}
