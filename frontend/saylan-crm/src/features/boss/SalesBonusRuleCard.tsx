import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Plus, Trash2 } from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useSaveBossBonusRuleMutation } from "@/hooks/useBossQueries";
import { salesBonus, SalesBonusTier } from "@/lib/bonus";
import { apiErrorText } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { BossBonusRow } from "@/types/boss";

interface SalesBonusRuleCardProps {
  tiers: SalesBonusTier[];
  /** Rows of the current month, for the preview. */
  rows: BossBonusRow[];
}

interface DraftTier {
  plan: string;
  rate: string;
}

const INPUT =
  "w-[64px] border border-slate-border rounded-[8px] px-2 h-11 lg:h-9 text-[14px] text-slate-ink text-right bg-white outline-none";

const toNumber = (text: string) =>
  text.trim() === "" ? NaN : Number(text.trim().replace(",", "."));

function readDraft(draft: DraftTier[]): { tiers: SalesBonusTier[]; error?: string } {
  const tiers = draft.map((d) => ({
    minPlanPercent: toNumber(d.plan),
    ratePercent: toNumber(d.rate),
  }));
  if (tiers.some((t) => !(t.minPlanPercent >= 0))) {
    return { tiers, error: "Meýilnamanyň göterimini san bilen ýazyň" };
  }
  if (tiers.some((t) => !(t.ratePercent > 0 && t.ratePercent <= 100))) {
    return { tiers, error: "Bonus 0-dan uly we 100%-den köp bolmaly däl" };
  }
  if (new Set(tiers.map((t) => t.minPlanPercent)).size !== tiers.length) {
    return { tiers, error: "Bir meýilnama göterimi iki gezek ýazylypdyr" };
  }
  return { tiers: tiers.sort((a, b) => b.minPlanPercent - a.minPlanPercent) };
}

export function SalesBonusRuleCard({ tiers, rows }: SalesBonusRuleCardProps) {
  const showToast = useUiStore((s) => s.showToast);
  const saveMutation = useSaveBossBonusRuleMutation();
  const [draft, setDraft] = useState<DraftTier[]>(() =>
    tiers.map((t) => ({ plan: String(t.minPlanPercent), rate: String(t.ratePercent) }))
  );

  const read = readDraft(draft);
  const changed = JSON.stringify(read.tiers) !== JSON.stringify(tiers);
  const sellers = rows.filter((r) => r.salesTmt !== undefined && r.planPercent !== undefined);
  const total = sellers.reduce(
    (sum, r) =>
      sum +
      (r.status === "Tassyklanan"
        ? r.bonusTmt
        : salesBonus(r.salesTmt ?? 0, r.planPercent ?? 0, read.tiers) + (r.extraTmt ?? 0)),
    0
  );

  const edit = (index: number, patch: Partial<DraftTier>) =>
    setDraft((prev) => prev.map((d, i) => (i === index ? { ...d, ...patch } : d)));

  const handleSave = async () => {
    try {
      const res = await saveMutation.mutateAsync(read.tiers);
      showToast(res.message, "success");
    } catch (err) {
      showToast(apiErrorText(err, "Bonus düzgünini saklap bolmady"), "error");
    }
  };

  return (
    <Card className="gap-3">
      <View>
        <Text className="text-[16px] font-semibold text-slate-ink">Satuw bonusynyň düzgüni</Text>
        <Text className="text-[13px] text-slate-muted mt-0.5">
          Satyjy ýeten iň ýokary derejesi boýunça aýlyk satuwyndan göterim alýar. Tassyklanan
          bonuslar üýtgemeýär.
        </Text>
      </View>

      {draft.length === 0 && (
        <Text className="text-[14px] text-slate-600">
          Dereje goýulmady, satuw bonusy hasaplanmaýar.
        </Text>
      )}
      {draft.map((d, i) => (
        <View key={i} className="flex-row flex-wrap items-center gap-2">
          <Text className="text-[14px] text-slate-700">Meýilnama</Text>
          <TextInput
            value={d.plan}
            onChangeText={(plan) => edit(i, { plan })}
            keyboardType="numeric"
            accessibilityLabel={`${i + 1}-nji dereje: meýilnama göterimi`}
            className={INPUT}
          />
          <Text className="text-[14px] text-slate-700">% we ýokary: satuwdan</Text>
          <TextInput
            value={d.rate}
            onChangeText={(rate) => edit(i, { rate })}
            keyboardType="numeric"
            accessibilityLabel={`${i + 1}-nji dereje: bonus göterimi`}
            className={INPUT}
          />
          <Text className="text-[14px] text-slate-700">%</Text>
          <Pressable
            onPress={() => setDraft((prev) => prev.filter((_, j) => j !== i))}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1}-nji derejäni aýyr`}
            className="w-11 h-11 lg:w-9 lg:h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
          >
            <Trash2 size={15} color="#475569" />
          </Pressable>
        </View>
      ))}

      {read.error ? (
        <Text className="text-[13px] text-[#B91C1C]">{read.error}</Text>
      ) : sellers.length > 0 ? (
        <Text className="text-[13px] text-slate-600">
          Şu düzgün bilen şu aý satyjylara jemi: {formatTmt(total)}
        </Text>
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        <Button
          label="Dereje goş"
          variant="secondary"
          icon={<Plus size={15} color="#1E293B" />}
          onPress={() => setDraft((prev) => [...prev, { plan: "", rate: "" }])}
        />
        <Button
          label="Düzgüni sakla"
          disabled={!changed || Boolean(read.error)}
          loading={saveMutation.isPending}
          onPress={handleSave}
        />
      </View>
    </Card>
  );
}
