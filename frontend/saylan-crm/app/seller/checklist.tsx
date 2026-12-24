import React from "react";
import { SellerChecklistView } from "@/features/seller/SellerChecklistView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerChecklistRoute() {
  return (
    <SellerShell activeNav="checklist">
      <SellerChecklistView />
    </SellerShell>
  );
}
