import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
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
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantProfileQuery,
  useChangePasswordMutation,
  useUpdateAccountantProfileMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Ady we familiýasyny giriziň"),
  phone: z.string().trim().min(6, "Telefon belgisini giriziň"),
  telegram: z.string().trim().min(2, "Telegram ulanyjy adyny giriziň"),
  email: z.string().trim().email("Dogry e-poçta giriziň"),
  language: z.enum(["Türkmençe (TM)", "Rusça (RU)"]),
  whatsappReports: z.boolean(),
  telegramTigerAlerts: z.boolean(),
  soundOnPayment: z.boolean(),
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
        value ? "bg-[#991B1B]" : "bg-slate-300"
      }`}
    >
      <View
        className={`w-[18px] h-[18px] rounded-full bg-white ${
          value ? "self-end" : "self-start"
        }`}
      />
    </Pressable>
  );
}

export function AccountantProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useAccountantProfileQuery();
  const updateMutation = useUpdateAccountantProfileMutation();
  const changePasswordMutation = useChangePasswordMutation();

  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [avatarToneIdx, setAvatarToneIdx] = useState(0);

  const avatarTones = ["#991B1B", "#7F1D1D", "#0F766E"];

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: "Aýjemal Gurbanowa",
      phone: "+993 65 33-55-77",
      telegram: "@ayjemal_saylan",
      email: "ayjemal.g@saylanmebel.tm",
      language: "Türkmençe (TM)",
      whatsappReports: true,
      telegramTigerAlerts: true,
      soundOnPayment: true,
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
        whatsappReports: data.notifications.whatsappReports,
        telegramTigerAlerts: data.notifications.telegramTigerAlerts,
        soundOnPayment: data.notifications.soundOnPayment,
      });
    }
  }, [data, reset]);

  const watchedFullName = watch("fullName");
  const watchedPhone = watch("phone");
  const watchedTelegram = watch("telegram");
  const watchedEmail = watch("email");

  const initials = (watchedFullName || "Aýjemal Gurbanowa")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const onSaveProfile = async (values: ProfileFormValues) => {
    try {
      await updateMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        telegram: values.telegram,
        email: values.email,
        language: values.language,
        notifications: {
          whatsappReports: values.whatsappReports,
          telegramTigerAlerts: values.telegramTigerAlerts,
          soundOnPayment: values.soundOnPayment,
        },
      });
      showToast("Şahsy maglumatlaryňyz üstünlikli ýatda saklandy", "success");
    } catch {
      showToast("Maglumatlary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword.trim() || !newPassword.trim()) {
      showToast("Häzirki we täze paroly giriziň", "error");
      return;
    }
    if (newPassword.trim().length < 6) {
      showToast("Täze parol azyndan 6 nyşan bolmaly", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Täze parollar gabat gelmeýär", "error");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordModalOpen(false);
      showToast("Parolyňyz üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading && !data) {
    return <LoadingState label="Şahsy profil ýüklenýär..." />;
  }

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Şahsy profil
          </Text>
        </View>
        <Text className="text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Profil &amp; Şahsy maglumatlar
        </Text>
        <Text className="text-[13px] text-slate-muted">
          Buhgalter işgär hasaby, aragatnaşyk maglumatlary, iş tertibi we şahsy
          duýduryş sazlamalary.
        </Text>
      </View>

      {/* Main Content: 2 Columns */}
      <View
        className="gap-5"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        {/* Left Identity Card */}
        <Card
          className="w-full"
          style={isWide ? { width: 340 } : undefined}
        >
          <View className="items-center">
            <View className="relative">
              <View
                className="w-24 h-24 rounded-full items-center justify-center"
                style={{ backgroundColor: avatarTones[avatarToneIdx] }}
              >
                <Text className="text-[28px] font-bold text-white">
                  {initials || "AG"}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setAvatarToneIdx((i) => (i + 1) % avatarTones.length);
                  showToast("Profil surat reňki täzelendi", "info");
                }}
                accessibilityRole="button"
                accessibilityLabel="Suraty üýtgetmek"
                className="w-8 h-8 rounded-full bg-white border border-slate-200 items-center justify-center absolute bottom-0 right-0 shadow-sm"
              >
                <Camera size={14} color="#1E293B" />
              </Pressable>
            </View>

            <Text className="text-[18px] font-bold text-slate-ink mt-3.5 text-center">
              {watchedFullName || "Aýjemal Gurbanowa"}
            </Text>

            <View className="flex-row items-center gap-2 mt-1.5">
              <View className="px-2.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#991B1B]/20">
                <Text className="text-[11.5px] font-semibold text-[#991B1B]">
                  {data?.roleBadge || "Baş buhgalter"}
                </Text>
              </View>
              <Text className="text-[12px] font-semibold text-slate-500">
                {data?.employeeCode || "SK-2020-003"}
              </Text>
            </View>

            <Text className="text-[12.5px] text-slate-muted mt-1 text-center">
              {data?.position || "Baş buhgalter (Maliýe & Audit)"}
            </Text>
          </View>

          {/* Mini KPI Row */}
          <View className="flex-row gap-2.5 mt-5">
            <View className="flex-1 bg-slate-50 border border-slate-200 rounded-[10px] p-3 items-center">
              <ShieldCheck size={16} color="#059669" />
              <Text className="text-[17px] font-bold text-slate-ink mt-1">
                {data?.monthlyAccuracyPct ?? 100}%
              </Text>
              <Text className="text-[11px] text-slate-500 mt-0.5">
                Swerka takyklygy
              </Text>
            </View>

            <View className="flex-1 bg-slate-50 border border-slate-200 rounded-[10px] p-3 items-center">
              <Award size={16} color="#991B1B" />
              <Text className="text-[16px] font-bold text-slate-ink mt-1">
                {formatTmt(data?.monthlySalaryTmt ?? 6500)}
              </Text>
              <Text className="text-[11px] text-slate-500 mt-0.5">
                Aýlyk zähmet haky
              </Text>
            </View>
          </View>

          {/* Contact & Work Details */}
          <View className="border-t border-slate-200 mt-5 pt-4 gap-3">
            <View className="flex-row items-center gap-2.5">
              <Phone size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-700">{watchedPhone}</Text>
            </View>
            <View className="flex-row items-center gap-2.5">
              <Send size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-700">
                {watchedTelegram}
              </Text>
            </View>
            <View className="flex-row items-center gap-2.5">
              <Mail size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-700">{watchedEmail}</Text>
            </View>
            <View className="flex-row items-center gap-2.5">
              <Clock size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-700">
                {data?.schedule || "Duşenbe–Şenbe, 09:00–18:00"}
              </Text>
            </View>
            <View className="flex-row items-center gap-2.5">
              <Calendar size={15} color="#64748B" />
              <Text className="text-[13px] text-slate-700">
                Işe başlan senesi: {data?.startDate || "15 Mart 2020"}
              </Text>
            </View>
          </View>

          <View className="border-t border-slate-200 mt-4 pt-3 flex-row items-center gap-2">
            <CheckCircle2 size={14} color="#10B981" />
            <Text className="text-[11.5px] text-slate-500 flex-1">
              Soňky giriş: {data?.lastLogin || "Şu gün, 09:00 (Windows PC)"}
            </Text>
          </View>
        </Card>

        {/* Right Edit Form Card */}
        <Card className="w-full flex-1">
          <Text className="text-[16px] font-bold text-slate-ink">
            Şahsy maglumatlary redaktirlemek
          </Text>
          <Text className="text-[12.5px] text-slate-muted mt-0.5">
            Aragatnaşyk maglumatlaryňyzy, ulgam dilini we duýduryş
            sazlamalaryňyzy täzeläň
          </Text>

          <View className="gap-4 mt-5">
            <View className="flex-row flex-wrap gap-3">
              {/* Full Name */}
              <View className="flex-1 min-w-[220px]">
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Ady we familiýasy
                </Text>
                <Controller
                  control={control}
                  name="fullName"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="Aýjemal Gurbanowa"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-200 rounded-[10px] px-3.5 h-10 text-[13.5px] text-slate-ink bg-white"
                    />
                  )}
                />
                {errors.fullName ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.fullName.message}
                  </Text>
                ) : null}
              </View>

              {/* Phone */}
              <View className="flex-1 min-w-[220px]">
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Telefon belgisi
                </Text>
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="+993 65 33-55-77"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-200 rounded-[10px] px-3.5 h-10 text-[13.5px] text-slate-ink bg-white"
                    />
                  )}
                />
                {errors.phone ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.phone.message}
                  </Text>
                ) : null}
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3">
              {/* Telegram */}
              <View className="flex-1 min-w-[220px]">
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Telegram ulanyjy ady
                </Text>
                <Controller
                  control={control}
                  name="telegram"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="@ayjemal_saylan"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-200 rounded-[10px] px-3.5 h-10 text-[13.5px] text-slate-ink bg-white"
                    />
                  )}
                />
                {errors.telegram ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.telegram.message}
                  </Text>
                ) : null}
              </View>

              {/* Email */}
              <View className="flex-1 min-w-[220px]">
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  E-poçta (Email)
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
                      placeholder="ayjemal.g@saylanmebel.tm"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-200 rounded-[10px] px-3.5 h-10 text-[13.5px] text-slate-ink bg-white"
                    />
                  )}
                />
                {errors.email ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.email.message}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Language Select */}
            <View className="max-w-[320px]">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Ulgam dili
              </Text>
              <Controller
                control={control}
                name="language"
                render={({ field: { onChange, value } }) => (
                  <View>
                    <Pressable
                      onPress={() => setLangDropdownOpen((v) => !v)}
                      className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3.5 h-10 bg-white"
                    >
                      <Text className="text-[13.5px] text-slate-ink">
                        {value}
                      </Text>
                      <ChevronDown size={15} color="#64748B" />
                    </Pressable>
                    {langDropdownOpen ? (
                      <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <Pressable
                            key={opt}
                            onPress={() => {
                              onChange(opt);
                              setLangDropdownOpen(false);
                            }}
                            className={`px-3.5 py-2.5 border-b border-slate-100 ${
                              value === opt ? "bg-[#FEF2F2]" : "bg-white"
                            }`}
                          >
                            <Text
                              className={`text-[13px] ${
                                value === opt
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
                )}
              />
            </View>

            {/* Notifications */}
            <View className="border-t border-slate-200 pt-4 gap-3.5">
              <Text className="text-[14px] font-bold text-slate-ink">
                Şahsy duýduryş sazlamalary
              </Text>

              <Controller
                control={control}
                name="whatsappReports"
                render={({ field: { onChange, value } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-slate-ink">
                        WhatsApp maliýe hasabatlary
                      </Text>
                      <Text className="text-[12px] text-slate-muted">
                        Gündelik we aýlyk balans jemlerini WhatsApp-da almak
                      </Text>
                    </View>
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="WhatsApp maliýe hasabatlary"
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="telegramTigerAlerts"
                render={({ field: { onChange, value } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-slate-ink">
                        Telegram Logo Tiger ERP duýduryşlary
                      </Text>
                      <Text className="text-[12px] text-slate-muted">
                        Swerka disbalansy ýa-da gyssagly töleglerde habar almak
                      </Text>
                    </View>
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Telegram Logo Tiger ERP duýduryşlary"
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="soundOnPayment"
                render={({ field: { onChange, value } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-slate-ink">
                        Täze tölegde sesli duýduryş
                      </Text>
                      <Text className="text-[12px] text-slate-muted">
                        Kassadan ýa-da bankdan täze töleg gelende ses çykarmak
                      </Text>
                    </View>
                    <BurgundyToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Täze tölegde sesli duýduryş"
                    />
                  </View>
                )}
              />
            </View>

            {/* Footer Action Buttons */}
            <View className="border-t border-slate-200 pt-4 flex-row flex-wrap items-center justify-between gap-3">
              <Button
                label="Paroly üýtgetmek"
                variant="secondary"
                size="md"
                onPress={() => setPasswordModalOpen(true)}
                icon={<KeyRound size={15} color="#1E293B" />}
              />

              <Button
                label="Üýtgeşmeleri ýatda sakla"
                variant="primary"
                size="md"
                loading={updateMutation.isPending}
                onPress={handleSubmit(onSaveProfile)}
                icon={<Check size={15} color="#FFFFFF" strokeWidth={2.5} />}
              />
            </View>
          </View>
        </Card>
      </View>

      {/* Change Password Modal */}
      <ModalSheet
        visible={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Hasap parolyny üýtgetmek"
        subtitle="Hasabyňyzyň howpsuzlygy üçin güýçli parol saýlaň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Häzirki parol
            </Text>
            <View className="flex-row items-center border border-slate-200 rounded-[10px] px-3.5 h-10 bg-white">
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrent}
                placeholder="Häzirki parolyňyzy giriziň"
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
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Täze parol
            </Text>
            <View className="flex-row items-center border border-slate-200 rounded-[10px] px-3.5 h-10 bg-white">
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Azyndan 6 nyşan"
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
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Täze paroly tassyklaň
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showNew}
              placeholder="Täze paroly gaýtadan giriziň"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 h-10 text-[13.5px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row gap-2.5 pt-1">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                fullWidth
                onPress={() => setPasswordModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Paroly täzele"
                variant="primary"
                fullWidth
                loading={changePasswordMutation.isPending}
                onPress={handleChangePassword}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
