import React from "react";
import { ProcurementOrdersView } from "@/features/procurement/ProcurementOrdersView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementOrdersRoute() {
  return (
    <ProcurementShell activeNav="orders">
      <ProcurementOrdersView />
    </ProcurementShell>
  );
}
