import React from "react";
import { HrSettingsView } from "@/features/hr/HrSettingsView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrSettingsRoute() {
  return (
    <HrShell activeNav="settings">
      <HrSettingsView />
    </HrShell>
  );
}
