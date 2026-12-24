import React from "react";
import { SellerProfileView } from "@/features/seller/SellerProfileView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerSettingsRoute() {
  return (
    <SellerShell activeNav="settings">
      <SellerProfileView />
    </SellerShell>
  );
}
