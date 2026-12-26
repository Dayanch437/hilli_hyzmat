import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function ProductionLayout() {
  return (
    <RoleGuard allowedRoles={["ONUMCILIK"]}>
      <Slot />
    </RoleGuard>
  );
}
