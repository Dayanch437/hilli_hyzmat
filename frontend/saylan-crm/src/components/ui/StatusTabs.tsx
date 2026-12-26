import React from "react";
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { getGlassSurfaceStyle, getLiquidButtonStyle } from "@/lib/liquidGlass";

export interface TabOption {
  key: string;
  label: string;
  count?: number;
}

interface StatusTabsProps {
  tabs: TabOption[];
  activeKey: string;
  onChange: (key: string) => void;
}

export function StatusTabs({ tabs, activeKey, onChange }: StatusTabsProps) {
  const { width } = useWindowDimensions();
  const isMobile = Platform.OS !== "web" || width < 768;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View
        style={getGlassSurfaceStyle("pill")}
        className="liquid-surface flex-row items-center gap-1.5 p-1 lg:p-[3px] rounded-full border"
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeKey;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              style={isActive ? getLiquidButtonStyle("primary", isMobile) : undefined}
              className={`liquid-btn px-3.5 py-1 min-h-[44px] lg:min-h-[28px] justify-center rounded-full border ${
                isActive ? "" : "border-transparent"
              }`}
            >
              <Text
                className={`text-[12px] ${
                  isActive
                    ? "font-semibold text-white"
                    : "font-medium text-slate-600"
                }`}
              >
                {tab.label}
                {typeof tab.count === "number" ? ` (${tab.count})` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
