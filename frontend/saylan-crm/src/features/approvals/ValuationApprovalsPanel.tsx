import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useApproveValuationMutation,
  useBossValuationsQuery,
  useReturnValuationMutation,
} from "@/hooks/useBossQueries";
import { apiErrorText, parseAmount } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { BossValuationRecord } from "@/types/boss";

function BatchCard({ record }: { record: BossValuationRecord }) {
  const { batch, items } = record;
  const showToast = useUiStore((s) => s.showToast);
  const approve = useApproveValuationMutation();
  const returnValuation = useReturnValuationMutation();
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnNote, setReturnNote] = useState("");
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      items.map((i) => [i.sku, i.bossPriceTmt ? String(i.bossPriceTmt) : ""])
    )
  );
  const isDone = items.every((i) => i.statusKey === "approved");

  const submit = async () => {
    const parsed = items.map((i) => ({
      sku: i.sku,
      bossPriceTmt: parseAmount(prices[i.sku] ?? ""),
    }));
    if (parsed.some((p) => p.bossPriceTmt === null)) {
      showToast("Ähli harydyň satuw bahasyny giriziň", "error");
      return;
    }
    try {
      const res = await approve.mutateAsync({
        batchId: batch.id,
        items: parsed as { sku: string; bossPriceTmt: number }[],
      });
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Bahalar ýazdyrylmady"), "error");
    }
  };

  const handleReturn = async () => {
    if (!returnNote.trim()) {
      showToast("Yzyna gaýtarmagyň sebäbini ýazyň", "warning");
      return;
    }
    try {
      const res = await returnValuation.mutateAsync({
        batchId: batch.id,
        note: returnNote.trim(),
      });
      showToast(res.message || "Logistikä yzyna gaýtaryldy", "success");
      setReturnOpen(false);
      setReturnNote("");
    } catch (err) {
      showToast(apiErrorText(err, "Yzyna gaýtarylyp bilinmedi"), "error");
    }
  };

  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="flex-1 min-w-[200px]">
          <Text className="text-[16px] font-bold text-slate-ink">
            {batch.supplierName} {batch.invoiceNo}
          </Text>
          <Text className="text-[12.5px] text-slate-muted mt-0.5">
            Öz bahasy {formatTmt(batch.landedTotalTmt)}, kurs{" "}
            {batch.exchangeRateTmt} TMT
          </Text>
        </View>
        <Badge
          label={isDone ? "Tassyklanan" : "Baha garaşýar"}
          variant={isDone ? "success" : "warning"}
        />
      </View>

      {batch.bossNoteDefault ? (
        <Text className="text-[12.5px] text-slate-600">
          {batch.bossNoteDefault}
        </Text>
      ) : null}

      {items.map((item) => {
        const price = parseAmount(prices[item.sku] ?? "");
        const margin =
          price === null
            ? null
            : Math.round(((price - item.landedUnitTmt) / price) * 100);
        return (
          <View
            key={item.sku}
            className="flex-row flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3"
          >
            <View className="flex-1 min-w-[170px]">
              <Text className="text-[14px] font-semibold text-slate-ink">
                {item.name}
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                {item.sku}, {item.qty} sany, öz bahasy{" "}
                {formatTmt(item.landedUnitTmt)}
              </Text>
            </View>
            <TextInput
              value={prices[item.sku] ?? ""}
              onChangeText={(v) => setPrices((p) => ({ ...p, [item.sku]: v }))}
              editable={!isDone}
              keyboardType="numeric"
              placeholder="Satuw bahasy"
              placeholderTextColor="#64748B"
              accessibilityLabel={`${item.name} satuw bahasy`}
              className="w-[130px] border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
            />
            <Text
              className={`w-[92px] text-[12px] font-semibold ${
                margin !== null && margin < 0
                  ? "text-[#B91C1C]"
                  : "text-slate-600"
              }`}
            >
              {margin === null
                ? ""
                : margin < 0
                ? "Öz bahasyndan pes"
                : `Marža ${margin}%`}
            </Text>
          </View>
        );
      })}

      {isDone ? null : (
        <View className="gap-2.5">
          {returnOpen ? (
            <View className="gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200">
              <TextInput
                value={returnNote}
                onChangeText={setReturnNote}
                placeholder="Logistikä bellik (meselem: gümrük çykdajylaryny barlaň)..."
                placeholderTextColor="#64748B"
                className="border border-slate-border rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
              />
              <View className="flex-row gap-2 justify-end">
                <Button
                  label="Ýatyr"
                  variant="secondary"
                  size="sm"
                  onPress={() => setReturnOpen(false)}
                />
                <Button
                  label="Logistikä yzyna iber"
                  variant="danger"
                  size="sm"
                  loading={returnValuation.isPending}
                  onPress={handleReturn}
                />
              </View>
            </View>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <View className="flex-1 min-w-[160px]">
              <Button
                label="Bahalary tassykla"
                loading={approve.isPending}
                onPress={submit}
                fullWidth
              />
            </View>
            {!returnOpen ? (
              <Button
                label="Yzyna gaýtar"
                variant="secondary"
                onPress={() => setReturnOpen(true)}
              />
            ) : null}
          </View>
        </View>
      )}
    </Card>
  );
}

export function ValuationApprovalsPanel() {
  const { data, isLoading, refetch } = useBossValuationsQuery();
  if (isLoading) return <LoadingState label="Import bahalary ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;
  if (data.batches.length === 0) {
    return (
      <Card>
        <EmptyState
          title="Garaşýan ýük ýok"
          description="Logistika öz bahasyny ugradanda şu ýerde görner."
        />
      </Card>
    );
  }
  return (
    <View className="gap-4">
      {data.batches.map((r) => (
        <BatchCard key={r.batch.id} record={r} />
      ))}
    </View>
  );
}
