import React, { useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Award,
  Calendar,
  Check,
  FileText,
  Lock,
  Plane,
  TrendingUp,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useUpdateWarehouseProfileMutation,
  useWarehouseProfileQuery,
} from "@/hooks/useWarehouseQueries";
import { notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 min-w-[200px] gap-0.5">
      <Text className="text-[12px] text-slate-muted">{label}</Text>
      <Text className="text-[14px] font-semibold text-slate-ink">
        {value}
      </Text>
    </View>
  );
}

export function WarehouseProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);
  const { data, isLoading, refetch } = useWarehouseProfileQuery();
  const updateProfileMutation = useUpdateWarehouseProfileMutation();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const handleOpenEdit = () => {
    if (!data) return;
    setEditFullName(data.details.fullName);
    setEditPhone(data.details.phone);
    setEditEmail(data.details.email);
    setEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    try {
      const res = await updateProfileMutation.mutateAsync({
        fullName: editFullName,
        phone: editPhone,
        email: editEmail,
      });
      setEditModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Profil maglumatlaryny täzelemekde näsazlyk ýüze çykdy", "error");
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

  const { kpi, details, documents, session, recentActivities } = data;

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
            Şahsy Profil — {data.fullName}
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Ammar müdiriniň şahsy maglumatlary, wezipe derejesi, zähmet
            şertnamasy we ulgamdaky aktiwlik taryhy.
          </Text>
        </View>

        <View className="pt-1">
          <Button
            label="Profil maglumatlaryny täzele"
            icon={<Check size={15} color="#FFFFFF" />}
            onPress={handleOpenEdit}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Award size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Wezipe derejesi
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.positionTitle}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.positionSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Iş stažy (Saýlan)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.tenureText}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.tenureSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu aýky KPI
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.monthlyKpi}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.monthlyKpiSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Plane size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Rugsat günleri
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.leaveDaysText}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.leaveDaysSub}
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (Left 64% / Right 36%) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (64%) */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Şahsy we Zähmet Maglumatlary
          </Text>

          {/* Avatar & Identity Header */}
          <View className="flex-row items-center gap-4 mt-4">
            <Avatar name={data.fullName} size="lg" />
            <View className="flex-1 gap-1.5">
              <Text className="text-[20px] font-bold text-slate-ink">
                {data.fullName}
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                <View className="px-2.5 py-1 rounded-full bg-[#991B1B]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {data.roleBadge}
                  </Text>
                </View>
                <View className="px-2.5 py-1 rounded-full bg-[#16A34A]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {data.statusBadge}
                  </Text>
                </View>
              </View>
              <Text className="text-[12.5px] text-slate-muted">
                ID: {data.employeeId} • {data.location}
              </Text>
            </View>
          </View>

          {/* 2-Column Metadata Grid */}
          <View className="mt-5 gap-4">
            <View className="flex-row flex-wrap gap-4">
              <MetaItem label="Doly ady" value={details.fullName} />
              <MetaItem label="Wezipesi" value={details.position} />
            </View>
            <View className="flex-row flex-wrap gap-4">
              <MetaItem label="Telefon belgisi" value={details.phone} />
              <MetaItem label="E-poçta salgysy" value={details.email} />
            </View>
            <View className="flex-row flex-wrap gap-4">
              <MetaItem label="Doglan senesi" value={details.birthDate} />
              <MetaItem label="Pasport maglumaty" value={details.passport} />
            </View>
            <View className="flex-row flex-wrap gap-4">
              <MetaItem label="Zähmet şertnamasy" value={details.contract} />
              <MetaItem label="Iş tertibi" value={details.schedule} />
            </View>
            <View className="flex-row flex-wrap gap-4">
              <MetaItem label="Esasy aýlyk" value={details.salary} />
              <MetaItem label="Birikdirilen sklad" value={details.warehouse} />
            </View>
          </View>

          {/* Bottom Documents Section */}
          <View className="mt-6 pt-5 border-t border-[#E2E8F0]">
            <Text className="text-[14px] font-bold text-slate-ink">
              Zähmet we Jogapkärçilik Resminamalary ({documents.length})
            </Text>

            <View className="flex-row flex-wrap gap-3 mt-3">
              {documents.map((doc) => (
                <Pressable
                  key={doc.id}
                  onPress={() => notConnected(doc.fileName)}
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 min-w-[230px] flex-1 py-1.5"
                >
                  <FileText size={15} color="#64748B" />
                  <Text className="text-[14px] font-medium text-slate-700">
                    {doc.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        {/* Right Column (36% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[36] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Activity & Devices */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Ulgamdaky Aktiwlik we Enjamlar
            </Text>

            <View className="mt-4 gap-3">
              <View className="gap-0.5">
                <Text className="text-[12px] text-slate-muted">
                  Häzirki sessiýa
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {session.currentSession}
                </Text>
              </View>

              <View className="gap-0.5">
                <Text className="text-[12px] text-slate-muted">Enjam</Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {session.device}
                </Text>
              </View>

              <View className="gap-0.5">
                <Text className="text-[12px] text-slate-muted">IP salgysy</Text>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {session.ipAddress}
                </Text>
              </View>

              <View className="flex-row items-center gap-3 pt-1">
                <Text className="text-[12.5px] text-slate-muted">
                  2FA statusy
                </Text>
                <View className="px-2.5 py-1 rounded-full bg-[#16A34A]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {session.twoFactorStatus}
                  </Text>
                </View>
              </View>
            </View>

            <View className="mt-4">
              <Button
                label="Hasabyň howpsuzlyk taryhy"
                variant="secondary"
                icon={<Lock size={14} color="#334155" />}
                onPress={() => setSecurityModalOpen(true)}
                fullWidth
              />
            </View>
          </Card>

          {/* Card 2: Recent Warehouse Actions */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Soňky Sklad Amallary (Aktiwlik taryhy)
            </Text>

            <View className="mt-3.5 gap-3">
              {recentActivities.map((act) => (
                <View key={act.id} className="flex-row items-start gap-2.5">
                  <View className="w-1.5 h-1.5 rounded-full bg-slate-500 mt-1.5" />
                  <Text className="text-[12.5px] text-slate-700 flex-1 leading-5">
                    {act.text}
                  </Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={() => router.push("/warehouse/movements" as never)}
              accessibilityRole="button"
              className="mt-4 pt-2"
            >
              <Text className="text-[14px] font-semibold text-[#991B1B]">
                Ähli amallaryň taryhy →
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      {/* Edit Profile Modal */}
      <ModalSheet
        visible={editModalOpen}
        title="Profil maglumatlaryny täzele"
        subtitle="Şahsy habarlaşyk maglumatlaryňyzy täzeläň"
        onClose={() => setEditModalOpen(false)}
      >
        <View className="gap-3.5">
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Doly ady
            </Text>
            <TextInput
              value={editFullName}
              onChangeText={setEditFullName}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              Telefon belgisi
            </Text>
            <TextInput
              value={editPhone}
              onChangeText={setEditPhone}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>
          <View className="gap-1">
            <Text className="text-[12.5px] font-medium text-slate-700">
              E-poçta salgysy
            </Text>
            <TextInput
              value={editEmail}
              onChangeText={setEditEmail}
              className="border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>
          <View className="flex-row flex-wrap justify-end gap-2.5 pt-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setEditModalOpen(false)}
            />
            <Button
              label="Ýatda sakla"
              loading={updateProfileMutation.isPending}
              onPress={handleSaveProfile}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Security History Modal */}
      <ModalSheet
        visible={securityModalOpen}
        title="Hasabyň howpsuzlyk taryhy"
        subtitle="Myrat Berdiýew (#SK-031) — Soňky girişler"
        onClose={() => setSecurityModalOpen(false)}
      >
        <View className="gap-2.5">
          {[
            {
              time: "Şu gün, 08:30",
              detail: "Lenovo ThinkPad / Chrome • Sklad Wi-Fi (95.85.114.28)",
              ok: true,
            },
            {
              time: "Düýn, 08:28",
              detail: "Lenovo ThinkPad / Chrome • Sklad Wi-Fi (95.85.114.28)",
              ok: true,
            },
            {
              time: "15 Dek, 08:40",
              detail: "iPhone 14 (Mobil Skaner) • Aşgabat (2FA WhatsApp)",
              ok: true,
            },
          ].map((item, idx) => (
            <View
              key={idx}
              className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 gap-0.5"
            >
              <View className="flex-row justify-between">
                <Text className="text-[12px] font-semibold text-[#15803D]">
                  ✓ Üstünlikli giriş
                </Text>
                <Text className="text-[11.5px] text-slate-muted">
                  {item.time}
                </Text>
              </View>
              <Text className="text-[12.5px] text-slate-700">{item.detail}</Text>
            </View>
          ))}
          <View className="pt-1">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setSecurityModalOpen(false)}
              fullWidth
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
