import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  BadgePercent,
  Check,
  ChevronDown,
  Database,
  Eye,
  EyeOff,
  Settings,
  Tag,
  Target,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useCommercialSettingsQuery,
  useTestLogoTigerConnectionMutation,
  useUpdateCommercialSettingsMutation,
} from "@/hooks/useCommercialQueries";
import { useChangePasswordMutation } from "@/hooks/useCrmQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { CommercialSettingsData } from "@/types/commercial";

const PRICE_LIST_OPTIONS = [
  "01 — Baş Mebel Katalogy (TMT)",
  "02 — VIP & Korporatiw Katalog (TMT)",
  "03 — Möwsümleýin Aksiýa Katalogy (TMT)",
];

const MAX_DISCOUNT_OPTIONS = [
  "3% (Senior satyjylar: 5%)",
  "2% (Senior satyjylar: 4%)",
  "5% (Ähli satyjylar üçin)",
];

const VIP_DISCOUNT_OPTIONS = [
  "5% – 10% aralygy (Kommersiýa Dir. tassyklamaly)",
  "5% – 12% aralygy (Başlyk + Kommersiýa Dir.)",
  "3% – 7% aralygy (Diňe şertnamaly VIP)",
];

const PLAN_SPLIT_OPTIONS = [
  "Satyjy Senior: 120 000 TMT • Satyjy: 100 000 TMT",
  "Satyjy Senior: 140 000 TMT • Satyjy: 110 000 TMT",
  "Deň bölüniş: 110 000 TMT (ähli satyjylar)",
];

const BONUS_RULE_OPTIONS = [
  "Meýilnama ≥ 90% ýerine ýetende: +1% bonus",
  "Meýilnama ≥ 85% ýerine ýetende: +0.8% bonus",
  "Meýilnama ≥ 100% ýerine ýetende: +1.5% bonus",
];

function GreenToggle({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      className={`w-11 h-6 rounded-full p-0.5 justify-center ${
        value ? "bg-[#10B981] items-end" : "bg-[#CBD5E1] items-start"
      }`}
    >
      <View className="w-5 h-5 rounded-full bg-white shadow-sm" />
    </Pressable>
  );
}

interface SelectRowProps {
  label: string;
  value: string;
  options: string[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelect: (val: string) => void;
  zIndexClass?: string;
}

function SettingSelectRow({
  label,
  value,
  options,
  isOpen,
  onToggleOpen,
  onSelect,
  zIndexClass = "z-10",
}: SelectRowProps) {
  return (
    <View
      className={`flex-row flex-wrap items-center justify-between gap-3 py-1.5 relative ${zIndexClass}`}
    >
      <Text className="text-[14px] text-slate-700 min-w-[210px] flex-[42]">
        {label}
      </Text>
      <View className="flex-[58] min-w-[240px] relative">
        <Pressable
          onPress={onToggleOpen}
          accessibilityRole="button"
          className="flex-row items-center justify-between border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 bg-white"
        >
          <Text
            className="text-[12.5px] text-slate-ink flex-1 pr-2"
            numberOfLines={1}
          >
            {value}
          </Text>
          <ChevronDown size={14} color="#64748B" />
        </Pressable>

        {isOpen && (
          <View className="absolute left-0 right-0 top-[44px] bg-white border border-[#E2E8F0] rounded-[8px] py-1 shadow-sm z-40">
            {options.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => onSelect(opt)}
                className={`px-3 py-2 flex-row items-center justify-between ${
                  value === opt ? "bg-[#FEF2F2]" : ""
                }`}
              >
                <Text
                  className={`text-[12px] flex-1 pr-2 ${
                    value === opt
                      ? "font-semibold text-[#991B1B]"
                      : "text-slate-700"
                  }`}
                >
                  {opt}
                </Text>
                {value === opt && <Check size={13} color="#991B1B" />}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

export function CommercialSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCommercialSettingsQuery();
  const updateMutation = useUpdateCommercialSettingsMutation();
  const testConnMutation = useTestLogoTigerConnectionMutation();

  const [form, setForm] = useState<CommercialSettingsData | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  // Password form
  const changePasswordMutation = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  useEffect(() => {
    if (data?.settings && !form) {
      setForm(data.settings);
    }
  }, [data?.settings, form]);

  const handleSaveSettings = async () => {
    if (!form) return;
    try {
      const res = await updateMutation.mutateAsync(form);
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword) {
      showToast("Häzirki paroly giriziň", "error");
      return;
    }
    if (newPassword.length < 6) {
      showToast("Täze parol azyndan 6 simwol bolmaly", "error");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      showToast("Parol täzelendi", "success");
    } catch (err) {
      showToast(apiErrorText(err, "Paroly täzeläp bolmady"), "error");
    }
  };

  const handleTestConnection = async () => {
    try {
      const res = await testConnMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger API baglanyşygyny barlamakda näsazlyk", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !form) {
    return (
      <View className="py-12">
        <LoadingState label="Kommersiýa sazlamalary ýüklenýär..." />
      </View>
    );
  }

  const { kpi, account, erpInfo } = data;

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sazlamalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Kommersiýa Sazlamalary (Kommersiýa Dir.)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Satuw meýilnamasy, baha we arzanladyş düzgünleri, satyjylar KPI
            normatiwleri, Logo Tiger integrasiýasy we bildirişler.
          </Text>
        </View>

        <View className="pt-1">
          <Button
            label="Sazlamalary ýatda sakla"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={updateMutation.isPending}
            onPress={handleSaveSettings}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Tag size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Baha syýasaty
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pricePolicyValue}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.pricePolicySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <BadgePercent size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Arzanladyş limiti
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.discountLimitValue}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.discountLimitSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Target size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Satyjylar KPI
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.sellersKpiValue}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.sellersKpiSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Logo Tiger API
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.logoTigerApiValue}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.logoTigerApiSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (62% Left / 38% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (62%) */}
        <Card className={isWide ? "flex-[62] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Kommersiýa we Satuw Sazlamalary
          </Text>

          {/* Section 1 */}
          <Text className="text-[14px] font-bold text-slate-ink mt-5 mb-2">
            1. Satuw we Baha Syýasaty Düzgünleri
          </Text>

          <View className="gap-1.5">
            <SettingSelectRow
              label="Baş baha listi"
              value={form.mainPriceList}
              options={PRICE_LIST_OPTIONS}
              isOpen={openMenu === "priceList"}
              onToggleOpen={() =>
                setOpenMenu(openMenu === "priceList" ? null : "priceList")
              }
              onSelect={(v) => {
                setForm({ ...form, mainPriceList: v });
                setOpenMenu(null);
              }}
              zIndexClass="z-50"
            />
            <SettingSelectRow
              label="Maksimal satyjy arzanladyşy"
              value={form.maxSellerDiscount}
              options={MAX_DISCOUNT_OPTIONS}
              isOpen={openMenu === "maxDisc"}
              onToggleOpen={() =>
                setOpenMenu(openMenu === "maxDisc" ? null : "maxDisc")
              }
              onSelect={(v) => {
                setForm({ ...form, maxSellerDiscount: v });
                setOpenMenu(null);
              }}
              zIndexClass="z-40"
            />
            <SettingSelectRow
              label="VIP / Korporatiw arzanladyş rugsady"
              value={form.vipDiscountRule}
              options={VIP_DISCOUNT_OPTIONS}
              isOpen={openMenu === "vipDisc"}
              onToggleOpen={() =>
                setOpenMenu(openMenu === "vipDisc" ? null : "vipDisc")
              }
              onSelect={(v) => {
                setForm({ ...form, vipDiscountRule: v });
                setOpenMenu(null);
              }}
              zIndexClass="z-30"
            />
          </View>

          {/* Section 2 */}
          <Text className="text-[14px] font-bold text-slate-ink mt-6 mb-2">
            2. Satyjylar KPI we Meýilnama Normatiwleri
          </Text>

          <View className="gap-1.5">
            <SettingSelectRow
              label="Aýlyk meýilnama bölünişi"
              value={form.monthlyPlanSplit}
              options={PLAN_SPLIT_OPTIONS}
              isOpen={openMenu === "planSplit"}
              onToggleOpen={() =>
                setOpenMenu(openMenu === "planSplit" ? null : "planSplit")
              }
              onSelect={(v) => {
                setForm({ ...form, monthlyPlanSplit: v });
                setOpenMenu(null);
              }}
              zIndexClass="z-20"
            />
            <SettingSelectRow
              label="Bonus hasaplaýyş düzgüni"
              value={form.bonusRule}
              options={BONUS_RULE_OPTIONS}
              isOpen={openMenu === "bonusRule"}
              onToggleOpen={() =>
                setOpenMenu(openMenu === "bonusRule" ? null : "bonusRule")
              }
              onSelect={(v) => {
                setForm({ ...form, bonusRule: v });
                setOpenMenu(null);
              }}
              zIndexClass="z-10"
            />
          </View>

          {/* 3 Green ON Toggles */}
          <View className="mt-5 pt-4 border-t border-[#E2E8F0] gap-3.5">
            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-[14px] text-slate-700 flex-1">
                Arzanladyş limiti aşylanda awtomatiki tassyklama soragyny ugrat
              </Text>
              <GreenToggle
                label="Arzanladyş limiti aşylanda awtomatiki tassyklama soragyny ugrat"
                value={form.autoApprovalOnLimitExceed}
                onToggle={() =>
                  setForm({
                    ...form,
                    autoApprovalOnLimitExceed: !form.autoApprovalOnLimitExceed,
                  })
                }
              />
            </View>

            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-[14px] text-slate-700 flex-1">
                Satyjylaryň meýilnamasy 85%-den peselende duýduryş ugrat
              </Text>
              <GreenToggle
                label="Satyjylaryň meýilnamasy 85%-den peselende duýduryş ugrat"
                value={form.alertBelow85Plan}
                onToggle={() =>
                  setForm({
                    ...form,
                    alertBelow85Plan: !form.alertBelow85Plan,
                  })
                }
              />
            </View>

            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-[14px] text-slate-700 flex-1">
                Täze bahalar listini Logo Tiger ERP-a awtomatiki sinkronizirle
              </Text>
              <GreenToggle
                label="Täze bahalar listini Logo Tiger ERP-a awtomatiki sinkronizirle"
                value={form.autoSyncPriceListToErp}
                onToggle={() =>
                  setForm({
                    ...form,
                    autoSyncPriceListToErp: !form.autoSyncPriceListToErp,
                  })
                }
              />
            </View>
          </View>
        </Card>

        {/* Right Column (38% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[38] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Security & Personal Account */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Howpsuzlyk & Şahsy Hasap
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              {account.fullName} ({account.roleTitle})
            </Text>

            <View className="flex-row gap-2.5 mt-4">
              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Häzirki parol
                </Text>
                <View className="flex-row items-center border border-[#E2E8F0] rounded-[8px] px-2.5 h-11 lg:h-9 bg-white">
                  <TextInput
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Paroly görkez ýa-da gizle"
                    onPress={() => setShowCurrentPw((p) => !p)}
                    className="p-1"
                  >
                    {showCurrentPw ? (
                      <Eye size={14} color="#64748B" />
                    ) : (
                      <EyeOff size={14} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Täze parol
                </Text>
                <View className="flex-row items-center border border-[#E2E8F0] rounded-[8px] px-2.5 h-11 lg:h-9 bg-white">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Paroly görkez ýa-da gizle"
                    onPress={() => setShowNewPw((p) => !p)}
                    className="p-1"
                  >
                    {showNewPw ? (
                      <Eye size={14} color="#64748B" />
                    ) : (
                      <EyeOff size={14} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>
            </View>

            <View className="mt-3.5">
              <Button
                label="Paroly täzele"
                loading={changePasswordMutation.isPending}
                onPress={handleUpdatePassword}
                fullWidth
              />
            </View>

            <View className="flex-row items-center justify-between gap-2 mt-4">
              <Text className="text-[12.5px] text-slate-700 flex-1">
                Iki basgançakly barlag (2FA) — WhatsApp
              </Text>
              <GreenToggle
                label="Iki basgançakly barlag (2FA) — WhatsApp"
                value={form.twoFactorWhatsApp}
                onToggle={() =>
                  setForm({
                    ...form,
                    twoFactorWhatsApp: !form.twoFactorWhatsApp,
                  })
                }
              />
            </View>

            <Text className="text-[11.5px] text-slate-muted mt-2">
              {account.lastLoginText}
            </Text>
          </Card>

          {/* Card 2: Logo Tiger ERP Integration Settings */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Logo Tiger ERP Integrasiýa Sazlamalary
            </Text>

            <View className="mt-3.5 gap-2.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  API Server
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  {erpInfo.apiServer}
                </Text>
              </View>
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  Kassa & Sklad
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  {erpInfo.cashWarehouse}
                </Text>
              </View>
            </View>

            <View className="mt-4 gap-3">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Täze fakturalary we sargytlary 15 min-dan sinkronizirle
                </Text>
                <GreenToggle
                  label="Täze fakturalary we sargytlary 15 min-dan sinkronizirle"
                  value={form.erpSyncEvery15Min}
                  onToggle={() =>
                    setForm({
                      ...form,
                      erpSyncEvery15Min: !form.erpSyncEvery15Min,
                    })
                  }
                />
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Bahalar listini awtomatiki täzele
                </Text>
                <GreenToggle
                  label="Bahalar listini awtomatiki täzele"
                  value={form.erpAutoUpdatePriceList}
                  onToggle={() =>
                    setForm({
                      ...form,
                      erpAutoUpdatePriceList: !form.erpAutoUpdatePriceList,
                    })
                  }
                />
              </View>
            </View>

            <View className="mt-4">
              <Button
                label="Logo Tiger baglanyşygyny barla"
                variant="secondary"
                icon={<Settings size={15} color="#1E293B" />}
                loading={testConnMutation.isPending}
                onPress={handleTestConnection}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
