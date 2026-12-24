import React from "react";
import { HrProfileView } from "@/features/hr/HrProfileView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrProfileRoute() {
  return (
    <HrShell activeNav="profile">
      <HrProfileView />
    </HrShell>
  );
}
