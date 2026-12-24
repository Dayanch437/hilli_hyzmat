import React, { useEffect, useState } from "react";
import {
  Pressable,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Globe,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import {
  useAccountantSettingsQuery,
  useChangePasswordMutation,
  useTestAccountantTigerMutation,
  useTriggerAccountantBackupMutation,
  useUpdateAccountantSettingsMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";

const CURRENCY_OPTIONS = [
  "Türkmenistan Manady (TMT - TMT)",
  "ABŞ Dollary (USD - $)",
  "Ýewro (EUR - €)",
];

const TAX_METHOD_OPTIONS = [
  "Ýönekeýleşdirilen salgyt (2% dolanyşykdan + zähmet haky fondy)",
  "Umumy salgyt ulgamy (GBS 15% + Girdeji 20%)",
];

const PAYROLL_DAY_OPTIONS = [
  "Her aýyň 25-ne",
  "Her aýyň 28-ne",
  "Her aýyň soňky iş güni",
];

const SYNC_INTERVAL_OPTIONS = [
  "Her 5 minutdan (Awto.)",
  "Her 15 minutdan (Awto.)",
  "Her 30 minutdan (Awto.)",
  "Her 1 sagatdan (Awto.)",
];

function GreenCheckbox({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      className="flex-row items-center gap-2.5 py-1"
    >
      <View
        className={`w-[18px] h-[18px] rounded-[5px] items-center justify-center border ${
          checked
            ? "bg-[#16A34A] border-[#16A34A]"
            : "bg-white border-slate-300"
        }`}
      >
        {checked ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
      </View>
      <Text className="text-[13px] text-slate-700 flex-1 leading-snug">
        {label}
      </Text>
    </Pressable>
  );
}

export function AccountantSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useAccountantSettingsQuery();
  const updateSettingsMutation = useUpdateAccountantSettingsMutation();
  const testTigerMutation = useTestAccountantTigerMutation();
  const backupMutation = useTriggerAccountantBackupMutation();
  const changePasswordMutation = useChangePasswordMutation();

  // Finance state
  const [baseCurrency, setBaseCurrency] = useState(CURRENCY_OPTIONS[0]);
  const [fiscalYearStart, setFiscalYearStart] = useState("01.01.2026");
  const [taxMethod, setTaxMethod] = useState(TAX_METHOD_OPTIONS[0]);
  const [payrollDay, setPayrollDay] = useState(PAYROLL_DAY_OPTIONS[0]);
  const [autoPushTiger, setAutoPushTiger] = useState(true);
  const [autoSendCashier, setAutoSendCashier] = useState(true);
  const [alertPendingPayments, setAlertPendingPayments] = useState(true);

  // Logo Tiger ERP state
  const [apiBaseUrl, setApiBaseUrl] = useState(
    "http://192.168.1.50:8080/TigerREST"
  );
  const [apiUser, setApiUser] = useState("SAÝLAN_CRM_API");
  const [companyNo, setCompanyNo] = useState("026 (Saýlan Mebel 2020)");
  const [periodNo, setPeriodNo] = useState("01 (2026)");
  const [syncInterval, setSyncInterval] = useState(SYNC_INTERVAL_OPTIONS[1]);

  // Security & Notifications state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("••••••••••••");
  const [newPassword, setNewPassword] = useState("••••••••••••");
  const [notifNewSale, setNotifNewSale] = useState(true);
  const [notifNewExpense, setNotifNewExpense] = useState(true);
  const [notifPayroll, setNotifPayroll] = useState(true);
  const [notifTigerAlert, setNotifTigerAlert] = useState(true);

  const [openSelect, setOpenSelect] = useState<
    "currency" | "tax" | "payrollDay" | "syncInterval" | null
  >(null);

  useEffect(() => {
    if (!data) return;
    setBaseCurrency(data.finance.baseCurrency);
    setFiscalYearStart(data.finance.fiscalYearStart);
    setTaxMethod(data.finance.taxMethod);
    setPayrollDay(data.finance.payrollDay);
    setAutoPushTiger(data.finance.autoPushTiger);
    setAutoSendCashier(data.finance.autoSendCashier);
    setAlertPendingPayments(data.finance.alertPendingPayments);

    setApiBaseUrl(data.tiger.apiBaseUrl);
    setApiUser(data.tiger.apiUser);
    setCompanyNo(data.tiger.companyNo);
    setPeriodNo(data.tiger.periodNo);
    setSyncInterval(data.tiger.syncInterval);

    setTwoFactorEnabled(data.security.twoFactorEnabled);
    setNotifNewSale(data.notifications.newSalePayment);
    setNotifNewExpense(data.notifications.newExpenseRequest);
    setNotifPayroll(data.notifications.payrollApproval);
    setNotifTigerAlert(data.notifications.tigerDisbalanceAlert);
  }, [data]);

  const handleSaveSettings = async () => {
    try {
      const res = await updateSettingsMutation.mutateAsync({
        finance: {
          baseCurrency,
          fiscalYearStart,
          taxMethod,
          payrollDay,
          autoPushTiger,
          autoSendCashier,
          alertPendingPayments,
        },
        tiger: {
          apiBaseUrl,
          apiUser,
          companyNo,
          periodNo,
          syncInterval,
        },
        twoFactorEnabled,
        notifications: {
          newSalePayment: notifNewSale,
          newExpenseRequest: notifNewExpense,
          payrollApproval: notifPayroll,
          tigerDisbalanceAlert: notifTigerAlert,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleTestConnection = async () => {
    try {
      const res = await testTigerMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger API baglanyşygy barlanylmady", "error");
    }
  };

  const handleUpdatePassword = async () => {
    const cleanNew = newPassword.replace(/•/g, "").trim();
    if (!cleanNew || cleanNew.length < 6) {
      showToast("Täze parol azyndan 6 nyşan bolmaly", "error");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword: cleanNew,
      });
      setCurrentPassword("••••••••••••");
      setNewPassword("••••••••••••");
      showToast("Hasap paroly üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleBackupNow = async () => {
    try {
      const res = await backupMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Ätiýaçlyk nusga almakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Buhgalter sazlamalary ýüklenýär..." />;
  }

  const kpi = data?.kpi ?? {
    fiscal_period: "2026 / Dekabr",
    tiger_api_status: "Baglanan (Online)",
    tiger_api_host: "http://192.168.1.50:8080",
    security_label: "Iki basgançakly (2FA)",
    security_sub: "WhatsApp tassyklama aktiw",
    lang_currency: "Türkmen (TM) / TMT",
  };

  const configuredAccounts = data?.configuredAccounts ?? [
    "Esasy Nagt Kassa (Salon - KS-01)",
    "Halkbank (Hasaplaşyk - № ...450001)",
    "Senagat Bank (Karta/POS - № ...560002)",
    "Ätiýaçlyk we Ulag Kassa (KS-02)",
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Sazlamalar
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Buhgalter Sazlamalary we Ulgam Sazlamalary
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Maliýe hasaplarynyň konfigurasiýasy, Logo Tiger ERP baglanyşyk
          sazlamalary, salgyt şertleri, töleg görnüşleri we hasap howpsuzlygy.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Maliýe ýyly / Döwür
            </Text>
            <Calendar size={18} color="#64748B" />
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.fiscal_period}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Sazlanan maliýe döwri
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Logo Tiger API
            </Text>
            <RefreshCw size={18} color="#64748B" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.tiger_api_status}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {kpi.tiger_api_host}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Hasap howpsuzlygy
            </Text>
            <ShieldCheck size={18} color="#64748B" />
          </View>
          <Text
            className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight"
            numberOfLines={1}
          >
            {twoFactorEnabled ? "Iki basgançakly (2FA)" : "Standart (1FA)"}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            {twoFactorEnabled ? "WhatsApp tassyklama aktiw" : "2FA öçürilen"}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[13px] font-semibold text-slate-700 flex-1"
              numberOfLines={1}
            >
              Ulgam dili &amp; Walýuta
            </Text>
            <Globe size={18} color="#64748B" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.lang_currency}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={1}>
            Manat — Esasy walýuta
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns — Left 64% / Right 36% */}
      <View
        className="gap-5"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        {/* Left Card (64%): Maliýe & Logo Tiger ERP Sazlamalary */}
        <Card
          className="w-full"
          style={isWide ? { flex: 1.78, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Maliýe &amp; Logo Tiger ERP Sazlamalary
          </Text>

          {/* Section 1 */}
          <View className="mt-4">
            <Text className="text-[13.5px] font-bold text-slate-800 mb-3">
              1. Maliýe we Hasaplaşyk Sazlamalary
            </Text>

            <View className="flex-row flex-wrap gap-3">
              {/* Esasy walýuta */}
              <View className="flex-[1.8] min-w-[220px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Esasy walýuta
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenSelect((s) => (s === "currency" ? null : "currency"))
                  }
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 h-10 bg-white"
                >
                  <Text
                    className="text-[13px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {baseCurrency}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
                {openSelect === "currency" ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {CURRENCY_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setBaseCurrency(opt);
                          setOpenSelect(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          baseCurrency === opt ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            baseCurrency === opt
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

              {/* Maliýe ýylynyň başy */}
              <View className="flex-1 min-w-[150px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Maliýe ýylynyň başy
                </Text>
                <View className="flex-row items-center border border-slate-200 rounded-[10px] px-3 h-10 bg-white">
                  <TextInput
                    value={fiscalYearStart}
                    onChangeText={setFiscalYearStart}
                    placeholder="01.01.2026"
                    placeholderTextColor="#94A3B8"
                    className="flex-1 text-[13px] text-slate-ink outline-none"
                  />
                  <Calendar size={15} color="#64748B" />
                </View>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3 mt-3">
              {/* Salgyt usuly / Şertler */}
              <View className="flex-[1.8] min-w-[220px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Salgyt usuly / Şertler
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenSelect((s) => (s === "tax" ? null : "tax"))
                  }
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 h-10 bg-white"
                >
                  <Text
                    className="text-[13px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {taxMethod}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
                {openSelect === "tax" ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {TAX_METHOD_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setTaxMethod(opt);
                          setOpenSelect(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          taxMethod === opt ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            taxMethod === opt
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

              {/* Aýlyk hasaplaşyk güni */}
              <View className="flex-1 min-w-[150px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Aýlyk hasaplaşyk güni
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenSelect((s) =>
                      s === "payrollDay" ? null : "payrollDay"
                    )
                  }
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 h-10 bg-white"
                >
                  <Text
                    className="text-[13px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {payrollDay}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
                {openSelect === "payrollDay" ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {PAYROLL_DAY_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setPayrollDay(opt);
                          setOpenSelect(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          payrollDay === opt ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            payrollDay === opt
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

            {/* 3 Green Checkboxes */}
            <View className="gap-1.5 mt-3.5">
              <GreenCheckbox
                checked={autoPushTiger}
                label="Amallary Logo Tiger-a awtomatik geçirmek"
                onToggle={() => setAutoPushTiger((v) => !v)}
              />
              <GreenCheckbox
                checked={autoSendCashier}
                label="Söwda ýapylanda awtomatik kassire hasap ugratmak"
                onToggle={() => setAutoSendCashier((v) => !v)}
              />
              <GreenCheckbox
                checked={alertPendingPayments}
                label="Garaşylýan töleglerde buhgaltere duýduryş (alert)"
                onToggle={() => setAlertPendingPayments((v) => !v)}
              />
            </View>
          </View>

          {/* Section 2: Logo Tiger ERP Integrasiýa Sazlamalary */}
          <View className="border-t border-slate-200 mt-5 pt-4">
            <Text className="text-[13.5px] font-bold text-slate-800 mb-3">
              2. Logo Tiger ERP Integrasiýa Sazlamalary
            </Text>

            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[210px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  API Base URL / Server
                </Text>
                <TextInput
                  value={apiBaseUrl}
                  onChangeText={setApiBaseUrl}
                  placeholder="http://192.168.1.50:8080/TigerREST"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
                />
              </View>

              <View className="flex-1 min-w-[180px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Ulgam ulanyjy ady (User)
                </Text>
                <TextInput
                  value={apiUser}
                  onChangeText={setApiUser}
                  placeholder="SAÝLAN_CRM_API"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
                />
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3 mt-3">
              <View className="flex-[1.3] min-w-[170px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Tiger Firma No (Company)
                </Text>
                <TextInput
                  value={companyNo}
                  onChangeText={setCompanyNo}
                  placeholder="026 (Saýlan Mebel 2020)"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
                />
              </View>

              <View className="flex-[0.75] min-w-[110px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Tiger Döwür No (Period)
                </Text>
                <TextInput
                  value={periodNo}
                  onChangeText={setPeriodNo}
                  placeholder="01 (2026)"
                  placeholderTextColor="#94A3B8"
                  className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
                />
              </View>

              <View className="flex-1 min-w-[165px]">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                  Sinhronizasiýa ýygylygy
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenSelect((s) =>
                      s === "syncInterval" ? null : "syncInterval"
                    )
                  }
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 h-10 bg-white"
                >
                  <Text
                    className="text-[12.5px] text-slate-ink flex-1 pr-1"
                    numberOfLines={1}
                  >
                    {syncInterval}
                  </Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
                {openSelect === "syncInterval" ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {SYNC_INTERVAL_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setSyncInterval(opt);
                          setOpenSelect(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          syncInterval === opt ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            syncInterval === opt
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

            {/* Status + Action Buttons */}
            <View className="flex-row flex-wrap items-center justify-between gap-3 mt-4">
              <View className="flex-row items-center gap-2">
                <View className="w-2 h-2 rounded-full bg-[#10B981]" />
                <Text className="text-[12.5px] font-medium text-slate-700">
                  {data?.tiger.connectionLabel ||
                    "Baglanyşyk tassyklanyldy (Online)"}
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-2.5">
                <Button
                  label="Baglanyşygy barla (Test Connection)"
                  variant="secondary"
                  size="sm"
                  loading={testTigerMutation.isPending}
                  onPress={handleTestConnection}
                />
                <Button
                  label="Sazlamalary ýatda sakla"
                  variant="primary"
                  size="sm"
                  loading={updateSettingsMutation.isPending}
                  onPress={handleSaveSettings}
                />
              </View>
            </View>
          </View>

          {/* Section 3: Kassa we Bank Hasaplary Konfigurasiýasy */}
          <View className="border-t border-slate-200 mt-5 pt-4">
            <Text className="text-[13.5px] font-bold text-slate-800 mb-3">
              3. Kassa we Bank Hasaplary Konfigurasiýasy
            </Text>

            <View className="flex-row flex-wrap items-end justify-between gap-3">
              <View className="gap-1.5 flex-1 min-w-[240px]">
                {configuredAccounts.map((accLabel, i) => (
                  <Text key={i} className="text-[13px] text-slate-700">
                    • {accLabel}
                  </Text>
                ))}
              </View>

              <Button
                label="Hasap ýa-da kassa goşmak"
                variant="secondary"
                size="sm"
                onPress={() => router.push("/accountant/accounts" as never)}
                icon={<Plus size={14} color="#1E293B" />}
              />
            </View>
          </View>
        </Card>

        {/* Right Card (36%): Howpsuzlyk & Giriş Sazlamalary */}
        <Card
          className="w-full"
          style={isWide ? { flex: 1, minWidth: 320 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Howpsuzlyk &amp; Giriş Sazlamalary
          </Text>
          <Text className="text-[13.5px] font-semibold text-slate-800 mt-2">
            {data?.security.fullName || "Aýjemal Gurbanowa"} (
            {data?.security.position || "Baş buhgalter"})
          </Text>

          {/* 2FA Toggle */}
          <View className="flex-row items-center justify-between gap-3 mt-4 pb-4 border-b border-slate-100">
            <View className="flex-1">
              <Text className="text-[13px] font-semibold text-slate-ink">
                Iki basgançakly barlag (2FA)
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                WhatsApp arkaly tassyklama kody
              </Text>
            </View>
            <Switch
              value={twoFactorEnabled}
              onValueChange={setTwoFactorEnabled}
              trackColor={{ false: "#CBD5E1", true: "#16A34A" }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Password Inputs */}
          <View className="flex-row gap-2.5 mt-4">
            <View className="flex-1">
              <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                Häzirki parol
              </Text>
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
              />
            </View>
            <View className="flex-1">
              <Text className="text-[12px] font-semibold text-slate-600 mb-1.5">
                Täze parol
              </Text>
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                placeholder="••••••••"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3 h-10 text-[13px] text-slate-ink bg-white"
              />
            </View>
          </View>

          <View className="mt-3">
            <Button
              label="Paroly täzele"
              variant="primary"
              size="md"
              fullWidth
              loading={changePasswordMutation.isPending}
              onPress={handleUpdatePassword}
              icon={<KeyRound size={15} color="#FFFFFF" />}
            />
          </View>

          <Text className="text-[11.5px] text-slate-muted mt-2.5">
            Aktiw girişler:{" "}
            {data?.security.activeSessions ||
              "Windows PC (Aşgabat), iPhone 14 Pro"}
          </Text>

          {/* Duýduryşlar (Notifications) */}
          <View className="border-t border-slate-200 mt-4 pt-4">
            <Text className="text-[14px] font-bold text-slate-ink mb-2">
              Duýduryşlar (Notifications)
            </Text>
            <View className="gap-1">
              <GreenCheckbox
                checked={notifNewSale}
                label="Täze sargyt tölegi (Gelir)"
                onToggle={() => setNotifNewSale((v) => !v)}
              />
              <GreenCheckbox
                checked={notifNewExpense}
                label="Täze çykdajy / Töleg sorawy"
                onToggle={() => setNotifNewExpense((v) => !v)}
              />
              <GreenCheckbox
                checked={notifPayroll}
                label="Aýlyk & Bonus tassyklama"
                onToggle={() => setNotifPayroll((v) => !v)}
              />
              <GreenCheckbox
                checked={notifTigerAlert}
                label="Logo Tiger swerka disbalans alert"
                onToggle={() => setNotifTigerAlert((v) => !v)}
              />
            </View>
          </View>

          {/* Ätiýaçlyk nusga (Backup) */}
          <View className="border-t border-slate-200 mt-4 pt-4">
            <Text className="text-[14px] font-bold text-slate-ink">
              Ätiýaçlyk nusga (Backup)
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">
              Soňky ätiýaçlyk göçürme: {data?.backup.lastBackupAt || "Düýn, 23:45"}
            </Text>

            <View className="mt-3">
              <Button
                label="Ätiýaçlyk nusga al (Backup Now)"
                variant="secondary"
                size="md"
                fullWidth
                loading={backupMutation.isPending}
                onPress={handleBackupNow}
                icon={<Download size={15} color="#1E293B" />}
              />
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
