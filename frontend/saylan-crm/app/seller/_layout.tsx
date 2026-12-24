import React from "react";
import { Slot } from "expo-router";
import { RoleGuard } from "@/components/auth/RoleGuard";

export default function SellerLayout() {
  return (
    <RoleGuard allowedRoles={["SATYJY"]}>
      <Slot />
    </RoleGuard>
  );
}
