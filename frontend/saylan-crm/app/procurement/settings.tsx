import React from "react";
import { ProcurementSettingsView } from "@/features/procurement/ProcurementSettingsView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementSettingsRoute() {
  return (
    <ProcurementShell activeNav="settings">
      <ProcurementSettingsView />
    </ProcurementShell>
  );
}
