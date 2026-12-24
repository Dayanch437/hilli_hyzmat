import React from "react";
import { CommercialSellersView } from "@/features/commercial/CommercialSellersView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialSellersRoute() {
  return (
    <CommercialShell activeNav="sellers">
      <CommercialSellersView />
    </CommercialShell>
  );
}
