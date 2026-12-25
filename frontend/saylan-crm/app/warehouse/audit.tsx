import React from "react";
import { WarehouseAuditView } from "@/features/warehouse/WarehouseAuditView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseAuditRoute() {
  return (
    <WarehouseShell activeNav="audit">
      <WarehouseAuditView />
    </WarehouseShell>
  );
}
