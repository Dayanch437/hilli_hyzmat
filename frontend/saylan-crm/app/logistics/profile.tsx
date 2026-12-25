import React from "react";
import { LogisticsProfileView } from "@/features/logistics/LogisticsProfileView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsProfileRoute() {
  return (
    <LogisticsShell activeNav="profile">
      <LogisticsProfileView />
    </LogisticsShell>
  );
}
