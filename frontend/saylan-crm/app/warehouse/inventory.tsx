import React from "react";
import { WarehouseInventoryView } from "@/features/warehouse/WarehouseInventoryView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseInventoryRoute() {
  return (
    <WarehouseShell activeNav="inventory">
      <WarehouseInventoryView />
    </WarehouseShell>
  );
}
