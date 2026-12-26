import React, { useEffect, useRef, useState } from "react";
import { router, usePathname } from "expo-router";
import { Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useAuthMeQuery } from "@/hooks/useCrmQueries";
import { changeAuthPassword } from "@/lib/api";
import { allowedSections, can, landingRoute, sectionByPath } from "@/lib/access";
import { useAuthStore } from "@/store/authStore";
import { useEmployeeQuickStore } from "@/store/useEmployeeQuickStore";
import { useRbacStore } from "@/store/useRbacStore";
import { useUiStore } from "@/store/uiStore";
import { UserRole } from "@/types/auth";

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { token, user, isHydrated, setSession, clearSession } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const roles = useRbacStore((s) => s.roles);
  const employees = useEmployeeQuickStore((s) => s.employees);
  const redirectedRef = useRef(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const pathname = usePathname();
  const meQuery = useAuthMeQuery();

  useEffect(() => {
    const fresh = meQuery.data;
    if (!fresh || !user) return;
    const panelsChanged =
      JSON.stringify(fresh.panels ?? []) !== JSON.stringify(user.panels ?? []);
    const permsChanged =
      JSON.stringify(fresh.permissions ?? {}) !==
      JSON.stringify(user.permissions ?? {});
    if (
      fresh.role !== user.role ||
      fresh.name !== user.name ||
      fresh.mustChangePassword !== user.mustChangePassword ||
      panelsChanged ||
      permsChanged ||
      JSON.stringify(fresh.access) !== JSON.stringify(user.access)
    ) {
      useAuthStore.setState({ user: { ...user, ...fresh, access: fresh.access } });
    }
  }, [meQuery.data, user]);

  // The local role and staff lists are demo seeds. A real session is judged by
  // the server (401/403 and /auth/me), never by these lists.
  const isDemoSession = Boolean(token?.startsWith("mock-jwt-"));

  const isRolePanelEnabled = user
    ? !isDemoSession ||
      user.role === "BOSS" ||
      (roles.find((r) => r.roleKey === user.role)?.enabled ?? true)
    : false;

  const isUserRevoked = user && isDemoSession
    ? useEmployeeQuickStore.getState().isUserRevoked(user.id, user.phone)
    : false;

  // Settings, profile and the panel's index page have no section of their own.
  const section = sectionByPath(pathname);
  const hasPanelAccess = Boolean(
    user &&
      (section
        ? can(user, `${section.id}:view`)
        : user.role === "BOSS" ||
          allowedSections(user).some((s) => allowedRoles.includes(s.panel)))
  );

  const isAuthorized = Boolean(
    token && user && hasPanelAccess && isRolePanelEnabled && !isUserRevoked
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
    router.replace((landingRoute(user) ?? "/") as never);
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

  const handleForcedPasswordChange = async () => {
    if (!currentPassword || !newPassword) {
      showToast("Häzirki we täze paroly giriziň", "warning");
      return;
    }
    if (newPassword.length < 6) {
      showToast("Täze parol azyndan 6 simwoldan ybarat bolmaly", "warning");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Täze parollar gabat gelmeýär", "warning");
      return;
    }
    setSavingPassword(true);
    try {
      await changeAuthPassword({ currentPassword, newPassword });
      // The cached /auth/me still says "change the password" and would reopen this form.
      await meQuery.refetch();
      if (token && user) {
        await setSession(token, { ...user, mustChangePassword: false });
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Parol üstünlikli täzelendi", "success");
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.response?.data?.currentPassword?.[0] ||
        err?.response?.data?.newPassword?.[0] ||
        "Paroly täzeläp bolmady";
      showToast(detail, "error");
    } finally {
      setSavingPassword(false);
    }
  };

  if (!isHydrated || !isAuthorized) {
    return (
      <View className="flex-1 bg-slate-canvas items-center justify-center">
        <LoadingState label="Ygtyýarlyk barlanýar..." />
      </View>
    );
  }

  return (
    <>
      {children}
      <ModalSheet
        visible={Boolean(user?.mustChangePassword)}
        onClose={() => {}}
        title="Ilkinji giriş — paroly täzeläň"
        subtitle="Dowam etmek üçin wagtlaýyn parolyňyzy täze parol bilen çalşyň."
      >
        <View className="gap-3">
          <View>
            <Text className="text-xs font-semibold text-slate-600 mb-1">
              Wagtlaýyn (häzirki) parol
            </Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder="Häzirki parol"
              className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
            />
          </View>
          <View>
            <Text className="text-xs font-semibold text-slate-600 mb-1">
              Täze parol
            </Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="Azyndan 6 simwol"
              className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
            />
          </View>
          <View>
            <Text className="text-xs font-semibold text-slate-600 mb-1">
              Täze paroly tassyklaň
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Täze paroly gaýtadan ýazyň"
              className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
            />
          </View>
          <View className="flex-row gap-2 mt-2">
            <Button
              label="Ulgamdan çyk"
              variant="secondary"
              onPress={() => clearSession().finally(() => router.replace("/login"))}
              className="flex-1"
            />
            <Button
              label="Paroly sakla"
              variant="primary"
              loading={savingPassword}
              onPress={handleForcedPasswordChange}
              className="flex-1"
            />
          </View>
        </View>
      </ModalSheet>
    </>
  );
}
