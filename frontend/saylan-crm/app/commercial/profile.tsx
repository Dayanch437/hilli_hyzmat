import React from "react";
import { CommercialProfileView } from "@/features/commercial/CommercialProfileView";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialProfileRoute() {
  return (
    <CommercialShell activeNav="profile">
      <CommercialProfileView />
    </CommercialShell>
  );
}
