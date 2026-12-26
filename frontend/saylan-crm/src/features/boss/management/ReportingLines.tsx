import React from "react";
import { Pressable, Text, View } from "react-native";
import { Avatar } from "@/components/ui/Avatar";
import { managerOf } from "@/lib/bossManagementApi";
import { QuickEmployeeItem } from "@/store/useEmployeeQuickStore";

interface ReportingLinesProps {
  bossName: string;
  employees: QuickEmployeeItem[];
  onEdit: (employee: QuickEmployeeItem) => void;
}

/** Who reports to whom. A press opens the person, where the manager can be changed. */
export function ReportingLines({ bossName, employees, onEdit }: ReportingLinesProps) {
  const rows: { emp: QuickEmployeeItem; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (managerId: string | null, depth: number) => {
    for (const emp of employees) {
      if (seen.has(emp.id) || managerOf(emp, employees) !== managerId) continue;
      seen.add(emp.id);
      rows.push({ emp, depth });
      walk(emp.id, depth + 1);
    }
  };
  walk(null, 1);
  // A circle in the saved data would otherwise hide these people.
  for (const emp of employees) if (!seen.has(emp.id)) rows.push({ emp, depth: 1 });

  return (
    <View>
      <View className="flex-row items-center gap-2.5 min-h-[44px] lg:min-h-[36px]">
        <Avatar name={bossName} size="sm" accent />
        <Text className="text-[14px] font-semibold text-slate-ink">{bossName}</Text>
        <Text className="text-[13px] text-slate-muted">Başlyk</Text>
      </View>
      {rows.map(({ emp, depth }) => (
        <Pressable
          key={emp.id}
          onPress={() => onEdit(emp)}
          accessibilityRole="button"
          accessibilityLabel={`${emp.fullName}: ýolbaşçysyny üýtget`}
          style={{ paddingLeft: Math.min(depth, 5) * 20 }}
          className="flex-row items-center gap-2 min-h-[44px] lg:min-h-[36px] border-t border-slate-100 active:bg-slate-50"
        >
          <Text
            className={`text-[14px] flex-shrink ${emp.active ? "text-slate-ink" : "text-slate-400"}`}
            numberOfLines={1}
          >
            {emp.fullName}
          </Text>
          <Text className="text-[13px] text-slate-muted flex-1" numberOfLines={1}>
            {emp.panelTitle || emp.roleLabel}
            {emp.active ? "" : " (öçürilen)"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
