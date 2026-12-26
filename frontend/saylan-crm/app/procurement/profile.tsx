import React from "react";
import { ProcurementProfileView } from "@/features/procurement/ProcurementProfileView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementProfileRoute() {
  return (
    <ProcurementShell activeNav="profile">
      <ProcurementProfileView />
    </ProcurementShell>
  );
}
