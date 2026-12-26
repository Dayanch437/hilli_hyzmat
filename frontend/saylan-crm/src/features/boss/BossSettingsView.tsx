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
import { PasswordChangeModal } from "@/components/ui/PasswordChangeModal";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useBossBackupMutation,
  useBossSettingsQuery,
  useTestBossIntegrationMutation,
  useUpdateBossSettingsMutation,
} from "@/hooks/useBossQueries";
import { useEditableForm } from "@/hooks/useEditableForm";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { BossIntegration } from "@/types/boss";

const WORK_HOURS_OPTIONS = ["08:30 – 19:00", "09:00 – 18:00", "08:00 – 18:00"];
const GRACE_OPTIONS = ["10 minut", "15 minut", "20 minut", "30 minut"];
const AI_LANG_OPTIONS = [
  "Türkmençe / Rusça (Awtomatiki)",
  "Diňe Türkmençe (TM)",
  "Diňe Rusça (RU)",
];

const INTEGRATION_ICONS: Record<string, React.ReactNode> = {
  "logo-tiger": <Database size={18} color="#475569" />,
  "whatsapp-telegram": <MessageSquare size={18} color="#475569" />,
  "ai-jarvis": <BrainCircuit size={18} color="#475569" />,
};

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
      <Text className="text-[14px] text-slate-700 flex-1">{label}</Text>
    </Pressable>
  );
}

interface BossSettingsViewProps {
  onManageRoles: () => void;
}

export function BossSettingsView({ onManageRoles }: BossSettingsViewProps) {
  const showToast = useUiStore((s) => s.showToast);



  const [openMenu, setOpenMenu] = useState<"hours" | "grace" | "lang" | null>(
    null
  );
  const [activeIntegration, setActiveIntegration] =
    useState<BossIntegration | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const { data, isLoading, refetch } = useBossSettingsQuery();
  const updateMutation = useUpdateBossSettingsMutation();
  const testMutation = useTestBossIntegrationMutation();
  const backupMutation = useBossBackupMutation();
  const { form, setField } = useEditableForm(data?.settings);

  if (isLoading) return <LoadingState label="Sazlamalar ýüklenýär..." />;
  if (!data || !form) return <ErrorState onRetry={() => refetch()} />;

  const {
    storeName,
    addressPhone,
    workHours,
    graceLimit,
    aiLang,
    qrAttendance,
    gpsTracking,
    autoBonus,
    lateWhatsapp,
    autoBackup,
  } = form;
  const setStoreName = setField("storeName");
  const setAddressPhone = setField("addressPhone");
  const setWorkHours = setField("workHours");
  const setGraceLimit = setField("graceLimit");
  const setAiLang = setField("aiLang");
  const setQrAttendance = setField("qrAttendance");
  const setGpsTracking = setField("gpsTracking");
  const setAutoBonus = setField("autoBonus");
  const setLateWhatsapp = setField("lateWhatsapp");
  const setAutoBackup = setField("autoBackup");

  const integrations = data.integrations;

  const run = async (
    action: () => Promise<{ message?: string }>,
    done: string,
    failed: string
  ) => {
    try {
      const res = await action();
      showToast(res.message ?? done, "success");
    } catch (err) {
      showToast(apiErrorText(err, failed), "error");
    }
  };

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-col sm:flex-row sm:items-end justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Sazlamalar</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Ulgam we Integrasiýa Sazlamalary
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Ulgam Sazlamalary
          </Text>
          <Text className="text-[14px] text-slate-muted mt-1">
            Dükanyň maglumatlary, iş tertibi, Logo Tiger, WhatsApp, GPS we AI Jarvis sazlamalary.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          icon={<Save size={15} color="#FFFFFF" />}
          size="sm"
          loading={updateMutation.isPending}
          onPress={() =>
            run(
              async () => {
                await updateMutation.mutateAsync(form);
                return {};
              },
              "Sazlamalar ýatda saklandy",
              "Sazlamalary ýatda saklap bolmady"
            )
          }
        />
      </View>

      <View className="crm-grid crm-half flex-col lg:flex-row gap-3 lg:gap-4 items-start">
        <View className="w-full lg:flex-1 gap-3 lg:gap-4">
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
                className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
              />
            </View>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Salgy we Telefon
              </Text>
              <TextInput
                value={addressPhone}
                onChangeText={setAddressPhone}
                className="border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none"
              />
            </View>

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
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 bg-white"
                >
                  <View className="flex-row items-center gap-1.5">
                    <Clock size={14} color="#64748B" />
                    <Text className="text-[14px] text-slate-ink">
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
                  className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 bg-white"
                >
                  <Text className="text-[14px] text-slate-ink">{graceLimit}</Text>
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

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                AI Dil sazlamasy
              </Text>
              <Pressable
                onPress={() =>
                  setOpenMenu((m) => (m === "lang" ? null : "lang"))
                }
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-11 lg:h-9 bg-white"
              >
                <Text className="text-[14px] text-slate-ink">{aiLang}</Text>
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

        <View className="w-full lg:flex-1 gap-3 lg:gap-4">
          <Card className="gap-1">
            <Text className="text-[16px] font-semibold text-slate-ink mb-2">
              Integrasiýalar (Logo Tiger, Messenjer & AI)
            </Text>

            {integrations.map((item, idx) => (
              <View
                key={item.id}
                className={`crm-row flex-row items-center justify-between gap-2 py-3.5 ${
                  idx < integrations.length - 1 ? "border-b border-slate-100" : ""
                }`}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  {INTEGRATION_ICONS[item.id] ?? <Cloud size={18} color="#475569" />}
                  <Text
                    className="text-[14px] font-medium text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                </View>

                <View className="flex-row items-center gap-2">
                  <Badge label={item.statusLabel} variant={item.variant} />
                  <Pressable
                    onPress={() => setActiveIntegration(item)}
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
                <Text className="text-[14px] font-medium text-slate-ink">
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
                <Text className="text-[14px] font-medium text-slate-ink">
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
              disabled={backupMutation.isPending}
              onPress={() =>
                run(
                  () => backupMutation.mutateAsync(),
                  "Arhiw taýýarlandy",
                  "Arhiw taýýarlap bolmady"
                )
              }
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-slate-border bg-slate-canvas active:bg-slate-100 rounded-[8px] min-h-[44px] lg:min-h-[36px] px-3 mt-1"
            >
              <Download size={15} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Bazany häzir arhiwle
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={Boolean(activeIntegration)}
        title={activeIntegration?.title ?? "Integrasiýa"}
        subtitle="Baglanyşyk we API açar sazlamalary"
        onClose={() => setActiveIntegration(null)}
      >
        <View className="gap-3.5">
          <Text className="text-[14px] text-slate-600 leading-5">
            Ýagdaýy: {activeIntegration?.statusLabel}. API açarlary serwerde saklanýar.
          </Text>
          <Button
            label="Baglanyşygy barla"
            loading={testMutation.isPending}
            onPress={async () => {
              if (!activeIntegration) return;
              const id = activeIntegration.id;
              await run(
                () => testMutation.mutateAsync(id),
                "Baglanyşyk barlandy",
                "Baglanyşyk işlemedi"
              );
              setActiveIntegration(null);
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      <PasswordChangeModal
        visible={passwordModalOpen}
        title="Başlyk giriş paroly"
        onClose={() => setPasswordModalOpen(false)}
      />
    </View>
  );
}
