import React from "react";
import { Text, View } from "react-native";
import { PurchaseApprovalsPanel } from "@/features/approvals/PurchaseApprovalsPanel";
import { CommercialShell } from "@/features/commercial/CommercialShell";

export default function CommercialPurchaseOrdersRoute() {
  return (
    <CommercialShell activeNav="purchase-orders">
      <View className="gap-4">
        <View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Satyn alyş buýruklary
          </Text>
          <Text className="text-[13px] text-slate-muted mt-1">
            Başlyk tassyklan sargytlar. Ýerine ýetirmäge alyň ýa-da sebäbini
            ýazyp yzyna gaýtaryň.
          </Text>
        </View>
        <PurchaseApprovalsPanel owner="commercial" />
      </View>
    </CommercialShell>
  );
}
