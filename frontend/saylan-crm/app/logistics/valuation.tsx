import React from "react";
import { LogisticsValuationView } from "@/features/logistics/LogisticsValuationView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsValuationRoute() {
  return (
    <LogisticsShell activeNav="valuation">
      <LogisticsValuationView />
    </LogisticsShell>
  );
}
