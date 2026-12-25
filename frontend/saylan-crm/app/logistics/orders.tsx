import React from "react";
import { LogisticsOrdersView } from "@/features/logistics/LogisticsOrdersView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsOrdersRoute() {
  return (
    <LogisticsShell activeNav="orders">
      <LogisticsOrdersView />
    </LogisticsShell>
  );
}
