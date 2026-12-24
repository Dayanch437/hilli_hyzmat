import React from "react";
import { AccountantAccountsView } from "@/features/accountant/AccountantAccountsView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantAccountsRoute() {
  return (
    <AccountantShell activeNav="accounts" activeNavStyle="solid">
      <AccountantAccountsView />
    </AccountantShell>
  );
}
