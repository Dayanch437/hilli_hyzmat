import React from "react";
import { CashierBonusesView } from "@/features/cashier/CashierBonusesView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierBonusesRoute() {
  return (
    <CashierShell
      activeNav="bonuses"
      activeNavStyle="solid"
      panelTitle="Meniň bonuslarym"
      panelSubtitle="17 Dekabr 2026 • Aýlyk gazanylan bonuslar, sylaglar we kassa görkezijileri"
    >
      <CashierBonusesView />
    </CashierShell>
  );
}
