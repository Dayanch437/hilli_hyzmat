import React from "react";
import { dayLabel } from "@/lib/dates";
import { CashierShell } from "@/features/cashier/CashierShell";
import { CashierTigerSyncView } from "@/features/cashier/CashierTigerSyncView";

export default function CashierTigerSyncRoute() {
  return (
    <CashierShell
      activeNav="tiger-sync"
      activeNavStyle="solid"
      panelTitle="Logo Tiger Swerka"
      panelSubtitle={`${dayLabel()} • CRM kassa çekleri we Logo Tiger haryt/maliýe hasabatynyň awtomatiki swerkasy`}
    >
      <CashierTigerSyncView />
    </CashierShell>
  );
}
