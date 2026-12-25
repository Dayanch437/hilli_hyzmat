import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function LogisticsLayout() {
  return (
    <RoleGuard allowedRoles={["LOGISTIKACY"]}>
      <Slot />
    </RoleGuard>
  );
}
