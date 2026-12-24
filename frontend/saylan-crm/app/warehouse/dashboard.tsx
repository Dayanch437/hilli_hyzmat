import React from "react";
import { WarehouseDashboardView } from "@/features/warehouse/WarehouseDashboardView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseDashboardRoute() {
  return (
    <WarehouseShell activeNav="dashboard">
      <WarehouseDashboardView />
    </WarehouseShell>
  );
}
