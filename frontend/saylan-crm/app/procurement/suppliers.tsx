import React from "react";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";
import { ProcurementSuppliersView } from "@/features/procurement/ProcurementSuppliersView";

export default function ProcurementSuppliersRoute() {
  return (
    <ProcurementShell activeNav="suppliers">
      <ProcurementSuppliersView />
    </ProcurementShell>
  );
}
