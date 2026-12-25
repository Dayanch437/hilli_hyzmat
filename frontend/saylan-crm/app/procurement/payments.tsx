import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementPaymentsRoute() {
  return (
    <ProcurementShell activeNav="payments">
      <View className="py-12">
        <EmptyState
          title="Töleg & Hasap-faktura (Kernel 75)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
