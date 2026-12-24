import React from "react";
import { CashierProfileView } from "@/features/cashier/CashierProfileView";
import { CashierShell } from "@/features/cashier/CashierShell";

export default function CashierProfileRoute() {
  return (
    <CashierShell
      activeNav="profile"
      activeNavStyle="solid"
      panelTitle="Profil & Şahsy maglumatlar"
      panelSubtitle="17 Dekabr 2026 • Işgär hasaby, aragatnaşyk maglumatlary we şahsy sazlamalar"
    >
      <CashierProfileView />
    </CashierShell>
  );
}
