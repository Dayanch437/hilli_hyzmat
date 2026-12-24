import React from "react";
import { DeliveryProfileView } from "@/features/delivery/DeliveryProfileView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryProfileScreen() {
  return (
    <DeliveryShell
      activeNav="profile"
      activeNavStyle="solid"
      panelTitle="Şahsy profil"
      panelSubtitle="Serdar Nurmyradow • Eltip beriji / Ussa profil maglumatlary we şahsy görkezijiler"
    >
      <DeliveryProfileView />
    </DeliveryShell>
  );
}
