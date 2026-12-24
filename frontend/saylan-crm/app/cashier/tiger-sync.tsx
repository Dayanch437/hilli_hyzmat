import React from "react";
import { CashierShell } from "@/features/cashier/CashierShell";
import { CashierTigerSyncView } from "@/features/cashier/CashierTigerSyncView";

export default function CashierTigerSyncRoute() {
  return (
    <CashierShell
      activeNav="tiger-sync"
      activeNavStyle="solid"
      panelTitle="Logo Tiger Swerka"
      panelSubtitle="17 Dekabr 2026 • CRM kassa çekleri we Logo Tiger haryt/maliýe hasabatynyň awtomatiki swerkasy"
    >
      <CashierTigerSyncView />
    </CashierShell>
  );
}
