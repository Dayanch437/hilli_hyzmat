import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import {
  ApprovalOwner,
  usePurchaseApprovalsQuery,
  usePurchaseDecisionMutation,
} from "@/hooks/useBossQueries";
import { apiErrorText } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  ApprovalStage,
  PurchaseApprovalItem,
  PurchaseDecision,
} from "@/types/boss";
import { StatusVariant } from "@/types/crm";

export const APPROVAL_STAGES: Record<
  ApprovalStage,
  { label: string; variant: StatusVariant }
> = {
  boss_pending: { label: "Başlygyň jogabyna garaşýar", variant: "warning" },
  boss_rejected: { label: "Başlyk ret etdi", variant: "danger" },
  commercial_pending: { label: "Kommersiýa direktorynda", variant: "info" },
  commercial_returned: { label: "Direktor yzyna gaýtardy", variant: "danger" },
  accepted: { label: "Ýerine ýetirmäge kabul edildi", variant: "success" },
};

const OWNERS = {
  boss: {
    stage: "boss_pending" as ApprovalStage,
    yes: "approve" as PurchaseDecision,
    yesLabel: "Tassykla",
    no: "reject" as PurchaseDecision,
    noLabel: "Ret et",
    empty: "Tassyklamaňyza garaşýan satyn alyş sargydy ýok.",
  },
  commercial: {
    stage: "commercial_pending" as ApprovalStage,
    yes: "accept" as PurchaseDecision,
    yesLabel: "Ýerine ýetirmäge al",
    no: "return" as PurchaseDecision,
    noLabel: "Yzyna gaýtar",
    empty: "Başlyk tassyklan täze buýruk ýok.",
  },
};

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[140px] flex-1">
      <Text className="text-[11.5px] text-slate-muted">{label}</Text>
      <Text className="text-[14px] font-medium text-slate-ink mt-0.5">
        {value || "-"}
      </Text>
    </View>
  );
}

export function PurchaseApprovalsPanel({ owner }: { owner: ApprovalOwner }) {
  const cfg = OWNERS[owner];
  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = usePurchaseApprovalsQuery(owner);
  const decision = usePurchaseDecisionMutation(owner);

  const [tab, setTab] = useState("pending");
  const [rejecting, setRejecting] = useState<PurchaseApprovalItem | null>(null);
  const [reason, setReason] = useState("");

  if (isLoading) return <LoadingState label="Sargytlar ýüklenýär..." />;
  if (!data) return <ErrorState onRetry={() => refetch()} />;

  const pending = data.items.filter((i) => i.stage === cfg.stage);
  const decided = data.items.filter((i) => i.stage !== cfg.stage);
  const visible = tab === "pending" ? pending : decided;

  const send = async (
    item: PurchaseApprovalItem,
    kind: PurchaseDecision,
    why?: string
  ) => {
    try {
      const res = await decision.mutateAsync({
        id: item.id,
        decision: kind,
        reason: why,
      });
      setRejecting(null);
      setReason("");
      showToast(res.message, res.success ? "success" : "error");
    } catch (err) {
      showToast(apiErrorText(err, "Karar ýazdyrylmady"), "error");
    }
  };

  return (
    <View className="gap-4">
      <StatusTabs
        activeKey={tab}
        onChange={setTab}
        tabs={[
          { key: "pending", label: "Garaşýan", count: pending.length },
          { key: "decided", label: "Karar berlen", count: decided.length },
        ]}
      />

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            title="Sargyt ýok"
            description={
              tab === "pending" ? cfg.empty : "Heniz karar berlen sargyt ýok."
            }
          />
        </Card>
      ) : (
        visible.map((item) => {
          const stage = APPROVAL_STAGES[item.stage];
          const busy =
            decision.isPending && decision.variables?.id === item.id;
          return (
            <Card key={item.id} className="gap-3.5">
              <View className="flex-row flex-wrap items-start justify-between gap-2">
                <View className="flex-1 min-w-[200px]">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {item.materialName}
                  </Text>
                  <Text className="text-[12.5px] text-slate-muted mt-0.5">
                    {item.poCode}, {item.orderDate}
                  </Text>
                </View>
                <View className="items-end gap-1.5">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {formatTmt(item.totalPriceTmt)}
                  </Text>
                  <Badge label={stage.label} variant={stage.variant} />
                </View>
              </View>

              <View className="flex-row flex-wrap gap-3">
                <Fact label="Mukdary" value={item.quantityText} />
                <Fact label="Üpjünçi" value={item.supplierName} />
                <Fact label="Töleg" value={item.paymentMethodLabel} />
                <Fact label="Talap eden" value={item.requestedBy} />
                <Fact label="Gelmeli" value={item.expectedDeliveryText} />
              </View>

              {item.quotes.length > 0 ? (
                <View className="rounded-[10px] border border-slate-border overflow-hidden">
                  {item.quotes.map((q, idx) => (
                    <View
                      key={q.id}
                      className={`flex-row items-center justify-between gap-2 px-3 py-2.5 ${
                        idx > 0 ? "border-t border-slate-100" : ""
                      } ${q.isRecommended ? "bg-[#ECFDF5]" : "bg-white"}`}
                    >
                      <Text className="flex-1 text-[12.5px] text-slate-ink">
                        {q.supplierName}
                        {q.isRecommended ? " (saýlanan)" : ""}
                      </Text>
                      <Text className="text-[12px] text-slate-600">
                        {q.deliveryDays}
                      </Text>
                      <Text className="w-[96px] text-right text-[12.5px] font-semibold text-slate-ink">
                        {formatTmt(q.totalPriceTmt)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text className="text-[12.5px] text-[#B45309]">
                  Baha teklipleri goşulmandyr.
                </Text>
              )}

              {item.note ? (
                <Text className="text-[12.5px] text-[#B91C1C]">
                  Sebäbi: {item.note}
                </Text>
              ) : null}
              {item.changedLabel ? (
                <Text className="text-[11.5px] text-slate-muted">
                  Soňky üýtgeşme: {item.changedLabel}
                </Text>
              ) : null}

              {item.stage === cfg.stage ? (
                <View className="flex-row flex-wrap gap-2.5">
                  <Button requires="commercial.purchase-orders:approve"
                    label={cfg.yesLabel}
                    loading={busy}
                    disabled={decision.isPending}
                    onPress={() => send(item, cfg.yes)}
                  />
                  <Button requires="commercial.purchase-orders:approve"
                    label={cfg.noLabel}
                    variant="secondary"
                    disabled={decision.isPending}
                    onPress={() => setRejecting(item)}
                  />
                </View>
              ) : null}
            </Card>
          );
        })
      )}

      <ModalSheet
        visible={Boolean(rejecting)}
        title={`${cfg.noLabel}: ${rejecting?.poCode ?? ""}`}
        subtitle="Sebäbini üpjünçilik bölümi görer"
        onClose={() => {
          setRejecting(null);
          setReason("");
        }}
      >
        <View className="gap-3.5">
          <TextInput
            value={reason}
            onChangeText={setReason}
            multiline
            placeholder="Mysal: baha ýokary, başga üpjünçiden teklip alyň"
            placeholderTextColor="#64748B"
            accessibilityLabel="Sebäbi"
            className="border border-slate-border rounded-[10px] px-3 py-2.5 min-h-[88px] text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button requires="commercial.purchase-orders:approve"
            label={cfg.noLabel}
            disabled={reason.trim().length < 3}
            loading={decision.isPending}
            onPress={() => rejecting && send(rejecting, cfg.no, reason.trim())}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
