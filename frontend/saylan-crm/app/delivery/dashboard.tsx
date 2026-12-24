import React from "react";
import { DeliveryDashboardView } from "@/features/delivery/DeliveryDashboardView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";

export default function DeliveryDashboardRoute() {
  return (
    <DeliveryShell activeNav="dashboard" activeNavStyle="soft">
      <DeliveryDashboardView />
    </DeliveryShell>
  );
}
