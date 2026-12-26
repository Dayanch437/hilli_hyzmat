import React from "react";
import { dayLabel } from "@/lib/dates";
import { CashierShell } from "@/features/cashier/CashierShell";
import { CashierZReportView } from "@/features/cashier/CashierZReportView";

export default function CashierZReportRoute() {
  return (
    <CashierShell
      activeNav="z-report"
      activeNavStyle="solid"
      panelTitle="Kassa & Z-Atçot"
      panelSubtitle={`${dayLabel()} • Gündelik kassa amallary, hasabatlary jemlemek we Z-Atçot ýapmak`}
    >
      <CashierZReportView />
    </CashierShell>
  );
}
