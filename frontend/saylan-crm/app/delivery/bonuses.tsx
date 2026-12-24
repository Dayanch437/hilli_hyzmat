import React from "react";
import { DeliveryBonusesView } from "@/features/delivery/DeliveryBonusesView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryBonusesScreen() {
  return (
    <DeliveryShell
      activeNav="bonuses"
      activeNavStyle="solid"
      panelTitle="Meniň bonuslarym"
      panelSubtitle="17 Dekabr 2026 • Aýlyk gazanylan bonuslar, sylaglar we gurnama görkezijileri"
    >
      <DeliveryBonusesView />
    </DeliveryShell>
  );
}
