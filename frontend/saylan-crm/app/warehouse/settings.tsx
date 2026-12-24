import React from "react";
import { WarehouseSettingsView } from "@/features/warehouse/WarehouseSettingsView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseSettingsRoute() {
  return (
    <WarehouseShell activeNav="settings">
      <WarehouseSettingsView />
    </WarehouseShell>
  );
}
