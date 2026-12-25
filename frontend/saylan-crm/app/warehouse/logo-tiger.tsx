import React from "react";
import { WarehouseLogoTigerView } from "@/features/warehouse/WarehouseLogoTigerView";
import { WarehouseShell } from "@/features/warehouse/WarehouseShell";

export default function WarehouseLogoTigerRoute() {
  return (
    <WarehouseShell activeNav="logo-tiger">
      <WarehouseLogoTigerView />
    </WarehouseShell>
  );
}
