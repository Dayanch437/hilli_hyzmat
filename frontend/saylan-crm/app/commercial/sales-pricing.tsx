import React from "react";
import { CommercialSalesPricingView } from "@/features/commercial/CommercialSalesPricingView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialSalesPricingRoute() {
  return (
    <CommercialShell activeNav="sales-pricing">
      <CommercialSalesPricingView />
    </CommercialShell>
  );
}
