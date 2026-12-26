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
import { LoadingState } from "@/components/ui/DataState";
import {
  useProcurementProfileQuery,
  useRevokeProcurementOtherSessionsMutation,
  useUpdateProcurementProfileMutation,
} from "@/hooks/useProcurementQueries";
import { useUiStore } from "@/store/uiStore";
import { ProcurementSessionItem } from "@/types/procurement";

export function ProcurementProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useProcurementProfileQuery();
  const updateProfileMutation = useUpdateProcurementProfileMutation();
  const revokeSessionsMutation = useRevokeProcurementOtherSessionsMutation();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [workSchedule, setWorkSchedule] = useState("");
  const [avatarRemoved, setAvatarRemoved] = useState(false);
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
      showToast("Doly adyňyzy giriziň", "error");
      return;
    }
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

  if (isLoading || !data?.profile) {
    return (
      <View className="py-12">
        <LoadingState label="Şahsy profil maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const profile = data.profile;

  return (
    <View className="gap-5">
      {/* Header */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Şahsy Profil
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil we Satyn Alyş Jogapkärçiligi
          </Text>
          <Text className="text-[13.5px] text-slate-muted">
            {fullName || profile.fullName} • Satyn Alyş we Üpjünçilik Müdiri.
            Şahsy maglumatlar, satyn alyş görkezijileri, ygtyýarlyklar we giriş
            taryhy.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Iş hasabatyny ýükle (PDF)"
            variant="secondary"
            icon={<FileText size={15} color="#334155" />}
            onPress={() =>
              showToast(
                "Guwanç M. — Satyn alyş iş hasabaty (PDF) ýüklenildi",
                "success"
              )
            }
          />
          <Button
            label="Profili ýatda sakla"
            icon={<Check size={15} color="#FFFFFF" />}
            loading={updateProfileMutation.isPending}
            onPress={handleSaveProfile}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <IdCard size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Wezipesi & Bölüm
            </Text>
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {profile.positionShort}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {profile.departmentLabel}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Şu aýky sargytlar
            </Text>
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {profile.monthlyOrdersSummary}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {profile.monthlySpendSummary}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <BadgePercent size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Baha tygşytlamasy
            </Text>
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {profile.savingsHeadline}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {profile.savingsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[13px] font-medium text-slate-600">
              Iş statusy
            </Text>
          </View>
          <Text className="text-[23px] font-bold text-slate-ink mt-2 tracking-tight">
            {profile.statusHeadline}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {profile.lastLoginSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: Left 64% / Right 36% */}
      <View className={isWide ? "flex-row items-start gap-5" : "gap-5"}>
        {/* Left Card: Personal & Procurement Details */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Şahsy we Üpjünçilik Maglumatlary
          </Text>

          {/* Avatar Header */}
          <View className="flex-row flex-wrap items-center gap-4 mt-4 pb-5 border-b border-[#F1F5F9]">
            <Avatar
              name={avatarRemoved ? "GM" : fullName || profile.fullName}
              size="lg"
            />
            <View className="flex-1 min-w-[200px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                {fullName || profile.fullName}
              </Text>
              <Text className="text-[12.5px] text-slate-muted mt-0.5">
                Satyn Alyş we Üpjünçilik Müdiri • Saýlan Mebel CRM
              </Text>

              <View className="flex-row items-center gap-2 mt-2.5">
                <Pressable
                  onPress={() => {
                    setAvatarRemoved(false);
                    showToast("Profil suraty täzelendi", "success");
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-white"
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
                  className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-white"
                >
                  <Text className="text-[12px] font-semibold text-slate-700">
                    Poz
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 2-Column Editable Form Grid */}
          <View className="gap-4 mt-4">
            <View className="flex-row flex-wrap gap-4">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Doly ady
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  className="bg-white border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 text-[13px] text-slate-ink"
                />
              </View>

              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Elektron poçta
                </Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  className="bg-white border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 text-[13px] text-slate-ink"
                />
              </View>
            </View>

            <View className="flex-row flex-wrap gap-4">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Telefon belgisi
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  className="bg-white border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 text-[13px] text-slate-ink"
                />
              </View>

              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Wezipesi / Rol
                </Text>
                <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 justify-center">
                  <Text
                    className="text-[13px] text-slate-500"
                    numberOfLines={1}
                  >
                    {profile.roleTitleReadOnly}
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-4">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Iş başlan wagty
                </Text>
                <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 justify-center">
                  <Text
                    className="text-[13px] text-slate-500"
                    numberOfLines={1}
                  >
                    {profile.startDateReadOnly}
                  </Text>
                </View>
              </View>

              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Iş tertibi
                </Text>
                <TextInput
                  value={workSchedule}
                  onChangeText={setWorkSchedule}
                  className="bg-white border border-[#E2E8F0] rounded-[10px] px-3.5 h-10 text-[13px] text-slate-ink"
                />
              </View>
            </View>
          </View>

          {/* Official Documents Section */}
          <View className="mt-5 pt-4 border-t border-[#F1F5F9]">
            <Text className="text-[13px] font-semibold text-slate-700 mb-2.5">
              Resmi resminamalar we şahadatnamalar
            </Text>

            <View className="gap-2.5">
              {profile.documents.map((doc) => (
                <Pressable
                  key={doc.id}
                  onPress={() =>
                    showToast(`${doc.fileName} göçürilip alyndy`, "success")
                  }
                  accessibilityRole="button"
                  className="flex-row items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3.5 py-2.5"
                >
                  <View className="flex-row items-center gap-2.5 flex-1 pr-3">
                    <FileText size={16} color="#64748B" />
                    <Text
                      className="text-[12.5px] text-slate-ink flex-1"
                      numberOfLines={1}
                    >
                      {doc.title} — {doc.fileName}{" "}
                      <Text className="font-semibold text-[#15803D]">
                        ({doc.statusLabel})
                      </Text>
                    </Text>
                  </View>
                  <Download size={16} color="#64748B" />
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={isWide ? "flex-[36] gap-5" : "gap-5"}>
          {/* Card 1: RBAC Responsibilities */}
          <Card className="rounded-[12px]">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[15.5px] font-bold text-slate-ink flex-1">
                Jogapkärçilik & Hukuklar (RBAC)
              </Text>
              <View className="px-2.5 py-1 rounded-[8px] bg-[#FEF2F2]">
                <Text className="text-[11px] font-semibold text-[#991B1B]">
                  Satyn Alyş & Üpjünçilik
                </Text>
              </View>
            </View>

            <View className="gap-2.5 mt-4">
              {profile.rbacAllowed.map((item) => (
                <View key={item} className="flex-row items-start gap-2">
                  <View className="mt-0.5">
                    <Check size={14} color="#16A34A" />
                  </View>
                  <Text className="text-[12.5px] text-slate-700 flex-1 leading-[18px]">
                    {item}
                  </Text>
                </View>
              ))}

              <View className="flex-row items-start gap-2 pt-0.5">
                <View className="mt-0.5">
                  <AlertTriangle size={14} color="#D97706" />
                </View>
                <Text className="text-[12.5px] font-medium text-slate-700 flex-1 leading-[18px]">
                  {profile.rbacRestricted}
                </Text>
              </View>
            </View>

            <Text className="text-[11.5px] text-slate-muted mt-4 pt-3 border-t border-[#F1F5F9]">
              {profile.rbacApprovedByNote}
            </Text>
          </Card>

          {/* Card 2: Login & Devices History */}
          <Card className="rounded-[12px]">
            <Text className="text-[15.5px] font-bold text-slate-ink">
              Ulgama Giriş we Enjamlar Taryhy
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Soňky sessiýalar we giriş nokatlary
            </Text>

            <View className="gap-3 mt-4">
              {sessions.map((sess) => (
                <View key={sess.id} className="flex-row items-center gap-2.5">
                  <View
                    className={`w-2 h-2 rounded-full ${
                      sess.isCurrent ? "bg-[#10B981]" : "bg-[#94A3B8]"
                    }`}
                  />
                  <Text className="text-[12.5px] text-slate-700 flex-1">
                    {sess.deviceLabel} ({sess.timeLabel})
                    {sess.isCurrent ? (
                      <Text className="font-semibold text-[#15803D]">
                        {" "}
                        — Häzir aktiw
                      </Text>
                    ) : null}
                  </Text>
                </View>
              ))}
            </View>

            <View className="mt-4">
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
    </View>
  );
}
