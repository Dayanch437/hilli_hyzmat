import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function WarehouseLayout() {
  return (
    <RoleGuard allowedRoles={["SKLADCY"]}>
      <Slot />
    </RoleGuard>
  );
}
