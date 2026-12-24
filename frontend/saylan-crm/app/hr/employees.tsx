import React from "react";
import { HrEmployeesView } from "@/features/hr/HrEmployeesView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrEmployeesRoute() {
  return (
    <HrShell activeNav="employees">
      <HrEmployeesView />
    </HrShell>
  );
}
