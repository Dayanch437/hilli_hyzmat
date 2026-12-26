import React from "react";
import { dayLabel } from "@/lib/dates";
import { CashierBonusesView } from "@/features/cashier/CashierBonusesView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierBonusesRoute() {
  return (
    <CashierShell
      activeNav="bonuses"
      activeNavStyle="solid"
      panelTitle="Meniň bonuslarym"
      panelSubtitle={`${dayLabel()} • Aýlyk gazanylan bonuslar, sylaglar we kassa görkezijileri`}
    >
      <CashierBonusesView />
    </CashierShell>
  );
}
