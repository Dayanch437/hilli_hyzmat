import React from "react";
import { LogisticsSettingsView } from "@/features/logistics/LogisticsSettingsView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsSettingsRoute() {
  return (
    <LogisticsShell activeNav="settings">
      <LogisticsSettingsView />
    </LogisticsShell>
  );
}
