import React from "react";
import { LogisticsCustomsView } from "@/features/logistics/LogisticsCustomsView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsCustomsRoute() {
  return (
    <LogisticsShell activeNav="customs">
      <LogisticsCustomsView />
    </LogisticsShell>
  );
}
