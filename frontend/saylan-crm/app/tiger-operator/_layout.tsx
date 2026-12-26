import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function TigerOperatorLayout() {
  return (
    <RoleGuard allowedRoles={["TIGER_OPERATOR"]}>
      <Slot />
    </RoleGuard>
  );
}
