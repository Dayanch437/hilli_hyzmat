import React, { useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Phone,
  QrCode,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { ENABLE_DEMO_LOGIN } from "@/config/env";
import { loginRequest } from "@/lib/api";
import { getAmbientCanvasStyle, getGlassSurfaceStyle } from "@/lib/liquidGlass";
import { DEMO_USERS, useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { ROLE_LABELS, ROLE_ROUTES, UserRole } from "@/types/auth";

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Telefon belgi ýa-da Işgär ID boş bolup bilmez"),
  password: z
    .string()
    .min(4, "Parol azyndan 4 simwoldan ybarat bolmaly"),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const { token, user, isHydrated, setSession } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<"username" | "password" | null>(
    null
  );
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
      rememberMe: false,
    },
  });

  useEffect(() => {
    if (isHydrated && token && user) {
      router.replace(ROLE_ROUTES[user.role]);
    }
  }, [isHydrated, token, user]);

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const result = await loginRequest({
        username: values.username,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      await setSession(result.token, result.user, values.rememberMe ?? false);
      showToast(`Hoş geldiňiz, ${result.user.name}!`, "success");
      router.replace(ROLE_ROUTES[result.user.role]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Telefon belgi ýa-da parol nädogry";
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQrConfirmRole = async (role: UserRole) => {
    const demoUser = DEMO_USERS[role];
    setQrModalOpen(false);
    setSubmitting(true);
    try {
      const result = await loginRequest({
        username: demoUser.phone,
        password: "saylan2026",
        rememberMe: true,
      });
      await setSession(result.token, result.user, true);
      showToast(`${ROLE_LABELS[role]} paneline girildi`, "success");
      router.replace(ROLE_ROUTES[result.user.role]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Girişde näsazlyk ýüze çykdy";
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isHydrated || (token && user)) {
    return (
      <View className="flex-1 bg-white items-center justify-center">
        <LoadingState label="Saýlan Mebel CRM açylýar..." />
      </View>
    );
  }

  const heroOverlayStyle =
    Platform.OS === "web"
      ? ({
          backgroundImage:
            "linear-gradient(105deg, rgba(138, 12, 22, 0.94) 0%, rgba(116, 14, 22, 0.78) 42%, rgba(44, 18, 16, 0.42) 100%)",
        } as object)
      : { backgroundColor: "rgba(116, 14, 22, 0.74)" };

  const cardShadowStyle =
    Platform.OS === "web"
      ? ({
          boxShadow: "0 12px 42px rgba(15, 23, 42, 0.08)",
        } as object)
      : {
          shadowColor: "#0F172A",
          shadowOpacity: 0.08,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        };

  const heroLogoGlowStyle =
    Platform.OS === "web"
      ? ({
          filter:
            "drop-shadow(0 0 1px rgba(255,255,255,0.95)) drop-shadow(0 0 2px rgba(255,255,255,0.7))",
        } as object)
      : undefined;

  return (
    <View className="flex-1 flex-row bg-white">
      {/* Left Brand Hero Panel (Desktop) */}
      {isDesktop && (
        <View className="w-1/2 relative overflow-hidden">
          <ImageBackground
            source={require("../assets/images/login-hero.jpg")}
            resizeMode="cover"
            className="flex-1 justify-between px-12 py-10"
          >
            {/* Deep burgundy left-to-right gradient matching mockup */}
            <View className="absolute inset-0" style={heroOverlayStyle} />

            {/* Top Brand Lockup using official S emblem + Saýlan wordmark */}
            <View className="relative z-10 flex-row items-center gap-3">
              <Image
                source={require("../assets/images/logo-saylan.png")}
                style={[{ width: 52, height: 64 }, heroLogoGlowStyle]}
                resizeMode="contain"
                accessibilityLabel="Saýlan S emblem"
              />
              <View className="justify-center">
                <Image
                  source={require("../assets/images/saylan-wordmark.png")}
                  style={[{ width: 158, height: 42 }, heroLogoGlowStyle]}
                  resizeMode="contain"
                  accessibilityLabel="Saýlan since 2020"
                />
                <Text className="text-[12px] text-white/85 font-normal tracking-wide mt-0.5 ml-0.5">
                  since 2020 • Mebel CRM
                </Text>
              </View>
            </View>

            {/* Center Headline */}
            <View className="relative z-10 max-w-[440px]">
              <Text className="text-[44px] font-bold text-white leading-[50px] tracking-tight">
                Döwrebap{"\n"}Işgärler Ulgamy
              </Text>
              <Text className="text-[15px] text-white/90 font-normal mt-4 leading-6">
                Saylan Mebel dükanynyň dolandyryş we işgär platformasy.
              </Text>
            </View>

            {/* Bottom Footer Caption */}
            <View className="relative z-10 border-t border-white/20 pt-4">
              <Text className="text-[12px] text-white/80">
                Dükanyňyzy we işgärleriňizi islendik ýerden dolandyryň.
              </Text>
            </View>
          </ImageBackground>
        </View>
      )}

      {/* Right Auth Panel */}
      <ScrollView
        style={getAmbientCanvasStyle()}
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: isDesktop ? 40 : 20,
          paddingVertical: isDesktop ? 24 : 18,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Bar: Mobile Logo + Language Selector */}
        <View className="flex-row items-center justify-between relative z-20">
          {!isDesktop ? (
            <View className="flex-row items-center gap-2">
              <Image
                source={require("../assets/images/logo-saylan.png")}
                style={{ width: 30, height: 36 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan S emblem"
              />
              <View>
                <Image
                  source={require("../assets/images/saylan-wordmark.png")}
                  style={{ width: 96, height: 26 }}
                  resizeMode="contain"
                  accessibilityLabel="Saýlan since 2020"
                />
                <Text className="text-[10px] text-slate-muted leading-none mt-0.5">
                  since 2020 • Mebel CRM
                </Text>
              </View>
            </View>
          ) : (
            <View />
          )}

          <View className="relative">
            <Pressable
              onPress={() => setLangMenuOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Dil saýlamak"
              style={getGlassSurfaceStyle("pill")}
              className="liquid-btn flex-row items-center gap-2 px-3.5 py-2 rounded-full border min-h-[38px]"
            >
              <View className="w-3.5 h-2.5 rounded-[2px] bg-[#10B981]" />
              <Text className="text-[12px] font-medium text-slate-ink">
                Türkmençe (TM)
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>

            {langMenuOpen && (
              <View className="absolute right-0 top-[44px] w-[170px] bg-white border border-slate-border rounded-[10px] py-1 shadow-sm z-30">
                <Pressable
                  onPress={() => setLangMenuOpen(false)}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between px-3 py-2.5 bg-brand-light"
                >
                  <Text className="text-[12px] font-semibold text-brand">
                    Türkmençe (TM)
                  </Text>
                  <Check size={14} color="#991B1B" />
                </Pressable>
                <Pressable
                  onPress={() => {
                    setLangMenuOpen(false);
                    showToast("Rus dili ýakynda goşular", "info");
                  }}
                  accessibilityRole="button"
                  className="px-3 py-2.5"
                >
                  <Text className="text-[12px] text-slate-muted">
                    Русский (RU) · ýakynda
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* Centered Liquid Glass Auth Card */}
        <View className="items-center justify-center my-8">
          <View
            className="liquid-surface w-full max-w-[440px] border rounded-[22px] px-7 sm:px-9 pt-12 pb-9"
            style={[cardShadowStyle, getGlassSurfaceStyle("modal")]}
          >
            {/* Heading matching mockup typography (Inter Bold 700) */}
            <Text className="text-[34px] font-bold text-[#111827] text-center mb-12 tracking-tight">
              Giriş
            </Text>

            {/* Field 1: Telefon belgi ya-da Isgar ID */}
            <View className="mb-4">
              <Text className="text-[12px] font-semibold text-slate-ink mb-1.5">
                Telefon belgi ýa-da Işgär ID
              </Text>
              <Controller
                control={control}
                name="username"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    className={`flex-row items-center border rounded-[8px] px-3 h-11 bg-white ${
                      errors.username
                        ? "border-status-danger"
                        : focusedField === "username"
                        ? "border-brand"
                        : "border-slate-border"
                    }`}
                  >
                    <Phone size={16} color="#64748B" />
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => {
                        setFocusedField(null);
                        onBlur();
                      }}
                      placeholder="+993 65 12-34-56 ýa-da ID"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      className="flex-1 ml-2.5 text-[13px] text-slate-ink outline-none"
                    />
                  </View>
                )}
              />
              {errors.username ? (
                <Text className="text-[12px] text-status-danger mt-1">
                  {errors.username.message}
                </Text>
              ) : null}
            </View>

            {/* Field 2: Giris paroly */}
            <View className="mb-3">
              <Text className="text-[12px] font-semibold text-slate-ink mb-1.5">
                Giriş paroly
              </Text>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    className={`flex-row items-center border rounded-[8px] px-3 h-11 bg-white ${
                      errors.password
                        ? "border-status-danger"
                        : focusedField === "password"
                        ? "border-brand"
                        : "border-slate-border"
                    }`}
                  >
                    <Lock size={16} color="#64748B" />
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => {
                        setFocusedField(null);
                        onBlur();
                      }}
                      secureTextEntry={!showPassword}
                      placeholder="••••••••"
                      placeholderTextColor="#94A3B8"
                      returnKeyType="done"
                      onSubmitEditing={handleSubmit(onSubmit)}
                      className="flex-1 ml-2.5 text-[13px] text-slate-ink outline-none"
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel="Paroly görkezmek ýa-da gizlemek"
                      className="p-1.5"
                    >
                      {showPassword ? (
                        <Eye size={16} color="#64748B" />
                      ) : (
                        <EyeOff size={16} color="#64748B" />
                      )}
                    </Pressable>
                  </View>
                )}
              />
              {errors.password ? (
                <Text className="text-[12px] text-status-danger mt-1">
                  {errors.password.message}
                </Text>
              ) : null}
            </View>

            {/* Remember Me & Forgot Password */}
            <View className="flex-row items-center justify-between mb-5">
              <Controller
                control={control}
                name="rememberMe"
                render={({ field: { value, onChange } }) => (
                  <Pressable
                    onPress={() => onChange(!value)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: Boolean(value) }}
                    className="flex-row items-center gap-2 py-1"
                  >
                    <View
                      className={`w-4 h-4 rounded-[4px] border items-center justify-center ${
                        value
                          ? "bg-brand border-brand"
                          : "bg-white border-slate-300"
                      }`}
                    >
                      {value ? <Check size={11} color="#FFFFFF" /> : null}
                    </View>
                    <Text className="text-[12px] text-slate-600">
                      Meni ýatda sakla
                    </Text>
                  </Pressable>
                )}
              />
              <Pressable
                onPress={() => setForgotModalOpen(true)}
                accessibilityRole="button"
                className="py-1"
              >
                <Text className="text-[12px] font-medium text-slate-ink">
                  Paroly unutdyňyzmy?
                </Text>
              </Pressable>
            </View>

            {/* Primary Button #991B1B */}
            <Button
              label="Ulgama gir"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
              icon={<LogIn size={16} color="#FFFFFF" />}
              size="lg"
              fullWidth
            />

            {/* Divider: ye-da */}
            <View className="flex-row items-center gap-3 my-4">
              <View className="flex-1 h-[1px] bg-slate-border" />
              <Text className="text-[11px] text-slate-muted">ýa-da</Text>
              <View className="flex-1 h-[1px] bg-slate-border" />
            </View>

            {/* Secondary QR Code Button */}
            <Button
              label="QR-kod arkaly çalt giriş"
              variant="secondary"
              icon={<QrCode size={16} color="#1E293B" />}
              onPress={() => setQrModalOpen(true)}
              fullWidth
            />

            {/* Footer Link */}
            <Pressable
              onPress={() =>
                showToast(
                  "WhatsApp tassyklama kody telefonyňyza ugradyldy",
                  "success"
                )
              }
              accessibilityRole="button"
              className="mt-4 items-center py-1.5"
            >
              <Text className="text-[11px] font-medium text-slate-600">
                WhatsApp arkaly tassyklama bilen gir
              </Text>
            </Pressable>
          </View>
        </View>

        <View />
      </ScrollView>

      {/* QR Code Quick Login Modal */}
      <ModalSheet
        visible={qrModalOpen}
        title="QR-kod arkaly çalt giriş"
        subtitle="Mobil telefonyňyzdan Saýlan CRM programmasyny açyp skanirläň"
        onClose={() => setQrModalOpen(false)}
      >
        <View className="items-center py-4 gap-4">
          <View className="w-44 h-44 rounded-[14px] border-2 border-brand/25 bg-slate-canvas items-center justify-center">
            <QrCode size={108} color="#991B1B" />
          </View>
          <Text className="text-[13px] text-slate-muted text-center">
            QR kod 60 sekuntdan täzelenýär.
          </Text>
          {ENABLE_DEMO_LOGIN ? (
            <>
              <Button
                label="Başlyk hökmünde tassykla (Döwran S.)"
                onPress={() => handleQrConfirmRole("BOSS")}
                fullWidth
              />
              <View className="flex-row flex-wrap justify-center gap-2 pt-1">
                {(
                  [
                    "SATYJY",
                    "KASSIR",
                    "BUHGALTER",
                    "ELTIP_BERIJI",
                    "HR",
                    "SKLADCY",
                    "KOMMERSIYA_DIR",
                    "LOGISTIKACY",
                  ] as UserRole[]
                ).map((role) => (
                  <Pressable
                    key={role}
                    onPress={() => handleQrConfirmRole(role)}
                    accessibilityRole="button"
                    className="px-2.5 py-1.5 rounded-[8px] border border-slate-border bg-slate-canvas"
                  >
                    <Text className="text-[12px] font-medium text-slate-ink">
                      {ROLE_LABELS[role]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <Text className="text-[12px] text-slate-muted text-center">
              Mobil enjamyňyzda tassyklanylandan soň ulgama awtomatiki giriler.
            </Text>
          )}
        </View>
      </ModalSheet>

      {/* Forgot Password Modal */}
      <ModalSheet
        visible={forgotModalOpen}
        title="Paroly dikeltmek"
        subtitle="Täze parol almak üçin Başlyk ýa-da administrator bilen habarlaşyň"
        onClose={() => setForgotModalOpen(false)}
      >
        <View className="gap-4">
          <Text className="text-[14px] text-slate-600 leading-5">
            Howpsuzlyk sebäpli işgär parollary diňe Saýlan Mebel admin paneli
            ýa-da WhatsApp tassyklama arkaly täzelenýär.
          </Text>
          <Button
            label="WhatsApp arkaly kod ugrat"
            variant="whatsapp"
            onPress={() => {
              setForgotModalOpen(false);
              showToast("Dikeltme kody WhatsApp arkaly ugradyldy", "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
