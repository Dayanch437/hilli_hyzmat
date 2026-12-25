import React from "react";
import { CommercialSettingsView } from "@/features/commercial/CommercialSettingsView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialSettingsRoute() {
  return (
    <CommercialShell activeNav="settings">
      <CommercialSettingsView />
    </CommercialShell>
  );
}
