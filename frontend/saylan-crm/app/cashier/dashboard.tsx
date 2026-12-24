import React from "react";
import { CashierOverview } from "@/features/cashier/CashierOverview";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierDashboardRoute() {
  return (
    <CashierShell activeNav="dashboard" activeNavStyle="soft">
      <CashierOverview />
    </CashierShell>
  );
}
