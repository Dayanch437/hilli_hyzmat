import React from "react";
import { CashierChecklistView } from "@/features/cashier/CashierChecklistView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierChecklistRoute() {
  return (
    <CashierShell
      activeNav="checklist"
      activeNavStyle="solid"
      panelTitle="Kassa Check-list"
      panelSubtitle="17 Dekabr 2026 • Gündelik kassa düzgüni, barlag amallary we hasabat tassyklama"
    >
      <CashierChecklistView />
    </CashierShell>
  );
}
