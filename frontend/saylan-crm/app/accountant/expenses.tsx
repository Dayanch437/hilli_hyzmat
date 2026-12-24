import React from "react";
import { AccountantExpensesView } from "@/features/accountant/AccountantExpensesView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantExpensesRoute() {
  return (
    <AccountantShell activeNav="expenses" activeNavStyle="solid">
      <AccountantExpensesView />
    </AccountantShell>
  );
}
