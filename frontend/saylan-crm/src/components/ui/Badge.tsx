import React from "react";
import { Text, View } from "react-native";
import { StatusVariant } from "@/types/crm";

interface BadgeProps {
  label: string;
  variant?: StatusVariant;
  dot?: boolean;
  className?: string;
}

const STYLES: Record<StatusVariant, { bg: string; text: string; dot: string }> = {
  success: {
    bg: "bg-[#ECFDF5] border-[#A7F3D0]",
    text: "text-[#047857]",
    dot: "bg-[#10B981]",
  },
  warning: {
    bg: "bg-[#FFFBEB] border-[#FDE68A]",
    text: "text-[#B45309]",
    dot: "bg-[#F59E0B]",
  },
  danger: {
    bg: "bg-[#FEF2F2] border-[#FECACA]",
    text: "text-[#B91C1C]",
    dot: "bg-[#EF4444]",
  },
  info: {
    bg: "bg-[#EFF6FF] border-[#BFDBFE]",
    text: "text-[#1D4ED8]",
    dot: "bg-[#3B82F6]",
  },
  neutral: {
    bg: "bg-slate-100 border-slate-border",
    text: "text-slate-600",
    dot: "bg-slate-400",
  },
};

export function Badge({
  label,
  variant = "neutral",
  dot = false,
  className = "",
}: BadgeProps) {
  const s = STYLES[variant];
  return (
    <View
      className={`flex-row items-center self-start px-2.5 py-1 rounded-[8px] border gap-1.5 ${s.bg} ${className}`}
    >
      {dot && <View className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />}
      <Text className={`text-[12px] font-semibold ${s.text}`}>{label}</Text>
    </View>
  );
}
