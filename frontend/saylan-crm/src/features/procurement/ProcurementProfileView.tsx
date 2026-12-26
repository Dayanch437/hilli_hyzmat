import React, { useEffect, useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  AlertTriangle,
  BadgePercent,
  Check,
  Clock,
  Download,
  FileText,
  IdCard,
  Image as ImageIcon,
  ShoppingCart,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from "@/features/procurement/ProcurementActionModals";
import {
  useProcurementProfileQuery,
  useRevokeProcurementOtherSessionsMutation,
  useUpdateProcurementProfileMutation,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import { ProcurementSessionItem } from "@/types/procurement";

export function ProcurementProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const isTablet = width >= 600 && width < 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, isError, refetch } = useProcurementProfileQuery();
  const updateProfileMutation = useUpdateProcurementProfileMutation();
  const revokeSessionsMutation = useRevokeProcurementOtherSessionsMutation();

  const [fullName, setFullName] = useState("");
  const [fullNameError, setFullNameError] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [workSchedule, setWorkSchedule] = useState("");
  const [avatarRemoved, setAvatarRemoved] = useState(false);
  const [avatarAccent, setAvatarAccent] = useState(true);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [sessions, setSessions] = useState<ProcurementSessionItem[]>([]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (data?.profile && !initialized) {
      setFullName(data.profile.fullName);
      setEmail(data.profile.email);
      setPhone(data.profile.phone);
      setWorkSchedule(data.profile.workSchedule);
      setAvatarRemoved(data.profile.avatarRemoved);
      setSessions(data.profile.sessions);
      setInitialized(true);
    }
  }, [data?.profile, initialized]);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      setFullNameError("Doly adyňyzy giriziň");
      return;
    }
    setFullNameError("");
    try {
      const res = await updateProfileMutation.mutateAsync({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        workSchedule: workSchedule.trim(),
        avatarRemoved,
        sessions,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Profil maglumatlaryny ýatda saklamak başartmady", "error");
    }
  };

  const handleRevokeOthers = async () => {
    try {
      await revokeSessionsMutation.mutateAsync();
      const remaining = sessions.filter((s) => s.isCurrent);
      setSessions(remaining);
      await updateProfileMutation.mutateAsync({ sessions: remaining });
      showToast("Ähli beýleki enjamlardaky sessiýalar ýapyldy", "success");
    } catch {
      showToast("Sessiýalary ýapmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading) {
    return (
      <View className="py-10">
        <LoadingState label="Şahsy profil maglumatlary ýüklenýär..." />
      </View>
    );
  }

  if (isError || !data?.profile) {
    return (
      <View className="py-10">
        <ErrorState
          message="Şahsy profil maglumatlaryny ýükläp bolmady."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  const profile = data.profile;
  const kpiCardWidth = isWide
    ? "flex-1 min-w-[200px]"
    : isTablet
    ? "w-[48.5%]"
    : "w-full";

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="gap-0.5 flex-1 min-w-[240px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-600">Esasy</Text>
            <Text className="text-[12px] text-slate-500">›</Text>
            <Text className="text-[12px] font-medium text-slate-700">
              Şahsy Profil
            </Text>
          </View>
          <Text
            className={`${
              isWide ? "text-[21px]" : "text-[16px]"
            } font-bold text-slate-ink tracking-tight`}
          >
            Şahsy Profil we Satyn Alyş Jogapkärçiligi
          </Text>
          <Text className="text-[12.5px] text-slate-600">
            {fullName || profile.fullName} • Satyn Alyş we Üpjünçilik Müdiri.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2">
          <Button
            label="Iş hasabatyny ýükle (PDF)"
            variant="secondary"
            size="sm"
            icon={<FileText size={15} color="#334155" />}
            onPress={() =>
              setPreviewDoc({
                title: `Satyn Alyş Iş Hasabaty: ${fullName || profile.fullName}`,
                fileName: "Guwanc_M_Is_Hasabaty.pdf",
                meta: `${profile.departmentLabel} | ${profile.lastLoginSub}`,
                lines: [
                  { label: "Wezipe", value: profile.roleTitleReadOnly },
                  { label: "Şu aýky sargytlar", value: `${profile.monthlyOrdersSummary} (${profile.monthlySpendSummary})` },
                  { label: "Baha tygşytlamasy", value: `${profile.savingsHeadline} (${profile.savingsSub})` },
                  { label: "Iş tertibi", value: workSchedule || profile.workSchedule },
                ],
              })
            }
          />
          <Button
            label="Profili ýatda sakla"
            size="sm"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={updateProfileMutation.isPending}
            onPress={handleSaveProfile}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-3">
        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <IdCard size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Wezipesi & Bölüm
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {profile.positionShort}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {profile.departmentLabel}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Şu aýky sargytlar
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {profile.monthlyOrdersSummary}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {profile.monthlySpendSummary}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <BadgePercent size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Baha tygşytlamasy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {profile.savingsHeadline}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {profile.savingsSub}
          </Text>
        </Card>

        <Card className={`${kpiCardWidth} rounded-[12px] p-4`}>
          <View className="flex-row items-center gap-2">
            <Clock size={15} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Iş statusy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-1 tracking-tight">
            {profile.statusHeadline}
          </Text>
          <Text className="text-[11.5px] text-slate-600 mt-0.5">
            {profile.lastLoginSub}
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-4" : "gap-3.5"}`}>
        <Card className={isWide ? "flex-[64] rounded-[12px] p-4" : "rounded-[12px] p-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Şahsy we Üpjünçilik Maglumatlary
          </Text>

          <View className="flex-row flex-wrap items-center gap-3.5 mt-3 pb-3.5 border-b border-[#F1F5F9]">
            <Avatar
              name={avatarRemoved ? "GM" : fullName || profile.fullName}
              size="lg"
              accent={!avatarRemoved && avatarAccent}
            />
            <View className="flex-1 min-w-[200px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                {fullName || profile.fullName}
              </Text>
              <Text className="text-[12px] text-slate-600 mt-0.5">
                Satyn Alyş we Üpjünçilik Müdiri • Saýlan Mebel CRM
              </Text>

              <View className="flex-row items-center gap-2 mt-2">
                <Pressable
                  onPress={() => setAvatarModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Profil suratyny üýtgetmek"
                  className="flex-row items-center gap-1.5 px-3 min-h-[44px] lg:min-h-[36px] rounded-[8px] border border-[#CBD5E1] bg-white"
                >
                  <ImageIcon size={13} color="#334155" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    Suraty üýtget
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setAvatarRemoved(true);
                    showToast("Profil suraty aýryldy", "info");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Profil suratyny pozmak"
                  className="px-3 min-h-[44px] lg:min-h-[36px] justify-center rounded-[8px] border border-[#CBD5E1] bg-white"
                >
                  <Text className="text-[12px] font-semibold text-slate-700">
                    Poz
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View className="gap-3 mt-3.5">
            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Doly ady
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={(v) => {
                    setFullName(v);
                    if (fullNameError) setFullNameError("");
                  }}
                  className={`bg-white border rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink ${
                    fullNameError ? "border-[#DC2626]" : "border-[#CBD5E1]"
                  }`}
                />
                {fullNameError ? (
                  <Text className="text-[12px] font-medium text-[#B91C1C]">
                    {fullNameError}
                  </Text>
                ) : null}
              </View>

              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Elektron poçta
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  className="bg-white border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink"
                />
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Telefon belgisi
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  className="bg-white border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink"
                />
              </View>

              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Wezipesi / Rol
                </Text>
                <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] justify-center">
                  <Text
                    className="text-[12.5px] text-slate-600"
                    numberOfLines={1}
                  >
                    {profile.roleTitleReadOnly}
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Iş başlan wagty
                </Text>
                <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] justify-center">
                  <Text
                    className="text-[12.5px] text-slate-600"
                    numberOfLines={1}
                  >
                    {profile.startDateReadOnly}
                  </Text>
                </View>
              </View>

              <View className="flex-1 min-w-[200px] gap-1">
                <Text className="text-[12px] font-semibold text-slate-700">
                  Iş tertibi
                </Text>
                <TextInput
                  value={workSchedule}
                  onChangeText={setWorkSchedule}
                  className="bg-white border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink"
                />
              </View>
            </View>
          </View>

          <View className="mt-4 pt-3.5 border-t border-[#F1F5F9]">
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-2">
              Resmi resminamalar we şahadatnamalar
            </Text>

            <View className="gap-2">
              {profile.documents.map((doc) => (
                <Pressable
                  key={doc.id}
                  onPress={() =>
                    setPreviewDoc({
                      title: doc.title,
                      fileName: doc.fileName,
                      meta: `${fullName || profile.fullName} | ${doc.statusLabel.replace(/✓/g, "").trim()}`,
                      lines: [
                        { label: "Resminama", value: doc.title },
                        { label: "Faýl ady", value: doc.fileName },
                        { label: "Status", value: doc.statusLabel.replace(/✓/g, "").trim() },
                      ],
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${doc.title} (${doc.fileName})`}
                  className="flex-row items-center justify-between bg-[#F8FAFC] border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px]"
                >
                  <View className="flex-row items-center gap-2 flex-1 pr-3">
                    <FileText size={15} color="#475569" />
                    <Text
                      className="text-[12px] text-slate-ink flex-1"
                      numberOfLines={1}
                    >
                      {doc.title}: {doc.fileName}{" "}
                      <Text className="font-semibold text-[#15803D]">
                        ({doc.statusLabel.replace(/✓/g, "").trim()})
                      </Text>
                    </Text>
                  </View>
                  <Download size={15} color="#475569" />
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[36] gap-3.5" : "gap-3.5"}`}>
          <Card className="rounded-[12px] p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[16px] font-bold text-slate-ink flex-1">
                Jogapkärçilik & Hukuklar (RBAC)
              </Text>
              <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF2F2]">
                <Text className="text-[11px] font-semibold text-[#991B1B]">
                  Satyn Alyş & Üpjünçilik
                </Text>
              </View>
            </View>

            <View className="gap-2 mt-3">
              {profile.rbacAllowed.map((item) => (
                <View key={item} className="flex-row items-start gap-2">
                  <View className="mt-0.5">
                    <Check size={13} color="#15803D" />
                  </View>
                  <Text className="text-[12px] text-slate-700 flex-1 leading-[17px]">
                    {item}
                  </Text>
                </View>
              ))}

              <View className="flex-row items-start gap-2 pt-0.5">
                <View className="mt-0.5">
                  <AlertTriangle size={13} color="#B45309" />
                </View>
                <Text className="text-[12px] font-medium text-slate-700 flex-1 leading-[17px]">
                  {profile.rbacRestricted}
                </Text>
              </View>
            </View>

            <Text className="text-[11.5px] text-slate-600 mt-3 pt-2.5 border-t border-[#F1F5F9]">
              {profile.rbacApprovedByNote}
            </Text>
          </Card>

          <Card className="rounded-[12px] p-4">
            <Text className="text-[16px] font-bold text-slate-ink">
              Ulgama Giriş we Enjamlar Taryhy
            </Text>
            <Text className="text-[11.5px] text-slate-600 mt-0.5">
              Soňky sessiýalar we giriş nokatlary
            </Text>

            <View className="gap-2.5 mt-3">
              {sessions.map((sess) => (
                <View key={sess.id} className="flex-row items-center gap-2">
                  <View
                    className={`w-2 h-2 rounded-full ${
                      sess.isCurrent ? "bg-[#10B981]" : "bg-[#64748B]"
                    }`}
                  />
                  <Text className="text-[12px] text-slate-700 flex-1">
                    {sess.deviceLabel} ({sess.timeLabel})
                    {sess.isCurrent ? (
                      <Text className="font-semibold text-[#15803D]">
                        {" "}
                        (Häzir aktiw)
                      </Text>
                    ) : null}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-3.5">
              <Button
                label="Ähli beýleki enjamlardan çyk"
                variant="secondary"
                loading={revokeSessionsMutation.isPending}
                disabled={sessions.length <= 1}
                onPress={handleRevokeOthers}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownloaded={(fileName) =>
          showToast(`${fileName} göçürilip alyndy`, "success")
        }
      />

      <ModalSheet
        visible={avatarModalOpen}
        title="Profil suraty / Avatar görnüşi"
        subtitle="Şahsy profiliňiz üçin avatar reňkini saýlaň"
        onClose={() => setAvatarModalOpen(false)}
      >
        <View className="gap-3">
          <View className="flex-row gap-3">
            <Pressable
              onPress={() => {
                setAvatarRemoved(false);
                setAvatarAccent(true);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: !avatarRemoved && avatarAccent }}
              className={`flex-1 items-center gap-2 p-3.5 rounded-[10px] border ${
                !avatarRemoved && avatarAccent
                  ? "bg-[#FEF2F2] border-[#991B1B]"
                  : "bg-[#F8FAFC] border-[#CBD5E1]"
              }`}
            >
              <Avatar name={fullName || profile.fullName} size="lg" accent />
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Saýlan Gyzyl
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setAvatarRemoved(false);
                setAvatarAccent(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: !avatarRemoved && !avatarAccent }}
              className={`flex-1 items-center gap-2 p-3.5 rounded-[10px] border ${
                !avatarRemoved && !avatarAccent
                  ? "bg-[#FEF2F2] border-[#991B1B]"
                  : "bg-[#F8FAFC] border-[#CBD5E1]"
              }`}
            >
              <Avatar name={fullName || profile.fullName} size="lg" />
              <Text className="text-[12.5px] font-semibold text-slate-ink">
                Klassik Çal
              </Text>
            </Pressable>
          </View>

          <Button
            label="Tassykla"
            onPress={() => {
              setAvatarModalOpen(false);
              showToast("Profil awatary täzelendi", "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
