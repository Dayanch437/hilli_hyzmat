import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Save,
  Trash2,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useUiStore } from "@/store/uiStore";

const LANG_OPTIONS = ["Türkmençe (TM)", "Русский (RU)"];

const ACTIVITY_ITEMS = [
  { time: "Şu gün 10:45", text: "Merdan K. üçin täze görkezme iberildi." },
  { time: "Düýn 19:15", text: "Aýlyk hasabat PDF ýüklenildi." },
  {
    time: "16.12.2026",
    text: "Batyr K. täze işgär hökmünde goşuldy we panel düzüldi.",
  },
  { time: "15.12.2026", text: "Logo Tiger swerka tassyklanyldy." },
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

export function BossProfileView() {
  const showToast = useUiStore((s) => s.showToast);

  const [fullName, setFullName] = useState("Döwran Saparow");
  const [roleTitle, setRoleTitle] = useState("Başlyk / Dükanyň eýesi");
  const [phone, setPhone] = useState("+993 61 23-45-67");
  const [email, setEmail] = useState("dowran.s@saylanmebel.com");
  const [language, setLanguage] = useState("Türkmençe (TM)");
  const [langOpen, setLangOpen] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [notifOrders, setNotifOrders] = useState(true);
  const [notifLate, setNotifLate] = useState(true);
  const [notifCashier, setNotifCashier] = useState(true);
  const [notifDigest, setNotifDigest] = useState(false);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  return (
    <View className="gap-5">
      {/* Breadcrumb + Header + Save CTA */}
      <View className="flex-col sm:flex-row sm:items-end justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5 mb-1.5">
            <Text className="text-[12px] text-slate-muted">Profil</Text>
            <ChevronRight size={13} color="#94A3B8" />
            <Text className="text-[12px] font-medium text-slate-600">
              Şahsy Hasap & Sazlamalar
            </Text>
          </View>
          <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
            Şahsy Profil we Hasap
          </Text>
          <Text className="text-[13px] text-slate-muted mt-1">
            {fullName} — {roleTitle}. Şahsy maglumatlar, howpsuzlyk, bildirişler we hasap gözegçiligi.
          </Text>
        </View>

        <Button
          label="Üýtgeşmeleri ýatda sakla"
          icon={<Save size={15} color="#FFFFFF" />}
          size="sm"
          onPress={() =>
            showToast("Şahsy profil maglumatlary ýatda saklandy", "success")
          }
        />
      </View>

      {/* Two-Column Layout */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Top Card: Personal Details */}
          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Şahsy maglumatlar
            </Text>

            {/* Avatar & Photo Controls */}
            <View className="flex-row items-center gap-4">
              <View className="relative">
                <Avatar name={fullName} size="lg" accent />
                <View className="w-6 h-6 rounded-full bg-white border border-slate-border items-center justify-center absolute -bottom-0.5 -right-0.5 shadow-sm">
                  <Camera size={12} color="#475569" />
                </View>
              </View>

              <View className="flex-1 gap-1.5">
                <Text className="text-[16px] font-bold text-slate-ink">
                  {fullName}
                </Text>
                <View className="flex-row items-center flex-wrap gap-2">
                  <Text className="text-[12px] text-slate-muted">
                    Başlyk / Esasy Eýesi (Admin)
                  </Text>
                  <Badge label="Aktiw hasap" variant="success" />
                </View>
                <View className="flex-row items-center gap-2 mt-1">
                  <Pressable
                    onPress={() =>
                      showToast("Profil suratyny saýlamak penjiresi açyldy", "info")
                    }
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                  >
                    <ImageIcon size={13} color="#475569" />
                    <Text className="text-[12px] font-medium text-slate-ink">
                      Suraty üýtget
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      showToast("Profil suraty aýryldy", "info")
                    }
                    accessibilityRole="button"
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-brand/30 bg-white active:bg-brand-light"
                  >
                    <Trash2 size={13} color="#DC2626" />
                    <Text className="text-[12px] font-medium text-[#DC2626]">
                      Aýyr
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Form Grid */}
            <View className="gap-3">
              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ady we familiýasy
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Wezipesi / Rol
                  </Text>
                  <TextInput
                    value={roleTitle}
                    onChangeText={setRoleTitle}
                    className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
                  />
                </View>
              </View>

              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Telefon belgi
                  </Text>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    E-poçta salgysy
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
                  />
                </View>
              </View>

              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Ulgam dili
                  </Text>
                  <Pressable
                    onPress={() => setLangOpen((o) => !o)}
                    accessibilityRole="button"
                    className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
                  >
                    <Text className="text-[13px] text-slate-ink">{language}</Text>
                    <ChevronDown size={14} color="#64748B" />
                  </Pressable>
                  {langOpen && (
                    <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                      {LANG_OPTIONS.map((opt) => (
                        <Pressable
                          key={opt}
                          onPress={() => {
                            setLanguage(opt);
                            setLangOpen(false);
                          }}
                          className={`px-3 py-2 border-b border-slate-100 ${
                            opt === language ? "bg-brand-light" : "bg-white"
                          }`}
                        >
                          <Text
                            className={`text-[12px] ${
                              opt === language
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

                <View className="flex-1 justify-end">
                  <Text className="text-[12px] font-medium text-slate-600 mb-1">
                    Hasap döredilen senesi
                  </Text>
                  <View className="h-10 justify-center">
                    <Text className="text-[13px] font-medium text-slate-ink">
                      12 Sentýabr 2020 (CRM Esaslandyryjy)
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </Card>

          {/* Bottom Card: Login & Security */}
          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Giriş we Howpsuzlyk
            </Text>

            <View>
              <Text className="text-[12px] font-medium text-slate-600 mb-1">
                Giriş paroly
              </Text>
              <View className="flex-row items-center gap-2.5">
                <View className="flex-1 border border-slate-border rounded-[8px] px-3 h-10 justify-center bg-slate-canvas">
                  <Text className="text-[14px] tracking-widest text-slate-ink">
                    ••••••••••••
                  </Text>
                </View>
                <Pressable
                  onPress={() => setPasswordModalOpen(true)}
                  accessibilityRole="button"
                  className="px-3.5 h-10 rounded-[8px] border border-slate-border bg-white active:bg-slate-50 items-center justify-center"
                >
                  <Text className="text-[12px] font-semibold text-slate-ink">
                    Paroly üýtget
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center justify-between gap-3 pt-1">
              <Text className="text-[13px] font-medium text-slate-ink flex-1">
                Iki basgançakly barlag (2FA - WhatsApp / SMS)
              </Text>
              <Pressable
                onPress={() => setTwoFactorEnabled((v) => !v)}
                accessibilityRole="switch"
                accessibilityState={{ checked: twoFactorEnabled }}
              >
                <View
                  className={`w-10 h-5 rounded-full p-0.5 justify-center ${
                    twoFactorEnabled
                      ? "bg-[#10B981] items-end"
                      : "bg-[#E2E8F0] items-start"
                  }`}
                >
                  <View className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </View>
              </Pressable>
            </View>

            <View className="flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
              <View className="flex-1">
                <Text className="text-[11px] text-slate-muted">
                  Soňky giren wagty
                </Text>
                <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                  Şu gün, 11:45 (Aşgabat, PC / Chrome)
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-[11px] text-slate-muted">
                  Aktiw gurluşlar
                </Text>
                <Text className="text-[12px] font-semibold text-slate-ink mt-0.5">
                  Windows PC (Aktiw) • iPhone 15 Pro
                </Text>
              </View>
            </View>
          </Card>
        </View>

        {/* Right Column */}
        <View className="w-full lg:flex-1 gap-5">
          {/* Top Card: Notification Settings */}
          <Card className="gap-3">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Bildiriş Sazlamalary
            </Text>
            <View className="mb-1">
              <Text className="text-[13px] font-semibold text-slate-ink">
                Ulgam we WhatsApp habarnamalary
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Haýsy amallardan soňra WhatsApp-a we panele habar gelmelidigini saýlaň
              </Text>
            </View>

            <SwitchRow
              label="Täze sargyt we satuw bolanda (WhatsApp + Panel)"
              value={notifOrders}
              onToggle={() => setNotifOrders((v) => !v)}
            />
            <SwitchRow
              label="Işgär gijikmelerinde gyssagly duýduryş"
              value={notifLate}
              onToggle={() => setNotifLate((v) => !v)}
            />
            <SwitchRow
              label="Gündelik kassanyň ýapylmagy we Z-atçot"
              value={notifCashier}
              onToggle={() => setNotifCashier((v) => !v)}
            />
            <SwitchRow
              label="Hepdelik we aýlyk hasabat jemlemesi (E-poçta)"
              value={notifDigest}
              onToggle={() => setNotifDigest((v) => !v)}
            />
          </Card>

          {/* Bottom Card: Boss CRM Activity & Audit */}
          <Card className="gap-4">
            <Text className="text-[16px] font-semibold text-slate-ink">
              Başlygyň CRM Aktiwligi & Gözegçilik Hasabaty
            </Text>

            {/* 3 KPI Metrics */}
            <View className="flex-row flex-wrap gap-3">
              <View className="flex-1 min-w-[115px] rounded-[10px] border border-slate-border bg-slate-canvas/70 p-3">
                <Text className="text-[11px] text-slate-muted">
                  Berlen görkezmeler
                </Text>
                <Text className="text-[17px] font-bold text-slate-ink mt-1">
                  18 sany{" "}
                  <Text className="text-[11px] font-normal text-slate-muted">
                    (Şu aý)
                  </Text>
                </Text>
              </View>

              <View className="flex-1 min-w-[115px] rounded-[10px] border border-slate-border bg-slate-canvas/70 p-3">
                <Text className="text-[11px] text-slate-muted">
                  Tassyklanan bonuslar
                </Text>
                <Text className="text-[17px] font-bold text-slate-ink mt-1">
                  8 400 TMT
                </Text>
              </View>

              <View className="flex-1 min-w-[115px] rounded-[10px] border border-slate-border bg-slate-canvas/70 p-3">
                <Text className="text-[11px] text-slate-muted">
                  Ulgamda iş wagty
                </Text>
                <Text className="text-[17px] font-bold text-slate-ink mt-1">
                  142 sagat{" "}
                  <Text className="text-[11px] font-normal text-slate-muted">
                    (Şu aý)
                  </Text>
                </Text>
              </View>
            </View>

            {/* Recent Activity Timeline */}
            <View className="gap-2.5">
              <Text className="text-[13px] font-semibold text-slate-ink">
                Soňky amallar
              </Text>
              {ACTIVITY_ITEMS.map((item) => (
                <View
                  key={`${item.time}-${item.text}`}
                  className="flex-row items-start gap-2.5"
                >
                  <View className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5" />
                  <Text className="w-[88px] text-[12px] text-slate-muted">
                    {item.time}
                  </Text>
                  <Text className="flex-1 text-[12px] font-medium text-slate-700 leading-5">
                    {item.text}
                  </Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={() => setActivityModalOpen(true)}
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 border border-slate-border bg-white active:bg-slate-50 rounded-[8px] min-h-[40px] px-3"
            >
              <Clock size={14} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Ähli aktiwlik taryhyny gör
              </Text>
            </Pressable>
          </Card>
        </View>
      </View>

      {/* Password Update Modal */}
      <ModalSheet
        visible={passwordModalOpen}
        title="Giriş parolyny üýtgetmek"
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
              showToast("Giriş paroly üstünlikli täzelendi", "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Full Activity Log Modal */}
      <ModalSheet
        visible={activityModalOpen}
        title="Aktiwlik taryhy"
        subtitle="Başlyk hasabynyň soňky amallary"
        onClose={() => setActivityModalOpen(false)}
      >
        <View className="gap-3">
          {ACTIVITY_ITEMS.map((item) => (
            <View
              key={item.time}
              className="p-3 rounded-[10px] border border-slate-border bg-slate-canvas"
            >
              <Text className="text-[11px] font-semibold text-slate-muted">
                {item.time}
              </Text>
              <Text className="text-[13px] font-medium text-slate-ink mt-0.5">
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      </ModalSheet>
    </View>
  );
}
