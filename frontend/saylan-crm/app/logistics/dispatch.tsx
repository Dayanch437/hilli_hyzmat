import React from "react";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";
import { LogisticsDispatchView } from "@/features/logistics/LogisticsDispatchView";

export default function LogisticsDispatchPage() {
  return (
    <LogisticsShell activeNav="dispatch">
      <LogisticsDispatchView />
    </LogisticsShell>
  );
}
