import React, { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { LoadingState } from "@/components/ui/DataState";
import { useAuthStore } from "@/store/authStore";
import { ROLE_ROUTES } from "@/types/auth";

export default function IndexScreen() {
  const { isHydrated, token, user } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;
    if (token && user) {
      router.replace(ROLE_ROUTES[user.role]);
    } else {
      router.replace("/login");
    }
  }, [isHydrated, token, user]);

  return (
    <View className="flex-1 bg-slate-canvas items-center justify-center">
      <LoadingState label="Saýlan Mebel CRM açylýar..." />
    </View>
  );
}
