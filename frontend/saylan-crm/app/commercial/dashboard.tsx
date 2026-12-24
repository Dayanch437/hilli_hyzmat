import React from "react";
import { Text, View } from "react-native";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialDashboardRoute() {
  return (
    <CommercialShell activeNav="dashboard">
      <View className="flex-1 items-center justify-center p-6">
        <Text className="text-[18px] font-bold text-slate-ink">
          Kommersiýa Direktory Paneli — Esasy (Kernel 55)
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Kernel 55 dizaýn we maglumat spesifikasiýasyna garaşylýar.
        </Text>
      </View>
    </CommercialShell>
  );
}
