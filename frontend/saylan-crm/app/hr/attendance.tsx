import React from "react";
import { HrAttendanceView } from "@/features/hr/HrAttendanceView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrAttendanceRoute() {
  return (
    <HrShell activeNav="attendance">
      <HrAttendanceView />
    </HrShell>
  );
}
