import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Save,
  Trash2,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { PasswordChangeModal } from "@/components/ui/PasswordChangeModal";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useBossProfileQuery,
  useUpdateBossProfileMutation,
} from "@/hooks/useBossQueries";
import { useEditableForm } from "@/hooks/useEditableForm";
import { apiErrorText, notConnected } from "@/lib/fileActions";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

const LANG_OPTIONS = ["Türkmençe (TM)", "Русский (RU)"];

function SwitchRow({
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
      accessibilityState={{ checked: value }}
      className="flex-row items-center gap-3 py-1"
    >
      <View
        className={`w-10 h-5 rounded-full p-0.5 justify-center ${
          value ? "bg-[#10B981] items-end" : "bg-[#E2E8F0] items-start"
        }`}
      >
        <View className="w-4 h-4 rounded-full bg-white shadow-sm" />
      </View>
      <Text className="text-[14px] text-slate-700 flex-1">{label}</Text>
    </Pressable>
  );
}

export function BossProfileView() {
  const showToast = useUiStore((s) => s.showToast);

  const [langOpen, setLangOpen] = useState(false);


  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const { data, isLoading, refetch } = useBossProfileQuery();
  const updateMutation = useUpdateBossProfileMutation();
  const { form, setField } = useEditableForm(data?.profile);

  if (isLoading) return <LoadingState label="Profil ýüklenýär..." />;
  if (!data || !form) return <ErrorState onRetry={() => refetch()} />;

  const {
    fullName,
    roleTitle,
    phone,
    email,
    language,
    twoFactorEnabled,
    notifOrders,
    notifLate,
    notifCashier,
    notifDigest,
  } = form;
  const setFullName = setField("fullName");
  const setRoleTitle = setField("roleTitle");
  const setPhone = setField("phone");
  const setEmail = setField("email");
  const setLanguage = setField("language");
  const setTwoFactorEnabled = setField("twoFactorEnabled");
  const setNotifOrders = setField("notifOrders");
  const setNotifLate = setField("notifLate");
  const setNotifCashier = setField("notifCashier");
  const setNotifDigest = setField("notifDigest");

  const handleSave = async () => {
    if (!fullName.trim() || !phone.trim()) {
      showToast("Adyňyzy we telefonyňyzy giriziň", "error");
      return;
    }
    try {
      await updateMutation.mutateAsync(form);
      showToast("Profil ýatda saklandy", "success");
    } catch (err) {
      showToast(apiErrorText(err, "Profili ýatda saklap bolmady"), "error");
    }
  };

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-col sm:flex-row sm:items-end justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Profil</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Şahsy Hasap & Sazlamalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil we Hasap
          </Text>
          <Text className="text-[14px] text-slate-muted mt-1">
            {fullName} — {roleTitle}. Şahsy maglumatlar, howpsuzlyk, bildirişler we hasap gözegçiligi.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          icon={<Save size={15} color="#FFFFFF" />}
          size="sm"
          loading={updateMutation.isPending}
          onPress={handleSave}
        />
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <View className="w-full lg:flex-1 gap-3 lg:gap-4">
          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Şahsy maglumatlar
            </Text>

            <View className="flex-row items-center gap-4">
              <View className="relative">
                <Avatar name={fullName} size="lg" accent />
                <View className="w-6 h-6 rounded-full bg-white border border-slate-border items-center justify-center absolute -bottom-0.5 -right-0.5 shadow-sm">
                  <Camera size={12} color="#475569" />
                </View>
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="text-[16px] font-bold text-slate-ink">
                  {fullName}
                </Text>
                <View className="flex-row items-center flex-wrap gap-2">
                  <Text className="text-[12px] text-slate-muted">
                    Başlyk / Esasy Eýesi (Admin)
                  </Text>
                  <Badge label="Aktiw hasap" variant="success" />
                </View>
                <View className="flex-row items-center gap-2 mt-1">
                  <Pressable
                    onPress={() => notConnected("Profil suraty")}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                  >
                    <ImageIcon size={13} color="#475569" />
                    <Text className="text-[12px] font-medium text-slate-ink">
                      Suraty üýtget
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => notConnected("Profil suraty")}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border border-brand/30 bg-white active:bg-brand-light"
                  >
                    <Trash2 size={13} color="#DC2626" />
                    <Text className="text-[12px] font-medium text-[#DC2626]">
                      Aýyr
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            <View className="gap-3">
              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ady we familiýasy
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Wezipesi / Rol
                  </Text>
                  <TextInput
                    value={roleTitle}
                    onChangeText={setRoleTitle}
                    className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                </View>
              </View>

              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Telefon belgi
                  </Text>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    E-poçta salgysy
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
                  />
                </View>
              </View>

              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ulgam dili
                  </Text>
                  <Pressable
                    onPress={() => setLangOpen((o) => !o)}
                    accessibilityRole="button"
                    className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 bg-white"
                  >
                    <Text className="text-[14px] text-slate-ink">{language}</Text>
                    <ChevronDown size={14} color="#64748B" />
                  </Pressable>
                  {langOpen && (
                    <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                      {LANG_OPTIONS.map((opt) => (
                        <Pressable
                          key={opt}
                          onPress={() => {
                            setLanguage(opt);
                            setLangOpen(false);
                          }}
                          className={`px-3 py-2 border-b border-slate-100 ${
                            opt === language ? "bg-brand-light" : "bg-white"
                          }`}
                        >
                          <Text
                            className={`text-[12px] ${
                              opt === language
                                ? "font-semibold text-brand"
                                : "text-slate-ink"
                            }`}
                          >
                            {opt}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                <View className="flex-1 justify-end">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Hasap döredilen senesi
                  </Text>
                  <View className="h-11 lg:h-9 justify-center">
                    <Text className="text-[14px] font-medium text-slate-ink">
                      {data.createdLabel}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Card>

          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Giriş we Howpsuzlyk
            </Text>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Giriş paroly
              </Text>
              <View className="flex-row items-center gap-2.5">
                <View className="flex-1 border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 justify-center bg-slate-canvas">
                  <Text className="text-[14px] tracking-widest text-slate-ink">
                    ••••••••••••
                  </Text>
                </View>
                <Pressable
                  onPress={() => setPasswordModalOpen(true)}
                  accessibilityRole="button"
                  className="px-3.5 h-11 lg:h-9 rounded-[8px] border border-slate-border bg-white active:bg-slate-50 items-center justify-center"
                >
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    Paroly üýtget
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center justify-between gap-3 pt-1">
              <Text className="text-[14px] font-medium text-slate-ink flex-1">
                Iki basgançakly barlag (2FA - WhatsApp / SMS)
              </Text>
              <Pressable
                accessibilityLabel="Iki basgançakly barlag"
                onPress={() => setTwoFactorEnabled((v) => !v)}
                accessibilityRole="switch"
                accessibilityState={{ checked: twoFactorEnabled }}
              >
                <View
                  className={`w-10 h-5 rounded-full p-0.5 justify-center ${
                    twoFactorEnabled
                      ? "bg-[#10B981] items-end"
                      : "bg-[#E2E8F0] items-start"
                  }`}
                >
                  <View className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </View>
              </Pressable>
            </View>

            <View className="flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
              <View className="flex-1">
                <Text className="text-[11px] text-slate-muted">
                  Soňky giren wagty
                </Text>
                <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                  {data.lastLoginLabel}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-[11px] text-slate-muted">
                  Aktiw gurluşlar
                </Text>
                <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                  {data.devicesLabel}
                </Text>
              </View>
            </View>
          </Card>
        </View>

        <View className="w-full lg:flex-1 gap-3 lg:gap-4">
          <Card className="gap-3">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Bildiriş Sazlamalary
            </Text>
            <View className="mb-1">
              <Text className="text-[14px] font-semibold text-slate-ink">
                Ulgam we WhatsApp habarnamalary
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Haýsy amallardan soňra WhatsApp-a we panele habar gelmelidigini saýlaň
              </Text>
            </View>

            <SwitchRow
              label="Täze sargyt we satuw bolanda (WhatsApp + Panel)"
              value={notifOrders}
              onToggle={() => setNotifOrders((v) => !v)}
            />
            <SwitchRow
              label="Işgär gijikmelerinde gyssagly duýduryş"
              value={notifLate}
              onToggle={() => setNotifLate((v) => !v)}
            />
            <SwitchRow
              label="Gündelik kassanyň ýapylmagy we Z-atçot"
              value={notifCashier}
              onToggle={() => setNotifCashier((v) => !v)}
            />
            <SwitchRow
              label="Hepdelik we aýlyk hasabat jemlemesi (E-poçta)"
              value={notifDigest}
              onToggle={() => setNotifDigest((v) => !v)}
            />
          </Card>

          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Başlygyň CRM Aktiwligi & Gözegçilik Hasabaty
            </Text>

            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[115px] rounded-[10px] border border-slate-border bg-slate-canvas/70 p-3">
                <Text className="text-[11px] text-slate-muted">
                  Berlen görkezmeler
                </Text>
                <Text className="text-[16px] font-bold text-slate-ink mt-1">
                  {data.stats.directivesThisMonth} sany{" "}
                  <Text className="text-[11px] font-normal text-slate-muted">
                    (Şu aý)
                  </Text>
                </Text>
              </View>

              <View className="flex-1 min-w-[115px] rounded-[10px] border border-slate-border bg-slate-canvas/70 p-3">
                <Text className="text-[11px] text-slate-muted">
                  Tassyklanan bonuslar
                </Text>
                <Text className="text-[16px] font-bold text-slate-ink mt-1">
                  {formatTmt(data.stats.approvedBonusesTmt)}
                </Text>
              </View>

            </View>

            <View className="gap-2.5">
              <Text className="text-[14px] font-semibold text-slate-ink">
                Soňky amallar
              </Text>
              {data.activity.map((item) => (
                <View
                  key={`${item.time}-${item.text}`}
                  className="flex-row items-start gap-2.5"
                >
                  <View className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5" />
                  <Text className="w-[88px] text-[12px] text-slate-muted">
                    {item.time}
                  </Text>
                  <Text className="flex-1 text-[12px] font-medium text-slate-700 leading-5">
                    {item.text}
                  </Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={() => setActivityModalOpen(true)}
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-slate-border bg-white active:bg-slate-50 rounded-[8px] min-h-[44px] lg:min-h-[36px] px-3"
            >
              <Clock size={14} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Ähli aktiwlik taryhyny gör
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      <PasswordChangeModal
        visible={passwordModalOpen}
        title="Başlyk giriş paroly"
        onClose={() => setPasswordModalOpen(false)}
      />

      <ModalSheet
        visible={activityModalOpen}
        title="Aktiwlik taryhy"
        subtitle="Başlyk hasabynyň soňky amallary"
        onClose={() => setActivityModalOpen(false)}
      >
        <View className="gap-3">
          {data.activity.map((item) => (
            <View
              key={`${item.time}-${item.text}`}
              className="p-3 rounded-[10px] border border-slate-border bg-slate-canvas"
            >
              <Text className="text-[11px] font-semibold text-slate-muted">
                {item.time}
              </Text>
              <Text className="text-[14px] font-medium text-slate-ink mt-0.5">
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
