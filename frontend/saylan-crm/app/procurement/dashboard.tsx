import React from "react";
import { ProcurementDashboardView } from "@/features/procurement/ProcurementDashboardView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementDashboardRoute() {
  return (
    <ProcurementShell activeNav="dashboard">
      <ProcurementDashboardView />
    </ProcurementShell>
  );
}
