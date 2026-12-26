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
  // "p-0" from the caller must win over the responsive default below
  const hasPadding = padded && !/(^|\s)p-0(\s|$)/.test(className);

  return (
    <View
      style={[getGlassSurfaceStyle("card"), style]}
      className={`liquid-surface border rounded-[14px] min-w-0 ${
        hasPadding ? "p-3 sm:p-4" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
