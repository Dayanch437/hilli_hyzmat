import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";
import { DeliveryVehicleToolsView } from "@/features/delivery/DeliveryVehicleToolsView";

export default function DeliveryVehicleToolsScreen() {
  return (
    <DeliveryShell
      activeNav="vehicle-tools"
      activeNavStyle="solid"
      panelTitle="Ulag & Gurallar"
      panelSubtitle={`${dayLabel()} • Gatnaw ulagynyň ýagdaýy we gurnama gurallarynyň gözegçiligi`}
    >
      <DeliveryVehicleToolsView />
    </DeliveryShell>
  );
}
