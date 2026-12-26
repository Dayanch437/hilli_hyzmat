import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliveryBonusesView } from "@/features/delivery/DeliveryBonusesView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryBonusesScreen() {
  return (
    <DeliveryShell
      activeNav="bonuses"
      activeNavStyle="solid"
      panelTitle="Meniň bonuslarym"
      panelSubtitle={`${dayLabel()} • Aýlyk gazanylan bonuslar, sylaglar we gurnama görkezijileri`}
    >
      <DeliveryBonusesView />
    </DeliveryShell>
  );
}
