import React from "react";
import { CommercialCustomersView } from "@/features/commercial/CommercialCustomersView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialCustomersRoute() {
  return (
    <CommercialShell activeNav="customers">
      <CommercialCustomersView />
    </CommercialShell>
  );
}
