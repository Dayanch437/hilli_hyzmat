import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementOrdersRoute() {
  return (
    <ProcurementShell activeNav="orders">
      <View className="py-12">
        <EmptyState
          title="Satyn alyş sargytlary (Kernel 73)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
