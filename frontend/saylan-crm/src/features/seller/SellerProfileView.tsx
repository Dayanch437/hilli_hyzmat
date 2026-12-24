import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Trash2,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useChangePasswordMutation,
  useSellerProfileQuery,
  useUpdateSellerProfileMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import { SellerNotificationPrefs } from "@/types/crm";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Ady we familiýany giriziň"),
  phone: z.string().trim().min(8, "Telefon belgisini dogry giriziň"),
  email: z.string().trim().email("E-poçta salgysyny dogry giriziň"),
  language: z.enum(["Türkmençe (TM)", "Rusça (RU)"]),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const LANGUAGES: ("Türkmençe (TM)" | "Rusça (RU)")[] = [
  "Türkmençe (TM)",
  "Rusça (RU)",
];

export function SellerProfileView() {
  const showToast = useUiStore((s) => s.showToast);
  const { data: profile, isLoading } = useSellerProfileQuery();
  const updateProfileMutation = useUpdateSellerProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();

  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [notifications, setNotifications] = useState<SellerNotificationPrefs>({
    newDirective: true,
    checklistReminders: true,
    bonusApproved: true,
    lowStockAlert: false,
  });
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "Merdan Kulyýew",
      phone: "+993 65 44-55-66",
      email: "merdan.k@saylanmebel.com",
      language: "Türkmençe (TM)",
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        fullName: profile.fullName,
        phone: profile.phone,
        email: profile.email,
        language: profile.language,
      });
      setAvatarUri(profile.avatarUri ?? null);
      setTwoFactorEnabled(profile.twoFactorEnabled);
      setNotifications(profile.notifications);
    }
  }, [profile, reset]);

  const watchedFullName = watch("fullName");
  const watchedLanguage = watch("language");

  const handleSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateProfileMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        email: values.email,
        language: values.language,
        avatarUri,
        twoFactorEnabled,
        notifications,
      });
      showToast("Üýtgeşmeler üstünlikli ýatda saklandy", "success");
    } catch {
      showToast("Maglumatlary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handlePickPhoto = () => {
    if (Platform.OS === "web" && fileInputRef.current) {
      fileInputRef.current.click();
      return;
    }
    showToast("Profil suraty täzelendi", "info");
  };

  const handleWebAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setAvatarUri(url);
    showToast("Profil suraty saýlandy", "info");
  };

  const handleRemovePhoto = () => {
    setAvatarUri(null);
    showToast("Profil suraty aýryldy", "info");
  };

  const handleUpdatePassword = async () => {
    if (currentPassword.trim().length < 4) {
      showToast("Häzirki parolyňyzy giriziň", "error");
      return;
    }
    if (newPassword.trim().length < 4) {
      showToast("Täze parol azyndan 4 simwol bolmaly", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Täze parollar gabat gelenok", "error");
      return;
    }

    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setPasswordModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Giriş paroly üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !profile) {
    return <LoadingState label="Şahsy profil ýüklenýär..." />;
  }

  const kpi = profile?.kpi || {
    monthlySalesTmt: 114200,
    monthlyBonusTmt: 1200,
    attendanceDays: 22,
  };
  const recentActivity = profile?.recentActivity || [];
  const fullActivity = profile?.fullActivity || recentActivity;

  return (
    <View className="gap-5">
      {/* Header Row with Breadcrumb + Save CTA */}
      <View className="flex-row items-start justify-between flex-wrap gap-3">
        <View className="flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5 mb-1">
            <Pressable
              onPress={() => router.push("/seller/dashboard" as never)}
              accessibilityRole="link"
            >
              <Text className="text-[13px] font-medium text-slate-muted">
                Esasy
              </Text>
            </Pressable>
            <ChevronRight size={14} color="#94A3B8" />
            <Text className="text-[13px] font-semibold text-slate-ink">
              Şahsy Profil we Hasap
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil we Hasap
          </Text>
          <Text className="text-[13px] text-slate-muted mt-0.5">
            Merdan K. — Satyjy. Şahsy maglumatlar, bildirişler, iş aktiwligi we hasap howpsuzlygy.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          variant="primary"
          icon={<CheckCircle2 size={16} color="#FFFFFF" />}
          loading={updateProfileMutation.isPending}
          onPress={handleSubmit(handleSaveProfile)}
        />
      </View>

      {/* Main 2-Column Layout: Left 54% / Right 46% */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* LEFT COLUMN */}
        <View className="w-full lg:flex-[1.17] gap-5">
          {/* Card 1: Şahsy maglumatlar */}
          <Card>
            <Text className="text-[18px] font-bold text-slate-ink mb-4">
              Şahsy maglumatlar
            </Text>

            {/* Hidden web file input */}
            {Platform.OS === "web" ? (
              // @ts-ignore web-only native input element
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleWebAvatarChange}
              />
            ) : null}

            {/* Profile Header Row */}
            <View className="flex-row items-center gap-4 flex-wrap mb-5 pb-4 border-b border-slate-100">
              <View className="relative">
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={{ width: 68, height: 68, borderRadius: 34 }}
                    accessibilityLabel="Merdan Kulyýew profil suraty"
                  />
                ) : (
                  <View className="w-[68px] h-[68px] rounded-full bg-brand-light border border-brand-soft items-center justify-center">
                    <Avatar
                      name={watchedFullName || "Merdan Kulyýew"}
                      size="lg"
                      accent
                    />
                  </View>
                )}
                <Pressable
                  onPress={handlePickPhoto}
                  accessibilityRole="button"
                  accessibilityLabel="Suraty üýtget"
                  className="w-7 h-7 rounded-full bg-white border border-slate-border items-center justify-center absolute -bottom-0.5 -right-0.5 shadow-sm"
                >
                  <Camera size={13} color="#1E293B" />
                </Pressable>
              </View>

              <View className="flex-1 min-w-[200px] gap-2">
                <View>
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {watchedFullName || "Merdan Kulyýew"}
                  </Text>
                  <View className="flex-row items-center flex-wrap gap-2 mt-0.5">
                    <Text className="text-[12px] text-slate-muted">
                      {profile?.roleSubtitle || "Satyjy / Sergi zaly hünärmeni"}
                    </Text>
                    <Badge label="Aktiw hasap" variant="success" />
                  </View>
                </View>

                <View className="flex-row items-center gap-2 flex-wrap">
                  <Pressable
                    onPress={handlePickPhoto}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                  >
                    <Camera size={13} color="#475569" />
                    <Text className="text-[12px] font-semibold text-slate-ink">
                      Suraty üýtget
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleRemovePhoto}
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-red-50"
                  >
                    <Trash2 size={13} color="#EF4444" />
                    <Text className="text-[12px] font-semibold text-slate-ink">
                      Aýyr
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* 2-Column Profile Form */}
            <View className="gap-4">
              {/* Row 1 */}
              <View className="flex-col sm:flex-row gap-3.5">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ady we familiýasy
                  </Text>
                  <Controller
                    control={control}
                    name="fullName"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[13px] text-slate-ink bg-white outline-none"
                      />
                    )}
                  />
                  {errors.fullName ? (
                    <Text className="text-[11px] text-status-danger mt-1">
                      {errors.fullName.message}
                    </Text>
                  ) : null}
                </View>

                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Wezipesi / Rol
                  </Text>
                  <TextInput
                    value={profile?.role || "Satyjy"}
                    editable={false}
                    className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[13px] text-slate-muted bg-slate-canvas outline-none"
                  />
                </View>
              </View>

              {/* Row 2 */}
              <View className="flex-col sm:flex-row gap-3.5">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Telefon belgi
                  </Text>
                  <Controller
                    control={control}
                    name="phone"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="phone-pad"
                        className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[13px] text-slate-ink bg-white outline-none"
                      />
                    )}
                  />
                  {errors.phone ? (
                    <Text className="text-[11px] text-status-danger mt-1">
                      {errors.phone.message}
                    </Text>
                  ) : null}
                </View>

                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    E-poçta salgysy
                  </Text>
                  <Controller
                    control={control}
                    name="email"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[13px] text-slate-ink bg-white outline-none"
                      />
                    )}
                  />
                  {errors.email ? (
                    <Text className="text-[11px] text-status-danger mt-1">
                      {errors.email.message}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Row 3 */}
              <View className="flex-col sm:flex-row gap-3.5">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ulgam dili
                  </Text>
                  <Pressable
                    onPress={() => setLangDropdownOpen((v) => !v)}
                    accessibilityRole="button"
                    className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 h-11 bg-white active:bg-slate-50"
                  >
                    <Text className="text-[13px] font-medium text-slate-ink">
                      {watchedLanguage}
                    </Text>
                    <ChevronDown size={16} color="#64748B" />
                  </Pressable>
                  {langDropdownOpen ? (
                    <View className="mt-1.5 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                      {LANGUAGES.map((lang) => (
                        <Pressable
                          key={lang}
                          onPress={() => {
                            setValue("language", lang);
                            setLangDropdownOpen(false);
                          }}
                          className={`px-3.5 py-2.5 border-b border-slate-100 ${
                            watchedLanguage === lang
                              ? "bg-brand-light"
                              : "active:bg-slate-50"
                          }`}
                        >
                          <Text
                            className={`text-[13px] ${
                              watchedLanguage === lang
                                ? "font-semibold text-brand"
                                : "text-slate-ink"
                            }`}
                          >
                            {lang}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>

                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Işe başlan senesi
                  </Text>
                  <TextInput
                    value={profile?.startedAt || "15 Mart 2023"}
                    editable={false}
                    className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[13px] text-slate-muted bg-slate-canvas outline-none"
                  />
                </View>
              </View>
            </View>
          </Card>

          {/* Card 2: Giriş we Howpsuzlyk */}
          <Card>
            <Text className="text-[18px] font-bold text-slate-ink mb-4">
              Giriş we Howpsuzlyk
            </Text>

            <View className="gap-4">
              {/* Password Row */}
              <View>
                <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                  Giriş paroly
                </Text>
                <View className="flex-row items-center gap-2.5 flex-wrap">
                  <TextInput
                    value="••••••••••••"
                    editable={false}
                    secureTextEntry
                    className="flex-1 min-w-[180px] border border-slate-border rounded-[10px] px-3.5 h-11 text-[14px] text-slate-ink bg-white outline-none"
                  />
                  <Button
                    label="Paroly üýtget"
                    variant="secondary"
                    size="sm"
                    onPress={() => setPasswordModalOpen(true)}
                  />
                </View>
              </View>

              {/* 2FA Toggle */}
              <View className="flex-row items-center justify-between gap-3 py-2 border-y border-slate-100">
                <Text className="text-[13px] font-semibold text-slate-ink flex-1">
                  Iki basgançakly barlag (2FA - WhatsApp / SMS)
                </Text>
                <Switch
                  value={twoFactorEnabled}
                  onValueChange={setTwoFactorEnabled}
                  trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* Session Metadata Footer */}
              <View className="flex-col sm:flex-row gap-4 pt-0.5">
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-muted">
                    Soňky giren wagty
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                    {profile?.lastLogin ||
                      "Şu gün, 08:55 (Aşgabat, PC / Chrome)"}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-medium text-slate-muted">
                    Aktiw gurluşlar
                  </Text>
                  <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                    {profile?.activeDevices ||
                      "Şu kompýuter (Aktiw) • iPhone 14 (Aşgabat)"}
                  </Text>
                </View>
              </View>
            </View>
          </Card>
        </View>

        {/* RIGHT COLUMN */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Card 3: Bildiriş Sazlamalary */}
          <Card>
            <Text className="text-[18px] font-bold text-slate-ink mb-2">
              Bildiriş Sazlamalary
            </Text>
            <Text className="text-[13px] font-semibold text-slate-ink">
              Ulgam we WhatsApp habarnamalary
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5 mb-4">
              Haýsy amallardan soňra WhatsApp-a we panele habar gelmelidigini saýlaň
            </Text>

            <View className="gap-3.5">
              {(
                [
                  {
                    key: "newDirective",
                    label:
                      "Başlykdan täze görkezme gelende (WhatsApp + Panel)",
                  },
                  {
                    key: "checklistReminders",
                    label: "Gündelik iş (Check-list) ýatlatmalary",
                  },
                  {
                    key: "bonusApproved",
                    label: "Täze bonus tassyklananda habar ber",
                  },
                  {
                    key: "lowStockAlert",
                    label: "Sklad galyndylary azalanda duýduryş",
                  },
                ] as { key: keyof SellerNotificationPrefs; label: string }[]
              ).map((item) => (
                <View
                  key={item.key}
                  className="flex-row items-center gap-3 py-1"
                >
                  <Switch
                    value={notifications[item.key]}
                    onValueChange={(val) =>
                      setNotifications((prev) => ({
                        ...prev,
                        [item.key]: val,
                      }))
                    }
                    trackColor={{ false: "#CBD5E1", true: "#10B981" }}
                    thumbColor="#FFFFFF"
                  />
                  <Text className="text-[13px] font-medium text-slate-ink flex-1">
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          {/* Card 4: Satyjynyň CRM Aktiwligi we Iş Hasabaty */}
          <Card>
            <Text className="text-[18px] font-bold text-slate-ink mb-4">
              Satyjynyň CRM Aktiwligi we Iş Hasabaty
            </Text>

            {/* 3 Mini KPI Boxes */}
            <View className="flex-row flex-wrap gap-2.5 mb-4">
              <View className="flex-1 min-w-[110px] bg-slate-canvas border border-slate-border rounded-[10px] p-3">
                <Text className="text-[11px] text-slate-muted">
                  Şu aýky satuw
                </Text>
                <Text className="text-[15px] font-bold text-slate-ink mt-1">
                  {formatTmt(kpi.monthlySalesTmt)}
                </Text>
              </View>
              <View className="flex-1 min-w-[110px] bg-slate-canvas border border-slate-border rounded-[10px] p-3">
                <Text className="text-[11px] text-slate-muted">
                  Gazanylan bonus
                </Text>
                <Text className="text-[15px] font-bold text-slate-ink mt-1">
                  {formatTmt(kpi.monthlyBonusTmt)}
                </Text>
              </View>
              <View className="flex-1 min-w-[110px] bg-slate-canvas border border-slate-border rounded-[10px] p-3">
                <Text className="text-[11px] text-slate-muted">
                  Gatnaşyk (Şu aý)
                </Text>
                <Text className="text-[15px] font-bold text-slate-ink mt-1">
                  {kpi.attendanceDays} gün
                </Text>
              </View>
            </View>

            {/* Recent Activity Timeline */}
            <Text className="text-[13px] font-bold text-slate-ink mb-2.5">
              Soňky amallar
            </Text>
            <View className="gap-2.5 mb-4">
              {recentActivity.map((act) => (
                <View
                  key={act.id}
                  className="flex-row items-start gap-2.5"
                >
                  <View className="w-2 h-2 rounded-full bg-brand mt-1.5" />
                  <Text className="text-[12px] text-slate-ink flex-1 leading-4">
                    <Text className="font-semibold">{act.timestamp}</Text> —{" "}
                    {act.text}
                  </Text>
                </View>
              ))}
            </View>

            <Button
              label="Ähli aktiwlik taryhyny gör"
              variant="secondary"
              icon={<Clock size={15} color="#475569" />}
              onPress={() => setActivityModalOpen(true)}
              fullWidth
            />
          </Card>
        </View>
      </View>

      {/* Change Password Modal */}
      <ModalSheet
        visible={passwordModalOpen}
        title="Giriş parolyny üýtgetmek"
        subtitle="Hasabyňyzyň howpsuzlygy üçin güýçli parol saýlaň"
        onClose={() => setPasswordModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Häzirki parol
            </Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder="••••••••"
              className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Täze parol
            </Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="Azyndan 4 simwol"
              className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Täze paroly tassyklaň
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Täze paroly gaýtalaň"
              className="border border-slate-border rounded-[10px] px-3.5 h-11 text-[14px] text-slate-ink bg-white outline-none"
            />
          </View>
          <Button
            label="Paroly täzele"
            loading={changePasswordMutation.isPending}
            onPress={handleUpdatePassword}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Full Activity History Modal */}
      <ModalSheet
        visible={activityModalOpen}
        title="Ähli aktiwlik taryhy"
        subtitle="Merdan Kulyýew (Satyjy) — Dekabr 2026 amallary"
        onClose={() => setActivityModalOpen(false)}
      >
        <View className="gap-3">
          {fullActivity.map((act) => (
            <View
              key={act.id}
              className="p-3 rounded-[10px] border border-slate-border bg-slate-canvas flex-row items-start gap-2.5"
            >
              <View className="w-2 h-2 rounded-full bg-brand mt-1.5" />
              <View className="flex-1">
                <Text className="text-[12px] font-bold text-slate-ink">
                  {act.timestamp}
                </Text>
                <Text className="text-[13px] text-slate-600 mt-0.5">
                  {act.text}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
