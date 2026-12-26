import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliverySettingsView } from "@/features/delivery/DeliverySettingsView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliverySettingsScreen() {
  return (
    <DeliveryShell
      activeNav="settings"
      activeNavStyle="solid"
      panelTitle="Sazlamalar"
      panelSubtitle={`${dayLabel()} • Eltip beriji paneli, GPS nawigasiýa, foto subutnama we bildiriş sazlamalary`}
    >
      <DeliverySettingsView />
    </DeliveryShell>
  );
}
