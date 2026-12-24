import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function HrLayout() {
  return (
    <RoleGuard allowedRoles={["HR"]}>
      <Slot />
    </RoleGuard>
  );
}
