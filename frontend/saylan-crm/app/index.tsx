import React, { useEffect } from "react";
import { Text, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { router } from "expo-router";
import { LoadingState } from "@/components/ui/DataState";
import { useAuthStore } from "@/store/authStore";
import { landingRoute } from "@/lib/access";

export default function IndexScreen() {
  const { isHydrated, token, user, clearSession } = useAuthStore();
  const landing = user ? landingRoute(user) : null;
  const waitingForPanel = Boolean(isHydrated && token && user && !landing);

  useEffect(() => {
    if (!isHydrated) return;
    if (token && user) {
      if (landing) router.replace(landing as never);
    } else {
      router.replace("/login");
    }
  }, [isHydrated, token, user, landing]);

  if (waitingForPanel) {
    return (
      <View className="flex-1 bg-slate-canvas items-center justify-center p-6 gap-3">
        <Text className="text-[20px] font-bold text-slate-ink text-center">
          Size entek panel berilmedi
        </Text>
        <Text className="text-[14px] text-slate-600 text-center max-w-[380px]">
          Hasabyňyz döredildi. Başlyk panel we rugsat berenden soň girip bilersiňiz.
        </Text>
        <Button
          label="Ulgamdan çyk"
          variant="secondary"
          onPress={() => clearSession().finally(() => router.replace("/login"))}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-canvas items-center justify-center">
      <LoadingState label="Saýlan Mebel CRM açylýar..." />
    </View>
  );
}
