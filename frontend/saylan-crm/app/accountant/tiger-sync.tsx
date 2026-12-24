import React from "react";
import { AccountantShell } from "@/features/accountant/AccountantShell";
import { AccountantTigerSyncView } from "@/features/accountant/AccountantTigerSyncView";

export default function AccountantTigerSyncRoute() {
  return (
    <AccountantShell activeNav="tiger-sync" activeNavStyle="solid">
      <AccountantTigerSyncView />
    </AccountantShell>
  );
}
