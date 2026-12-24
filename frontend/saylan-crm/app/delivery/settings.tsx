import React from "react";
import { DeliverySettingsView } from "@/features/delivery/DeliverySettingsView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliverySettingsScreen() {
  return (
    <DeliveryShell
      activeNav="settings"
      activeNavStyle="solid"
      panelTitle="Sazlamalar"
      panelSubtitle="17 Dekabr 2026 • Eltip beriji paneli, GPS nawigasiýa, foto subutnama we bildiriş sazlamalary"
    >
      <DeliverySettingsView />
    </DeliveryShell>
  );
}
