import React from "react";
import { LogisticsInvoicesView } from "@/features/logistics/LogisticsInvoicesView";
import { LogisticsShell } from "@/features/logistics/LogisticsShell";

export default function LogisticsInvoicesRoute() {
  return (
    <LogisticsShell activeNav="invoices">
      <LogisticsInvoicesView />
    </LogisticsShell>
  );
}
