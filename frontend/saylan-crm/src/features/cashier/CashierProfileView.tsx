import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Award,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Phone,
  Send,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCashierProfileQuery,
  useChangePasswordMutation,
  useUpdateCashierProfileMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Ady we familiýasyny giriziň"),
  phone: z.string().trim().min(6, "Telefon belgisini giriziň"),
  telegram: z.string().trim().min(2, "Telegram ulanyjy adyny giriziň"),
  email: z.string().trim().email("Dogry e-poçta giriziň"),
  language: z.enum(["Türkmençe (TM)", "Rusça (RU)"]),
  whatsappDirectives: z.boolean(),
  telegramUrgent: z.boolean(),
  soundOnNewOrder: z.boolean(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const LANGUAGE_OPTIONS: ("Türkmençe (TM)" | "Rusça (RU)")[] = [
  "Türkmençe (TM)",
  "Rusça (RU)",
];

function BurgundyToggle({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      className={`w-[40px] h-[22px] rounded-full p-0.5 justify-center ${
        value ? "bg-brand" : "bg-slate-300"
      }`}
    >
      <View
        className={`w-[18px] h-[18px] rounded-full bg-white ${
          value ? "self-end" : "self-start"
        }`}
        style={{
          shadowColor: "#0F172A",
          shadowOpacity: 0.16,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

export function CashierProfileView() {
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierProfileQuery();
  const updateMutation = useUpdateCashierProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();

  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [avatarInitialsMode, setAvatarInitialsMode] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "Aýna Meredowa",
      phone: "+993 64 55-22-11",
      telegram: "@ayna_saylan",
      email: "ayna.m@saylanmebel.tm",
      language: "Türkmençe (TM)",
      whatsappDirectives: true,
      telegramUrgent: true,
      soundOnNewOrder: true,
    },
  });

  useEffect(() => {
    if (data) {
      reset({
        fullName: data.fullName,
        phone: data.phone,
        telegram: data.telegram,
        email: data.email,
        language: data.language,
        whatsappDirectives: data.notifications.whatsappDirectives,
        telegramUrgent: data.notifications.telegramUrgent,
        soundOnNewOrder: data.notifications.soundOnNewOrder,
      });
    }
  }, [data, reset]);

  const watchedFullName = watch("fullName");
  const watchedPhone = watch("phone");
  const watchedTelegram = watch("telegram");

  const onSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        telegram: values.telegram,
        email: values.email,
        language: values.language,
        notifications: {
          whatsappDirectives: values.whatsappDirectives,
          telegramUrgent: values.telegramUrgent,
          soundOnNewOrder: values.soundOnNewOrder,
        },
      });
      showToast("Şahsy maglumatlaryňyz üstünlikli ýatda saklandy", "success");
    } catch {
      showToast("Maglumatlary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword.trim() || newPassword.trim().length < 4) {
      showToast("Häzirki paroly we azyndan 4 simwolly täze paroly giriziň", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Täze parollar gabat gelmeýär", "error");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordModalOpen(false);
      showToast("Parolyňyz üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly çalyşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleChangeAvatar = () => {
    setAvatarInitialsMode((prev) => (prev + 1) % 3);
    showToast("Profil suraty täzelendi", "success");
  };

  if (isLoading && !data) {
    return <LoadingState label="Şahsy profil ýüklenýär..." />;
  }

  const profile = data ?? {
    fullName: "Aýna Meredowa",
    employeeCode: "#SYL-014",
    roleBadge: "Kassir • Esasy dükan",
    position: "Kassir • Esasy kassa",
    phone: "+993 64 55-22-11",
    telegram: "@ayna_saylan",
    email: "ayna.m@saylanmebel.tm",
    schedule: "09:00 – 19:00 • Duş – Şen",
    startDate: "14 Mart 2024",
    monthlyKpiPct: 100,
    monthlyBonusTmt: 950,
    language: "Türkmençe (TM)" as const,
    lastLogin: "Şu gün 08:50 • Dükan Wi-Fi",
    notifications: {
      whatsappDirectives: true,
      telegramUrgent: true,
      soundOnNewOrder: true,
    },
  };

  const initials = (watchedFullName || profile.fullName)
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const avatarBgStyles = [
    "bg-[#FDE8E8] border-[#FCA5A5]",
    "bg-[#ECFDF5] border-[#A7F3D0]",
    "bg-[#EFF6FF] border-[#BFDBFE]",
  ];
  const avatarTextStyles = ["text-brand", "text-[#047857]", "text-[#1D4ED8]"];

  return (
    <View className="flex-col lg:flex-row gap-5 items-start">
      {/* Left Card (32%): Profile Summary Card */}
      <Card className="w-full lg:flex-[32]">
        <View className="items-center pt-2 pb-5 border-b border-slate-100">
          {/* Large Circular Avatar with Camera Overlay */}
          <View className="relative">
            <View
              className={`w-[116px] h-[116px] rounded-full border-2 items-center justify-center ${avatarBgStyles[avatarInitialsMode]}`}
            >
              <Text
                className={`text-[36px] font-bold ${avatarTextStyles[avatarInitialsMode]}`}
              >
                {initials || "AM"}
              </Text>
            </View>
            <Pressable
              onPress={handleChangeAvatar}
              accessibilityRole="button"
              accessibilityLabel="Suraty çalyş"
              className="w-8 h-8 rounded-full bg-white border border-slate-border items-center justify-center absolute bottom-0.5 right-0.5 active:bg-slate-50"
              style={{
                shadowColor: "#0F172A",
                shadowOpacity: 0.1,
                shadowRadius: 4,
                shadowOffset: { width: 0, height: 2 },
                elevation: 3,
              }}
            >
              <Camera size={15} color="#475569" />
            </Pressable>
          </View>

          <Text className="text-[20px] font-bold text-slate-ink mt-4 text-center">
            {watchedFullName || profile.fullName}
          </Text>

          <View className="bg-brand px-3.5 py-1 rounded-full mt-2">
            <Text className="text-[12px] font-semibold text-white">
              {profile.roleBadge}
            </Text>
          </View>

          <Text className="text-[12px] text-slate-muted mt-2">
            Işgär ID: {profile.employeeCode}
          </Text>
        </View>

        {/* Stats List */}
        <View className="py-4 gap-3 border-b border-slate-100">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Calendar size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-600">
                Işe başlan senesi:
              </Text>
            </View>
            <Text className="text-[13px] font-semibold text-slate-ink">
              {profile.startDate}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <CheckCircle2 size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-600">Şu aýky KPI:</Text>
            </View>
            <Text className="text-[13px] font-bold text-[#10B981]">
              {profile.monthlyKpiPct}%
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Award size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-600">Şu aýky bonus:</Text>
            </View>
            <Text className="text-[13px] font-bold text-slate-ink">
              {formatTmt(profile.monthlyBonusTmt)}
            </Text>
          </View>
        </View>

        {/* Verified Contacts */}
        <View className="py-4 gap-3">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Phone size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-600">WhatsApp:</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Text className="text-[13px] font-semibold text-slate-ink">
                {watchedPhone || profile.phone}
              </Text>
              <Check size={14} color="#10B981" />
            </View>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Send size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-600">Telegram:</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Text className="text-[13px] font-semibold text-slate-ink">
                {watchedTelegram || profile.telegram}
              </Text>
              <Check size={14} color="#10B981" />
            </View>
          </View>
        </View>

        {/* Bottom Change Photo Button */}
        <View className="pt-2">
          <Button
            label="Suraty çalyş"
            variant="secondary"
            icon={<Camera size={15} color="#1E293B" />}
            onPress={handleChangeAvatar}
            fullWidth
          />
        </View>
      </Card>

      {/* Right Column (68%) */}
      <View className="w-full lg:flex-[68] gap-5">
        {/* Top Card: Şahsy maglumatlar */}
        <Card>
          <Text className="text-[17px] font-semibold text-slate-ink mb-4">
            Şahsy maglumatlar
          </Text>

          <View className="gap-4">
            {/* Row 1 */}
            <View className="flex-col md:flex-row gap-4">
              <View className="flex-1">
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Ady we familiýasy
                </Text>
                <Controller
                  control={control}
                  name="fullName"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="Ady we familiýasy"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-border bg-white rounded-[10px] px-3.5 h-11 text-[13.5px] text-slate-ink outline-none"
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
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Wezipesi
                </Text>
                <View className="border border-slate-border bg-slate-canvas rounded-[10px] px-3.5 h-11 justify-center">
                  <Text className="text-[13.5px] text-slate-600">
                    {profile.position}
                  </Text>
                </View>
              </View>
            </View>

            {/* Row 2 */}
            <View className="flex-col md:flex-row gap-4">
              <View className="flex-1">
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Telefon belgisi (WhatsApp)
                </Text>
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="+993 64 55-22-11"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-border bg-white rounded-[10px] px-3.5 h-11 text-[13.5px] text-slate-ink outline-none"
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
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Telegram ulanyjy ady
                </Text>
                <Controller
                  control={control}
                  name="telegram"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="@ayna_saylan"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-border bg-white rounded-[10px] px-3.5 h-11 text-[13.5px] text-slate-ink outline-none"
                    />
                  )}
                />
                {errors.telegram ? (
                  <Text className="text-[11px] text-status-danger mt-1">
                    {errors.telegram.message}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Row 3 */}
            <View className="flex-col md:flex-row gap-4">
              <View className="flex-1">
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  E-poçta
                </Text>
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { value, onChange } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="ayna.m@saylanmebel.tm"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-border bg-white rounded-[10px] px-3.5 h-11 text-[13.5px] text-slate-ink outline-none"
                    />
                  )}
                />
                {errors.email ? (
                  <Text className="text-[11px] text-status-danger mt-1">
                    {errors.email.message}
                  </Text>
                ) : null}
              </View>

              <View className="flex-1">
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Iş tertibi
                </Text>
                <View className="border border-slate-border bg-slate-canvas rounded-[10px] px-3.5 h-11 justify-center">
                  <Text className="text-[13.5px] text-slate-600">
                    {profile.schedule}
                  </Text>
                </View>
              </View>
            </View>

            {/* Save Button */}
            <View className="items-end pt-1">
              <Button
                label="Üýtgetmeleri ýatda sakla"
                loading={updateMutation.isPending}
                onPress={handleSubmit(onSaveProfile)}
              />
            </View>
          </View>
        </Card>

        {/* Bottom Card: Bildirişler & Howpsuzlyk */}
        <Card>
          <Text className="text-[17px] font-semibold text-slate-ink mb-4">
            Bildirişler & Howpsuzlyk
          </Text>

          <View className="flex-col md:flex-row gap-6">
            {/* Left Side: Bildiriş sazlamalary (3 Burgundy ON toggles) */}
            <View className="flex-1 gap-3.5">
              <Text className="text-[13px] font-semibold text-slate-ink mb-0.5">
                Bildiriş sazlamalary
              </Text>

              <Controller
                control={control}
                name="whatsappDirectives"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center gap-3">
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="WhatsApp arkaly başlygyň görkezmeleri"
                    />
                    <Text className="text-[13px] text-slate-ink flex-1">
                      WhatsApp arkaly başlygyň görkezmeleri
                    </Text>
                  </View>
                )}
              />

              <Controller
                control={control}
                name="telegramUrgent"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center gap-3">
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Telegram gyssagly bildirişleri"
                    />
                    <Text className="text-[13px] text-slate-ink flex-1">
                      Telegram gyssagly bildirişleri
                    </Text>
                  </View>
                )}
              />

              <Controller
                control={control}
                name="soundOnNewOrder"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center gap-3">
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Täze sargyt gelende sesli duýduryş"
                    />
                    <Text className="text-[13px] text-slate-ink flex-1">
                      Täze sargyt gelende sesli duýduryş
                    </Text>
                  </View>
                )}
              />
            </View>

            {/* Divider on Desktop */}
            <View className="hidden md:flex w-[1px] bg-slate-100" />

            {/* Right Side: Howpsuzlyk & Dil */}
            <View className="flex-1 gap-3">
              <Text className="text-[13px] font-semibold text-slate-ink">
                Howpsuzlyk & Dil
              </Text>

              <Controller
                control={control}
                name="language"
                render={({ field: { value, onChange } }) => (
                  <View>
                    <Text className="text-[12px] font-medium text-slate-600 mb-1.5">
                      Ulgam dili
                    </Text>
                    <Pressable
                      onPress={() => setLangDropdownOpen((v) => !v)}
                      accessibilityRole="button"
                      className="flex-row items-center justify-between bg-white border border-slate-border rounded-[10px] px-3.5 h-10 active:bg-slate-50"
                    >
                      <Text className="text-[13px] text-slate-ink">{value}</Text>
                      <ChevronDown size={15} color="#64748B" />
                    </Pressable>
                    {langDropdownOpen ? (
                      <View className="mt-1 bg-white border border-slate-border rounded-[10px] overflow-hidden">
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <Pressable
                            key={opt}
                            onPress={() => {
                              onChange(opt);
                              setLangDropdownOpen(false);
                            }}
                            className={`flex-row items-center justify-between px-3.5 py-2 ${
                              opt === value ? "bg-[#FDF2F2]" : "active:bg-slate-50"
                            }`}
                          >
                            <Text
                              className={`text-[13px] ${
                                opt === value
                                  ? "font-semibold text-brand"
                                  : "text-slate-ink"
                              }`}
                            >
                              {opt}
                            </Text>
                            {opt === value ? (
                              <Check size={14} color="#991B1B" />
                            ) : null}
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                )}
              />

              <View className="flex-row items-center gap-1.5">
                <Info size={13} color="#64748B" />
                <Text className="text-[12px] text-slate-muted flex-1">
                  Soňky giriş: {profile.lastLogin}
                </Text>
              </View>

              <View className="self-start pt-1">
                <Button
                  label="Paroly çalyş"
                  variant="secondary"
                  size="sm"
                  icon={<KeyRound size={14} color="#1E293B" />}
                  onPress={() => setPasswordModalOpen(true)}
                />
              </View>
            </View>
          </View>
        </Card>
      </View>

      {/* Change Password Modal */}
      <ModalSheet
        visible={passwordModalOpen}
        title="Paroly çalyş"
        subtitle="Hasap howpsuzlygy üçin täze güýçli parol saýlaň"
        onClose={() => setPasswordModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
              Häzirki parol
            </Text>
            <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 h-11">
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrent}
                placeholder="Häzirki parolyňyz"
                placeholderTextColor="#94A3B8"
                className="flex-1 text-[13.5px] text-slate-ink outline-none"
              />
              <Pressable onPress={() => setShowCurrent((v) => !v)}>
                {showCurrent ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </Pressable>
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
              Täze parol
            </Text>
            <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 h-11">
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Azyndan 4 simwol"
                placeholderTextColor="#94A3B8"
                className="flex-1 text-[13.5px] text-slate-ink outline-none"
              />
              <Pressable onPress={() => setShowNew((v) => !v)}>
                {showNew ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </Pressable>
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
              Täze paroly tassykla
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showNew}
              placeholder="Täze paroly gaýtadan giriziň"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[13.5px] text-slate-ink outline-none"
            />
          </View>

          <Button
            label="Paroly täzele"
            loading={changePasswordMutation.isPending}
            onPress={handleChangePassword}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
