import React from "react";
import { HrPayrollKpiView } from "@/features/hr/HrPayrollKpiView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrPayrollKpiRoute() {
  return (
    <HrShell activeNav="payroll-kpi">
      <HrPayrollKpiView />
    </HrShell>
  );
}
