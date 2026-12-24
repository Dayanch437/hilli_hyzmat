import React from "react";
import { SellerOverview } from "@/features/seller/SellerOverview";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerDashboardScreen() {
  return (
    <SellerShell activeNav="dashboard">
      <SellerOverview />
    </SellerShell>
  );
}
