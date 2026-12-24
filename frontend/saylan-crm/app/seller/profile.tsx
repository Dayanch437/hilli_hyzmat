import React from "react";
import { SellerProfileView } from "@/features/seller/SellerProfileView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerProfileRoute() {
  return (
    <SellerShell activeNav="profile">
      <SellerProfileView />
    </SellerShell>
  );
}
