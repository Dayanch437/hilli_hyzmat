import React from "react";
import { ProcurementRequestsView } from "@/features/procurement/ProcurementRequestsView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementRequestsRoute() {
  return (
    <ProcurementShell activeNav="requests">
      <ProcurementRequestsView />
    </ProcurementShell>
  );
}
