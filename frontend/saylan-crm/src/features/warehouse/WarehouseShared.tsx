import React from "react";
import { View } from "react-native";
import { Archive, Armchair, BedDouble, Utensils } from "lucide-react-native";
import { WarehouseFurnitureIconType } from "@/types/warehouse";

export function FurnitureThumb({
  type,
  size = "md",
}: {
  type: WarehouseFurnitureIconType;
  size?: "md" | "lg";
}) {
  const iconSize = size === "lg" ? 24 : 18;
  const icon =
    type === "sofa" ? (
      <Armchair size={iconSize} color="#475569" />
    ) : type === "bed" ? (
      <BedDouble size={iconSize} color="#92400E" />
    ) : type === "table" ? (
      <Utensils size={iconSize} color="#B45309" />
    ) : (
      <Archive size={iconSize} color="#78350F" />
    );

  return (
    <View
      className={`${
        size === "lg" ? "w-14 h-14 rounded-[10px]" : "w-10 h-10 rounded-[8px]"
      } bg-[#F8FAFC] border border-[#E2E8F0] items-center justify-center shrink-0`}
    >
      {icon}
    </View>
  );
}
