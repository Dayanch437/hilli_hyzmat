import React from "react";
import { AccountantDashboardView } from "@/features/accountant/AccountantDashboardView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantDashboardRoute() {
  return (
    <AccountantShell activeNav="dashboard" activeNavStyle="solid">
      <AccountantDashboardView />
    </AccountantShell>
  );
}
