import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementSuppliersRoute() {
  return (
    <ProcurementShell activeNav="suppliers">
      <View className="py-12">
        <EmptyState
          title="Üpjünçiler & Bahalar (Kernel 74)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
