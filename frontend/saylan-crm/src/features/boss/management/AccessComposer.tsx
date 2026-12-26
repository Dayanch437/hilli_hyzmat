import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check, Plus } from "lucide-react-native";
import {
  ACCESS_ACTIONS,
  ACCESS_PANELS,
  AccessMap,
  fullPanelAccess,
  toggleAccess,
} from "@/lib/access";
import { ROLE_LABELS, UserRole } from "@/types/auth";

interface AccessComposerProps {
  access: AccessMap;
  onChange: (next: AccessMap) => void;
}

/** Panels -> sections -> actions. A panel of one person may mix sections of several panels. */
export function AccessComposer({ access, onChange }: AccessComposerProps) {
  const [added, setAdded] = useState<UserRole[]>([]);

  const isUsed = (panel: (typeof ACCESS_PANELS)[number]) =>
    panel.sections.some((s) => access[s.id]?.length);
  const shown = ACCESS_PANELS.filter((p) => isUsed(p) || added.includes(p.panel));
  const rest = ACCESS_PANELS.filter((p) => !shown.includes(p));
  const columns = ACCESS_ACTIONS.filter((a) =>
    ACCESS_PANELS.some((p) => p.sections.some((s) => s.actions.includes(a.key)))
  );

  return (
    <View className="gap-4">
      {shown.map((p) => {
        const full = fullPanelAccess(p.panel);
        const allOn = p.sections.every((s) => access[s.id]?.length === s.actions.length);
        return (
          <View key={p.panel}>
            <View className="flex-row items-center justify-between gap-2 border-b border-slate-border pb-1">
              <Text className="text-[14px] font-semibold text-slate-ink">
                {ROLE_LABELS[p.panel]}
              </Text>
              <Pressable
                onPress={() => {
                  if (!allOn) return onChange({ ...access, ...full });
                  setAdded((prev) => [...prev, p.panel]);
                  onChange(
                    Object.fromEntries(Object.entries(access).filter(([id]) => !(id in full)))
                  );
                }}
                accessibilityRole="button"
                accessibilityLabel={`${ROLE_LABELS[p.panel]}: ${allOn ? "hemmesini ýap" : "hemmesini aç"}`}
                className="min-h-[44px] lg:min-h-[36px] justify-center px-2"
              >
                <Text className="text-[13px] font-semibold text-brand">
                  {allOn ? "Hemmesini ýap" : "Hemmesini aç"}
                </Text>
              </Pressable>
            </View>

            {p.sections.map((section) => {
              const granted = access[section.id] ?? [];
              return (
                <View
                  key={section.id}
                  className="flex-col lg:flex-row lg:items-center gap-1.5 lg:gap-2 py-2 lg:py-1 border-b border-slate-100"
                >
                  <Text
                    className={`text-[14px] lg:flex-1 ${
                      granted.length ? "font-medium text-slate-ink" : "text-slate-muted"
                    }`}
                  >
                    {section.label}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {columns.map((action) => {
                      if (!section.actions.includes(action.key)) {
                        return <View key={action.key} className="hidden lg:flex w-[156px]" />;
                      }
                      const on = granted.includes(action.key);
                      return (
                        <Pressable
                          key={action.key}
                          onPress={() => onChange(toggleAccess(access, section.id, action.key))}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={`${section.label}: ${action.label}`}
                          className={`flex-row items-center gap-2 px-2.5 min-h-[44px] lg:min-h-[36px] lg:w-[156px] rounded-[8px] border ${
                            on ? "bg-brand-light border-brand/40" : "bg-white border-slate-border"
                          }`}
                        >
                          <View
                            className={`w-4 h-4 rounded-[4px] border items-center justify-center ${
                              on ? "bg-brand border-brand" : "bg-white border-slate-400"
                            }`}
                          >
                            {on ? <Check size={11} color="#FFFFFF" /> : null}
                          </View>
                          <Text
                            className={`text-[13px] ${on ? "font-medium text-slate-ink" : "text-slate-600"}`}
                            numberOfLines={1}
                          >
                            {action.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}

      {rest.length > 0 && (
        <View className="gap-2">
          <Text className="text-[13px] font-medium text-slate-600">
            {shown.length ? "Başga panelden bölüm goş:" : "Haýsy panelden başlamaly?"}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {rest.map((p) => (
              <Pressable
                key={p.panel}
                onPress={() => setAdded((prev) => [...prev, p.panel])}
                accessibilityRole="button"
                className="flex-row items-center gap-1.5 px-3 min-h-[44px] lg:min-h-[36px] rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
              >
                <Plus size={13} color="#475569" />
                <Text className="text-[13px] text-slate-700">{ROLE_LABELS[p.panel]}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
