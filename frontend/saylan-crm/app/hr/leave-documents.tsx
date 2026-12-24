import React from "react";
import { HrLeaveDocumentsView } from "@/features/hr/HrLeaveDocumentsView";
import { HrShell } from "@/features/hr/HrShell";

export default function HrLeaveDocumentsRoute() {
  return (
    <HrShell activeNav="leave-documents">
      <HrLeaveDocumentsView />
    </HrShell>
  );
}
