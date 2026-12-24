import React from "react";
import { WarehouseProfileView } from "@/features/warehouse/WarehouseProfileView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseProfileRoute() {
  return (
    <WarehouseShell activeNav="profile">
      <WarehouseProfileView />
    </WarehouseShell>
  );
}
