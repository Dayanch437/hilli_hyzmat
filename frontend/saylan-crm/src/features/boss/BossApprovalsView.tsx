import React, { useState } from "react";
import { Text, View } from "react-native";
import { StatusTabs } from "@/components/ui/StatusTabs";
import { BossPurchasePaymentsPanel } from "@/features/approvals/BossPurchasePaymentsPanel";
import { PurchaseApprovalsPanel } from "@/features/approvals/PurchaseApprovalsPanel";
import { ValuationApprovalsPanel } from "@/features/approvals/ValuationApprovalsPanel";
import { ReclamationsPanel } from "@/features/reclamations/ReclamationsPanel";
import {
  useBossPurchasePaymentsQuery,
  useBossValuationsQuery,
  usePurchaseApprovalsQuery,
} from "@/hooks/useBossQueries";
import { useReclamationsQuery } from "@/hooks/useReclamationQueries";

export function BossApprovalsView() {
  const [section, setSection] = useState("orders");
  const { data: orders } = usePurchaseApprovalsQuery("boss");
  const { data: valuations } = useBossValuationsQuery();
  const { data: payments } = useBossPurchasePaymentsQuery();
  const { data: reclamations } = useReclamationsQuery();
  const openReclamationsCount = (reclamations?.items ?? []).filter(
    (r) => r.status !== "resolved"
  ).length;

  return (
    <View className="gap-4">
      <View>
        <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
          Tassyklamalar
        </Text>
        <Text className="text-[14px] text-slate-muted mt-1">
          Tassyklan sargydyňyz Kommersiýa direktoryna buýruk bolup geçýär.
        </Text>
      </View>
      <StatusTabs
        activeKey={section}
        onChange={setSection}
        tabs={[
          {
            key: "orders",
            label: "Satyn alyş",
            count: orders?.pendingCount,
          },
          {
            key: "payments",
            label: "Fakturalar",
            count: payments?.payments?.length,
          },
          {
            key: "valuations",
            label: "Import bahalary",
            count: valuations?.pendingCount,
          },
          {
            key: "reclamations",
            label: "Reklamasiýalar",
            count: openReclamationsCount,
          },
        ]}
      />
      {section === "orders" ? (
        <PurchaseApprovalsPanel owner="boss" />
      ) : section === "payments" ? (
        <BossPurchasePaymentsPanel />
      ) : section === "valuations" ? (
        <ValuationApprovalsPanel />
      ) : (
        <ReclamationsPanel />
      )}
    </View>
  );
}
