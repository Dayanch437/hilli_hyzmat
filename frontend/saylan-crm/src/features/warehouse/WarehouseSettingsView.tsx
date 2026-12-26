import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Check,
  ChevronDown,
  Database,
  Eye,
  EyeOff,
  Map,
  ScanBarcode,
  Settings,
  Warehouse,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useTestTigerConnectionMutation,
  useUpdateWarehouseSettingsMutation,
  useWarehouseSettingsQuery,
} from "@/hooks/useWarehouseQueries";
import { apiClient } from "@/lib/api";
import { useUiStore } from "@/store/uiStore";
import { WarehouseSettingsResponse } from "@/types/warehouse";

const WAREHOUSE_OPTIONS = [
  "01 — Baş Mebel Sklady (Aşgabat)",
  "02 — Aşgabat Sergi Ammary",
  "03 — Balkanabat Sebitleýin Ammar",
];

const MIN_STOCK_OPTIONS = [
  "Her harytdan azyndan 5 sany (Duýduryş)",
  "Her harytdan azyndan 3 sany (Duýduryş)",
  "Her harytdan azyndan 10 sany (Duýduryş)",
];

const ZONE_LAYOUT_OPTIONS = [
  "3 Zolak (A, B, C) • 48 Polka ýeri",
  "4 Zolak (A, B, C, D) • 64 Polka ýeri",
];

const SCANNER_OPTIONS = [
  "Simsiz Bluetooth / Mobil kamera",
  "USB Ştrih-kod Skaner (Honeywell)",
  "Diňe Mobil Kamera (QR/Barcode)",
];

const PRINTER_OPTIONS = [
  "Zebra TLP 2824 Plus (Ammar 1)",
  "Zebra ZD420 Thermal (Ammar 2)",
  "HP LaserJet Pro (Nakladnoý A4)",
];

function GreenToggle({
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
      accessibilityLabel={label}
      className={`w-11 h-6 rounded-full justify-center px-0.5 ${
        value ? "bg-[#10B981]" : "bg-[#CBD5E1]"
      }`}
    >
      <View
        className={`w-5 h-5 rounded-full bg-white shadow-sm ${
          value ? "self-end" : "self-start"
        }`}
      />
    </Pressable>
  );
}

function SettingDropdownRow({
  label,
  value,
  options,
  open,
  onToggleOpen,
  onSelect,
}: {
  label: string;
  value: string;
  options: string[];
  open: boolean;
  onToggleOpen: () => void;
  onSelect: (v: string) => void;
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-3 py-1.5">
      <Text className="text-[14px] font-medium text-slate-700 min-w-[200px] flex-1">
        {label}
      </Text>
      <View className="w-full sm:w-[320px] relative">
        <Pressable
          onPress={onToggleOpen}
          accessibilityRole="button"
          className="flex-row items-center justify-between h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
        >
          <Text
            className="text-[14px] text-slate-ink flex-1 pr-2"
            numberOfLines={1}
          >
            {value}
          </Text>
          <ChevronDown size={15} color="#64748B" />
        </Pressable>

        {open && (
          <View className="mt-1 rounded-[10px] border border-[#E2E8F0] bg-white py-1 shadow-sm">
            {options.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => onSelect(opt)}
                className={`px-3 py-2 ${value === opt ? "bg-[#FEF2F2]" : ""}`}
              >
                <Text
                  className={`text-[12.5px] ${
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
        )}
      </View>
    </View>
  );
}

export function WarehouseSettingsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useWarehouseSettingsQuery();
  const saveMutation = useUpdateWarehouseSettingsMutation();
  const testTigerMutation = useTestTigerConnectionMutation();

  const [form, setForm] = useState<WarehouseSettingsResponse | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    if (data && !form) {
      setForm(data);
    }
  }, [data, form]);

  const activeForm = form ?? data ?? null;

  const updateField = <K extends keyof WarehouseSettingsResponse>(
    key: K,
    value: WarehouseSettingsResponse[K]
  ) => {
    if (!activeForm) return;
    setForm({ ...activeForm, [key]: value });
  };

  const handleSaveSettings = async () => {
    if (!activeForm) return;
    try {
      const res = await saveMutation.mutateAsync(activeForm);
      setForm(res.settings);
      showToast(res.message, "success");
    } catch {
      showToast("Sazlamalary ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleUpdatePassword = async () => {
    const currentCleaned = currentPassword.trim();
    const cleaned = newPassword.trim();
    if (!currentCleaned) {
      showToast("Häzirki paroly giriziň", "error");
      return;
    }
    if (cleaned.length < 4) {
      showToast("Täze parol azyndan 4 simwol bolmaly", "error");
      return;
    }
    setChangingPw(true);
    try {
      await apiClient.post("/auth/change-password", {
        currentPassword: currentCleaned,
        newPassword: cleaned,
      });
      setCurrentPassword("");
      setNewPassword("");
      showToast("Parol üstünlikli täzelendi", "success");
    } catch {
      showToast("Paroly täzelemekde näsazlyk ýüze çykdy", "error");
    } finally {
      setChangingPw(false);
    }
  };

  const handleTestTiger = async () => {
    try {
      const res = await testTigerMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger baglanyşygyny barlap bolmady", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !activeForm) {
    return (
      <View className="py-12">
        <LoadingState label="Sklad sazlamalary ýüklenýär..." />
      </View>
    );
  }

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Sazlamalar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Sklad we Ammar Sazlamalary (Skladçy)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Ammar iş düzgünleri, zolak we polka gurluşy, skaner we printer
            sazlamalary, Logo Tiger integrasiýasy.
          </Text>
        </View>

        <View className="pt-1">
          <Button
            label="Sazlamalary ýatda sakla"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={saveMutation.isPending}
            onPress={handleSaveSettings}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Warehouse size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Baş ammar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            01 — Baş Mebel Sklady
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Aşgabat ş., Ammar № 3
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Map size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Zolak & Polka
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            3 zolak • 48 polka
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            A, B, C zolaklary aktiw
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Logo Tiger API
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            Baglanyşyk aktiw
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Sklad kody: 01 (Tiger ERP)
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ScanBarcode size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Enjamlar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            Skaner & Zebra TLP
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Barcode skaner we printer birikdirilen
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 62% / Right 38%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (62%) */}
        <Card className={isWide ? "flex-[62] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Sklad we Ammar Sazlamalary
          </Text>

          {/* Section 1 */}
          <View className="mt-4 gap-3">
            <Text className="text-[14px] font-bold text-slate-ink">
              1. Ammar we Iş Tertibi Sazlamalary
            </Text>

            <SettingDropdownRow
              label="Sklad saýla (Baş ammar)"
              value={activeForm.selectedWarehouse}
              options={WAREHOUSE_OPTIONS}
              open={openDropdown === "warehouse"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "warehouse" ? null : "warehouse")
              }
              onSelect={(v) => {
                updateField("selectedWarehouse", v);
                setOpenDropdown(null);
              }}
            />

            <SettingDropdownRow
              label="Minimum galyndy duýduryşy"
              value={activeForm.minStockWarning}
              options={MIN_STOCK_OPTIONS}
              open={openDropdown === "minStock"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "minStock" ? null : "minStock")
              }
              onSelect={(v) => {
                updateField("minStockWarning", v);
                setOpenDropdown(null);
              }}
            />

            <SettingDropdownRow
              label="Zolak we Polka gurluşy"
              value={activeForm.zoneLayout}
              options={ZONE_LAYOUT_OPTIONS}
              open={openDropdown === "zoneLayout"}
              onToggleOpen={() =>
                setOpenDropdown(
                  openDropdown === "zoneLayout" ? null : "zoneLayout"
                )
              }
              onSelect={(v) => {
                updateField("zoneLayout", v);
                setOpenDropdown(null);
              }}
            />
          </View>

          {/* Section 2 */}
          <View className="mt-6 pt-5 border-t border-[#E2E8F0] gap-3">
            <Text className="text-[14px] font-bold text-slate-ink">
              2. Skaner we Printer Sazlamalary (Barcode / QR)
            </Text>

            <SettingDropdownRow
              label="Barcode skaner usuly"
              value={activeForm.scannerMode}
              options={SCANNER_OPTIONS}
              open={openDropdown === "scanner"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "scanner" ? null : "scanner")
              }
              onSelect={(v) => {
                updateField("scannerMode", v);
                setOpenDropdown(null);
              }}
            />

            <SettingDropdownRow
              label="Etiketka / Nakladnoý printeri"
              value={activeForm.labelPrinter}
              options={PRINTER_OPTIONS}
              open={openDropdown === "printer"}
              onToggleOpen={() =>
                setOpenDropdown(openDropdown === "printer" ? null : "printer")
              }
              onSelect={(v) => {
                updateField("labelPrinter", v);
                setOpenDropdown(null);
              }}
            />

            {/* 3 Green Toggles */}
            <View className="gap-3.5 pt-2">
              <View className="flex-row items-center justify-between gap-4">
                <Text className="text-[14px] font-medium text-slate-700 flex-1">
                  Haryt kabul edilende awtomatiki etiketka / ştrih-kod çap et
                </Text>
                <GreenToggle
                  label="Haryt kabul edilende awtomatiki etiketka / ştrih-kod çap et"
                  value={activeForm.autoPrintBarcodeOnInbound}
                  onToggle={() =>
                    updateField(
                      "autoPrintBarcodeOnInbound",
                      !activeForm.autoPrintBarcodeOnInbound
                    )
                  }
                />
              </View>

              <View className="flex-row items-center justify-between gap-4">
                <Text className="text-[14px] font-medium text-slate-700 flex-1">
                  Eltip berijä sargyt ýüklenende nakladnoýy awtomatiki taýýarla
                </Text>
                <GreenToggle
                  label="Eltip berijä sargyt ýüklenende nakladnoýy awtomatiki taýýarla"
                  value={activeForm.autoPrepareWaybillOnLoad}
                  onToggle={() =>
                    updateField(
                      "autoPrepareWaybillOnLoad",
                      !activeForm.autoPrepareWaybillOnLoad
                    )
                  }
                />
              </View>

              <View className="flex-row items-center justify-between gap-4">
                <Text className="text-[14px] font-medium text-slate-700 flex-1">
                  Galyndy limitden peselende Logo Tiger-e duýduryş iber
                </Text>
                <GreenToggle
                  label="Galyndy limitden peselende Logo Tiger-e duýduryş iber"
                  value={activeForm.notifyTigerOnLowStock}
                  onToggle={() =>
                    updateField(
                      "notifyTigerOnLowStock",
                      !activeForm.notifyTigerOnLowStock
                    )
                  }
                />
              </View>
            </View>
          </View>
        </Card>

        {/* Right Column (38% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[38] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Security & Account */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Howpsuzlyk & Şahsy Hasap
            </Text>
            <Text className="text-[12.5px] text-slate-muted mt-0.5">
              Myrat Berdiýew (Ammar müdiri / Skladçy)
            </Text>

            <View className="gap-3 mt-4">
              <View className="flex-row items-center gap-3">
                <Text className="w-[96px] text-[12.5px] font-medium text-slate-700">
                  Häzirki parol
                </Text>
                <View className="flex-1 flex-row items-center h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                  <TextInput
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder="••••••••••••"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showCurrentPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    onPress={() => setShowCurrentPw((p) => !p)}
                    accessibilityRole="button"
                    className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center"
                    accessibilityLabel="Paroly görkez ýa-da gizle"
                  >
                    {showCurrentPw ? (
                      <EyeOff size={15} color="#64748B" />
                    ) : (
                      <Eye size={15} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <View className="flex-row items-center gap-3">
                <Text className="w-[96px] text-[12.5px] font-medium text-slate-700">
                  Täze parol
                </Text>
                <View className="flex-1 flex-row items-center h-11 lg:h-9 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="••••••••••••"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showNewPw}
                    className="flex-1 min-w-0 text-[14px] text-slate-ink"
                  />
                  <Pressable
                    onPress={() => setShowNewPw((p) => !p)}
                    accessibilityRole="button"
                    className="w-11 h-11 lg:w-9 lg:h-9 items-center justify-center"
                    accessibilityLabel="Paroly görkez ýa-da gizle"
                  >
                    {showNewPw ? (
                      <EyeOff size={15} color="#64748B" />
                    ) : (
                      <Eye size={15} color="#64748B" />
                    )}
                  </Pressable>
                </View>
              </View>

              <Button
                label="Paroly täzele"
                loading={changingPw}
                onPress={handleUpdatePassword}
                fullWidth
              />

              <View className="flex-row items-center justify-between gap-3 pt-2">
                <View className="flex-1">
                  <Text className="text-[14px] font-medium text-slate-ink">
                    Iki basgançakly barlag (2FA) — WhatsApp
                  </Text>
                  <Text className="text-[11.5px] text-slate-muted mt-0.5">
                    {activeForm.lastLoginText}
                  </Text>
                </View>
                <GreenToggle
                  label="Iki basgançakly barlag (2FA) — WhatsApp"
                  value={activeForm.twoFactorWhatsapp}
                  onToggle={() =>
                    updateField(
                      "twoFactorWhatsapp",
                      !activeForm.twoFactorWhatsapp
                    )
                  }
                />
              </View>
            </View>
          </Card>

          {/* Card 2: Logo Tiger ERP Integration */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Logo Tiger ERP Integrasiýasy
            </Text>

            <View className="mt-3.5 gap-2.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  API Server:
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink">
                  {activeForm.apiServer}
                </Text>
              </View>
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[12.5px] text-slate-muted">
                  Sklad kody:
                </Text>
                <Text className="text-[12.5px] font-semibold text-slate-ink">
                  {activeForm.warehouseCode}
                </Text>
              </View>
            </View>

            <View className="gap-3 mt-4 pt-3 border-t border-[#E2E8F0]">
              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                  Giriş-çykyş nakladnoýlaryny awtomatiki sinkronizirle
                </Text>
                <GreenToggle
                  label="Giriş-çykyş nakladnoýlaryny awtomatiki sinkronizirle"
                  value={activeForm.autoSyncWaybills}
                  onToggle={() =>
                    updateField(
                      "autoSyncWaybills",
                      !activeForm.autoSyncWaybills
                    )
                  }
                />
              </View>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-[12.5px] font-medium text-slate-700 flex-1">
                  Sklad galyndylaryny her 15 minutdan täzele
                </Text>
                <GreenToggle
                  label="Sklad galyndylaryny her 15 minutdan täzele"
                  value={activeForm.syncEvery15Min}
                  onToggle={() =>
                    updateField("syncEvery15Min", !activeForm.syncEvery15Min)
                  }
                />
              </View>
            </View>

            <View className="mt-4">
              <Button
                label="Logo Tiger baglanyşygyny barla"
                variant="secondary"
                icon={<Settings size={14} color="#334155" />}
                loading={testTigerMutation.isPending}
                onPress={handleTestTiger}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>
    </View>
  );
}
