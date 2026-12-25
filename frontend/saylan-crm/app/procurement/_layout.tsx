import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function ProcurementLayout() {
  return (
    <RoleGuard allowedRoles={["UPJUNCILIK"]}>
      <Slot />
    </RoleGuard>
  );
}
