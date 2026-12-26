import React, { useState } from "react";
import {
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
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
  useHrProfileQuery,
  useUpdateHrProfileMutation,
} from "@/hooks/useHrQueries";
import { notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

export function HrProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrProfileQuery();
  const updateMutation = useUpdateHrProfileMutation();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [schedule, setSchedule] = useState("");

  const openEdit = () => {
    if (!data) return;
    setFullName(data.fullName);
    setPhone(data.phone);
    setEmail(data.email);
    setSchedule(data.schedule);
    setEditModalOpen(true);
  };

  const handleSaveProfile = async () => {
    try {
      const res = await updateMutation.mutateAsync({
        fullName,
        phone,
        email,
        schedule,
      });
      setEditModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Profili täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Şahsy profil ýüklenýär..." />
      </View>
    );
  }

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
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
            Hünärmen maglumatlary, wezipe derejesi, zähmet şertnamasy we
            ulgamdaky aktiwlik taryhy.
          </Text>
        </View>
        <Button
          label="Profil maglumatlaryny täzele"
          size="sm"
          icon={<Check size={15} color="#FFFFFF" />}
          onPress={openEdit}
        />
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Award size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Wezipe derejesi
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.positionShort}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Otdel Kadr • 2023-den bäri
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Iş stažy (Saýlan)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.tenureLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Işe başlan senesi: {data.hiredDate}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Şu aýky KPI
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.monthlyKpiPct}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ýokary görkeziji • Dekabr
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Plane size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Rugsat günleri
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2">
            {data.remainingLeaveDays} gün galdy
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ýyllyk rugsat galyndysy
          </Text>
        </Card>
      </View>

      {/* Main Split: 64% / 36% */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Personal & Employment Details */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 64 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-4">
            Şahsy we Zähmet Maglumatlary
          </Text>

          <View className="flex-row items-center gap-4 pb-5 border-b border-slate-100">
            <Avatar name={data.fullName} size="lg" accent />
            <View className="flex-1 gap-1.5">
              <Text className="text-[20px] font-bold text-slate-ink">
                {data.fullName}
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                <View className="px-2.5 py-0.5 rounded-full bg-brand">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {data.roleBadge}
                  </Text>
                </View>
                <View className="px-2.5 py-0.5 rounded-full bg-[#10B981]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    • {data.statusBadge}
                  </Text>
                </View>
              </View>
              <Text className="text-[12.5px] text-slate-muted">
                ID: {data.employeeCode} • {data.location}
              </Text>
            </View>
          </View>

          <View className="flex-row flex-wrap gap-y-4 py-5 border-b border-slate-100">
            {[
              ["Doly ady", data.fullName],
              ["Wezipesi", data.position],
              ["Telefon belgisi", data.phone],
              ["E-poçta salgysy", data.email],
              ["Doglan senesi", data.birthDate],
              ["Pasport maglumaty", data.passport],
              ["Zähmet şertnamasy", data.contractNumber],
              ["Iş tertibi", data.schedule],
              ["Esasy aýlyk", data.salaryLabel],
            ].map(([label, value]) => (
              <View key={label} className="w-1/2 min-w-[200px] pr-4">
                <Text className="text-[12px] text-slate-muted">{label}</Text>
                <Text className="text-[14px] font-semibold text-slate-ink mt-0.5">
                  {value}
                </Text>
              </View>
            ))}
          </View>

          <View className="pt-4 gap-2.5">
            <Text className="text-[14px] font-bold text-slate-ink">
              Zähmet we Bilim Resminamalary ({data.documents.length})
            </Text>
            <View className="flex-row flex-wrap gap-y-2">
              {data.documents.map((doc) => (
                <Pressable
                  key={doc}
                  onPress={() => notConnected(doc)}
                  className="w-1/2 min-w-[220px] flex-row items-center gap-2 py-1 pr-3 active:opacity-75"
                >
                  <FileText size={15} color="#64748B" />
                  <Text className="text-[14px] text-slate-700">{doc}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 36 } : undefined}>
          {/* Session & Devices */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Ulgamdaky Aktiwlik we Enjamlar
            </Text>
            <View className="gap-3 mb-4">
              <View>
                <Text className="text-[12px] text-slate-muted">
                  Häzirki sessiýa
                </Text>
                <Text className="text-[14px] font-semibold text-slate-ink mt-0.5">
                  {data.session.currentSession}
                </Text>
              </View>
              <View>
                <Text className="text-[12px] text-slate-muted">Enjam</Text>
                <Text className="text-[14px] font-semibold text-slate-ink mt-0.5">
                  {data.session.device}
                </Text>
              </View>
              <View>
                <Text className="text-[12px] text-slate-muted">IP salgysy</Text>
                <Text className="text-[14px] font-semibold text-slate-ink mt-0.5">
                  {data.session.ipAddress}
                </Text>
              </View>
              <View className="flex-row items-center justify-between pt-1">
                <Text className="text-[12.5px] text-slate-muted">
                  2FA statusy
                </Text>
                <View className="px-2.5 py-0.5 rounded-full bg-[#10B981]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {data.session.twoFactorLabel}
                  </Text>
                </View>
              </View>
            </View>
            <Button
              label="Hasabyň howpsuzlyk taryhy"
              variant="secondary"
              icon={<Lock size={15} color="#475569" />}
              onPress={() => setSecurityModalOpen(true)}
              fullWidth
            />
          </Card>

          {/* Recent HR Activities */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Soňky Kadr Amallary (Aktiwlik taryhy)
            </Text>
            <View className="gap-2.5 mb-4">
              {data.recentActivities.map((act) => (
                <Text
                  key={act.id}
                  className="text-[14px] text-slate-700 leading-5"
                >
                  • {act.text}
                </Text>
              ))}
            </View>
            <Pressable onPress={() => setActivityModalOpen(true)}>
              <Text className="text-[14px] font-semibold text-brand">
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
        subtitle={data.employeeCode}
        onClose={() => setEditModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Doly ady"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="Telefon belgisi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="E-poçta"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={schedule}
            onChangeText={setSchedule}
            placeholder="Iş tertibi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button
            label="Ýatda sakla"
            onPress={handleSaveProfile}
            loading={updateMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Security History Modal */}
      <ModalSheet
        visible={securityModalOpen}
        title="Hasabyň howpsuzlyk taryhy"
        subtitle="Soňky girişler we 2FA tassyklamalar"
        onClose={() => setSecurityModalOpen(false)}
      >
        <View className="gap-2.5">
          {[
            "Şu gün, 08:50 — MacBook Air / Safari (95.85.112.42) • 2FA OK",
            "Düýn, 08:48 — MacBook Air / Safari (95.85.112.42) • 2FA OK",
            "15 Dek, 08:52 — MacBook Air / Safari (95.85.112.42) • 2FA OK",
          ].map((line) => (
            <View
              key={line}
              className="p-3 rounded-[10px] bg-[#F8FAFC] border border-slate-border"
            >
              <Text className="text-[14px] text-slate-700">{line}</Text>
            </View>
          ))}
        </View>
      </ModalSheet>

      {/* Full Activity History Modal */}
      <ModalSheet
        visible={activityModalOpen}
        title="Ähli kadr amallarynyň taryhy"
        subtitle={`${data.fullName} (${data.employeeCode})`}
        onClose={() => setActivityModalOpen(false)}
      >
        <View className="gap-2.5">
          {data.recentActivities.map((act) => (
            <View
              key={act.id}
              className="p-3 rounded-[10px] bg-[#F8FAFC] border border-slate-border"
            >
              <Text className="text-[14px] text-slate-700">• {act.text}</Text>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
