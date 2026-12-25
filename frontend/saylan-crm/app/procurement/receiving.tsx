import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementReceivingRoute() {
  return (
    <ProcurementShell activeNav="receiving">
      <View className="py-12">
        <EmptyState
          title="Kabul ediş & Sklad (Kernel 76)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
