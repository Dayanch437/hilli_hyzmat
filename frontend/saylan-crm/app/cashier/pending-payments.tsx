import React from "react";
import { CashierPendingPaymentsView } from "@/features/cashier/CashierPendingPaymentsView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierPendingPaymentsRoute() {
  return (
    <CashierShell
      activeNav="pending-payments"
      activeNavStyle="solid"
      panelTitle="Garaşylýan tölegler"
      panelSubtitle="17 Dekabr 2026 • Web-saýtdan we satyjylardan gelen, tassyklama garaşýan sargytlar"
    >
      <CashierPendingPaymentsView />
    </CashierShell>
  );
}
