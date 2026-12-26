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
  CalendarDays,
  Check,
  FileText,
  Lock,
  TrendingUp,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCommercialProfileQuery,
  useUpdateCommercialProfileMutation,
} from "@/hooks/useCommercialQueries";
import { notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

export function CommercialProfileView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCommercialProfileQuery();
  const updateMutation = useUpdateCommercialProfileMutation();

  const [editOpen, setEditOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [securityOpen, setSecurityOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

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

  const { kpi, identity, fields, documents, session, activity } = data;

  const openEdit = () => {
    setPhone(fields.find((f) => f.key === "phone")?.value ?? "");
    setEmail(fields.find((f) => f.key === "email")?.value ?? "");
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!phone.trim() || !email.includes("@")) {
      showToast("Dogry telefon belgisini we e-poçta salgysyny giriziň", "error");
      return;
    }
    try {
      const res = await updateMutation.mutateAsync({ phone, email });
      setEditOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Profili täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const kpiCards = [
    { icon: <Award size={16} color="#991B1B" />, label: "Wezipe derejesi", value: kpi.positionValue, sub: kpi.positionSub },
    { icon: <CalendarDays size={16} color="#991B1B" />, label: "Iş stažy (Saýlan)", value: kpi.tenureValue, sub: kpi.tenureSub },
    { icon: <TrendingUp size={16} color="#991B1B" />, label: "Şu aýky KPI", value: kpi.kpiValue, sub: kpi.kpiSub },
    { icon: <CalendarDays size={16} color="#991B1B" />, label: "Rugsat günleri", value: kpi.leaveValue, sub: kpi.leaveSub },
  ];

  const sessionRows = [
    { label: "Häzirki sessiýa", value: session.currentSession },
    { label: "Enjam", value: session.device },
    { label: "IP salgysy", value: session.ipAddress },
  ];

  return (
    <View className="gap-3 lg:gap-4">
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
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil — {identity.fullName}
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Kommersiýa direktorynyň şahsy maglumatlary, wezipe derejesi, zähmet
            şertnamasy we ulgamdaky aktiwlik taryhy.
          </Text>
        </View>
        <View className="pt-1">
          <Button
            label="Profil maglumatlaryny täzele"
            icon={<Check size={15} color="#FFFFFF" />}
            onPress={openEdit}
          />
        </View>
      </View>

      {/* KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        {kpiCards.map((c) => (
          <Card key={c.label} className="flex-1 min-w-[210px] rounded-[12px]">
            <View className="flex-row items-center gap-2">
              {c.icon}
              <Text className="text-[14px] font-medium text-slate-600">
                {c.label}
              </Text>
            </View>
            <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
              {c.value}
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">{c.sub}</Text>
          </Card>
        ))}
      </View>

      {/* Main: 64 / 36 */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card */}
        <Card className={isWide ? "flex-[64] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink pb-3 border-b border-[#E2E8F0]">
            Şahsy we Zähmet Maglumatlary
          </Text>

          {/* Identity */}
          <View className="flex-row items-center gap-4 mt-4">
            <Avatar name={identity.fullName} size="lg" accent />
            <View className="flex-1 gap-1.5">
              <Text className="text-[20px] font-bold text-slate-ink">
                {identity.fullName}
              </Text>
              <View className="flex-row flex-wrap items-center gap-2">
                <View className="px-2.5 py-0.5 rounded-[6px] bg-[#991B1B]">
                  <Text className="text-[11.5px] font-semibold text-white">
                    {identity.roleTitle}
                  </Text>
                </View>
                <View className="px-2.5 py-0.5 rounded-[6px] bg-[#16A34A] flex-row items-center gap-1">
                  <View className="w-1.5 h-1.5 rounded-full bg-white" />
                  <Text className="text-[11.5px] font-semibold text-white">
                    {identity.statusText}
                  </Text>
                </View>
              </View>
              <Text className="text-[12.5px] text-slate-muted">
                ID: {identity.employeeCode} • {identity.location}
              </Text>
            </View>
          </View>

          {/* 2-column metadata grid */}
          <View className="flex-row flex-wrap mt-5">
            {fields.map((f) => (
              <View
                key={f.key}
                className={`${isWide ? "w-1/2" : "w-full"} flex-row py-2 pr-3`}
              >
                <Text className="w-[130px] text-[12.5px] text-slate-muted">
                  {f.label}
                </Text>
                <Text className="flex-1 text-[12.5px] font-medium text-slate-ink">
                  {f.value}
                </Text>
              </View>
            ))}
          </View>

          {/* Documents */}
          <View className="mt-4 pt-4 border-t border-[#E2E8F0]">
            <Text className="text-[14px] font-bold text-slate-ink mb-2.5">
              Zähmet we Jogapkärçilik Resminamalary ({documents.length})
            </Text>
            <View className="gap-2">
              {documents.map((doc) => (
                <Pressable
                  key={doc.id}
                  onPress={() => notConnected(doc.title)}
                  accessibilityRole="button"
                  className="flex-row items-center gap-2 py-0.5"
                >
                  <FileText size={14} color="#64748B" />
                  <Text className="text-[12.5px] text-slate-700">
                    {doc.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Card>

        {/* Right Column */}
        <View className={`crm-stack ${isWide ? "flex-[36] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Activity & Devices */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink pb-3 border-b border-[#E2E8F0]">
              Ulgamdaky Aktiwlik we Enjamlar
            </Text>
            <View className="mt-3.5 gap-3">
              {sessionRows.map((r) => (
                <View key={r.label} className="flex-row gap-3">
                  <Text className="w-[105px] text-[12.5px] text-slate-muted">
                    {r.label}
                  </Text>
                  <Text className="flex-1 text-[12.5px] font-medium text-slate-ink">
                    {r.value}
                  </Text>
                </View>
              ))}
              <View className="flex-row items-center gap-3">
                <Text className="w-[105px] text-[12.5px] text-slate-muted">
                  2FA statusy
                </Text>
                <View className="px-2.5 py-0.5 rounded-[6px] bg-[#16A34A]">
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
                icon={<Lock size={15} color="#1E293B" />}
                onPress={() => setSecurityOpen(true)}
                fullWidth
              />
            </View>
          </Card>

          {/* Recent Commercial Activity */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Soňky Kommersiýa Amallary (Aktiwlik taryhy)
            </Text>
            <View className="mt-3.5">
              {activity.map((a, idx) => (
                <View key={a.id} className="flex-row gap-3">
                  <View className="items-center w-2.5">
                    <View className="w-2 h-2 rounded-full bg-[#991B1B] mt-[5px]" />
                    {idx < activity.length - 1 && (
                      <View className="flex-1 w-[1px] bg-[#E2E8F0] my-1" />
                    )}
                  </View>
                  <Text className="flex-1 text-[12.5px] text-slate-700 pb-3">
                    <Text className="font-semibold text-slate-ink">{a.time}</Text>{" "}
                    — {a.text}
                  </Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={() => setHistoryOpen(true)}
              accessibilityRole="link"
              className="mt-1 self-start"
            >
              <Text className="text-[12.5px] font-semibold text-[#991B1B]">
                Ähli amallaryň taryhy →
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      {/* Edit Profile Modal */}
      <ModalSheet
        visible={editOpen}
        title="Profil maglumatlaryny täzele"
        subtitle={`${identity.fullName} (${identity.employeeCode})`}
        onClose={() => setEditOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Telefon belgisi
            </Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              E-poçta salgysy
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>
          <Text className="text-[11.5px] text-slate-muted">
            Pasport, şertnama we wezipe maglumatlary diňe Kadrlar bölümi (HR)
            tarapyndan üýtgedilýär.
          </Text>
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setEditOpen(false)}
            />
            <Button
              label="Ýatda sakla"
              loading={updateMutation.isPending}
              onPress={handleSave}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Security History Modal */}
      <ModalSheet
        visible={securityOpen}
        title="Hasabyň howpsuzlyk taryhy"
        subtitle="Soňky girişler we enjamlar"
        onClose={() => setSecurityOpen(false)}
      >
        <View className="gap-2.5">
          {[
            "Şu gün 08:40 — MacBook Pro • Ofis Wi-Fi (95.85.114.12) • 2FA ✓",
            "Düýn 08:35 — MacBook Pro • Ofis Wi-Fi • 2FA ✓",
            "22.12.2026 19:12 — iPhone 15 • Mobil internet • 2FA ✓",
          ].map((row) => (
            <View
              key={row}
              className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0]"
            >
              <Text className="text-[12.5px] text-slate-700">{row}</Text>
            </View>
          ))}
        </View>
      </ModalSheet>

      {/* Full Activity History Modal */}
      <ModalSheet
        visible={historyOpen}
        title="Ähli amallaryň taryhy"
        subtitle={`${identity.fullName} — Kommersiýa amallary`}
        onClose={() => setHistoryOpen(false)}
      >
        <View className="gap-2.5">
          {activity.map((a) => (
            <View
              key={a.id}
              className="p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0]"
            >
              <Text className="text-[11.5px] text-slate-muted">{a.time}</Text>
              <Text className="text-[12.5px] text-slate-ink mt-0.5">
                {a.text}
              </Text>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
