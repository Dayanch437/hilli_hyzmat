import React, { useState } from "react";
import { Text, View } from "react-native";
import { StatusTabs } from "@/components/ui/StatusTabs";
import { PurchaseApprovalsPanel } from "@/features/approvals/PurchaseApprovalsPanel";
import { ValuationApprovalsPanel } from "@/features/approvals/ValuationApprovalsPanel";
import {
  useBossValuationsQuery,
  usePurchaseApprovalsQuery,
} from "@/hooks/useBossQueries";

export function BossApprovalsView() {
  const [section, setSection] = useState("orders");
  const { data: orders } = usePurchaseApprovalsQuery("boss");
  const { data: valuations } = useBossValuationsQuery();

  return (
    <View className="gap-4">
      <View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Tassyklamalar
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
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
            key: "valuations",
            label: "Import bahalary",
            count: valuations?.pendingCount,
          },
        ]}
      />
      {section === "orders" ? (
        <PurchaseApprovalsPanel owner="boss" />
      ) : (
        <ValuationApprovalsPanel />
      )}
    </View>
  );
}
