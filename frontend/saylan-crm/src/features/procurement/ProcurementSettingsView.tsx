import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Banknote,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Scale,
  Settings,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useProcurementSettingsQuery,
  useTestProcurementIntegrationsMutation,
  useUpdateProcurementPasswordMutation,
  useUpdateProcurementSettingsMutation,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import { ProcurementSettingsData } from "@/types/procurement";

interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

const MAX_LIMIT_OPTIONS: SelectOption<number>[] = [
  { value: 25000, label: "25 000 TMT" },
  { value: 50000, label: "50 000 TMT" },
  { value: 75000, label: "75 000 TMT" },
  { value: 100000, label: "100 000 TMT" },
];

const MIN_QUOTES_OPTIONS: SelectOption<number>[] = [
  { value: 2, label: "Iň az 2 üpjünçi teklibi (Baha deňeşdirme)" },
  { value: 3, label: "Iň az 3 üpjünçi teklibi (Baha deňeşdirme)" },
  { value: 4, label: "Iň az 4 üpjünçi teklibi (Baha deňeşdirme)" },
  { value: 5, label: "Iň az 5 üpjünçi teklibi (Baha deňeşdirme)" },
];

const PRICE_CHECK_OPTIONS: SelectOption<number>[] = [
  { value: 14, label: "Her 14 günden baha listlerini täzele" },
  { value: 30, label: "Her 30 günden baha listlerini täzele" },
  { value: 60, label: "Her 60 günden baha listlerini täzele" },
  { value: 90, label: "Her 90 günden baha listlerini täzele" },
];

const MERGE_WINDOW_OPTIONS: SelectOption<
  ProcurementSettingsData["mergeRequestsWindow"]
>[] = [
  { value: "12h", label: "12 sagat içinde gelenleri birleşdir" },
  { value: "24h", label: "24 sagat içinde gelenleri birleşdir" },
  { value: "48h", label: "48 sagat içinde gelenleri birleşdir" },
  { value: "manual", label: "El bilen (Awtomatiki birleşdirme)" },
];

const URGENT_ALERT_OPTIONS: SelectOption<
  ProcurementSettingsData["urgentAlertRule"]
>[] = [
  { value: "below_limit", label: "Sklad galyndysy limitden aşanda (Tiz)" },
  { value: "zero_only", label: "Diňe galyndy 0 bolanda duýdur" },
  { value: "daily_digest", label: "Her gün 09:00-da jemleýji duýduryş" },
];

function formatTmtNumber(val: number): string {
  return Math.round(val)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function getMergeKpiLabel(
  val: ProcurementSettingsData["mergeRequestsWindow"]
): string {
  if (val === "12h") return "Awtomatiki (12 sag)";
  if (val === "24h") return "Awtomatiki (24 sag)";
  if (val === "48h") return "Awtomatiki (48 sag)";
  return "El bilen";
}

function GreenToggle({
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
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      className="min-w-[44px] min-h-[44px] lg:min-h-[36px] items-end justify-center"
    >
      <View
        className={`w-11 h-6 rounded-full p-0.5 justify-center ${
          value ? "bg-[#10B981]" : "bg-[#94A3B8]"
        }`}
      >
        <View
          className={`w-5 h-5 rounded-full bg-white ${
            value ? "self-end" : "self-start"
          }`}
        />
      </View>
    </Pressable>
  );
}

function SettingsDropdownRow<T extends string | number>({
  label,
  value,
  options,
  isOpen,
  onToggleOpen,
  onSelect,
}: {
  label: string;
  value: T;
  options: SelectOption<T>[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelect: (val: T) => void;
}) {
  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text className="text-[12.5px] text-slate-700 min-w-[160px] flex-[4]">
        {label}
      </Text>
      <View className="flex-[6] min-w-[210px]">
        <Pressable
          onPress={onToggleOpen}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: isOpen }}
          className="flex-row items-center justify-between bg-white border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px]"
        >
          <Text
            className="text-[12.5px] text-slate-ink flex-1 pr-2"
            numberOfLines={1}
          >
            {current.label}
          </Text>
          <ChevronDown size={15} color="#475569" />
        </Pressable>

        {isOpen && (
          <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
            {options.map((opt, idx) => {
              const selected = opt.value === value;
              return (
                <Pressable
                  key={String(opt.value)}
                  onPress={() => onSelect(opt.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`flex-row items-center justify-between px-3 min-h-[44px] lg:min-h-[36px] ${
                    idx < options.length - 1 ? "border-b border-[#F1F5F9]" : ""
                  } ${selected ? "bg-[#FEF2F2]" : "bg-white"}`}
                >
                  <Text
                    className={`text-[12px] flex-1 pr-2 ${
                      selected
                        ? "font-semibold text-[#991B1B]"
                        : "text-slate-700"
                    }`}
                  >
                    {opt.label}
                  </Text>
                  {selected && <Check size={14} color="#991B1B" />}
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

export function ProcurementSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, isError, refetch } = useProcurementSettingsQuery();
  const updateSettingsMutation = useUpdateProcurementSettingsMutation();
  const testIntegrationsMutation = useTestProcurementIntegrationsMutation();
  const updatePasswordMutation = useUpdateProcurementPasswordMutation();

  const [form, setForm] = useState<ProcurementSettingsData | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [integrationResult, setIntegrationResult] = useState<{
    erpStatus: string;
    warehouseStatus: string;
    latencyMs: number;
    checkedAt: string;
  } | null>(null);

  useEffect(() => {
    if (data?.settings && !form) {
      setForm(data.settings);
    }
  }, [data?.settings, form]);

  const handleSaveSettings = async () => {
    if (!form) return;
    setOpenDropdown(null);
    try {
      const res = await updateSettingsMutation.mutateAsync(form);
      setForm(res.settings);
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword.trim()) {
      setPasswordError("Häzirki parolyňyzy giriziň");
      return;
    }
    if (newPassword.trim().length < 6) {
      setPasswordError("Täze parol azyndan 6 simwoldan ybarat bolmaly");
      return;
    }
    setPasswordError("");
    try {
      const res = await updatePasswordMutation.mutateAsync({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      });
      if (!res.success) {
        setPasswordError(res.message);
        return;
      }
      showToast(res.message, "success");
      setCurrentPassword("");
      setNewPassword("");
      setShowCurrentPw(false);
      setShowNewPw(false);
    } catch {
      setPasswordError("Paroly täzelemekde näsazlyk ýüze çykdy");
    }
  };

  const handleTestIntegrations = async () => {
    try {
      const res = await testIntegrationsMutation.mutateAsync();
      setIntegrationResult({
        erpStatus: res.erpStatus,
        warehouseStatus: res.warehouseStatus,
        latencyMs: res.latencyMs,
        checkedAt: res.checkedAt,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Integrasiýa baglanyşygyny barlamak başartmady", "error");
    }
  };

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Üpjünçilik sazlamalary ýüklenýär..." />
      </View>
    );
  }

  if (isError || !form) {
    return (
      <View className="py-10">
        <ErrorState
          message="Üpjünçilik sazlamalaryny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Sazlamalar
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Üpjünçilik we Satyn Alyş Sazlamalary (Guwanç M.)
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            Satyn alyş limitleri, baha deňeşdirme düzgünleri we awtomatiki sklad
            talaplary.
          </Text>
        </View>

        <Button
          label="Sazlamalary ýatda sakla"
          size="sm"
          icon={<Check size={15} color="#FFFFFF" />}
          loading={updateSettingsMutation.isPending}
          onPress={handleSaveSettings}
        />
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Banknote size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Satyn alyş limiti
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {formatTmtNumber(form.maxOrderLimitTmt)} TMT / sargyt
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            Her sargydy Başlyk tassyklaýar
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Scale size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Deňeşdirme teklibi
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            Iň az {form.minQuotesRequired} teklip
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            Baha deňeşdirme düzgüni aktiw
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Clock size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Talap birleşdirme
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {getMergeKpiLabel(form.mergeRequestsWindow)}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            Sklad zerurlyklary jemlenýär
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Bell size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Üpjünçi baha barlagy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            Her {form.priceCheckIntervalDays} günde
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            Bahalary täzeleme duýduryşy
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[62] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Satyn Alyş we Üpjünçilik Sazlamalary
          </Text>

          <View className="mt-3 gap-2.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              1. Satyn Alyş we Baha Düzgünleri
            </Text>

            <SettingsDropdownRow
              label="Sargyt üçin maksimal limit"
              value={form.maxOrderLimitTmt}
              options={MAX_LIMIT_OPTIONS}
              isOpen={openDropdown === "maxLimit"}
              onToggleOpen={() =>
                setOpenDropdown((prev) =>
                  prev === "maxLimit" ? null : "maxLimit"
                )
              }
              onSelect={(val) => {
                setForm((prev) =>
                  prev ? { ...prev, maxOrderLimitTmt: val } : prev
                );
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Minimum teklip sany"
              value={form.minQuotesRequired}
              options={MIN_QUOTES_OPTIONS}
              isOpen={openDropdown === "minQuotes"}
              onToggleOpen={() =>
                setOpenDropdown((prev) =>
                  prev === "minQuotes" ? null : "minQuotes"
                )
              }
              onSelect={(val) => {
                setForm((prev) =>
                  prev ? { ...prev, minQuotesRequired: val } : prev
                );
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Baha önümçilik barlagy"
              value={form.priceCheckIntervalDays}
              options={PRICE_CHECK_OPTIONS}
              isOpen={openDropdown === "priceCheck"}
              onToggleOpen={() =>
                setOpenDropdown((prev) =>
                  prev === "priceCheck" ? null : "priceCheck"
                )
              }
              onSelect={(val) => {
                setForm((prev) =>
                  prev ? { ...prev, priceCheckIntervalDays: val } : prev
                );
                setOpenDropdown(null);
              }}
            />
          </View>

          <View className="h-[1px] bg-[#E2E8F0] my-3.5" />

          <View className="gap-2.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              2. Sklad Talaplary we Awtomatlaşdyrma
            </Text>

            <SettingsDropdownRow
              label="Talaplary birleşdirmek"
              value={form.mergeRequestsWindow}
              options={MERGE_WINDOW_OPTIONS}
              isOpen={openDropdown === "mergeWindow"}
              onToggleOpen={() =>
                setOpenDropdown((prev) =>
                  prev === "mergeWindow" ? null : "mergeWindow"
                )
              }
              onSelect={(val) => {
                setForm((prev) =>
                  prev ? { ...prev, mergeRequestsWindow: val } : prev
                );
                setOpenDropdown(null);
              }}
            />

            <SettingsDropdownRow
              label="Gyssagly talap duýduryşy"
              value={form.urgentAlertRule}
              options={URGENT_ALERT_OPTIONS}
              isOpen={openDropdown === "urgentAlert"}
              onToggleOpen={() =>
                setOpenDropdown((prev) =>
                  prev === "urgentAlert" ? null : "urgentAlert"
                )
              }
              onSelect={(val) => {
                setForm((prev) =>
                  prev ? { ...prev, urgentAlertRule: val } : prev
                );
                setOpenDropdown(null);
              }}
            />

            <View className="gap-1 mt-1">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Sklad talaby gelende WhatsApp / Çat arkaly duýdur
                </Text>
                <GreenToggle
                  value={form.notifyWhatsappOnRequest}
                  onToggle={() =>
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            notifyWhatsappOnRequest:
                              !prev.notifyWhatsappOnRequest,
                          }
                        : prev
                    )
                  }
                  accessibilityLabel="Sklad talaby gelende WhatsApp arkaly duýdur"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Satyn alyş sargydyny (PO) awtomatiki PDF görnüşinde döret
                </Text>
                <GreenToggle
                  value={form.autoGeneratePoPdf}
                  onToggle={() =>
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            autoGeneratePoPdf: !prev.autoGeneratePoPdf,
                          }
                        : prev
                    )
                  }
                  accessibilityLabel="Satyn alyş sargydyny awtomatiki PDF döret"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Töleg hasap-fakturany göni Buhgalteriýa we Başlyga ugrat
                </Text>
                <GreenToggle
                  value={form.autoRouteInvoiceToFinanceBoss}
                  onToggle={() =>
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            autoRouteInvoiceToFinanceBoss:
                              !prev.autoRouteInvoiceToFinanceBoss,
                          }
                        : prev
                    )
                  }
                  accessibilityLabel="Töleg hasap-fakturany göni Buhgalteriýa we Başlyga ugrat"
                />
              </View>
            </View>
          </View>
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[38] gap-3.5" : "gap-3.5"}`}>
          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Howpsuzlyk & Şahsy Sazlamalar
            </Text>
            <Text className="text-[12px] text-slate-600 mt-0.5">
              Guwanç Mämmedow (Satyn alyş we üpjünçilik müdiri)
            </Text>

            <View className="flex-row flex-wrap gap-2.5 mt-3">
              <View className="flex-1 min-w-[140px] gap-1">
                <Text className="text-[12px] font-medium text-slate-700">
                  Häzirki parol
                </Text>
                <View className="flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] pl-3 pr-1 min-h-[44px] lg:min-h-[36px]">
                  <TextInput
                    value={currentPassword}
                    onChangeText={(v) => {
                      setCurrentPassword(v);
                      if (passwordError) setPasswordError("");
                    }}
                    placeholder="Häzirki parol"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showCurrentPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    onPress={() => setShowCurrentPw((p) => !p)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showCurrentPw
                        ? "Häzirki paroly gizle"
                        : "Häzirki paroly görkez"
                    }
                    className="w-11 lg:w-9 h-11 lg:h-9 items-center justify-center"
                  >
                    {showCurrentPw ? (
                      <EyeOff size={15} color="#475569" />
                    ) : (
                      <Eye size={15} color="#475569" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="flex-1 min-w-[140px] gap-1">
                <Text className="text-[12px] font-medium text-slate-700">
                  Täze parol
                </Text>
                <View className="flex-row items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] pl-3 pr-1 min-h-[44px] lg:min-h-[36px]">
                  <TextInput
                    value={newPassword}
                    onChangeText={(v) => {
                      setNewPassword(v);
                      if (passwordError) setPasswordError("");
                    }}
                    placeholder="Min. 6 simwol"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showNewPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    onPress={() => setShowNewPw((p) => !p)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showNewPw ? "Täze paroly gizle" : "Täze paroly görkez"
                    }
                    className="w-11 lg:w-9 h-11 lg:h-9 items-center justify-center"
                  >
                    {showNewPw ? (
                      <EyeOff size={15} color="#475569" />
                    ) : (
                      <Eye size={15} color="#475569" />
                    )}
                  </Pressable>
                </View>
              </View>
            </View>

            {passwordError ? (
              <Text className="text-[12px] font-medium text-[#B91C1C] mt-1.5">
                {passwordError}
              </Text>
            ) : null}

            <View className="mt-3">
              <Button
                label="Paroly täzele"
                loading={updatePasswordMutation.isPending}
                onPress={handleUpdatePassword}
                fullWidth
              />
            </View>

            <View className="flex-row items-center justify-between gap-3 mt-3 pt-3 border-t border-[#F1F5F9]">
              <View className="flex-1">
                <Text className="text-[12.5px] font-medium text-slate-ink">
                  Iki basgançakly barlag (2FA): WhatsApp
                </Text>
                <Text className="text-[11.5px] text-slate-600 mt-0.5">
                  Soňky giriş: {form.lastLoginText}
                </Text>
              </View>
              <GreenToggle
                value={form.twoFactorWhatsapp}
                onToggle={() =>
                  setForm((prev) =>
                    prev
                      ? { ...prev, twoFactorWhatsapp: !prev.twoFactorWhatsapp }
                      : prev
                  )
                }
                accessibilityLabel="Iki basgançakly barlag (2FA)"
              />
            </View>
          </Card>

          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              ERP we Sklad Integrasiýa Sazlamalary
            </Text>

            <View className="gap-1.5 mt-2.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12px] text-slate-600">ERP Ulgamy</Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                  {form.erpSystemLabel}
                </Text>
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12px] text-slate-600">Baş Sklad</Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                  {form.mainWarehouseLabel.replace(" — ", ": ")}
                </Text>
              </View>
            </View>

            <View className="gap-1 mt-3 pt-2.5 border-t border-[#F1F5F9]">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Sklad galyndylaryny her sagat awtomatiki barlap täzele
                </Text>
                <GreenToggle
                  value={form.autoSyncStockHourly}
                  onToggle={() =>
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            autoSyncStockHourly: !prev.autoSyncStockHourly,
                          }
                        : prev
                    )
                  }
                  accessibilityLabel="Sklad galyndylaryny her sagat awtomatiki täzele"
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] text-slate-700 flex-1">
                  Üpjünçilerden baha teklibi gelende habar ber
                </Text>
                <GreenToggle
                  value={form.notifyOnSupplierQuote}
                  onToggle={() =>
                    setForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            notifyOnSupplierQuote: !prev.notifyOnSupplierQuote,
                          }
                        : prev
                    )
                  }
                  accessibilityLabel="Üpjünçilerden baha teklibi gelende habar ber"
                />
              </View>
            </View>

            {integrationResult && (
              <View className="flex-row items-center gap-2 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[10px] px-3 py-2 mt-2.5">
                <CheckCircle2 size={14} color="#15803D" />
                <Text className="text-[11.5px] font-medium text-[#15803D] flex-1">
                  {integrationResult.erpStatus} •{" "}
                  {integrationResult.warehouseStatus} (
                  {integrationResult.latencyMs} ms •{" "}
                  {integrationResult.checkedAt})
                </Text>
              </View>
            )}

            <View className="mt-3">
              <Button
                label="Integrasiýa baglanyşygyny barla"
                variant="secondary"
                icon={<Settings size={15} color="#334155" />}
                loading={testIntegrationsMutation.isPending}
                onPress={handleTestIntegrations}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
