import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function BossLayout() {
  return (
    <RoleGuard allowedRoles={["BOSS"]}>
      <Slot />
    </RoleGuard>
  );
}
