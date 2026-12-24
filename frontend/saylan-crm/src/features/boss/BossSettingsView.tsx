import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  BrainCircuit,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  Database,
  Download,
  Lock,
  MessageSquare,
  Save,
  Shield,
} from "lucide-react-native";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useUiStore } from "@/store/uiStore";

const WORK_HOURS_OPTIONS = ["08:30 – 19:00", "09:00 – 18:00", "08:00 – 18:00"];
const GRACE_OPTIONS = ["10 minut", "15 minut", "20 minut", "30 minut"];
const AI_LANG_OPTIONS = [
  "Türkmençe / Rusça (Awtomatiki)",
  "Diňe Türkmençe (TM)",
  "Diňe Rusça (RU)",
];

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
      <Text className="text-[13px] text-slate-700 flex-1">{label}</Text>
    </Pressable>
  );
}

interface BossSettingsViewProps {
  onManageRoles: () => void;
}

export function BossSettingsView({ onManageRoles }: BossSettingsViewProps) {
  const showToast = useUiStore((s) => s.showToast);

  const [storeName, setStoreName] = useState("Saýlan Mebel");
  const [addressPhone, setAddressPhone] = useState("Aşgabat • +993 12 45-67-89");
  const [workHours, setWorkHours] = useState("08:30 – 19:00");
  const [graceLimit, setGraceLimit] = useState("15 minut");
  const [aiLang, setAiLang] = useState("Türkmençe / Rusça (Awtomatiki)");

  const [qrAttendance, setQrAttendance] = useState(true);
  const [gpsTracking, setGpsTracking] = useState(true);
  const [autoBonus, setAutoBonus] = useState(true);
  const [lateWhatsapp, setLateWhatsapp] = useState(true);
  const [autoBackup, setAutoBackup] = useState(true);

  const [openMenu, setOpenMenu] = useState<"hours" | "grace" | "lang" | null>(
    null
  );
  const [activeIntegration, setActiveIntegration] = useState<string | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  const integrations = [
    {
      id: "logo-tiger",
      title: "Logo Tiger (SQL / REST Swerka)",
      status: "Bagly • 10 min öň",
      variant: "success" as const,
      icon: <Database size={18} color="#475569" />,
    },
    {
      id: "whatsapp-telegram",
      title: "WhatsApp & Telegram Habarnamalar",
      status: "Aktiw",
      variant: "success" as const,
      icon: <MessageSquare size={18} color="#475569" />,
    },
    {
      id: "ai-jarvis",
      title: "AI Jarvis (Sesli & Dil Moduly)",
      status: "Aktiw",
      variant: "success" as const,
      icon: <BrainCircuit size={18} color="#475569" />,
    },
    {
      id: "imo-instagram",
      title: "IMO & Instagram Desktop Bridge",
      status: "PC Agent",
      variant: "warning" as const,
      icon: <Cloud size={18} color="#475569" />,
    },
  ];

  return (
    <View className="gap-5">
      {/* Breadcrumb + Header + Save CTA */}
      <View className="flex-col sm:flex-row sm:items-end justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Sazlamalar</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Ulgam we Integrasiýa Sazlamalary
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Ulgam Sazlamalary
          </Text>
          <Text className="text-[13px] text-slate-muted mt-1">
            Dükanyň maglumatlary, iş tertibi, Logo Tiger, WhatsApp, GPS we AI Jarvis sazlamalary.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          icon={<Save size={15} color="#FFFFFF" />}
          size="sm"
          onPress={() =>
            showToast("Ulgam sazlamalary üstünlikli ýatda saklandy", "success")
          }
        />
      </View>

      {/* Two-Column Layout */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Top Card: Store Info & Work Schedule */}
          <Card className="gap-3.5">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Dükanyň maglumatlary we Iş tertibi
            </Text>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Dükanyň ady
              </Text>
              <TextInput
                value={storeName}
                onChangeText={setStoreName}
                className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
              />
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Salgy we Telefon
              </Text>
              <TextInput
                value={addressPhone}
                onChangeText={setAddressPhone}
                className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
              />
            </View>

            {/* Work Hours + Grace Period Row */}
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[12px] font-medium text-slate-600 mb-1">
                  Iş wagty
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenMenu((m) => (m === "hours" ? null : "hours"))
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
                >
                  <View className="flex-row items-center gap-1.5">
                    <Clock size={14} color="#64748B" />
                    <Text className="text-[13px] text-slate-ink">
                      {workHours}
                    </Text>
                  </View>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
                {openMenu === "hours" && (
                  <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                    {WORK_HOURS_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setWorkHours(opt);
                          setOpenMenu(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          opt === workHours ? "bg-brand-light" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            opt === workHours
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

              <View className="flex-1">
                <Text className="text-[12px] font-medium text-slate-600 mb-1">
                  Gijikme çägi
                </Text>
                <Pressable
                  onPress={() =>
                    setOpenMenu((m) => (m === "grace" ? null : "grace"))
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
                >
                  <Text className="text-[13px] text-slate-ink">{graceLimit}</Text>
                  <ChevronDown size={14} color="#64748B" />
                </Pressable>
                {openMenu === "grace" && (
                  <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                    {GRACE_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt}
                        onPress={() => {
                          setGraceLimit(opt);
                          setOpenMenu(null);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          opt === graceLimit ? "bg-brand-light" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12px] ${
                            opt === graceLimit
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
            </View>

            {/* AI Language Select */}
            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                AI Dil sazlamasy
              </Text>
              <Pressable
                onPress={() =>
                  setOpenMenu((m) => (m === "lang" ? null : "lang"))
                }
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
              >
                <Text className="text-[13px] text-slate-ink">{aiLang}</Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>
              {openMenu === "lang" && (
                <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                  {AI_LANG_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        setAiLang(opt);
                        setOpenMenu(null);
                      }}
                      className={`px-3 py-2 border-b border-slate-100 ${
                        opt === aiLang ? "bg-brand-light" : "bg-white"
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          opt === aiLang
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
          </Card>

          {/* Bottom Card: Monitoring & Bonus Rules */}
          <Card className="gap-3">
            <Text className="text-[16px] font-semibold text-slate-ink mb-1">
              Gözegçilik we Bonus düzgünleri
            </Text>
            <SwitchRow
              label="QR-kod arkaly işe gelip-gitmek barlagy"
              value={qrAttendance}
              onToggle={() => setQrAttendance((v) => !v)}
            />
            <SwitchRow
              label="Eltip beriji ulaglary Real-time GPS yzarlamak"
              value={gpsTracking}
              onToggle={() => setGpsTracking((v) => !v)}
            />
            <SwitchRow
              label="Gündelik check-list 100% bolanda awtomatiki bonus"
              value={autoBonus}
              onToggle={() => setAutoBonus((v) => !v)}
            />
            <SwitchRow
              label="Gijiken işgärlere WhatsApp duýduryşy ibermek"
              value={lateWhatsapp}
              onToggle={() => setLateWhatsapp((v) => !v)}
            />
          </Card>
        </View>

        {/* Right Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Top Card: Integrations */}
          <Card className="gap-1">
            <Text className="text-[16px] font-semibold text-slate-ink mb-2">
              Integrasiýalar (Logo Tiger, Messenjer & AI)
            </Text>

            {integrations.map((item, idx) => (
              <View
                key={item.id}
                className={`flex-row items-center justify-between gap-2 py-3.5 ${
                  idx < integrations.length - 1 ? "border-b border-slate-100" : ""
                }`}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  {item.icon}
                  <Text
                    className="text-[13px] font-medium text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <Badge label={item.status} variant={item.variant} />
                  <Pressable
                    onPress={() => setActiveIntegration(item.title)}
                    accessibilityRole="button"
                    className="px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                  >
                    <Text className="text-[12px] font-medium text-slate-ink">
                      Sazla
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </Card>

          {/* Bottom Card: Security & Daily Backup */}
          <Card className="gap-3.5">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Howpsuzlyk we Gündelik Arhiw (Backup)
            </Text>

            <SwitchRow
              label="Awtomatiki gündelik arhiw (Her gün 23:00)"
              value={autoBackup}
              onToggle={() => setAutoBackup((v) => !v)}
            />

            <View className="flex-row items-center justify-between gap-2 pt-1">
              <View className="flex-row items-center gap-2.5 flex-1">
                <Shield size={17} color="#64748B" />
                <Text className="text-[13px] font-medium text-slate-ink">
                  Rollar we Ygtyýarnamalar (RBAC)
                </Text>
              </View>
              <Pressable
                onPress={onManageRoles}
                accessibilityRole="button"
                className="px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
              >
                <Text className="text-[12px] font-medium text-slate-ink">
                  Dolandyr
                </Text>
              </Pressable>
            </View>

            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2.5 flex-1">
                <Lock size={17} color="#64748B" />
                <Text className="text-[13px] font-medium text-slate-ink">
                  Başlyk giriş paroly
                </Text>
              </View>
              <Pressable
                onPress={() => setPasswordModalOpen(true)}
                accessibilityRole="button"
                className="px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
              >
                <Text className="text-[12px] font-medium text-slate-ink">
                  Paroly täzele
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() =>
                showToast("Ähli maglumat bazasy arhiwlendi (backup.sql)", "success")
              }
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-slate-border bg-slate-canvas active:bg-slate-100 rounded-[8px] min-h-[42px] px-3 mt-1"
            >
              <Download size={15} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Ähli bazany arhiwle (Backup ýükle)
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      {/* Integration Config Modal */}
      <ModalSheet
        visible={Boolean(activeIntegration)}
        title={activeIntegration || "Integrasiýa"}
        subtitle="Baglanyşyk we API açar sazlamalary"
        onClose={() => setActiveIntegration(null)}
      >
        <View className="gap-3.5">
          <Text className="text-[13px] text-slate-600 leading-5">
            Integrasiýa işjeň ýagdaýda. Sinhronizasiýa ýa-da token täzelemek üçin aşakdaky düwmä basyň.
          </Text>
          <Button
            label="Baglanyşygy barla we ýatda sakla"
            onPress={() => {
              const name = activeIntegration;
              setActiveIntegration(null);
              showToast(`${name} üstünlikli barlandy`, "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Boss Password Update Modal */}
      <ModalSheet
        visible={passwordModalOpen}
        title="Başlyk giriş parolyny täzele"
        subtitle="Täze parol azyndan 4 simwoldan ybarat bolmaly"
        onClose={() => setPasswordModalOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Täze paroly giriziň"
            placeholderTextColor="#94A3B8"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
          />
          <Button
            label="Paroly täzele"
            onPress={() => {
              if (newPassword.length < 4) {
                showToast("Parol azyndan 4 simwol bolmaly", "error");
                return;
              }
              setNewPassword("");
              setPasswordModalOpen(false);
              showToast("Başlyk giriş paroly täzelendi", "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
