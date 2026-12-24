import React from "react";
import { CashierSettingsView } from "@/features/cashier/CashierSettingsView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierSettingsRoute() {
  return (
    <CashierShell activeNav="settings" activeNavStyle="solid">
      <CashierSettingsView />
    </CashierShell>
  );
}
