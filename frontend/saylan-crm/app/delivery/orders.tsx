import React from "react";
import { dayLabel } from "@/lib/dates";
import { DeliveryOrdersView } from "@/features/delivery/DeliveryOrdersView";
import { DeliveryShell } from "@/features/delivery/DeliveryShell";
import { useDeliveryOrdersQuery } from "@/hooks/useCrmQueries";

export default function DeliveryOrdersRoute() {
  const { data: orders } = useDeliveryOrdersQuery();
  const list = orders ?? [];
  const total = list.length || 5;
  const completed = list.length
    ? list.filter((o) => o.status === "Gurnaldy").length
    : 3;
  const inTransit = list.length
    ? list.filter((o) => o.status === "Ýolda").length
    : 1;
  const pending = list.length
    ? list.filter((o) => o.status === "Ammarda" || o.status === "Ýüklenen")
        .length
    : 1;

  return (
    <DeliveryShell
      activeNav="orders"
      activeNavStyle="solid"
      panelTitle="Şu günki sargytlar"
      panelSubtitle={`${dayLabel()} • Jemi: ${total} sargyt (${completed} tamamlandy, ${inTransit} ýolda, ${pending} garaşýar)`}
    >
      <DeliveryOrdersView />
    </DeliveryShell>
  );
}
