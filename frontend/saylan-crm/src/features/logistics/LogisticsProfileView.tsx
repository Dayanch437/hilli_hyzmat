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
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Pencil,
  Truck,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import {
  useLogisticsProfileQuery,
  useRevokeOtherSessionsMutation,
  useUpdateLogisticsProfileMutation,
} from "@/hooks/useLogisticsQueries";
import { printDocument, notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

export function LogisticsProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useLogisticsProfileQuery();
  const updateProfileMutation = useUpdateLogisticsProfileMutation();
  const revokeSessionsMutation = useRevokeOtherSessionsMutation();

  const [fullName, setFullName] = useState("Begenç Amanow");
  const [email, setEmail] = useState("begenc.a@saylanmebel.com");
  const [phone, setPhone] = useState("+993 65 12-34-56");
  const [workSchedule, setWorkSchedule] = useState(
    "Duşenbe - Şenbe • 09:00 - 18:00"
  );
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (data?.profile && !initialized) {
      setFullName(data.profile.fullName);
      setEmail(data.profile.email);
      setPhone(data.profile.phone);
      setWorkSchedule(data.profile.workSchedule);
      setInitialized(true);
    }
  }, [data?.profile, initialized]);

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      showToast("Doly ady boş bolup bilmez", "error");
      return;
    }
    try {
      const res = await updateProfileMutation.mutateAsync({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        workSchedule: workSchedule.trim(),
      });
      showToast(res.message, "success");
    } catch {
      showToast("Profili ýatda saklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleRevokeOthers = async () => {
    try {
      const res = await revokeSessionsMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Sessiýalary ýapmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Şahsy profil maglumatlary ýüklenýär..." />
      </View>
    );
  }

  const { profile } = data;

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Şahsy Profil
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil we Logistika Jogapkärçiligi
          </Text>
          <Text className="text-[14px] text-slate-muted">
            {fullName} • Logistika we Import Müdiri. Şahsy maglumatlar, iş
            tertibi, logistika görkezijileri we giriş taryhy.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button
            label="Iş hasabatyny ýükle (PDF)"
            variant="secondary"
            icon={<FileText size={15} color="#1E293B" />}
            onPress={() => printDocument(`Iş hasabaty: ${data.profile.fullName}`, [{ facts: [["Ady", data.profile.fullName], ["Telefon", data.profile.phone]] }])}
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
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Briefcase size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Wezipesi & Bölüm
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {profile.kpi.roleTitle}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {profile.kpi.roleSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Truck size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Şu aýky ýükler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {profile.kpi.monthlyShipments}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {profile.kpi.monthlyShipmentsSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Swerka takyklygy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {profile.kpi.reconciliationAccuracy}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {profile.kpi.reconciliationAccuracySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[12.5px] font-medium text-slate-600">
              Iş statusy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {profile.kpi.workStatus}
          </Text>
          <Text className="text-[11.5px] text-slate-muted mt-1">
            {profile.kpi.workStatusSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card: Personal & Logistics Information */}
        <Card className={isWide ? "flex-[64] rounded-[12px] gap-4" : "rounded-[12px] gap-4"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Şahsy we Logistika Maglumatlary
          </Text>

          {/* Avatar + Identity + Photo Buttons */}
          <View className="flex-row items-center gap-4 flex-wrap">
            <Avatar name={fullName} size="lg" />
            <View className="gap-1.5 flex-1 min-w-[200px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                {fullName}
              </Text>
              <Text className="text-[12.5px] text-slate-muted">
                Logistika we Import Müdiri • Saýlan Mebel CRM
              </Text>
              <View className="flex-row items-center gap-2 pt-0.5">
                <Pressable
                  onPress={() => notConnected("Profil suraty")}
                  accessibilityRole="button"
                  className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] border border-[#E2E8F0] bg-white flex-row items-center gap-1.5"
                >
                  <Pencil size={13} color="#475569" />
                  <Text className="text-[12px] font-semibold text-slate-700">
                    Suraty üýtget
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => notConnected("Profil suraty")}
                  accessibilityRole="button"
                  className="px-3 py-1.5 rounded-[8px] border border-[#E2E8F0] bg-white"
                >
                  <Text className="text-[12px] font-semibold text-slate-700">
                    Poz
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 2-Column Editable Form Grid */}
          <View className="gap-3.5">
            <View className="flex-row flex-wrap gap-3.5">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Doly ady
                </Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white text-[14px] text-slate-ink"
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
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white text-[14px] text-slate-ink"
                />
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3.5">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Telefon belgisi
                </Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white text-[14px] text-slate-ink"
                />
              </View>

              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Wezipesi / Rol
                </Text>
                <View className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F1F5F9] justify-center">
                  <Text
                    className="text-[14px] text-slate-500"
                    numberOfLines={1}
                  >
                    {profile.roleTitleReadOnly}
                  </Text>
                </View>
              </View>
            </View>

            <View className="flex-row flex-wrap gap-3.5">
              <View className="flex-1 min-w-[220px] gap-1.5">
                <Text className="text-[12.5px] font-semibold text-slate-700">
                  Iş başlan wagty
                </Text>
                <View className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F1F5F9] justify-center">
                  <Text className="text-[14px] text-slate-500">
                    {profile.startDateText}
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
                  className="h-11 lg:h-9 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-white text-[14px] text-slate-ink"
                />
              </View>
            </View>
          </View>

          {/* Official Documents & Certificates */}
          <View className="gap-2.5 pt-1">
            <Text className="text-[14px] font-bold text-slate-ink">
              Resmi resminamalar we şahadatnamalar
            </Text>

            {profile.documents.map((doc) => (
              <Pressable
                key={doc.id}
                onPress={() => notConnected(doc.fileName)}
                accessibilityRole="button"
                className="flex-row items-center justify-between px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]"
              >
                <View className="flex-row items-center gap-2.5 flex-1 pr-2">
                  <FileText size={15} color="#64748B" />
                  <Text
                    className="text-[12.5px] text-slate-ink flex-1"
                    numberOfLines={1}
                  >
                    {doc.label} —{" "}
                    <Text className="font-medium">{doc.fileName}</Text>{" "}
                    <Text className="text-[#15803D] font-semibold">
                      ({doc.statusSuffix})
                    </Text>
                  </Text>
                </View>
                <Download size={15} color="#64748B" />
              </Pressable>
            ))}
          </View>
        </Card>

        {/* Right Column: 2 Stacked Cards */}
        <View className={`crm-stack ${isWide ? "flex-[36] gap-4" : "gap-4"}`}>
          {/* Card 1: RBAC Responsibilities & Permissions */}
          <Card className="rounded-[12px] gap-4">
            <View className="flex-row items-center justify-between gap-2 flex-wrap">
              <Text className="text-[16px] font-bold text-slate-ink">
                Jogapkärçilik & Hukuklar (RBAC)
              </Text>
              <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF2F2]">
                <Text className="text-[11.5px] font-semibold text-[#991B1B]">
                  Logistika we Import
                </Text>
              </View>
            </View>

            <View className="gap-2.5">
              {profile.permissionsGranted.map((perm) => (
                <View key={perm} className="flex-row items-start gap-2.5">
                  <Check
                    size={15}
                    color="#15803D"
                    strokeWidth={2.5}
                    style={{ marginTop: 2 }}
                  />
                  <Text className="text-[12.5px] text-slate-700 flex-1 leading-5">
                    {perm}
                  </Text>
                </View>
              ))}

              {profile.permissionsRestricted.map((perm) => (
                <View key={perm} className="flex-row items-start gap-2.5">
                  <AlertTriangle
                    size={15}
                    color="#D97706"
                    style={{ marginTop: 2 }}
                  />
                  <Text className="text-[12.5px] font-medium text-slate-700 flex-1 leading-5">
                    {perm}
                  </Text>
                </View>
              ))}
            </View>

            <Text className="text-[11.5px] text-slate-muted pt-1">
              Hukuklar Başlyk (Döwran S.) tarapyndan tassyklanan
            </Text>
          </Card>

          {/* Card 2: Login & Devices History */}
          <Card className="rounded-[12px] gap-4">
            <View className="gap-0.5">
              <Text className="text-[16px] font-bold text-slate-ink">
                Ulgama Giriş we Enjamlar Taryhy
              </Text>
              <Text className="text-[12.5px] text-slate-muted">
                Soňky sessiýalar we giriş nokatlary
              </Text>
            </View>

            <View className="gap-2.5">
              {profile.sessions.map((sess) => (
                <View key={sess.id} className="flex-row items-center gap-2.5">
                  <View
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      sess.isCurrent ? "bg-[#10B981]" : "bg-[#94A3B8]"
                    }`}
                  />
                  <Text className="text-[12.5px] text-slate-700 flex-1">
                    {sess.deviceLabel}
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

            <Button
              label="Ähli beýleki enjamlardan çyk"
              variant="secondary"
              fullWidth
              loading={revokeSessionsMutation.isPending}
              onPress={handleRevokeOthers}
            />
          </Card>
        </View>
      </View>
    </View>
  );
}
