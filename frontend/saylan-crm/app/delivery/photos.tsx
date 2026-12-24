import React from "react";
import { DeliveryPhotosView } from "@/features/delivery/DeliveryPhotosView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryPhotosScreen() {
  return (
    <DeliveryShell
      activeNav="photos"
      activeNavStyle="solid"
      panelTitle="Foto subutnamalar"
      panelSubtitle="17 Dekabr 2026 • Gurnalan mebelleriň we kabul ediş gollarynyň suratlary"
    >
      <DeliveryPhotosView />
    </DeliveryShell>
  );
}
