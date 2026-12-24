import React, { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  KeyRound,
  Navigation,
  RotateCcw,
  Save,
  ShieldCheck,
  Truck,
} from "lucide-react-native";
import {
  Pressable,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import {
  useChangePasswordMutation,
  useDeliverySettingsQuery,
  useUpdateDeliverySettingsMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { DeliverySettingsResponse } from "@/types/crm";

const NAV_APP_OPTIONS: DeliverySettingsResponse["navigation"]["defaultNavApp"][] =
  ["Google Maps", "Ýandeks Nawigasiýa", "Içerki CRM Kartasy"];

const ROUTE_MODE_OPTIONS: DeliverySettingsResponse["navigation"]["routeMode"][] =
  [
    "Iň gysga aralyk (Awto.)",
    "Wagt aralygy boýunça",
    "El bilen tertiplemek",
  ];

const IMAGE_QUALITY_OPTIONS: DeliverySettingsResponse["photos"]["imageQuality"][] =
  ["Ýokary (HD • 2-5 MB)", "Ortaça (Trafik tygşytly • 1 MB)"];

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
      className="flex-row items-center gap-2.5 py-1.5"
    >
      <View
        className={`w-[18px] h-[18px] rounded-[5px] items-center justify-center border ${
          checked
            ? "bg-[#10B981] border-[#10B981]"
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

export function DeliverySettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useDeliverySettingsQuery();
  const updateSettingsMutation = useUpdateDeliverySettingsMutation();
  const changePasswordMutation = useChangePasswordMutation();

  // Navigation state
  const [defaultNavApp, setDefaultNavApp] =
    useState<DeliverySettingsResponse["navigation"]["defaultNavApp"]>(
      "Google Maps"
    );
  const [routeMode, setRouteMode] =
    useState<DeliverySettingsResponse["navigation"]["routeMode"]>(
      "Iň gysga aralyk (Awto.)"
    );
  const [voiceGuidance, setVoiceGuidance] = useState(true);
  const [autoSmsOnDepart, setAutoSmsOnDepart] = useState(true);
  const [delayAlertToBoss, setDelayAlertToBoss] = useState(true);
  const [liveGpsTracking, setLiveGpsTracking] = useState(true);

  // Photos state
  const [imageQuality, setImageQuality] =
    useState<DeliverySettingsResponse["photos"]["imageQuality"]>(
      "Ýokary (HD • 2-5 MB)"
    );
  const [autoWatermarkGps, setAutoWatermarkGps] = useState(true);
  const [autoSendReportToBoss, setAutoSendReportToBoss] = useState(true);
  const [requireCustomerSignature, setRequireCustomerSignature] =
    useState(true);
  const [offlineQueueUpload, setOfflineQueueUpload] = useState(true);

  // Notifications state
  const [soundOnNewOrder, setSoundOnNewOrder] = useState(true);
  const [pushOnAddressChange, setPushOnAddressChange] = useState(true);
  const [telegramOnBonus, setTelegramOnBonus] = useState(true);
  const [vehicleMaintenanceAlert, setVehicleMaintenanceAlert] = useState(true);

  // Security state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [openSelect, setOpenSelect] = useState<
    "navApp" | "routeMode" | "imageQuality" | null
  >(null);

  useEffect(() => {
    if (!data) return;
    setDefaultNavApp(data.navigation.defaultNavApp);
    setRouteMode(data.navigation.routeMode);
    setVoiceGuidance(data.navigation.voiceGuidance);
    setAutoSmsOnDepart(data.navigation.autoSmsOnDepart);
    setDelayAlertToBoss(data.navigation.delayAlertToBoss);
    setLiveGpsTracking(data.navigation.liveGpsTracking);

    setImageQuality(data.photos.imageQuality);
    setAutoWatermarkGps(data.photos.autoWatermarkGps);
    setAutoSendReportToBoss(data.photos.autoSendReportToBoss);
    setRequireCustomerSignature(data.photos.requireCustomerSignature);
    setOfflineQueueUpload(data.photos.offlineQueueUpload);

    setSoundOnNewOrder(data.notifications.soundOnNewOrder);
    setPushOnAddressChange(data.notifications.pushOnAddressChange);
    setTelegramOnBonus(data.notifications.telegramOnBonus);
    setVehicleMaintenanceAlert(data.notifications.vehicleMaintenanceAlert);

    setTwoFactorEnabled(data.security.twoFactorEnabled);
  }, [data]);

  const handleSaveSettings = async () => {
    try {
      const res = await updateSettingsMutation.mutateAsync({
        navigation: {
          defaultNavApp,
          routeMode,
          voiceGuidance,
          autoSmsOnDepart,
          delayAlertToBoss,
          liveGpsTracking,
        },
        photos: {
          imageQuality,
          autoWatermarkGps,
          autoSendReportToBoss,
          requireCustomerSignature,
          offlineQueueUpload,
        },
        notifications: {
          soundOnNewOrder,
          pushOnAddressChange,
          telegramOnBonus,
          vehicleMaintenanceAlert,
        },
        twoFactorEnabled,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleResetDefaults = () => {
    setDefaultNavApp("Google Maps");
    setRouteMode("Iň gysga aralyk (Awto.)");
    setVoiceGuidance(true);
    setAutoSmsOnDepart(true);
    setDelayAlertToBoss(true);
    setLiveGpsTracking(true);
    setImageQuality("Ýokary (HD • 2-5 MB)");
    setAutoWatermarkGps(true);
    setAutoSendReportToBoss(true);
    setRequireCustomerSignature(true);
    setOfflineQueueUpload(true);
    setSoundOnNewOrder(true);
    setPushOnAddressChange(true);
    setTelegramOnBonus(true);
    setVehicleMaintenanceAlert(true);
    setTwoFactorEnabled(true);
    showToast("Sazlamalar başlangyç ýagdaýyna gaýtaryldy", "info");
  };

  const handleChangePassword = async () => {
    if (!currentPassword.trim() || newPassword.trim().length < 6) {
      showToast(
        "Häzirki açar sözi we azyndan 6 nyşanly täze açar sözi giriziň",
        "error"
      );
      return;
    }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      showToast("Açar söz üstünlikli täzelendi", "success");
    } catch {
      showToast("Açar sözi täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Eltip beriji sazlamalary ýüklenýär..." />
      </View>
    );
  }

  return (
    <View className="gap-5">
      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              GPS & Nawigasiýa
            </Text>
            <Navigation size={18} color="#475569" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {liveGpsTracking ? "Aktiw (Takyk)" : "Wagtlaýyn öçük"}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {defaultNavApp} • Sesli ugur {voiceGuidance ? "açyk" : "öçük"}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Foto subutnama hili
            </Text>
            <Camera size={18} color="#475569" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {imageQuality.startsWith("Ýokary") ? "Ýokary (HD)" : "Ortaça"}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Awtomatiki GPS we wagt belligi
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Ulag telemetriýasy
            </Text>
            <Truck size={18} color="#475569" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            Toyota HiAce
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            10-AG-345 • GPS yzarlama işjeň
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Howpsuzlyk
            </Text>
            <ShieldCheck size={18} color="#475569" />
          </View>
          <Text className="text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {twoFactorEnabled ? "2FA Aktiw" : "2FA Öçük"}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Soňky giriş: {data.security.lastLogin}
          </Text>
        </Card>
      </View>

      {/* Main 2-Column Settings Grid */}
      <View
        className="gap-5"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Column (52%): Navigation & Photo Proof Settings */}
        <View className="gap-5" style={isWide ? { flex: 52 } : undefined}>
          {/* Card 1: GPS & Navigation */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-center gap-2.5 pb-3 border-b border-slate-border">
              <View className="w-8 h-8 rounded-[8px] bg-[#FEF2F2] items-center justify-center">
                <Compass size={17} color="#991B1B" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-bold text-slate-ink">
                  GPS, Marşrut & Nawigasiýa sazlamalary
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  Aşgabat şäheri boýunça ugur optimizasiýasy we nawigator
                </Text>
              </View>
            </View>

            {/* Default Nav App Select */}
            <View className="gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Esasy nawigasiýa programmasy
              </Text>
              <Pressable
                onPress={() =>
                  setOpenSelect((prev) => (prev === "navApp" ? null : "navApp"))
                }
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 py-2.5 bg-[#F8FAFC]"
              >
                <Text className="text-[13.5px] text-slate-ink">
                  {defaultNavApp}
                </Text>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>
              {openSelect === "navApp" ? (
                <View className="border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {NAV_APP_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setDefaultNavApp(opt);
                        setOpenSelect(null);
                      }}
                      className={`px-3.5 py-2.5 flex-row items-center justify-between ${
                        defaultNavApp === opt ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[13px] ${
                          defaultNavApp === opt
                            ? "font-semibold text-brand"
                            : "text-slate-ink"
                        }`}
                      >
                        {opt}
                      </Text>
                      {defaultNavApp === opt ? (
                        <Check size={14} color="#991B1B" />
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Route Optimization Mode Select */}
            <View className="gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Marşrut tertipleme usuly
              </Text>
              <Pressable
                onPress={() =>
                  setOpenSelect((prev) =>
                    prev === "routeMode" ? null : "routeMode"
                  )
                }
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 py-2.5 bg-[#F8FAFC]"
              >
                <Text className="text-[13.5px] text-slate-ink">{routeMode}</Text>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>
              {openSelect === "routeMode" ? (
                <View className="border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {ROUTE_MODE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setRouteMode(opt);
                        setOpenSelect(null);
                      }}
                      className={`px-3.5 py-2.5 flex-row items-center justify-between ${
                        routeMode === opt ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[13px] ${
                          routeMode === opt
                            ? "font-semibold text-brand"
                            : "text-slate-ink"
                        }`}
                      >
                        {opt}
                      </Text>
                      {routeMode === opt ? (
                        <Check size={14} color="#991B1B" />
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View className="pt-1">
              <GreenCheckbox
                checked={voiceGuidance}
                label="Sesli ugur görkeziji (Türkmençe / Rusça)"
                onToggle={() => setVoiceGuidance((v) => !v)}
              />
              <GreenCheckbox
                checked={autoSmsOnDepart}
                label="Müşderä «Ýola çykdym» SMS awtomatiki ugratmak"
                onToggle={() => setAutoSmsOnDepart((v) => !v)}
              />
              <GreenCheckbox
                checked={delayAlertToBoss}
                label="Ýolda 15 minutdan köp gijikme bolsa Başlyga duýduryş ibermek"
                onToggle={() => setDelayAlertToBoss((v) => !v)}
              />
              <GreenCheckbox
                checked={liveGpsTracking}
                label="GPS koordinatlaryny her 30 sekuntdan täzelemek"
                onToggle={() => setLiveGpsTracking((v) => !v)}
              />
            </View>
          </Card>

          {/* Card 2: Photo Proofs & Signature */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-center gap-2.5 pb-3 border-b border-slate-border">
              <View className="w-8 h-8 rounded-[8px] bg-[#FEF2F2] items-center justify-center">
                <Camera size={17} color="#991B1B" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-bold text-slate-ink">
                  Foto subutnama & Kabul ediş goly
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  Gurnalan mebelleriň suratlary we sanly gol talaplary
                </Text>
              </View>
            </View>

            <View className="gap-1.5">
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Surat ýükleme hili
              </Text>
              <Pressable
                onPress={() =>
                  setOpenSelect((prev) =>
                    prev === "imageQuality" ? null : "imageQuality"
                  )
                }
                className="flex-row items-center justify-between border border-slate-border rounded-[10px] px-3.5 py-2.5 bg-[#F8FAFC]"
              >
                <Text className="text-[13.5px] text-slate-ink">
                  {imageQuality}
                </Text>
                <ChevronDown size={16} color="#64748B" />
              </Pressable>
              {openSelect === "imageQuality" ? (
                <View className="border border-slate-border rounded-[10px] bg-white overflow-hidden">
                  {IMAGE_QUALITY_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setImageQuality(opt);
                        setOpenSelect(null);
                      }}
                      className={`px-3.5 py-2.5 flex-row items-center justify-between ${
                        imageQuality === opt ? "bg-[#FEF2F2]" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[13px] ${
                          imageQuality === opt
                            ? "font-semibold text-brand"
                            : "text-slate-ink"
                        }`}
                      >
                        {opt}
                      </Text>
                      {imageQuality === opt ? (
                        <Check size={14} color="#991B1B" />
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View className="pt-1">
              <GreenCheckbox
                checked={autoWatermarkGps}
                label="Surata awtomatiki sene, wagt we GPS salgy goşmak"
                onToggle={() => setAutoWatermarkGps((v) => !v)}
              />
              <GreenCheckbox
                checked={autoSendReportToBoss}
                label="Sargyt tamamlananda Başlyga foto hasabaty awto-ibermek"
                onToggle={() => setAutoSendReportToBoss((v) => !v)}
              />
              <GreenCheckbox
                checked={requireCustomerSignature}
                label="Sargydy ýapmazdan öň müşderiniň sanly goluny talap etmek"
                onToggle={() => setRequireCustomerSignature((v) => !v)}
              />
              <GreenCheckbox
                checked={offlineQueueUpload}
                label="Internet gowşak wagty suratlary oflaýn saklap soň ýüklemek"
                onToggle={() => setOfflineQueueUpload((v) => !v)}
              />
            </View>
          </Card>
        </View>

        {/* Right Column (48%): Notifications & Account Security */}
        <View className="gap-5" style={isWide ? { flex: 48 } : undefined}>
          {/* Card 3: Notifications */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-center gap-2.5 pb-3 border-b border-slate-border">
              <View className="w-8 h-8 rounded-[8px] bg-[#FEF2F2] items-center justify-center">
                <Bell size={17} color="#991B1B" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-bold text-slate-ink">
                  Bildirişler & Habarnamalar
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  Täze sargytlar, bonuslar we ulag ýatlatmalary
                </Text>
              </View>
            </View>

            <View>
              <GreenCheckbox
                checked={soundOnNewOrder}
                label="Täze sargyt birikdirilende sesli duýduryş"
                onToggle={() => setSoundOnNewOrder((v) => !v)}
              />
              <GreenCheckbox
                checked={pushOnAddressChange}
                label="Müşderi salgysy ýa-da wagty üýtgese push-habar"
                onToggle={() => setPushOnAddressChange((v) => !v)}
              />
              <GreenCheckbox
                checked={telegramOnBonus}
                label="Bonus we Başlygyň sylagy tassyklananda Telegram habary"
                onToggle={() => setTelegramOnBonus((v) => !v)}
              />
              <GreenCheckbox
                checked={vehicleMaintenanceAlert}
                label="Ulag tehniki barlagy we ýangyç derejesi ýatlatmasy"
                onToggle={() => setVehicleMaintenanceAlert((v) => !v)}
              />
            </View>
          </Card>

          {/* Card 4: Security & Password */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-center gap-2.5 pb-3 border-b border-slate-border">
              <View className="w-8 h-8 rounded-[8px] bg-[#FEF2F2] items-center justify-center">
                <KeyRound size={17} color="#991B1B" />
              </View>
              <View className="flex-1">
                <Text className="text-[16px] font-bold text-slate-ink">
                  Hasap howpsuzlygy & Açar söz
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  Serdar Nurmyradow • {data.security.activeSession}
                </Text>
              </View>
            </View>

            {/* 2FA Toggle */}
            <View className="flex-row items-center justify-between bg-[#F8FAFC] border border-slate-border rounded-[10px] px-3.5 py-3">
              <View className="flex-1 pr-3">
                <Text className="text-[13.5px] font-semibold text-slate-ink">
                  Iki basgançakly gorag (2FA / SMS)
                </Text>
                <Text className="text-[12px] text-slate-muted mt-0.5">
                  Täze enjamdan girilende SMS kod bilen tassyklama
                </Text>
              </View>
              <Switch
                value={twoFactorEnabled}
                onValueChange={setTwoFactorEnabled}
                trackColor={{ false: "#CBD5E1", true: "#991B1B" }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Password Fields */}
            <View className="gap-3">
              <View className="gap-1.5">
                <Text className="text-[12.5px] font-medium text-slate-ink">
                  Häzirki açar söz
                </Text>
                <TextInput
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="••••••••"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  className="border border-slate-border rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
                />
              </View>

              <View className="gap-1.5">
                <Text className="text-[12.5px] font-medium text-slate-ink">
                  Täze açar söz
                </Text>
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Azyndan 6 nyşan"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  className="border border-slate-border rounded-[10px] px-3.5 py-2.5 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
                />
              </View>

              <Pressable
                onPress={handleChangePassword}
                disabled={changePasswordMutation.isPending}
                className="self-start px-4 py-2 rounded-[9px] border border-brand bg-white active:bg-[#FEF2F2]"
              >
                <Text className="text-[12.5px] font-semibold text-brand">
                  {changePasswordMutation.isPending
                    ? "Täzelenýär..."
                    : "Açar sözi täzele"}
                </Text>
              </Pressable>
            </View>

            {/* Quick Link to Profile */}
            <Pressable
              onPress={() => router.push("/delivery/profile" as never)}
              className="flex-row items-center justify-between bg-[#F8FAFC] border border-slate-border rounded-[10px] px-3.5 py-3 active:bg-slate-100"
            >
              <View>
                <Text className="text-[13.5px] font-semibold text-slate-ink">
                  Şahsy profili redaktirle
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  Telefon, Telegram, sürüjilik şahadatnamasy we dil
                </Text>
              </View>
              <ChevronRight size={17} color="#64748B" />
            </Pressable>
          </Card>
        </View>
      </View>

      {/* Bottom Save Bar */}
      <Card className="rounded-[12px] flex-row items-center justify-between flex-wrap gap-3">
        <Text className="text-[13px] text-slate-muted">
          Üýtgeşmeler diňe Serdar N. (Eltip beriji / Ussa) hasaby üçin saklanýar.
        </Text>
        <View className="flex-row items-center gap-2.5">
          <Pressable
            onPress={handleResetDefaults}
            className="flex-row items-center gap-1.5 px-4 py-2.5 rounded-[10px] border border-slate-border bg-white active:bg-slate-50"
          >
            <RotateCcw size={14} color="#475569" />
            <Text className="text-[13px] font-medium text-slate-ink">
              Başlangyç ýagdaýa gaýtar
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSaveSettings}
            disabled={updateSettingsMutation.isPending}
            className={`flex-row items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-brand ${
              updateSettingsMutation.isPending
                ? "opacity-60"
                : "active:opacity-90"
            }`}
          >
            <Save size={15} color="#FFFFFF" />
            <Text className="text-[13px] font-semibold text-white">
              {updateSettingsMutation.isPending
                ? "Saklanýar..."
                : "Sazlamalary ýatda sakla"}
            </Text>
          </Pressable>
        </View>
      </Card>
    </View>
  );
}
