import React from "react";
import { Text, View } from "react-native";
import { getInitials } from "@/lib/format";

interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  accent?: boolean;
}

const SIZES = {
  sm: { box: "w-8 h-8", text: "text-[11px]" },
  md: { box: "w-9 h-9", text: "text-[12px]" },
  lg: { box: "w-14 h-14", text: "text-[18px]" },
};

export function Avatar({ name, size = "md", accent = false }: AvatarProps) {
  const s = SIZES[size];
  return (
    <View
      className={`${s.box} rounded-full items-center justify-center border ${
        accent
          ? "bg-brand-light border-brand-soft"
          : "bg-slate-100 border-slate-border"
      }`}
    >
      <Text
        className={`${s.text} font-bold ${
          accent ? "text-brand" : "text-slate-ink"
        }`}
      >
        {getInitials(name)}
      </Text>
    </View>
  );
}
