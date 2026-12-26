import React, { useEffect, useState } from "react";
import {
  Image,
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
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Phone,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { loginRequest } from "@/lib/api";
import { getAmbientCanvasStyle, getGlassSurfaceStyle } from "@/lib/liquidGlass";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { landingRoute } from "@/lib/access";

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Telefon belgi ýa-da Işgär ID giriziň"),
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
      router.replace((landingRoute(user) ?? "/") as never);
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
      router.replace((landingRoute(result.user) ?? "/") as never);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Telefon belgi ýa-da parol nädogry";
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
            "linear-gradient(108deg, rgba(128, 14, 22, 0.92) 0%, rgba(104, 14, 20, 0.76) 46%, rgba(36, 16, 16, 0.44) 100%)",
        } as object)
      : { backgroundColor: "rgba(116, 14, 22, 0.76)" };

  const cardShadowStyle =
    Platform.OS === "web"
      ? ({
          boxShadow: "0 14px 40px rgba(15, 23, 42, 0.08)",
        } as object)
      : {
          shadowColor: "#0F172A",
          shadowOpacity: 0.08,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 4,
        };

  const getFieldBoxStyle = (field: "username" | "password", hasError: boolean) => {
    if (Platform.OS !== "web") return undefined;
    if (hasError) {
      return {
        boxShadow: "0 0 0 3px rgba(239, 68, 68, 0.14)",
        transition: "border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease",
      } as object;
    }
    if (focusedField === field) {
      return {
        boxShadow: "0 0 0 3px rgba(153, 27, 27, 0.12)",
        transition: "border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease",
      } as object;
    }
    return {
      transition: "border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease",
    } as object;
  };

  const webInputResetStyle =
    Platform.OS === "web"
      ? ({ outlineStyle: "none", outlineWidth: 0 } as object)
      : undefined;

  return (
    <View
      className="flex-1 flex-row bg-white"
      style={
        Platform.OS === "web"
          ? ({ minHeight: "100vh", width: "100%" } as object)
          : undefined
      }
    >
      {isDesktop && (
        <View
          className="w-1/2 relative overflow-hidden bg-[#1A0D0E]"
          style={
            Platform.OS === "web"
              ? ({ minHeight: "100vh", alignSelf: "stretch" } as object)
              : { alignSelf: "stretch" }
          }
        >
          <Image
            source={require("../assets/images/login-hero.jpg")}
            resizeMode="cover"
            accessibilityLabel=""
            style={[
              {
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: "100%",
                height: "100%",
                transform: [{ scale: 1.08 }],
              },
              Platform.OS === "web"
                ? ({ objectFit: "cover", objectPosition: "center" } as object)
                : null,
            ]}
          />

          <View className="absolute inset-0" style={heroOverlayStyle} />

          <View className="relative z-10 flex-1 justify-between px-12 py-10">
            {/* Pure white transparent assets avoid dark-on-dark halo artifacts */}
            <View className="flex-row items-center gap-3.5">
              <Image
                source={require("../assets/images/logo-saylan-white.png")}
                style={{ width: 46, height: 58 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan logotipi"
              />
              <View className="justify-center">
                <Image
                  source={require("../assets/images/saylan-wordmark-white.png")}
                  style={{ width: 152, height: 42 }}
                  resizeMode="contain"
                  accessibilityLabel="Saýlan since 2020"
                />
                <Text className="text-[12px] text-white/80 font-medium tracking-wide mt-0.5 ml-0.5">
                  Mebel CRM
                </Text>
              </View>
            </View>

            <View className="max-w-[420px]">
              <Text className="text-[42px] font-bold text-white leading-[48px] tracking-tight">
                Döwrebap{"\n"}Işgärler Ulgamy
              </Text>
              <Text className="text-[15px] text-white/85 font-normal mt-4 leading-6">
                Saýlan Mebel dükanynyň gündelik iş we dolandyryş ulgamy.
              </Text>
            </View>

            <View className="border-t border-white/15 pt-4">
              <Text className="text-[12px] text-white/75">
                © 2020–2026 Saýlan Mebel
              </Text>
            </View>
          </View>
        </View>
      )}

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
        <View className="flex-row items-center justify-between">
          {!isDesktop ? (
            <View className="flex-row items-center gap-2.5">
              <Image
                source={require("../assets/images/logo-saylan.png")}
                style={{ width: 30, height: 38 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan logotipi"
              />
              <Image
                source={require("../assets/images/saylan-wordmark.png")}
                style={{ width: 102, height: 28 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan"
              />
            </View>
          ) : (
            <View />
          )}

          <View
            style={getGlassSurfaceStyle("pill")}
            className="flex-row items-center gap-2 px-3.5 py-2 rounded-full border min-h-[36px]"
          >
            <View className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
            <Text className="text-[12px] font-medium text-slate-ink">
              Türkmençe (TM)
            </Text>
          </View>
        </View>

        <View className="items-center justify-center my-8">
          <View
            className="liquid-surface w-full max-w-[432px] border rounded-[20px] px-6 sm:px-9 pt-10 pb-8"
            style={[cardShadowStyle, getGlassSurfaceStyle("modal")]}
          >
            <Text className="text-[30px] font-bold text-[#111827] text-center mb-8 tracking-tight">
              Giriş
            </Text>

            <View className="mb-4">
              <Text className="text-[13px] font-semibold text-slate-ink mb-2">
                Telefon belgi ýa-da Işgär ID
              </Text>
              <Controller
                control={control}
                name="username"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    style={getFieldBoxStyle("username", Boolean(errors.username))}
                    className={`flex-row items-center border rounded-[12px] px-3.5 h-12 ${
                      errors.username
                        ? "border-status-danger bg-white"
                        : focusedField === "username"
                        ? "border-brand bg-white"
                        : "border-slate-border bg-[#F8FAFC]"
                    }`}
                  >
                    <Phone
                      size={17}
                      color={
                        errors.username
                          ? "#EF4444"
                          : focusedField === "username"
                          ? "#991B1B"
                          : "#64748B"
                      }
                    />
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onFocus={() => setFocusedField("username")}
                      onBlur={() => {
                        setFocusedField(null);
                        onBlur();
                      }}
                      placeholder="+993 65 12-34-56 ýa-da Işgär ID"
                      placeholderTextColor="#7C8BA1"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      style={webInputResetStyle}
                      className="flex-1 min-w-0 h-full ml-3 text-[14px] font-medium text-slate-ink bg-transparent"
                    />
                  </View>
                )}
              />
              {errors.username ? (
                <Text className="text-[12px] text-status-danger mt-1.5">
                  {errors.username.message}
                </Text>
              ) : null}
            </View>

            <View className="mb-3">
              <Text className="text-[13px] font-semibold text-slate-ink mb-2">
                Giriş paroly
              </Text>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    style={getFieldBoxStyle("password", Boolean(errors.password))}
                    className={`flex-row items-center border rounded-[12px] pl-3.5 pr-2 h-12 ${
                      errors.password
                        ? "border-status-danger bg-white"
                        : focusedField === "password"
                        ? "border-brand bg-white"
                        : "border-slate-border bg-[#F8FAFC]"
                    }`}
                  >
                    <Lock
                      size={17}
                      color={
                        errors.password
                          ? "#EF4444"
                          : focusedField === "password"
                          ? "#991B1B"
                          : "#64748B"
                      }
                    />
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => {
                        setFocusedField(null);
                        onBlur();
                      }}
                      secureTextEntry={!showPassword}
                      placeholder="Parolyňyzy giriziň"
                      placeholderTextColor="#7C8BA1"
                      returnKeyType="done"
                      onSubmitEditing={handleSubmit(onSubmit)}
                      style={webInputResetStyle}
                      className="flex-1 min-w-0 h-full ml-3 text-[14px] font-medium text-slate-ink bg-transparent"
                    />
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel="Paroly görkezmek ýa-da gizlemek"
                      className="w-9 h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
                    >
                      {showPassword ? (
                        <Eye size={17} color="#475569" />
                      ) : (
                        <EyeOff size={17} color="#64748B" />
                      )}
                    </Pressable>
                  </View>
                )}
              />
              {errors.password ? (
                <Text className="text-[12px] text-status-danger mt-1.5">
                  {errors.password.message}
                </Text>
              ) : null}
            </View>

            <View className="flex-row items-center justify-between mb-6">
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

            <Button
              label="Ulgama gir"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
              icon={<LogIn size={16} color="#FFFFFF" />}
              size="lg"
              fullWidth
            />
          </View>
        </View>

        <View />
      </ScrollView>

      <ModalSheet
        visible={forgotModalOpen}
        title="Paroly dikeltmek"
        subtitle="Täze parol almak üçin ýolbaşçyňyza ýüz tutuň"
        onClose={() => setForgotModalOpen(false)}
      >
        <View className="gap-4">
          <Text className="text-[14px] text-slate-600 leading-5">
            Howpsuzlyk sebäpli işgär parollary diňe administrator ýa-da Başlyk
            tarapyndan täzelenýär.
          </Text>
          <Button
            label="Düşnükli"
            variant="secondary"
            onPress={() => setForgotModalOpen(false)}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
