import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Moon,
  Sun,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import {
  useCashierSettingsQuery,
  useChangePasswordMutation,
  useTestCashierPrinterMutation,
  useUpdateCashierSettingsMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";

const settingsSchema = z.object({
  registerPoint: z.string().min(1, "Kassa nokadyny saýlaň"),
  receiptPrinter: z.string().min(1, "Çek printerini saýlaň"),
  posTerminal: z.string().min(1, "POS terminalyny saýlaň"),
  language: z.enum(["Türkmençe (TM)", "Rusça (RU)"]),
  autoPrintReceipt: z.boolean(),
  autoTigerSync: z.boolean(),
  soundAlertOnPending: z.boolean(),
  whatsappZReportToBoss: z.boolean(),
  twoFactorEnabled: z.boolean(),
  theme: z.enum(["light", "dark"]),
  hotkeysEnabled: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

const REGISTER_OPTIONS = [
  "Esasy Kassa #1 (Aşgabat Baş Salon)",
  "Kassa #2 (Berkarar şahamça)",
  "Ätiýaçlyk Kassa #3 (Sklad)",
];

const PRINTER_OPTIONS = [
  "Epson TM-T20III — Baglanan (Aktiw)",
  "Xprinter XP-Q200 — USB (Taýýar)",
  "Star TSP143III — LAN (Torda)",
];

const TERMINAL_OPTIONS = [
  "Senagat Bank POS — Online",
  "Rysgal Bank POS — Online",
  "Halkbank POS — Online",
];

const LANGUAGE_OPTIONS: ("Türkmençe (TM)" | "Rusça (RU)")[] = [
  "Türkmençe (TM)",
  "Rusça (RU)",
];

function GreenToggle({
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
      className={`w-[42px] h-[24px] rounded-full p-0.5 justify-center ${
        value ? "bg-[#10B981]" : "bg-slate-300"
      }`}
    >
      <View
        className={`w-[20px] h-[20px] rounded-full bg-white ${
          value ? "self-end" : "self-start"
        }`}
        style={{
          shadowColor: "#0F172A",
          shadowOpacity: 0.15,
          shadowRadius: 2,
          shadowOffset: { width: 0, height: 1 },
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

function DropdownField({
  label,
  value,
  options,
  openKey,
  fieldKey,
  setOpenKey,
  onSelect,
}: {
  label: string;
  value: string;
  options: string[];
  openKey: string | null;
  fieldKey: string;
  setOpenKey: (key: string | null) => void;
  onSelect: (val: string) => void;
}) {
  const isOpen = openKey === fieldKey;
  return (
    <View className="relative">
      <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
        {label}
      </Text>
      <Pressable
        onPress={() => setOpenKey(isOpen ? null : fieldKey)}
        accessibilityRole="button"
        className="flex-row items-center justify-between bg-white border border-slate-border rounded-[10px] px-3.5 h-11 active:bg-slate-50"
      >
        <Text className="text-[13.5px] text-slate-ink flex-1" numberOfLines={1}>
          {value}
        </Text>
        <ChevronDown size={16} color="#64748B" />
      </Pressable>
      {isOpen ? (
        <View className="mt-1 bg-white border border-slate-border rounded-[10px] overflow-hidden">
          {options.map((opt) => {
            const active = opt === value;
            return (
              <Pressable
                key={opt}
                onPress={() => {
                  onSelect(opt);
                  setOpenKey(null);
                }}
                className={`flex-row items-center justify-between px-3.5 py-2.5 ${
                  active ? "bg-[#FDF2F2]" : "active:bg-slate-50"
                }`}
              >
                <Text
                  className={`text-[13px] flex-1 ${
                    active ? "font-semibold text-brand" : "text-slate-ink"
                  }`}
                >
                  {opt}
                </Text>
                {active ? <Check size={14} color="#991B1B" /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

export function CashierSettingsView() {
  const queryClient = useQueryClient();
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useCashierSettingsQuery();
  const updateMutation = useUpdateCashierSettingsMutation();
  const testPrinterMutation = useTestCashierPrinterMutation();
  const changePasswordMutation = useChangePasswordMutation();

  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const { control, handleSubmit, reset } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      registerPoint: "Esasy Kassa #1 (Aşgabat Baş Salon)",
      receiptPrinter: "Epson TM-T20III — Baglanan (Aktiw)",
      posTerminal: "Senagat Bank POS — Online",
      language: "Türkmençe (TM)",
      autoPrintReceipt: true,
      autoTigerSync: true,
      soundAlertOnPending: true,
      whatsappZReportToBoss: true,
      twoFactorEnabled: true,
      theme: "light",
      hotkeysEnabled: true,
    },
  });

  useEffect(() => {
    if (data) {
      reset({
        registerPoint: data.registerPoint,
        receiptPrinter: data.receiptPrinter,
        posTerminal: data.posTerminal,
        language: data.language,
        autoPrintReceipt: data.autoPrintReceipt,
        autoTigerSync: data.autoTigerSync,
        soundAlertOnPending: data.soundAlertOnPending,
        whatsappZReportToBoss: data.whatsappZReportToBoss,
        twoFactorEnabled: data.twoFactorEnabled,
        theme: data.theme,
        hotkeysEnabled: data.hotkeysEnabled,
      });
    }
  }, [data, reset]);

  const onSaveSettings = async (values: SettingsFormValues) => {
    try {
      await updateMutation.mutateAsync(values);
      showToast("Sazlamalar üstünlikli ýatda saklandy", "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handlePasswordUpdate = async () => {
    if (!currentPassword.trim() || newPassword.trim().length < 4) {
      showToast("Häzirki paroly we azyndan 4 simwolly täze paroly giriziň", "error");
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
      });
      setCurrentPassword("");
      setNewPassword("");
      showToast("Parol üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleTestPrinter = async () => {
    try {
      const res = await testPrinterMutation.mutateAsync();
      showToast(`Test çek ugradyldy: ${res.printer}`, "success");
    } catch {
      showToast("Printer bilen baglanyşykda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleClearCache = async () => {
    await queryClient.invalidateQueries();
    showToast("Keş arassalandy we ähli maglumatlar täzelendi", "info");
  };

  if (isLoading && !data) {
    return <LoadingState label="Kassir sazlamalary ýüklenýär..." />;
  }

  const activeSessions = data?.activeSessions ?? [
    "Kassa PC #1 (Häzir aktiw)",
    "iPhone 14 (Aşgabat)",
  ];

  return (
    <View className="gap-5">
      {/* Header Area */}
      <View className="flex-row items-end justify-between flex-wrap gap-4">
        <View className="flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5 mb-1">
            <Pressable
              onPress={() => router.push("/cashier/dashboard" as never)}
              accessibilityRole="link"
            >
              <Text className="text-[12px] text-slate-muted">Esasy</Text>
            </Pressable>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-ink">
              Sazlamalar
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Kassir Sazlamalary we Kassa Enjamlary
          </Text>
          <Text className="text-[13px] text-slate-muted mt-1">
            Kassa terminaly, çek printeri, Logo Tiger swerka, bildirişler we
            hasap howpsuzlygy.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          icon={<Check size={15} color="#FFFFFF" />}
          loading={updateMutation.isPending}
          onPress={handleSubmit(onSaveSettings)}
        />
      </View>

      {/* Main 2-Column Grid (50% / 50%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Card 1: Kassa we Enjam Sazlamalary */}
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink mb-4">
              Kassa we Enjam Sazlamalary
            </Text>
            <View className="gap-3.5">
              <Controller
                control={control}
                name="registerPoint"
                render={({ field: { value, onChange } }) => (
                  <DropdownField
                    label="Kassa nokady"
                    value={value}
                    options={REGISTER_OPTIONS}
                    openKey={openDropdown}
                    fieldKey="registerPoint"
                    setOpenKey={setOpenDropdown}
                    onSelect={onChange}
                  />
                )}
              />

              <Controller
                control={control}
                name="receiptPrinter"
                render={({ field: { value, onChange } }) => (
                  <DropdownField
                    label="Çek printeri (POS)"
                    value={value}
                    options={PRINTER_OPTIONS}
                    openKey={openDropdown}
                    fieldKey="receiptPrinter"
                    setOpenKey={setOpenDropdown}
                    onSelect={onChange}
                  />
                )}
              />

              <Controller
                control={control}
                name="posTerminal"
                render={({ field: { value, onChange } }) => (
                  <DropdownField
                    label="POS Bank Terminaly"
                    value={value}
                    options={TERMINAL_OPTIONS}
                    openKey={openDropdown}
                    fieldKey="posTerminal"
                    setOpenKey={setOpenDropdown}
                    onSelect={onChange}
                  />
                )}
              />

              <Controller
                control={control}
                name="language"
                render={({ field: { value, onChange } }) => (
                  <DropdownField
                    label="Ulgam dili"
                    value={value}
                    options={LANGUAGE_OPTIONS}
                    openKey={openDropdown}
                    fieldKey="language"
                    setOpenKey={setOpenDropdown}
                    onSelect={(v) => onChange(v as "Türkmençe (TM)" | "Rusça (RU)")}
                  />
                )}
              />
            </View>
          </Card>

          {/* Card 2: Logo Tiger & Bildiriş Sazlamalary */}
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink mb-4">
              Logo Tiger & Bildiriş Sazlamalary
            </Text>
            <View className="gap-4">
              <Controller
                control={control}
                name="autoPrintReceipt"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="text-[13.5px] text-slate-ink flex-1">
                      Töleg tassyklananda awtomatiki çek çap etmek
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Awtomatiki çek çap etmek"
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="autoTigerSync"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="text-[13.5px] text-slate-ink flex-1">
                      Logo Tiger ERP awtomatiki swerka (Her 15 min)
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Logo Tiger awtomatiki swerka"
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="soundAlertOnPending"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="text-[13.5px] text-slate-ink flex-1">
                      Täze garaşylýan töleg gelende sesli duýduryş
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Sesli duýduryş"
                    />
                  </View>
                )}
              />

              <Controller
                control={control}
                name="whatsappZReportToBoss"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="text-[13.5px] text-slate-ink flex-1">
                      Z-Atçot ýapylanda Başlyga WhatsApp hasabat ugratmak
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Başlyga WhatsApp hasabat ugratmak"
                    />
                  </View>
                )}
              />
            </View>
          </Card>
        </View>

        {/* Right Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Card 3: Giriş we Howpsuzlyk */}
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink mb-4">
              Giriş we Howpsuzlyk
            </Text>

            <View className="gap-3.5">
              {/* Current Password */}
              <View>
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Häzirki parol
                </Text>
                <View className="flex-row items-center bg-white border border-slate-border rounded-[10px] px-3.5 h-11">
                  <TextInput
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    secureTextEntry={!showCurrentPassword}
                    placeholder="••••••••••••"
                    placeholderTextColor="#94A3B8"
                    className="flex-1 text-[13.5px] text-slate-ink outline-none"
                  />
                  <Pressable
                    onPress={() => setShowCurrentPassword((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Häzirki paroly görkez/gizle"
                    className="pl-2 py-1"
                  >
                    {showCurrentPassword ? (
                      <EyeOff size={16} color="#64748B" />
                    ) : (
                      <Eye size={16} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              {/* New Password */}
              <View>
                <Text className="text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Täze parol
                </Text>
                <View className="flex-row items-center bg-white border border-slate-border rounded-[10px] px-3.5 h-11">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry={!showNewPassword}
                    placeholder="••••••••••••"
                    placeholderTextColor="#94A3B8"
                    className="flex-1 text-[13.5px] text-slate-ink outline-none"
                  />
                  <Pressable
                    onPress={() => setShowNewPassword((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Täze paroly görkez/gizle"
                    className="pl-2 py-1"
                  >
                    {showNewPassword ? (
                      <EyeOff size={16} color="#64748B" />
                    ) : (
                      <Eye size={16} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="self-start pt-0.5">
                <Button
                  label="Paroly täzele"
                  size="sm"
                  loading={changePasswordMutation.isPending}
                  onPress={handlePasswordUpdate}
                />
              </View>

              {/* 2FA Toggle Row */}
              <Controller
                control={control}
                name="twoFactorEnabled"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <Text className="text-[13.5px] font-medium text-slate-ink flex-1">
                      Iki basgançakly barlag (2FA — WhatsApp)
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Iki basgançakly barlag"
                    />
                  </View>
                )}
              />

              {/* Active Sessions Footer */}
              <View className="pt-2 border-t border-slate-100">
                <Text className="text-[12px] font-semibold text-slate-600 mb-1">
                  Aktiw gurluşlar:
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  {activeSessions.map((s) => `• ${s}`).join("   ")}
                </Text>
              </View>
            </View>
          </Card>

          {/* Card 4: Görnüş we Çalt Amallar */}
          <Card>
            <Text className="text-[16px] font-semibold text-slate-ink mb-4">
              Görnüş we Çalt Amallar
            </Text>

            <View className="gap-4">
              {/* Theme Selector */}
              <Controller
                control={control}
                name="theme"
                render={({ field: { value, onChange } }) => (
                  <View>
                    <Text className="text-[12.5px] font-medium text-slate-600 mb-2">
                      Ulgam temasy
                    </Text>
                    <View className="flex-row gap-3">
                      <Pressable
                        onPress={() => onChange("light")}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: value === "light" }}
                        className={`flex-1 flex-row items-center gap-2 px-3.5 py-2.5 rounded-[10px] border ${
                          value === "light"
                            ? "border-slate-400 bg-slate-canvas"
                            : "border-slate-border bg-white active:bg-slate-50"
                        }`}
                      >
                        <Sun size={15} color="#475569" />
                        <Text
                          className={`text-[13px] ${
                            value === "light"
                              ? "font-semibold text-slate-ink"
                              : "font-medium text-slate-600"
                          }`}
                        >
                          Ýagty (Light)
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => onChange("dark")}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: value === "dark" }}
                        className={`flex-1 flex-row items-center gap-2 px-3.5 py-2.5 rounded-[10px] border ${
                          value === "dark"
                            ? "border-slate-400 bg-slate-canvas"
                            : "border-slate-border bg-white active:bg-slate-50"
                        }`}
                      >
                        <Moon size={15} color="#475569" />
                        <Text
                          className={`text-[13px] ${
                            value === "dark"
                              ? "font-semibold text-slate-ink"
                              : "font-medium text-slate-600"
                          }`}
                        >
                          Garaňky (Dark)
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              />

              {/* Hotkeys Toggle */}
              <Controller
                control={control}
                name="hotkeysEnabled"
                render={({ field: { value, onChange } }) => (
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="text-[13.5px] font-medium text-slate-ink flex-1">
                      Kassa klawiatura gysga ýollary (Hotkeys)
                    </Text>
                    <GreenToggle
                      value={value}
                      onChange={onChange}
                      accessibilityLabel="Klawiatura gysga ýollary"
                    />
                  </View>
                )}
              />

              {/* Quick Actions Row */}
              <View className="flex-row flex-wrap gap-2.5 pt-1">
                <Button
                  label="Printeri barla (Test çek)"
                  variant="secondary"
                  size="sm"
                  loading={testPrinterMutation.isPending}
                  onPress={handleTestPrinter}
                />
                <Button
                  label="Keşi arassala we täzele"
                  variant="secondary"
                  size="sm"
                  onPress={handleClearCache}
                />
              </View>
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
