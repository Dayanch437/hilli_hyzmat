import React from "react";
import { DeliveryRouteView } from "@/features/delivery/DeliveryRouteView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryRouteScreen() {
  return (
    <DeliveryShell
      activeNav="route"
      activeNavStyle="solid"
      panelTitle="Marşrut & Karta"
      panelSubtitle="17 Dekabr 2026 • Gündelik eltip berme ugurlary we nawigasiýa"
    >
      <DeliveryRouteView />
    </DeliveryShell>
  );
}
