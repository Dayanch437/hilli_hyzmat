import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function AccountantLayout() {
  return (
    <RoleGuard allowedRoles={["BUHGALTER"]}>
      <Slot />
    </RoleGuard>
  );
}
