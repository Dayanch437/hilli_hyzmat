import React from "react";
import { CommercialDashboardView } from "@/features/commercial/CommercialDashboardView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialDashboardRoute() {
  return (
    <CommercialShell activeNav="dashboard">
      <CommercialDashboardView />
    </CommercialShell>
  );
}
