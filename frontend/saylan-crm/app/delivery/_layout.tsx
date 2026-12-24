import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function DeliveryLayout() {
  return (
    <RoleGuard allowedRoles={["ELTIP_BERIJI"]}>
      <Slot />
    </RoleGuard>
  );
}
