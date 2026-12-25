import React from "react";
import { LogisticsDashboardView } from "@/features/logistics/LogisticsDashboardView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsDashboardRoute() {
  return (
    <LogisticsShell activeNav="dashboard">
      <LogisticsDashboardView />
    </LogisticsShell>
  );
}
