import React from "react";
import { HrRecruitmentView } from "@/features/hr/HrRecruitmentView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrRecruitmentRoute() {
  return (
    <HrShell activeNav="recruitment">
      <HrRecruitmentView />
    </HrShell>
  );
}
