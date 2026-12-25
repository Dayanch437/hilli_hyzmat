import React from "react";
import { LogisticsReconciliationView } from "@/features/logistics/LogisticsReconciliationView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsReconciliationRoute() {
  return (
    <LogisticsShell activeNav="reconciliation">
      <LogisticsReconciliationView />
    </LogisticsShell>
  );
}
