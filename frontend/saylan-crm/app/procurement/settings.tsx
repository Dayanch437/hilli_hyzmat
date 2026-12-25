import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementSettingsRoute() {
  return (
    <ProcurementShell activeNav="settings">
      <View className="py-12">
        <EmptyState
          title="Sazlamalar (Kernel 77)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
