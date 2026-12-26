import React from "react";
import { View, ViewProps } from "react-native";
import { getGlassSurfaceStyle } from "@/lib/liquidGlass";

interface CardProps extends ViewProps {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}

export function Card({
  children,
  className = "",
  padded = true,
  style,
  ...rest
}: CardProps) {
  return (
    <View
      style={[getGlassSurfaceStyle("card"), style]}
      className={`liquid-surface border rounded-[14px] min-w-0 ${
        padded ? "p-3 sm:p-4" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
