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
  ChevronDown,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Send,
  ShieldCheck,
  Truck,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useChangePasswordMutation,
  useDeliveryProfileQuery,
  useUpdateDeliveryProfileMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Ady we familiýasyny giriziň"),
  phone: z.string().trim().min(6, "Telefon belgisini giriziň"),
  telegram: z.string().trim().min(2, "Telegram ulanyjy adyny giriziň"),
  email: z.string().trim().email("Dogry e-poçta giriziň"),
  driverLicense: z.string().trim().min(4, "Sürüjilik şahadatnamasyny giriziň"),
  language: z.enum(["Türkmençe (TM)", "Rusça (RU)"]),
  whatsappCustomerUpdates: z.boolean(),
  telegramRouteAlerts: z.boolean(),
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

export function DeliveryProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useDeliveryProfileQuery();
  const updateMutation = useUpdateDeliveryProfileMutation();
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
      fullName: "Serdar Nurmyradow",
      phone: "+993 65 44-66-88",
      telegram: "@serdar_saylan",
      email: "serdar.n@saylanmebel.tm",
      driverLicense: "B, C • TM-2019-88412",
      language: "Türkmençe (TM)",
      whatsappCustomerUpdates: true,
      telegramRouteAlerts: true,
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
        driverLicense: data.driverLicense,
        language: data.language,
        whatsappCustomerUpdates: data.notifications.whatsappCustomerUpdates,
        telegramRouteAlerts: data.notifications.telegramRouteAlerts,
        soundOnNewOrder: data.notifications.soundOnNewOrder,
      });
    }
  }, [data, reset]);

  const watchedFullName = watch("fullName");
  const watchedPhone = watch("phone");
  const watchedTelegram = watch("telegram");
  const watchedEmail = watch("email");

  const initials = (watchedFullName || "Serdar Nurmyradow")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const onSaveProfile = async (values: ProfileFormValues) => {
    try {
      const res = await updateMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        telegram: values.telegram,
        email: values.email,
        driverLicense: values.driverLicense,
        language: values.language,
        notifications: {
          whatsappCustomerUpdates: values.whatsappCustomerUpdates,
          telegramRouteAlerts: values.telegramRouteAlerts,
          soundOnNewOrder: values.soundOnNewOrder,
        },
      });
      showToast(res.message, "success");
    } catch {
      showToast("Profil maglumatlaryny saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handlePasswordSubmit = async () => {
    if (!currentPassword.trim() || newPassword.trim().length < 6) {
      showToast("Azyndan 6 nyşanly täze açar söz giriziň", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Täze açar sözler gabat gelmeýär", "error");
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
      showToast("Açar söz üstünlikli üýtgedildi", "success");
    } catch {
      showToast("Açar sözi üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Şahsy profil ýüklenýär..." />
      </View>
    );
  }

  return (
    <View
      className="crm-grid crm-split-rev gap-3 lg:gap-4"
      style={{ flexDirection: isWide ? "row" : "column" }}
    >
      <Card
        className="rounded-[12px] gap-4"
        style={isWide ? { flex: 36 } : undefined}
      >
        <View className="items-center gap-2.5 pt-2">
          <Pressable
            onPress={() =>
              setAvatarToneIdx((idx) => (idx + 1) % avatarTones.length)
            }
            className="relative"
          >
            <View
              className="w-24 h-24 rounded-full items-center justify-center border-4 border-[#FEF2F2]"
              style={{ backgroundColor: avatarTones[avatarToneIdx] }}
            >
              <Text className="text-[28px] font-bold text-white">
                {initials}
              </Text>
            </View>
            <View className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white border border-slate-border items-center justify-center shadow-sm">
              <Camera size={14} color="#991B1B" />
            </View>
          </Pressable>

          <View className="items-center">
            <Text className="text-[19px] font-bold text-slate-ink">
              {watchedFullName}
            </Text>
            <Text className="text-[12.5px] text-slate-muted mt-0.5">
              {data.position}
            </Text>
          </View>

          <View className="flex-row items-center gap-2 flex-wrap justify-center">
            <View className="px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-brand/20">
              <Text className="text-[11.5px] font-semibold text-brand">
                {data.roleBadge}
              </Text>
            </View>
            <View className="px-2.5 py-1 rounded-full bg-[#F1F5F9]">
              <Text className="text-[11.5px] font-semibold text-slate-600">
                {data.employeeCode}
              </Text>
            </View>
          </View>

          <View className="px-3 py-1 rounded-full bg-[#DCFCE7] flex-row items-center gap-1.5">
            <View className="w-2 h-2 rounded-full bg-[#10B981]" />
            <Text className="text-[11.5px] font-semibold text-[#15803D]">
              Ýolda / Işde (08:45-den bäri)
            </Text>
          </View>
        </View>

        <View className="flex-row flex-wrap gap-2.5">
          <View className="flex-1 min-w-[120px] p-3 rounded-[10px] bg-[#F8FAFC] border border-slate-border">
            <Text className="text-[11.5px] text-slate-muted">
              Kanagatlylyk
            </Text>
            <Text className="text-[16px] font-bold text-[#10B981] mt-0.5">
              {data.satisfactionPct}%
            </Text>
          </View>
          <View className="flex-1 min-w-[120px] p-3 rounded-[10px] bg-[#F8FAFC] border border-slate-border">
            <Text className="text-[11.5px] text-slate-muted">
              Şu aýky bonus
            </Text>
            <Text className="text-[16px] font-bold text-slate-ink mt-0.5">
              {formatTmt(data.monthlyBonusTmt)}
            </Text>
          </View>
          <View className="flex-1 min-w-[120px] p-3 rounded-[10px] bg-[#F8FAFC] border border-slate-border">
            <Text className="text-[11.5px] text-slate-muted">
              Aýlyk gurnama
            </Text>
            <Text className="text-[16px] font-bold text-slate-ink mt-0.5">
              {data.monthlyInstallations} sargyt
            </Text>
          </View>
        </View>

        <View className="gap-2.5 border-t border-slate-border pt-4">
          <View className="flex-row items-center gap-2.5">
            <Phone size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">{watchedPhone}</Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <Send size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">{watchedTelegram}</Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <Mail size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">{watchedEmail}</Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <Truck size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">
              {data.assignedVehicle}
            </Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <Clock size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">{data.schedule}</Text>
          </View>
          <View className="flex-row items-center gap-2.5">
            <Calendar size={15} color="#64748B" />
            <Text className="text-[14px] text-slate-ink">
              Işe başlan senesi: {data.startDate}
            </Text>
          </View>
        </View>
      </Card>

      <View className="gap-3 lg:gap-4" style={isWide ? { flex: 64 } : undefined}>
        <Card className="rounded-[12px] gap-4">
          <View className="flex-row items-center justify-between pb-3 border-b border-slate-border">
            <View>
              <Text className="text-[16px] font-bold text-slate-ink">
                Şahsy maglumatlary redaktirlemek
              </Text>
              <Text className="text-[12.5px] text-slate-muted mt-0.5">
                Habarlaşmak we eltip berme profili üçin maglumatlar
              </Text>
            </View>
            <Award size={20} color="#991B1B" />
          </View>

          <View className="flex-row flex-wrap gap-4">
            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Doly ady we familiýasy
              </Text>
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    className="border border-slate-border rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
                  />
                )}
              />
              {errors.fullName ? (
                <Text className="text-[11.5px] text-red-600">
                  {errors.fullName.message}
                </Text>
              ) : null}
            </View>

            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Telefon belgisi
              </Text>
              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    className="border border-slate-border rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
                  />
                )}
              />
              {errors.phone ? (
                <Text className="text-[11.5px] text-red-600">
                  {errors.phone.message}
                </Text>
              ) : null}
            </View>

            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Telegram
              </Text>
              <Controller
                control={control}
                name="telegram"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    className="border border-slate-border rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
                  />
                )}
              />
            </View>

            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                E-poçta
              </Text>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    keyboardType="email-address"
                    className="border border-slate-border rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
                  />
                )}
              />
            </View>

            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Sürüjilik şahadatnamasy
              </Text>
              <Controller
                control={control}
                name="driverLicense"
                render={({ field: { onChange, value } }) => (
                  <View className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 bg-[#F8FAFC]">
                    <CreditCard size={15} color="#64748B" />
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      className="flex-1 min-w-0 py-2.5 text-[14px] text-slate-ink"
                    />
                  </View>
                )}
              />
            </View>

            <View className="flex-1 min-w-[230px] gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Ulgam dili
              </Text>
              <Controller
                control={control}
                name="language"
                render={({ field: { onChange, value } }) => (
                  <View>
                    <Pressable
                      onPress={() => setLangDropdownOpen((v) => !v)}
                      className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] bg-[#F8FAFC]"
                    >
                      <Text className="text-[14px] text-slate-ink">
                        {value}
                      </Text>
                      <ChevronDown size={16} color="#64748B" />
                    </Pressable>
                    {langDropdownOpen ? (
                      <View className="mt-1 border border-slate-border rounded-[10px] bg-white overflow-hidden">
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <Pressable
                            key={opt}
                            onPress={() => {
                              onChange(opt);
                              setLangDropdownOpen(false);
                            }}
                            className={`px-3.5 py-2.5 flex-row items-center justify-between ${
                              value === opt ? "bg-[#FEF2F2]" : "bg-white"
                            }`}
                          >
                            <Text
                              className={`text-[14px] ${
                                value === opt
                                  ? "font-semibold text-brand"
                                  : "text-slate-ink"
                              }`}
                            >
                              {opt}
                            </Text>
                            {value === opt ? (
                              <Check size={14} color="#991B1B" />
                            ) : null}
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                )}
              />
            </View>
          </View>

          <View className="gap-3 border-t border-slate-border pt-4">
            <Text className="text-[14px] font-bold text-slate-ink">
              Şahsy habarnama sazlamalary
            </Text>

            <Controller
              control={control}
              name="whatsappCustomerUpdates"
              render={({ field: { onChange, value } }) => (
                <View className="flex-row items-center justify-between">
                  <Text className="text-[14px] text-slate-700 flex-1 pr-3">
                    WhatsApp / SMS arkaly müşderi habarlary
                  </Text>
                  <BurgundyToggle
                    value={value}
                    onChange={onChange}
                    accessibilityLabel="WhatsApp habarlary"
                  />
                </View>
              )}
            />

            <Controller
              control={control}
              name="telegramRouteAlerts"
              render={({ field: { onChange, value } }) => (
                <View className="flex-row items-center justify-between">
                  <Text className="text-[14px] text-slate-700 flex-1 pr-3">
                    Telegram marşrut we bonus habarlary
                  </Text>
                  <BurgundyToggle
                    value={value}
                    onChange={onChange}
                    accessibilityLabel="Telegram habarlary"
                  />
                </View>
              )}
            />

            <Controller
              control={control}
              name="soundOnNewOrder"
              render={({ field: { onChange, value } }) => (
                <View className="flex-row items-center justify-between">
                  <Text className="text-[14px] text-slate-700 flex-1 pr-3">
                    Täze eltip berme sargydy gelende sesli duýduryş
                  </Text>
                  <BurgundyToggle
                    value={value}
                    onChange={onChange}
                    accessibilityLabel="Sesli duýduryş"
                  />
                </View>
              )}
            />
          </View>

          <View className="flex-row justify-end pt-2">
            <Button
              label="Üýtgeşmeleri ýatda sakla"
              loading={updateMutation.isPending}
              onPress={handleSubmit(onSaveProfile)}
            />
          </View>
        </Card>

        <Card className="rounded-[12px] flex-row items-center justify-between flex-wrap gap-3">
          <View className="flex-row items-center gap-3 flex-1 min-w-[220px]">
            <View className="w-10 h-10 rounded-[10px] bg-[#FEF2F2] items-center justify-center">
              <ShieldCheck size={20} color="#991B1B" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-bold text-slate-ink">
                Giriş we Howpsuzlyk
              </Text>
              <Text className="text-[12.5px] text-slate-muted mt-0.5">
                Soňky giriş: {data.lastLogin}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => setPasswordModalOpen(true)}
            className="flex-row items-center gap-2 px-4 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-brand bg-white active:bg-[#FEF2F2]"
          >
            <KeyRound size={15} color="#991B1B" />
            <Text className="text-[14px] font-semibold text-brand">
              Açar sözi üýtgetmek
            </Text>
          </Pressable>
        </Card>
      </View>

      <ModalSheet
        visible={passwordModalOpen}
        title="Açar sözi üýtgetmek"
        subtitle="Serdar Nurmyradow • Eltip beriji / Ussa"
        onClose={() => setPasswordModalOpen(false)}
      >
        <View className="gap-3.5 py-1">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Häzirki açar söz
            </Text>
            <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 bg-[#F8FAFC]">
              <TextInput
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrent}
                placeholder="••••••••"
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 py-2.5 text-[14px] text-slate-ink"
              />
              <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowCurrent((v) => !v)}>
                {showCurrent ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </Pressable>
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Täze açar söz
            </Text>
            <View className="flex-row items-center border border-slate-border rounded-[10px] px-3 bg-[#F8FAFC]">
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Azyndan 6 nyşan"
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 py-2.5 text-[14px] text-slate-ink"
              />
              <Pressable className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center" accessibilityRole="button" accessibilityLabel="Paroly görkez ýa-da gizle" onPress={() => setShowNew((v) => !v)}>
                {showNew ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </Pressable>
            </View>
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Täze açar sözi tassyklaň
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showNew}
              placeholder="Gaýtadan giriziň"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <Button
            label="Açar sözi sakla"
            loading={changePasswordMutation.isPending}
            onPress={handlePasswordSubmit}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
