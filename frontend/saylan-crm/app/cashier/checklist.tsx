import React from "react";
import { dayLabel } from "@/lib/dates";
import { CashierChecklistView } from "@/features/cashier/CashierChecklistView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierChecklistRoute() {
  return (
    <CashierShell
      activeNav="checklist"
      activeNavStyle="solid"
      panelTitle="Kassa Check-list"
      panelSubtitle={`${dayLabel()} • Gündelik kassa düzgüni, barlag amallary we hasabat tassyklama`}
    >
      <CashierChecklistView />
    </CashierShell>
  );
}
