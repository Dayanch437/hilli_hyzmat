import React from "react";
import { dayLabel } from "@/lib/dates";
import { CashierProfileView } from "@/features/cashier/CashierProfileView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierProfileRoute() {
  return (
    <CashierShell
      activeNav="profile"
      activeNavStyle="solid"
      panelTitle="Profil & Şahsy maglumatlar"
      panelSubtitle={`${dayLabel()} • Işgär hasaby, aragatnaşyk maglumatlary we şahsy sazlamalar`}
    >
      <CashierProfileView />
    </CashierShell>
  );
}
