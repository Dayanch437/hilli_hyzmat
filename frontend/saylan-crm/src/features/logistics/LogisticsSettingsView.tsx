import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Check,
  ChevronDown,
  Database,
  DollarSign,
  Eye,
  EyeOff,
  Scale,
  Settings,
  UserPlus,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useLogisticsSettingsQuery,
  useTestLogisticsIntegrationsMutation,
  useUpdateLogisticsSettingsMutation,
} from "@/hooks/useLogisticsQueries";
import { useChangePasswordMutation } from "@/hooks/useCrmQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { LogisticsSettingsData } from "@/types/logistics";

const CURRENCY_OPTIONS: { label: string; rate: number }[] = [
  { label: "USD ($) — 19.50 TMT (Hasaplaýyş kursy)", rate: 19.5 },
  { label: "USD ($) — 19.80 TMT (Täjirçilik kursy)", rate: 19.8 },
  { label: "USD ($) — 20.00 TMT (Ätiýaç kursy)", rate: 20.0 },
  { label: "EUR (€) — 21.20 TMT (Ýewro kursy)", rate: 21.2 },
];

const ALLOCATION_OPTIONS = [
  "Invoice bahasyna proporsional (%)",
  "Göwrüme görä paýlamak (m³)",
  "Agrama görä paýlamak (kg)",
];

const ALERT_OPTIONS = [
  "Islendik tapawutda (±1 sany) akt döret",
  "±2 sany ýa-da >$500 tapawutda akt döret",
  "Diňe el bilen tassyklananda akt döret",
];

const TEMPLATE_OPTIONS = [
  "Standart zawod şablony (Türkiýe / Hytaý)",
  "Türkiýe TIR eksport şablony",
  "Hytaý Foshan konteýner şablony",
];

const APPROVER_OPTIONS = [
  "Döwran S. (Başlyk / Eýesi) — Esasy",
];

function GreenSwitch({
  value,
  onToggle,
  accessibilityLabel,
}: {
  value: boolean;
  onToggle: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      className={`w-11 h-6 rounded-full p-0.5 justify-center ${
        value ? "bg-[#10B981] items-end" : "bg-[#CBD5E1] items-start"
      }`}
    >
      <View className="w-5 h-5 rounded-full bg-white shadow-sm" />
    </Pressable>
  );
}

function SettingsDropdownRow({
  label,
  value,
  options,
  isOpen,
  onToggleOpen,
  onSelect,
}: {
  label: string;
  value: string;
  options: string[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelect: (val: string) => void;
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text className="text-[14px] text-slate-600 min-w-[200px] flex-1">
        {label}
      </Text>
      <View className="flex-[1.35] min-w-[240px]">
        <Pressable
          onPress={onToggleOpen}
          accessibilityRole="button"
          className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center justify-between"
        >
          <Text
            className="text-[12.5px] font-medium text-slate-ink flex-1 pr-2"
            numberOfLines={1}
          >
            {value}
          </Text>
          <ChevronDown size={15} color="#64748B" />
        </Pressable>

        {isOpen ? (
          <View className="mt-1 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
            {options.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => onSelect(opt)}
                className={`px-3.5 py-2 ${
                  opt === value ? "bg-[#FEF2F2]" : ""
                }`}
              >
                <Text
                  className={`text-[12.5px] ${
                    opt === value
                      ? "font-semibold text-[#991B1B]"
                      : "text-slate-700"
                  }`}
                >
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function LogisticsSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useLogisticsSettingsQuery();
  const updateSettingsMutation = useUpdateLogisticsSettingsMutation();
  const testIntegrationMutation = useTestLogisticsIntegrationsMutation();

  const [form, setForm] = useState<LogisticsSettingsData | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Password form
  const changePasswordMutation = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);

  useEffect(() => {
    if (data?.settings && !form) {
      setForm({ ...data.settings });
    }
  }, [data?.settings, form]);

  const handleSaveSettings = async () => {
    if (!form) return;
    try {
      const res = await updateSettingsMutation.mutateAsync(form);
      setForm({ ...res.settings });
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

  const handleTestIntegrations = async () => {
    try {
      const res = await testIntegrationMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Integrasiýa barlagynda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !form) {
    return (
      <View className="py-12">
        <LoadingState label="Logistika sazlamalary ýüklenýär..." />
      </View>
    );
  }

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
            Logistika we Import Sazlamalary (Logistikaçy)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Walýuta kursy, çykdajy paýlanyş düzgünleri, Invoice/Excel okamak,
            Başlyga bahalandyrma we bildiriş sazlamalary.
          </Text>
        </View>

        <View className="pt-1">
          <Button
            label="Sazlamalary ýatda sakla"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={updateSettingsMutation.isPending}
            onPress={handleSaveSettings}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <DollarSign size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Walýuta kursy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            1 USD = {form.exchangeRateTmt.toFixed(2)} TMT
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            Öz bahasy hasaby üçin aktiw
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Scale size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Gümrük & Ýol paýlanyşy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            Baha / Göwrüm (m³)
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            Awtomatiki goşmaça çykdajy
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserPlus size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Bahalandyrma ugratma
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            Döwran S. (Başlyk)
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            Swerkadan soň göni ugradylýar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Logo Tiger & Sklad
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            Baglanyşyk aktiw
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            01 — Baş Mebel Sklady
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 62% / Right 38%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Main Logistics & Import Settings */}
        <Card className={isWide ? "flex-[62] rounded-[12px] gap-4" : "rounded-[12px] gap-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Logistika we Import Sazlamalary
          </Text>

          {/* Section 1 */}
          <View className="gap-3.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              1. Walýuta, Çykdajy we Swerka Düzgünleri
            </Text>

            <SettingsDropdownRow
              label="Esasy import walýutasy"
              value={form.currencyOption}
              options={CURRENCY_OPTIONS.map((c) => c.label)}
              isOpen={openDropdown === "currency"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "currency" ? null : "currency")
              }
              onSelect={(val) => {
                const found = CURRENCY_OPTIONS.find((c) => c.label === val);
                setForm({
                  ...form,
                  currencyOption: val,
                  exchangeRateTmt: found?.rate ?? form.exchangeRateTmt,
                });
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Ýol & Gümrük çykdajysyny paýlamak"
              value={form.costAllocationRule}
              options={ALLOCATION_OPTIONS}
              isOpen={openDropdown === "allocation"}
              onToggleOpen={() =>
                setOpenDropdown(
                  openDropdown === "allocation" ? null : "allocation"
                )
              }
              onSelect={(val) => {
                setForm({ ...form, costAllocationRule: val });
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Swerka tapawut duýduryşy"
              value={form.discrepancyAlertRule}
              options={ALERT_OPTIONS}
              isOpen={openDropdown === "alert"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "alert" ? null : "alert")
              }
              onSelect={(val) => {
                setForm({ ...form, discrepancyAlertRule: val });
                setOpenDropdown(null);
              }}
            />
          </View>

          <View className="h-[1px] bg-[#E2E8F0]" />

          {/* Section 2 */}
          <View className="gap-3.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              2. Invoice / Packing List we Awtomatlaşdyrma
            </Text>

            <SettingsDropdownRow
              label="Excel / PDF şablon formady"
              value={form.templateFormat}
              options={TEMPLATE_OPTIONS}
              isOpen={openDropdown === "template"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "template" ? null : "template")
              }
              onSelect={(val) => {
                setForm({ ...form, templateFormat: val });
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Bahalandyrma jogapkäri"
              value={form.valuationApprover}
              options={APPROVER_OPTIONS}
              isOpen={openDropdown === "approver"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "approver" ? null : "approver")
              }
              onSelect={(val) => {
                setForm({ ...form, valuationApprover: val });
                setOpenDropdown(null);
              }}
            />

            {/* 3 Green ON Toggles */}
            <View className="gap-3 pt-1">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[14px] text-slate-700 flex-1">
                  Swerkada tapawut tapylanda awtomatiki PDF arza taýýarla
                </Text>
                <GreenSwitch
                  value={form.autoShortagePdf}
                  onToggle={() =>
                    setForm({ ...form, autoShortagePdf: !form.autoShortagePdf })
                  }
                  accessibilityLabel="Awtomatiki PDF arza"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[14px] text-slate-700 flex-1">
                  Swerka 100% deň bolanda Başlyga (Döwran S.) habar ugrat
                </Text>
                <GreenSwitch
                  value={form.autoNotifyBossOnMatch}
                  onToggle={() =>
                    setForm({
                      ...form,
                      autoNotifyBossOnMatch: !form.autoNotifyBossOnMatch,
                    })
                  }
                  accessibilityLabel="Başlyga habar ugrat"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[14px] text-slate-700 flex-1">
                  Başlyk bahalandyrandan soň Skladça we Logo Tiger-e geçir
                </Text>
                <GreenSwitch
                  value={form.autoPushToWarehouseAndTiger}
                  onToggle={() =>
                    setForm({
                      ...form,
                      autoPushToWarehouseAndTiger:
                        !form.autoPushToWarehouseAndTiger,
                    })
                  }
                  accessibilityLabel="Skladça we Logo Tiger-e geçir"
                />
              </View>
            </View>
          </View>
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={`crm-stack ${isWide ? "flex-[38] gap-4" : "gap-4"}`}>
          {/* Card 1: Security & Personal Account */}
          <Card className="rounded-[12px] gap-4">
            <View className="gap-0.5">
              <Text className="text-[16px] font-bold text-slate-ink">
                Howpsuzlyk & Şahsy Hasap
              </Text>
              <Text className="text-[12.5px] text-slate-muted">
                Begenç Amanow (Logistika we Import müdiri)
              </Text>
            </View>

            <View className="flex-row gap-2.5">
              <View className="flex-1 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Häzirki parol
                </Text>
                <View className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center">
                  <TextInput
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPwd}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                  />
                  <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowCurrentPwd((p) => !p)}>
                    {showCurrentPwd ? (
                      <EyeOff size={15} color="#64748B" />
                    ) : (
                      <Eye size={15} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="text-[12px] font-medium text-slate-600">
                  Täze parol
                </Text>
                <View className="h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] flex-row items-center">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPwd}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink outline-none"
                  />
                  <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowNewPwd((p) => !p)}>
                    {showNewPwd ? (
                      <EyeOff size={15} color="#64748B" />
                    ) : (
                      <Eye size={15} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>
            </View>

            <Button
              label="Paroly täzele"
                loading={changePasswordMutation.isPending}
              fullWidth
              onPress={handleUpdatePassword}
            />

            <View className="flex-row items-center justify-between gap-3 pt-0.5">
              <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                Iki basgançakly barlag (2FA) — WhatsApp
              </Text>
              <GreenSwitch
                value={form.twoFactorWhatsApp}
                onToggle={() =>
                  setForm({
                    ...form,
                    twoFactorWhatsApp: !form.twoFactorWhatsApp,
                  })
                }
                accessibilityLabel="2FA WhatsApp"
              />
            </View>

            <Text className="text-[11.5px] text-slate-muted">
              {form.lastLoginText}
            </Text>
          </Card>

          {/* Card 2: System & ERP Integration Settings */}
          <Card className="rounded-[12px] gap-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Ulgam we ERP Integrasiýa Sazlamalary
            </Text>

            <View className="gap-2.5">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Logo Tiger ERP
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  {form.logoTigerHost}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-muted">
                  Baş Sklad
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                  {form.mainWarehouseLabel}
                </Text>
              </View>
            </View>

            <View className="gap-3 pt-0.5">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Gümrük we TIR statuslaryny awtomatiki täzele
                </Text>
                <GreenSwitch
                  value={form.autoUpdateCustomsTir}
                  onToggle={() =>
                    setForm({
                      ...form,
                      autoUpdateCustomsTir: !form.autoUpdateCustomsTir,
                    })
                  }
                  accessibilityLabel="Gümrük we TIR statuslaryny täzele"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Başlyk bahalandyrmasyny Çat / WhatsApp arkaly habar ber
                </Text>
                <GreenSwitch
                  value={form.notifyBossValuationChat}
                  onToggle={() =>
                    setForm({
                      ...form,
                      notifyBossValuationChat: !form.notifyBossValuationChat,
                    })
                  }
                  accessibilityLabel="Başlyk bahalandyrmasyny habar ber"
                />
              </View>
            </View>

            <Button
              label="Integrasiýa baglanyşygyny barla"
              variant="secondary"
              icon={<Settings size={15} color="#1E293B" />}
              fullWidth
              loading={testIntegrationMutation.isPending}
              onPress={handleTestIntegrations}
            />
          </Card>
        </View>
      </View>
    </View>
  );
}
