import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { ACCESS_PANELS, DEFAULT_MANAGER_ROLE } from "@/lib/access";
import { managerOf, subordinatesOf } from "@/lib/bossManagementApi";
import { QuickEmployeeItem } from "@/store/useEmployeeQuickStore";
import { ROLE_LABELS, UserRole } from "@/types/auth";

export interface EmployeeFormValues {
  fullName: string;
  phone: string;
  roleKey: UserRole | "";
  managerId: string | null;
}

interface EmployeeFormProps {
  employee: QuickEmployeeItem | null;
  employees: QuickEmployeeItem[];
  bossName: string;
  saving: boolean;
  onSubmit: (values: EmployeeFormValues) => void;
}

/** Roles that usually lead someone. Others are one press away. */
const HEAD_ROLES = new Set<string | null>(Object.values(DEFAULT_MANAGER_ROLE));

const INPUT =
  "border border-slate-border rounded-[10px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white outline-none";

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      className={`px-3 min-h-[44px] lg:min-h-[36px] justify-center rounded-[8px] border ${
        active ? "bg-brand-light border-brand" : "bg-white border-slate-border"
      }`}
    >
      <Text className={`text-[13px] ${active ? "text-brand font-semibold" : "text-slate-700"}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EmployeeForm({ employee, employees, bossName, saving, onSubmit }: EmployeeFormProps) {
  const [fullName, setFullName] = useState(employee?.fullName ?? "");
  const [phone, setPhone] = useState(employee?.phone ?? "+993 ");
  const [roleKey, setRoleKey] = useState<UserRole | "">(employee?.roleKey ?? "SATYJY");
  // undefined: nobody picked, the usual manager of the role applies
  const [picked, setPicked] = useState<string | null | undefined>(employee?.managerId);

  const [showEveryone, setShowEveryone] = useState(false);

  const draft: QuickEmployeeItem = {
    id: employee?.id ?? "",
    fullName,
    phone,
    roleKey,
    roleLabel: "",
    active: true,
    managerId: picked,
  };
  const managerId = managerOf(draft, employees);
  const below = employee ? subordinatesOf(employee.id, employees) : new Set<string>();
  const managers = employees.filter(
    (e) => e.active && e.roleKey && e.id !== employee?.id && !below.has(e.id)
  );

  const shownManagers = showEveryone
    ? managers
    : managers.filter((m) => HEAD_ROLES.has(m.roleKey) || m.id === managerId);

  return (
    <View className="gap-3.5">
      <View>
        <Text className="text-[12px] font-medium text-slate-600 mb-1">Ady, familiýasy</Text>
        <TextInput
          value={fullName}
          onChangeText={setFullName}
          placeholder="Ady we familiýasy"
          placeholderTextColor="#94A3B8"
          accessibilityLabel="Ady, familiýasy"
          className={INPUT}
        />
      </View>
      <View>
        <Text className="text-[12px] font-medium text-slate-600 mb-1">Telefon belgi (login)</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="+993 6X XX-XX-XX"
          placeholderTextColor="#94A3B8"
          keyboardType="phone-pad"
          accessibilityLabel="Telefon belgi"
          className={INPUT}
        />
      </View>
      <View>
        <Text className="text-[12px] font-medium text-slate-600 mb-1.5">Rol</Text>
        <View className="flex-row flex-wrap gap-2">
          {ACCESS_PANELS.map(({ panel }) => (
            <Choice
              key={panel}
              label={ROLE_LABELS[panel]}
              active={panel === roleKey}
              onPress={() => setRoleKey(panel)}
            />
          ))}
        </View>
      </View>
      <View>
        <Text className="text-[12px] font-medium text-slate-600 mb-1.5">Kime tabyn</Text>
        <View className="flex-row flex-wrap gap-2">
          <Choice
            label={`${bossName} (Başlyk)`}
            active={managerId === null}
            onPress={() => setPicked(null)}
          />
          {shownManagers.map((m) => (
            <Choice
              key={m.id}
              label={`${m.fullName} (${m.roleLabel})`}
              active={managerId === m.id}
              onPress={() => setPicked(m.id)}
            />
          ))}
          {shownManagers.length < managers.length && (
            <Pressable
              onPress={() => setShowEveryone(true)}
              accessibilityRole="button"
              className="px-3 min-h-[44px] lg:min-h-[36px] justify-center"
            >
              <Text className="text-[13px] font-semibold text-brand">Başga işgär</Text>
            </Pressable>
          )}
        </View>
      </View>
      <Button
        label={employee ? "Üýtgeşmeleri sakla" : "Işgäri goş"}
        loading={saving}
        disabled={!fullName.trim() || phone.replace(/\D/g, "").length < 11}
        onPress={() => onSubmit({ fullName: fullName.trim(), phone: phone.trim(), roleKey, managerId })}
        fullWidth
      />
    </View>
  );
}
