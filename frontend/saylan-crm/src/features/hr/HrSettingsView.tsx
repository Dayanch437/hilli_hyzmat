import React, { useEffect, useState } from "react";
import {
  Pressable,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Settings,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useChangeHrPasswordMutation,
  useHrSettingsQuery,
  useUpdateHrSettingsMutation,
} from "@/hooks/useHrQueries";
import { notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

const DAILY_HOURS_OPTIONS = [
  "08:30 – 19:00 (Duş – Şen)",
  "09:00 – 18:00 (Duş – Şen)",
  "09:00 – 20:00 (Smena)",
];
const GRACE_OPTIONS = [
  "15 minut (Sapak çäginde)",
  "10 minut (Berk tertip)",
  "20 minut (Ýumşak tertip)",
];
const APPROVAL_DAY_OPTIONS = [
  "Her aýyň 25-ne (Buhgalter üçin)",
  "Her aýyň 28-ne (Buhgalter üçin)",
  "Her aýyň soňky iş güni",
];
const LEAVE_DAYS_OPTIONS = [
  "24 iş güni (Hemişelik işgär)",
  "30 iş güni (Senior / Ýolbaşçy)",
];
const PROBATION_OPTIONS = [
  "3 aý (Satyjy & Ussa)",
  "1 aý (Gysga synag)",
  "6 aý (Ýolbaşçy wezipe)",
];

function cycleOption(current: string, list: string[]) {
  const idx = list.indexOf(current);
  return list[(idx + 1) % list.length];
}

export function HrSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrSettingsQuery();
  const updateMutation = useUpdateHrSettingsMutation();
  const changePasswordMutation = useChangeHrPasswordMutation();

  const [dailyHours, setDailyHours] = useState(DAILY_HOURS_OPTIONS[0]);
  const [lateGracePeriod, setLateGracePeriod] = useState(GRACE_OPTIONS[0]);
  const [tabelApprovalDay, setTabelApprovalDay] = useState(
    APPROVAL_DAY_OPTIONS[0]
  );
  const [annualLeaveDays, setAnnualLeaveDays] = useState(LEAVE_DAYS_OPTIONS[0]);
  const [probationPeriod, setProbationPeriod] = useState(PROBATION_OPTIONS[0]);

  const [autoGenerateContract, setAutoGenerateContract] = useState(true);
  const [autoNotifyBossOnLeave, setAutoNotifyBossOnLeave] = useState(true);
  const [autoWhatsappLateAlert, setAutoWhatsappLateAlert] = useState(true);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [smsOnNewLeave, setSmsOnNewLeave] = useState(true);
  const [emailOnNewResume, setEmailOnNewResume] = useState(true);
  const [soundOnDailyTabel, setSoundOnDailyTabel] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  useEffect(() => {
    if (!data) return;
    setDailyHours(data.workSchedule.dailyHours);
    setLateGracePeriod(data.workSchedule.lateGracePeriod);
    setTabelApprovalDay(data.workSchedule.tabelApprovalDay);
    setAnnualLeaveDays(data.contractsAndLeave.annualLeaveDays);
    setProbationPeriod(data.contractsAndLeave.probationPeriod);
    setAutoGenerateContract(data.contractsAndLeave.autoGenerateContract);
    setAutoNotifyBossOnLeave(data.contractsAndLeave.autoNotifyBossOnLeave);
    setAutoWhatsappLateAlert(data.contractsAndLeave.autoWhatsappLateAlert);
    setTwoFactorEnabled(data.security.twoFactorEnabled);
    setSmsOnNewLeave(data.notifications.smsOnNewLeave);
    setEmailOnNewResume(data.notifications.emailOnNewResume);
    setSoundOnDailyTabel(data.notifications.soundOnDailyTabel);
  }, [data]);

  const handleSave = async () => {
    try {
      const res = await updateMutation.mutateAsync({
        workSchedule: { dailyHours, lateGracePeriod, tabelApprovalDay },
        contractsAndLeave: {
          annualLeaveDays,
          probationPeriod,
          autoGenerateContract,
          autoNotifyBossOnLeave,
          autoWhatsappLateAlert,
        },
        security: {
          twoFactorEnabled,
          lastLogin: data?.security.lastLogin || "-",
        },
        notifications: {
          smsOnNewLeave,
          emailOnNewResume,
          soundOnDailyTabel,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="HR sazlamalary ýüklenýär..." />
      </View>
    );
  }

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sazlamalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Kadrlar Bölümi we Ulgam Sazlamalary (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            HR ulgamynyň düzgünleri, zähmet şertleri, iş wagty, bildirişler we
            hasap howpsuzlygy.
          </Text>
        </View>
        <Button
          label="Sazlamalary ýatda sakla"
          size="sm"
          icon={<Check size={15} color="#FFFFFF" />}
          onPress={handleSave}
          loading={updateMutation.isPending}
        />
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Iş tertibi (Kadr)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.kpi.workHoursLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.workDaysSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şertnama görnüşi
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.kpi.contractTypesLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.contractTypesSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Bell size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Bildirişler
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.kpi.notificationsLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.notificationsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Lock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Howpsuzlyk (2FA)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.kpi.securityLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.securitySub}
          </Text>
        </Card>
      </View>

      {/* Main Split: 62% / 38% */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Rules & Conditions */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 62 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-4">
            Kadrlar we Zähmet Şertleri Sazlamalary
          </Text>

          <Text className="text-[14px] font-bold text-slate-ink mb-3">
            1. Iş Wagty we Gatnaşyk Düzgünleri
          </Text>
          <View className="gap-3 mb-5">
            {[
              {
                label: "Gündelik iş wagty",
                value: dailyHours,
                onPress: () =>
                  setDailyHours((v) => cycleOption(v, DAILY_HOURS_OPTIONS)),
              },
              {
                label: "Gijikme rugsat möhleti",
                value: lateGracePeriod,
                onPress: () =>
                  setLateGracePeriod((v) => cycleOption(v, GRACE_OPTIONS)),
              },
              {
                label: "Tabel tassyklama güni",
                value: tabelApprovalDay,
                onPress: () =>
                  setTabelApprovalDay((v) =>
                    cycleOption(v, APPROVAL_DAY_OPTIONS)
                  ),
              },
            ].map((row) => (
              <View
                key={row.label}
                className="flex-row flex-wrap items-center justify-between gap-2"
              >
                <Text className="text-[14px] text-slate-700 min-w-[180px]">
                  {row.label}
                </Text>
                <Pressable
                  onPress={row.onPress}
                  className="flex-1 min-w-[220px] max-w-[340px] flex-row items-center justify-between px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-[#F8FAFC] active:bg-slate-100"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {row.value}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
              </View>
            ))}
          </View>

          <Text className="text-[14px] font-bold text-slate-ink mb-3 pt-2 border-t border-slate-100">
            2. Zähmet Şertnamalary & Rugsat Sazlamalary
          </Text>
          <View className="gap-3 mb-5">
            {[
              {
                label: "Ýyllyk rugsat gün sany",
                value: annualLeaveDays,
                onPress: () =>
                  setAnnualLeaveDays((v) => cycleOption(v, LEAVE_DAYS_OPTIONS)),
              },
              {
                label: "Synag möhleti",
                value: probationPeriod,
                onPress: () =>
                  setProbationPeriod((v) => cycleOption(v, PROBATION_OPTIONS)),
              },
            ].map((row) => (
              <View
                key={row.label}
                className="flex-row flex-wrap items-center justify-between gap-2"
              >
                <Text className="text-[14px] text-slate-700 min-w-[180px]">
                  {row.label}
                </Text>
                <Pressable
                  onPress={row.onPress}
                  className="flex-1 min-w-[220px] max-w-[340px] flex-row items-center justify-between px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-[#F8FAFC] active:bg-slate-100"
                >
                  <Text className="text-[14px] font-medium text-slate-ink">
                    {row.value}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
              </View>
            ))}
          </View>

          <View className="gap-3 pt-2 border-t border-slate-100">
            {[
              {
                label: "Täze işgär kabul edilende awtomatiki şertnama şablonyny döret",
                val: autoGenerateContract,
                set: setAutoGenerateContract,
              },
              {
                label: "Rugsat arzalary barada Başlyga awtomatiki habar ugrat",
                val: autoNotifyBossOnLeave,
                set: setAutoNotifyBossOnLeave,
              },
              {
                label: "Gijiken işgärlere awtomatiki duýduryş ugrat (WhatsApp)",
                val: autoWhatsappLateAlert,
                set: setAutoWhatsappLateAlert,
              },
            ].map((item) => (
              <View
                key={item.label}
                className="flex-row items-center justify-between gap-3"
              >
                <Text className="text-[14px] text-slate-700 flex-1">
                  {item.label}
                </Text>
                <Switch
                  value={item.val}
                  onValueChange={item.set}
                  trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
          </View>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 38 } : undefined}>
          {/* Security & Account */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Howpsuzlyk & Şahsy Hasap
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
              Gözel Mämmedowa (Baş kadrlar hünärmeni)
            </Text>

            <View className="gap-3 mb-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[14px] text-slate-700 w-[100px]">
                  Häzirki parol
                </Text>
                <View className="flex-1 flex-row items-center px-3 py-2 rounded-[10px] border border-slate-border bg-white">
                  <TextInput
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowCurrentPw((v) => !v)}>
                    {showCurrentPw ? (
                      <EyeOff size={15} color="#64748B" />
                    ) : (
                      <Eye size={15} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[14px] text-slate-700 w-[100px]">
                  Täze parol
                </Text>
                <View className="flex-1 flex-row items-center px-3 py-2 rounded-[10px] border border-slate-border bg-white">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowNewPw((v) => !v)}>
                    {showNewPw ? (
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
              onPress={async () => {
                if (newPassword.trim().length < 4) {
                  showToast("Täze parol azyndan 4 simwoldan ybarat bolmaly", "error");
                  return;
                }
                try {
                  const res = await changePasswordMutation.mutateAsync({
                    currentPassword,
                    newPassword,
                  });
                  showToast(
                    res.message || "Şahsy hasap paroly üstünlikli täzelendi",
                    "success"
                  );
                } catch {
                  showToast("Paroly täzelemekde näsazlyk ýüze çykdy", "error");
                }
              }}
              fullWidth
            />

            <View className="flex-row items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
              <Text className="text-[14px] font-medium text-slate-700 flex-1">
                Iki basgançakly barlag (2FA) — WhatsApp
              </Text>
              <Switch
                value={twoFactorEnabled}
                onValueChange={setTwoFactorEnabled}
                trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                thumbColor="#FFFFFF"
              />
            </View>
            <Text className="text-[11.5px] text-slate-muted mt-1.5">
              Soňky giriş: {data.security.lastLogin}
            </Text>
          </Card>

          {/* HR Notifications */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Bildiriş Sazlamalary (HR)
            </Text>

            <View className="gap-3 mb-4">
              {[
                {
                  label: "Täze rugsat / arza gelende bildiriş (SMS)",
                  val: smsOnNewLeave,
                  set: setSmsOnNewLeave,
                },
                {
                  label: "Kandidat rezýume gelende e-poçta",
                  val: emailOnNewResume,
                  set: setEmailOnNewResume,
                },
                {
                  label: "Gündelik tabel tamamlananda sesli duýduryş",
                  val: soundOnDailyTabel,
                  set: setSoundOnDailyTabel,
                },
              ].map((item) => (
                <View
                  key={item.label}
                  className="flex-row items-center justify-between gap-2"
                >
                  <Text className="text-[14px] text-slate-700 flex-1">
                    {item.label}
                  </Text>
                  <Switch
                    value={item.val}
                    onValueChange={item.set}
                    trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ))}
            </View>

            <Button
              label="Ulgam integrasiýasyny barla"
              variant="secondary"
              icon={<Settings size={15} color="#475569" />}
              onPress={() => notConnected("Integrasiýa barlagy")}
              fullWidth
            />
          </Card>
        </View>
      </View>
    </View>
  );
}
