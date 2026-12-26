import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliveryRouteView } from "@/features/delivery/DeliveryRouteView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryRouteScreen() {
  return (
    <DeliveryShell
      activeNav="route"
      activeNavStyle="solid"
      panelTitle="Marşrut & Karta"
      panelSubtitle={`${dayLabel()} • Gündelik eltip berme ugurlary we nawigasiýa`}
    >
      <DeliveryRouteView />
    </DeliveryShell>
  );
}
