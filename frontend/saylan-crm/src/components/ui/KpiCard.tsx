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
    <Card className="w-full flex-grow">
      <View className="flex-row items-start justify-between gap-1.5">
        <Text
          className="text-[12px] xl:text-[14px] font-medium text-slate-600 flex-1"
          numberOfLines={2}
        >
          {title}
        </Text>
        <View className="text-slate-400 shrink-0">{icon}</View>
      </View>

      <Text
        className="text-[18px] xl:text-[22px] font-bold text-slate-ink mt-1.5 tracking-tight"
        numberOfLines={1}
      >
        {value}
      </Text>

      <View className="flex-row items-center flex-wrap gap-1.5 mt-1.5">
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
        <Text className="text-[12px] text-slate-muted flex-shrink" numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
    </Card>
  );
}
