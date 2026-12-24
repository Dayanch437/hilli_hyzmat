import React from "react";
import { AccountantPayrollView } from "@/features/accountant/AccountantPayrollView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantPayrollRoute() {
  return (
    <AccountantShell activeNav="payroll" activeNavStyle="solid">
      <AccountantPayrollView />
    </AccountantShell>
  );
}
