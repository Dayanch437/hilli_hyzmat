import React from "react";
import { AccountantProfileView } from "@/features/accountant/AccountantProfileView";
import { AccountantShell } from "@/features/accountant/AccountantShell";

export default function AccountantProfileRoute() {
  return (
    <AccountantShell activeNav="profile" activeNavStyle="solid">
      <AccountantProfileView />
    </AccountantShell>
  );
}
