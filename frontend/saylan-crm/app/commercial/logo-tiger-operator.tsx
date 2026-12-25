import React from "react";
import { CommercialLogoTigerView } from "@/features/commercial/CommercialLogoTigerView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialLogoTigerRoute() {
  return (
    <CommercialShell activeNav="logo-tiger-operator">
      <CommercialLogoTigerView />
    </CommercialShell>
  );
}
