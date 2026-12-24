import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function CashierLayout() {
  return (
    <RoleGuard allowedRoles={["KASSIR"]}>
      <Slot />
    </RoleGuard>
  );
}
