import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementProfileRoute() {
  return (
    <ProcurementShell activeNav="profile">
      <View className="py-12">
        <EmptyState
          title="Şahsy profil (Kernel 78)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
