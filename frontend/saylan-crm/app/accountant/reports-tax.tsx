import React from "react";
import { AccountantReportsTaxView } from "@/features/accountant/AccountantReportsTaxView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantReportsTaxRoute() {
  return (
    <AccountantShell activeNav="reports-tax" activeNavStyle="solid">
      <AccountantReportsTaxView />
    </AccountantShell>
  );
}
