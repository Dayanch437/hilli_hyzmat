import React from "react";
import { SellerDirectivesView } from "@/features/seller/SellerDirectivesView";
import { SellerShell } from "@/features/seller/SellerShell";

export default function SellerDirectivesRoute() {
  return (
    <SellerShell activeNav="directives">
      <SellerDirectivesView />
    </SellerShell>
  );
}
