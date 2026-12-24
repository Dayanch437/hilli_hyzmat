import React, { useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  getLiquidButtonStyle,
  LiquidButtonVariant,
} from "@/lib/liquidGlass";

type ButtonVariant = LiquidButtonVariant;
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
}

const TEXT_CLASSES: Record<ButtonVariant, string> = {
  primary: "text-white",
  whatsapp: "text-white",
  secondary: "text-slate-ink",
  danger: "text-white",
  ghost: "text-slate-ink",
};

const SIZE_CLASSES: Record<
  ButtonSize,
  { desktop: string; mobile: string; text: string }
> = {
  sm: {
    desktop: "min-h-[38px] px-3.5 py-1.5 rounded-[11px]",
    mobile: "min-h-[42px] px-4 py-2 rounded-full",
    text: "text-[13px]",
  },
  md: {
    desktop: "min-h-[44px] px-4 py-2.5 rounded-[12px]",
    mobile: "min-h-[46px] px-5 py-2.5 rounded-full",
    text: "text-[14px]",
  },
  lg: {
    desktop: "min-h-[48px] px-5 py-3 rounded-[14px]",
    mobile: "min-h-[50px] px-6 py-3 rounded-full",
    text: "text-[15px]",
  },
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  className = "",
  fullWidth = false,
}: ButtonProps) {
  const { width } = useWindowDimensions();
  const isMobile = Platform.OS !== "web" || width < 768;
  const scale = useRef(new Animated.Value(1)).current;

  const s = SIZE_CLASSES[size];
  const isDisabled = disabled || loading;
  const liquidStyle = getLiquidButtonStyle(variant, isMobile);
  const isLightSurface = variant === "secondary" || variant === "ghost";

  const handlePressIn = () => {
    if (isDisabled) return;
    Animated.spring(scale, {
      toValue: isMobile ? 0.955 : 0.975,
      tension: 340,
      friction: 22,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      tension: 280,
      friction: 20,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  return (
    <Animated.View
      style={[
        { transform: [{ scale }] },
        fullWidth ? { width: "100%" } : undefined,
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={liquidStyle}
        className={`liquid-btn relative overflow-hidden flex-row items-center justify-center gap-2 border ${
          isMobile ? s.mobile : s.desktop
        } ${fullWidth ? "w-full" : ""} ${
          isDisabled ? "opacity-55" : ""
        } ${className}`}
      >
        {/* Top specular glass sheen rim */}
        <View
          pointerEvents="none"
          className={`absolute left-2.5 right-2.5 top-[1px] h-[42%] ${
            isMobile ? "rounded-full" : "rounded-[9px]"
          }`}
          style={{
            backgroundColor: isLightSurface
              ? "rgba(255, 255, 255, 0.45)"
              : "rgba(255, 255, 255, 0.14)",
          }}
        />

        {loading ? (
          <ActivityIndicator
            size="small"
            color={isLightSurface ? "#1E293B" : "#FFFFFF"}
          />
        ) : (
          icon && <View className="relative z-10">{icon}</View>
        )}
        <Text
          className={`relative z-10 font-semibold ${TEXT_CLASSES[variant]} ${s.text}`}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
