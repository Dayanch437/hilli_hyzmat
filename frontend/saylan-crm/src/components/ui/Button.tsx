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
import { useCan } from "@/hooks/useCan";
import { Permission } from "@/lib/access";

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
  /** Right given by the Boss. Without it the button is not shown. */
  requires?: Permission;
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
  { desktop: string; touch: string; text: string }
> = {
  sm: {
    desktop: "min-h-[36px] px-3 py-1 rounded-[10px]",
    touch: "min-h-[44px] px-4 py-2 rounded-full",
    text: "text-[14px]",
  },
  md: {
    desktop: "min-h-[36px] px-3.5 py-1 rounded-[10px]",
    touch: "min-h-[44px] px-4 py-2.5 rounded-full",
    text: "text-[14px]",
  },
  lg: {
    desktop: "min-h-[36px] px-5 py-1 rounded-[12px]",
    touch: "min-h-[44px] px-6 py-2.5 rounded-full",
    text: "text-[14px]",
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
  requires,
}: ButtonProps) {
  const allowed = useCan(requires);
  const { width } = useWindowDimensions();
  const isTouch = Platform.OS !== "web" || width < 1024;
  const scale = useRef(new Animated.Value(1)).current;

  const s = SIZE_CLASSES[size];
  const isDisabled = disabled || loading;
  const liquidStyle = getLiquidButtonStyle(variant, isTouch);
  const isLightSurface = variant === "secondary" || variant === "ghost";

  const handlePressIn = () => {
    if (isDisabled) return;
    Animated.spring(scale, {
      toValue: isTouch ? 0.96 : 0.98,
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

  if (!allowed) return null;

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
          isTouch ? s.touch : s.desktop
        } ${fullWidth ? "w-full" : ""} ${
          isDisabled ? "opacity-55" : ""
        } ${className}`}
      >
        <View
          pointerEvents="none"
          className={`absolute left-2.5 right-2.5 top-[1px] h-[42%] ${
            isTouch ? "rounded-full" : "rounded-[8px]"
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
