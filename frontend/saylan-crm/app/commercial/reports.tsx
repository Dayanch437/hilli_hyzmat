import React from "react";
import { CommercialReportsView } from "@/features/commercial/CommercialReportsView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialReportsRoute() {
  return (
    <CommercialShell activeNav="reports">
      <CommercialReportsView />
    </CommercialShell>
  );
}
