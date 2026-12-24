import React from "react";
import { SellerSalesView } from "@/features/seller/SellerSalesView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerSalesRoute() {
  return (
    <SellerShell activeNav="sales">
      <SellerSalesView />
    </SellerShell>
  );
}
