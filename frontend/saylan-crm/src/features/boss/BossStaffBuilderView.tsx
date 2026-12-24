import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Gift,
  MapPin,
  MessageSquarePlus,
  PackageSearch,
  Plus,
  UserPlus,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useUiStore } from "@/store/uiStore";
import { EmployeeRecord } from "@/types/crm";

type PermissionKey =
  | "checklist"
  | "directives"
  | "attendance"
  | "customerLog"
  | "newSale"
  | "inventory"
  | "discounts"
  | "cashierPay"
  | "logoTiger"
  | "zReport"
  | "deliveryInstall"
  | "gpsRoute"
  | "photoProof"
  | "bonuses"
  | "messaging";

type TemplateId = "satyjy" | "kassir" | "delivery" | "custom";

const TEMPLATES: Record<
  Exclude<TemplateId, "custom">,
  { roleLabel: string; shortRole: string; dept: string; perms: Record<PermissionKey, boolean> }
> = {
  satyjy: {
    roleLabel: "Satyjy (Salesperson)",
    shortRole: "Satyjy",
    dept: "Mebel dükany (Merkez)",
    perms: {
      checklist: true,
      directives: true,
      attendance: true,
      customerLog: true,
      newSale: true,
      inventory: true,
      discounts: false,
      cashierPay: false,
      logoTiger: false,
      zReport: false,
      deliveryInstall: false,
      gpsRoute: false,
      photoProof: false,
      bonuses: true,
      messaging: true,
    },
  },
  kassir: {
    roleLabel: "Kassir (Cashier)",
    shortRole: "Kassir",
    dept: "Kassa & Maliýe",
    perms: {
      checklist: true,
      directives: true,
      attendance: true,
      customerLog: false,
      newSale: false,
      inventory: true,
      discounts: false,
      cashierPay: true,
      logoTiger: true,
      zReport: true,
      deliveryInstall: false,
      gpsRoute: false,
      photoProof: false,
      bonuses: true,
      messaging: true,
    },
  },
  delivery: {
    roleLabel: "Eltip beriji / Ussa",
    shortRole: "Eltip beriji",
    dept: "Logistika & Ammar",
    perms: {
      checklist: true,
      directives: true,
      attendance: true,
      customerLog: false,
      newSale: false,
      inventory: false,
      discounts: false,
      cashierPay: false,
      logoTiger: false,
      zReport: false,
      deliveryInstall: true,
      gpsRoute: true,
      photoProof: true,
      bonuses: true,
      messaging: true,
    },
  },
};

const ROLE_OPTIONS = [
  "Satyjy (Salesperson)",
  "Kassir (Cashier)",
  "Eltip beriji / Ussa",
  "Buhgalter",
];

const DEPT_OPTIONS = [
  "Mebel dükany (Merkez)",
  "Kassa & Maliýe",
  "Logistika & Ammar",
];

const SHIFT_OPTIONS = ["08:30 – 19:00", "09:00 – 18:00", "08:00 – 17:30"];

const PERMISSION_GROUPS: {
  title: string;
  items: { key: PermissionKey; label: string }[];
}[] = [
  {
    title: "Gündelik iş & Tabşyryklar",
    items: [
      { key: "checklist", label: "Gündelik iş porýadogy (Check-list)" },
      { key: "directives", label: "Başlygyň görkezmelerini kabul etmek" },
      { key: "attendance", label: "Işe geldim / gitdim (Wagt bellige almak)" },
    ],
  },
  {
    title: "Satuw & Müşderiler",
    items: [
      { key: "customerLog", label: "Müşderi hasaba almak (+ Müşderi geldi)" },
      { key: "newSale", label: "Täze söwda / Zakaz ýazmak" },
      { key: "inventory", label: "Sklad galyndylaryny we bahalary görmek" },
      { key: "discounts", label: "Bahalary üýtgetmek / Arzanladyş bermek" },
    ],
  },
  {
    title: "Kassa & Logo Tiger",
    items: [
      { key: "cashierPay", label: "Kassa töleglerini kabul etmek" },
      { key: "logoTiger", label: "Logo Tiger swerka (Hasabat deňeşdirme)" },
      { key: "zReport", label: "Z-atçot ýapmak we arhiwe geçirmek" },
    ],
  },
  {
    title: "Logistika & Eltip berme",
    items: [
      { key: "deliveryInstall", label: "Sargyt eltip bermek we gurnamak" },
      { key: "gpsRoute", label: "Ulag marşrudy we GPS karta" },
      { key: "photoProof", label: "Foto subutnama ýüklemek" },
    ],
  },
  {
    title: "Maliýe & Habarnamalar",
    items: [
      { key: "bonuses", label: "Şahsy bonuslary görmek" },
      { key: "messaging", label: "WhatsApp / Telegram habarnamalar" },
    ],
  },
];

function formatShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Täze işgär";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0]}.`;
}

function getShortRole(roleLabel: string): string {
  if (roleLabel.startsWith("Satyjy")) return "Satyjy";
  if (roleLabel.startsWith("Kassir")) return "Kassir";
  if (roleLabel.startsWith("Eltip")) return "Eltip beriji";
  return "Buhgalter";
}

interface BossStaffBuilderViewProps {
  onAddEmployee: (emp: EmployeeRecord) => void;
  onBack: () => void;
}

export function BossStaffBuilderView({
  onAddEmployee,
  onBack,
}: BossStaffBuilderViewProps) {
  const showToast = useUiStore((s) => s.showToast);

  const [fullName, setFullName] = useState("Batyr Kakajanow");
  const [phone, setPhone] = useState("+993 65 12-34-56");
  const [role, setRole] = useState("Satyjy (Salesperson)");
  const [department, setDepartment] = useState("Mebel dükany (Merkez)");
  const [shift, setShift] = useState("08:30 – 19:00");
  const [password, setPassword] = useState("saylan2026");
  const [template, setTemplate] = useState<TemplateId>("satyjy");
  const [perms, setPerms] = useState<Record<PermissionKey, boolean>>(
    TEMPLATES.satyjy.perms
  );

  const [openDropdown, setOpenDropdown] = useState<
    "role" | "dept" | "shift" | null
  >(null);

  const applyTemplate = (id: TemplateId) => {
    setTemplate(id);
    if (id === "custom") return;
    const cfg = TEMPLATES[id];
    setRole(cfg.roleLabel);
    setDepartment(cfg.dept);
    setPerms({ ...cfg.perms });
  };

  const togglePerm = (key: PermissionKey) => {
    setTemplate("custom");
    setPerms((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = () => {
    if (!fullName.trim() || phone.trim().length < 8) {
      showToast("Işgäriň adyny we telefon belgisini dogry giriziň", "error");
      return;
    }
    if (password.length < 4) {
      showToast("Giriş paroly azyndan 4 simwol bolmaly", "error");
      return;
    }

    const shortRole = getShortRole(role);
    const created: EmployeeRecord = {
      id: `emp-${Date.now()}`,
      name: formatShortName(fullName),
      role: shortRole,
      phone: phone.trim(),
      salaryTmt: shortRole === "Buhgalter" ? 5500 : 4200,
      bonusTmt: 0,
      active: true,
      attendanceRate: 100,
    };
    onAddEmployee(created);
    showToast(
      `${fullName.trim()} (${shortRole}) goşuldy we paneli döredildi`,
      "success"
    );
  };

  const shortRole = getShortRole(role);
  const shortName = formatShortName(fullName);

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">
            Işgärler & Dolandyryş
          </Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Täze işgär goşmak & Panel düzmek
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Täze işgär goşmak we Panel gurujy
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Işgäriň maglumatlaryny giriziň we onuň panelinde elýeterli boljak modullary we ygtyýarnamalary özüňiz düzüň.
        </Text>
      </View>

      {/* 3-Column Builder Layout */}
      <View className="flex-col lg:flex-row gap-5 items-stretch">
        {/* Column 1: Employee Details */}
        <Card className="w-full lg:flex-1 gap-3.5">
          <Text className="text-[15px] font-semibold text-slate-ink">
            1. Işgär barada maglumat
          </Text>

          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Ady, familiýasy
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Batyr Kakajanow"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
            />
          </View>

          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Telefon belgi
            </Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+993 65 12-34-56"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
            />
          </View>

          {/* Role Select */}
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Esasy wezipesi
            </Text>
            <Pressable
              onPress={() =>
                setOpenDropdown((d) => (d === "role" ? null : "role"))
              }
              accessibilityRole="button"
              className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
            >
              <Text className="text-[13px] text-slate-ink">{role}</Text>
              <ChevronDown size={15} color="#64748B" />
            </Pressable>
            {openDropdown === "role" && (
              <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                {ROLE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setRole(opt);
                      setOpenDropdown(null);
                    }}
                    className={`px-3 py-2 border-b border-slate-100 ${
                      opt === role ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        opt === role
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

          {/* Department Select */}
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Bölümi
            </Text>
            <Pressable
              onPress={() =>
                setOpenDropdown((d) => (d === "dept" ? null : "dept"))
              }
              accessibilityRole="button"
              className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
            >
              <Text className="text-[13px] text-slate-ink">{department}</Text>
              <ChevronDown size={15} color="#64748B" />
            </Pressable>
            {openDropdown === "dept" && (
              <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                {DEPT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setDepartment(opt);
                      setOpenDropdown(null);
                    }}
                    className={`px-3 py-2 border-b border-slate-100 ${
                      opt === department ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        opt === department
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

          {/* Shift Select */}
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Iş tertibi
            </Text>
            <Pressable
              onPress={() =>
                setOpenDropdown((d) => (d === "shift" ? null : "shift"))
              }
              accessibilityRole="button"
              className="flex-row items-center justify-between border border-slate-border rounded-[8px] px-3 h-10 bg-white"
            >
              <Text className="text-[13px] text-slate-ink">{shift}</Text>
              <ChevronDown size={15} color="#64748B" />
            </Pressable>
            {openDropdown === "shift" && (
              <View className="border border-slate-border rounded-[8px] bg-white mt-1 overflow-hidden">
                {SHIFT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      setShift(opt);
                      setOpenDropdown(null);
                    }}
                    className={`px-3 py-2 border-b border-slate-100 ${
                      opt === shift ? "bg-brand-light" : "bg-white"
                    }`}
                  >
                    <Text
                      className={`text-[12px] ${
                        opt === shift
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

          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Giriş paroly
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[8px] px-3 h-10 text-[13px] text-slate-ink bg-white outline-none"
            />
          </View>

          {/* Quick Templates */}
          <View className="pt-1">
            <Text className="text-[12px] font-medium text-slate-600 mb-2">
              Taýýar şablon saýlaň
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(
                [
                  { id: "satyjy", label: "Satyjy şablony" },
                  { id: "kassir", label: "Kassir şablony" },
                  { id: "delivery", label: "Eltip beriji şablony" },
                  { id: "custom", label: "Custom (Ýörite)" },
                ] as { id: TemplateId; label: string }[]
              ).map((t) => {
                const active = template === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => applyTemplate(t.id)}
                    accessibilityRole="button"
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      active
                        ? "bg-brand-light border-brand"
                        : "bg-slate-canvas border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-medium ${
                        active ? "text-brand" : "text-slate-700"
                      }`}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Card>

        {/* Column 2: Modules & Permissions Toggles */}
        <Card className="w-full lg:flex-[1.1] gap-4">
          <Text className="text-[15px] font-semibold text-slate-ink">
            2. Modullar we Ygtyýarnamalar (Panel gurujy)
          </Text>

          <View className="gap-4">
            {PERMISSION_GROUPS.map((group) => (
              <View key={group.title} className="gap-2">
                <Text className="text-[12px] font-bold text-slate-ink">
                  {group.title}
                </Text>
                {group.items.map((item) => {
                  const enabled = perms[item.key];
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => togglePerm(item.key)}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: enabled }}
                      className="flex-row items-center gap-2.5 py-0.5"
                    >
                      <View
                        className={`w-9 h-5 rounded-full p-0.5 justify-center ${
                          enabled ? "bg-[#10B981] items-end" : "bg-[#E2E8F0] items-start"
                        }`}
                      >
                        <View className="w-4 h-4 rounded-full bg-white shadow-sm" />
                      </View>
                      <Text className="text-[12px] text-slate-700 flex-1">
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Card>

        {/* Column 3: Live Panel Preview + Footer Actions */}
        <Card className="w-full lg:flex-1 justify-between gap-5">
          <View className="gap-3.5">
            <Text className="text-[15px] font-semibold text-slate-ink">
              3. Panel prewýu ({shortRole} görnüşi)
            </Text>

            {/* Preview Frame */}
            <View className="rounded-[12px] border border-slate-border bg-slate-canvas/70 overflow-hidden">
              {/* Mini Preview Top Bar */}
              <View className="flex-row items-center gap-2.5 px-3.5 py-2.5 bg-white border-b border-slate-border">
                <Avatar name={fullName || "BK"} size="sm" />
                <Text className="text-[12px] font-semibold text-slate-ink">
                  {shortName} ({shortRole})
                </Text>
              </View>

              {/* Enabled Modules Preview Grid */}
              <View className="p-3 flex-row flex-wrap gap-2.5">
                {perms.checklist && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <CheckSquare size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Gündelik check-list
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      (3/6)
                    </Text>
                  </View>
                )}

                {perms.directives && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <MessageSquarePlus size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Täze görkezme
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">(1)</Text>
                  </View>
                )}

                {(perms.customerLog || perms.newSale) && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <UserPlus size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Müşderi geldi
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      + Söwda ýap
                    </Text>
                  </View>
                )}

                {perms.inventory && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <PackageSearch size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Sklad & Bahalar
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      (Çalt gözleg)
                    </Text>
                  </View>
                )}

                {(perms.cashierPay || perms.logoTiger || perms.zReport) && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <CreditCard size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Kassa & Logo Tiger
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      Töleg / Z-atçot
                    </Text>
                  </View>
                )}

                {(perms.deliveryInstall || perms.gpsRoute || perms.photoProof) && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <MapPin size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Eltip berme & GPS
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      Marşrut & Foto
                    </Text>
                  </View>
                )}

                {perms.bonuses && (
                  <View className="w-[47%] flex-grow bg-white border border-slate-border rounded-[10px] p-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <Gift size={14} color="#991B1B" />
                      <Text
                        className="text-[11px] font-semibold text-slate-ink flex-1"
                        numberOfLines={1}
                      >
                        Meniň bonusym:
                      </Text>
                    </View>
                    <Text className="text-[10px] text-slate-muted mt-1">
                      0 TMT
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Footer Buttons */}
          <View className="flex-row items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              label="Yza dolan"
              variant="secondary"
              size="sm"
              onPress={onBack}
            />
            <Button
              label="Işgäri goş we Paneli döret"
              size="sm"
              icon={<Plus size={15} color="#FFFFFF" />}
              onPress={handleSubmit}
            />
          </View>
        </Card>
      </View>
    </View>
  );
}
