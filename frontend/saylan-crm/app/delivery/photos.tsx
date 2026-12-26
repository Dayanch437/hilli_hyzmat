import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliveryPhotosView } from "@/features/delivery/DeliveryPhotosView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryPhotosScreen() {
  return (
    <DeliveryShell
      activeNav="photos"
      activeNavStyle="solid"
      panelTitle="Foto subutnamalar"
      panelSubtitle={`${dayLabel()} • Gurnalan mebelleriň we kabul ediş gollarynyň suratlary`}
    >
      <DeliveryPhotosView />
    </DeliveryShell>
  );
}
