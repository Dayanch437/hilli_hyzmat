import React from "react";
import { WarehouseMovementsView } from "@/features/warehouse/WarehouseMovementsView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseMovementsRoute() {
  return (
    <WarehouseShell activeNav="movements">
      <WarehouseMovementsView />
    </WarehouseShell>
  );
}
