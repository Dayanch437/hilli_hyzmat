import React from "react";
import { SellerInventoryView } from "@/features/seller/SellerInventoryView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerInventoryRoute() {
  return (
    <SellerShell activeNav="inventory">
      <SellerInventoryView />
    </SellerShell>
  );
}
