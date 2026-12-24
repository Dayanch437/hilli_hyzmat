import React from "react";
import { AccountantSettingsView } from "@/features/accountant/AccountantSettingsView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantSettingsRoute() {
  return (
    <AccountantShell activeNav="settings" activeNavStyle="solid">
      <AccountantSettingsView />
    </AccountantShell>
  );
}
