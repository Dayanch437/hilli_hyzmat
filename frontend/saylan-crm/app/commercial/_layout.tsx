import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function CommercialLayout() {
  return (
    <RoleGuard allowedRoles={["KOMMERSIYA_DIR"]}>
      <Slot />
    </RoleGuard>
  );
}
