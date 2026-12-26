import React from "react";
import { ProcurementReceivingView } from "@/features/procurement/ProcurementReceivingView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementReceivingRoute() {
  return (
    <ProcurementShell activeNav="receiving">
      <ProcurementReceivingView />
    </ProcurementShell>
  );
}
