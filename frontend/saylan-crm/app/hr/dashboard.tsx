import React from "react";
import { HrDashboardView } from "@/features/hr/HrDashboardView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrDashboardRoute() {
  return (
    <HrShell activeNav="dashboard">
      <HrDashboardView />
    </HrShell>
  );
}
