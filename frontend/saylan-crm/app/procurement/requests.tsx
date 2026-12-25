import React from "react";
import { View } from "react-native";
import { EmptyState } from "@/components/ui/DataState";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementRequestsRoute() {
  return (
    <ProcurementShell activeNav="requests">
      <View className="py-12">
        <EmptyState
          title="Sklad talaplary (Kernel 72)"
          description="Bu sahypa indiki tapgyrda doly gurular."
        />
      </View>
    </ProcurementShell>
  );
}
