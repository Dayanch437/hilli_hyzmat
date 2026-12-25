import React from "react";
import { WarehouseLoadingView } from "@/features/warehouse/WarehouseLoadingView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseLoadingRoute() {
  return (
    <WarehouseShell activeNav="loading">
      <WarehouseLoadingView />
    </WarehouseShell>
  );
}
