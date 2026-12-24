import React from "react";
import { Text, View } from "react-native";
import { Card } from "./Card";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  delta?: string;
  deltaPositive?: boolean;
  icon: React.ReactNode;
}

export function KpiCard({
  title,
  value,
  subtitle,
  delta,
  deltaPositive = true,
  icon,
}: KpiCardProps) {
  return (
    <Card className="flex-1 min-w-[210px]">
      <View className="flex-row items-start justify-between gap-2">
        <Text className="text-[13px] font-medium text-slate-600 flex-1" numberOfLines={1}>
          {title}
        </Text>
        <View className="text-slate-400">{icon}</View>
      </View>

      <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
        {value}
      </Text>

      <View className="flex-row items-center flex-wrap gap-1.5 mt-2">
        {delta ? (
          <View
            className={`px-1.5 py-0.5 rounded-[6px] ${
              deltaPositive ? "bg-[#ECFDF5]" : "bg-[#FEF2F2]"
            }`}
          >
            <Text
              className={`text-[11px] font-semibold ${
                deltaPositive ? "text-[#047857]" : "text-[#B91C1C]"
              }`}
            >
              {delta}
            </Text>
          </View>
        ) : null}
        <Text className="text-[12px] text-slate-muted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </Card>
  );
}
