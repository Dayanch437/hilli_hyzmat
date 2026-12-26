import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  BossPurchasePaymentItem,
  useBossPurchasePaymentDecisionMutation,
  useBossPurchasePaymentsQuery,
} from "@/hooks/useBossQueries";
import { apiErrorText } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

function PaymentCard({ item }: { item: BossPurchasePaymentItem }) {
  const showToast = useUiStore((s) => s.showToast);
  const decide = useBossPurchasePaymentDecisionMutation();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState("");

  const handleDecision = async (action: "approve" | "reject") => {
    if (action === "reject" && !note.trim()) {
      showToast("Ret etmegiň sebäbini ýazyň", "warning");
      return;
    }
    try {
      const res = await decide.mutateAsync({
        id: item.id,
        action,
        note: note.trim(),
      });
      showToast(res.message || "Tassyklandy", "success");
      setRejectOpen(false);
      setNote("");
    } catch (err) {
      showToast(apiErrorText(err, "Ýalňyşlyk ýüze çykdy"), "error");
    }
  };

  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="flex-1 min-w-[200px]">
          <Text className="text-[15px] font-bold text-slate-ink">
            {item.invoiceNo || item.id} — {item.supplierName || "Üpjünçi"}
          </Text>
          <Text className="text-[12.5px] text-slate-muted mt-0.5">
            {item.orderCode ? `Sargyt: ${item.orderCode} • ` : ""}
            {item.material || ""} {item.method ? `• ${item.method}` : ""}
          </Text>
        </View>
        <Badge label="Başlyk tassyklamasy" variant="warning" />
      </View>

      <Text className="text-[16px] font-bold text-brand">
        {formatTmt(item.payableTmt ?? item.amountTmt ?? 0)}
      </Text>

      {item.note ? (
        <Text className="text-[12.5px] text-slate-600">{item.note}</Text>
      ) : null}

      {rejectOpen ? (
        <View className="gap-2 p-3 rounded-xl bg-red-50/60 border border-red-200">
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ret etmegiň sebäbi..."
            placeholderTextColor="#64748B"
            className="border border-slate-border rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
          />
          <View className="flex-row justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              size="sm"
              onPress={() => setRejectOpen(false)}
            />
            <Button
              label="Ret et"
              variant="danger"
              size="sm"
              loading={decide.isPending}
              onPress={() => handleDecision("reject")}
            />
          </View>
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-2">
          <Button
            label="Tassykla (Buhgaltere)"
            size="sm"
            loading={decide.isPending}
            onPress={() => handleDecision("approve")}
          />
          <Button
            label="Ret et"
            variant="secondary"
            size="sm"
            onPress={() => setRejectOpen(true)}
          />
        </View>
      )}
    </Card>
  );
}

export function BossPurchasePaymentsPanel() {
  const { data, isLoading, refetch } = useBossPurchasePaymentsQuery();
  if (isLoading) return <LoadingState label="Hasap-fakturalar ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;
  const list = data.payments ?? [];
  if (list.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Garaşýan hasap-faktura ýok"
          description="Sargytdan geçýän üpjünçi fakturalary şu ýerde görner."
        />
      </Card>
    );
  }
  return (
    <View className="gap-3">
      {list.map((item) => (
        <PaymentCard key={item.id} item={item} />
      ))}
    </View>
  );
}
