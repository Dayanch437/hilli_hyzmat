import React from "react";
import { SellerBonusesView } from "@/features/seller/SellerBonusesView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerBonusesRoute() {
  return (
    <SellerShell activeNav="bonuses">
      <SellerBonusesView />
    </SellerShell>
  );
}
