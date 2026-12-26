import React from "react";
import { ProcurementPaymentsView } from "@/features/procurement/ProcurementPaymentsView";
import { ProcurementShell } from "@/features/procurement/ProcurementShell";

export default function ProcurementPaymentsRoute() {
  return (
    <ProcurementShell activeNav="payments">
      <ProcurementPaymentsView />
    </ProcurementShell>
  );
}
