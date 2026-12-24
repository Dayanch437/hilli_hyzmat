import { Platform, ViewStyle } from "react-native";

export type GlassSurfaceVariant =
  | "card"
  | "chrome"
  | "sidebar"
  | "modal"
  | "dock"
  | "toast"
  | "pill";

export type LiquidButtonVariant =
  | "primary"
  | "whatsapp"
  | "secondary"
  | "danger"
  | "ghost";

const WEB_SURFACE_STYLES: Record<GlassSurfaceVariant, Record<string, unknown>> = {
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.72)",
    backdropFilter: "blur(20px) saturate(180%)",
    WebkitBackdropFilter: "blur(20px) saturate(180%)",
    borderColor: "rgba(255, 255, 255, 0.72)",
    boxShadow:
      "0 8px 28px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
  },
  chrome: {
    backgroundColor: "rgba(255, 255, 255, 0.76)",
    backdropFilter: "blur(24px) saturate(190%)",
    WebkitBackdropFilter: "blur(24px) saturate(190%)",
    borderBottomColor: "rgba(255, 255, 255, 0.65)",
    boxShadow:
      "0 4px 20px rgba(15, 23, 42, 0.05), inset 0 -1px 0 rgba(148, 163, 184, 0.16)",
  },
  sidebar: {
    backgroundColor: "rgba(255, 255, 255, 0.74)",
    backdropFilter: "blur(26px) saturate(190%)",
    WebkitBackdropFilter: "blur(26px) saturate(190%)",
    borderRightColor: "rgba(255, 255, 255, 0.68)",
    boxShadow:
      "4px 0 24px rgba(15, 23, 42, 0.04), inset -1px 0 0 rgba(148, 163, 184, 0.14)",
  },
  modal: {
    backgroundColor: "rgba(255, 255, 255, 0.84)",
    backdropFilter: "blur(28px) saturate(200%)",
    WebkitBackdropFilter: "blur(28px) saturate(200%)",
    borderColor: "rgba(255, 255, 255, 0.85)",
    boxShadow:
      "0 24px 64px rgba(15, 23, 42, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
  },
  dock: {
    backgroundColor: "rgba(255, 255, 255, 0.78)",
    backdropFilter: "blur(26px) saturate(200%)",
    WebkitBackdropFilter: "blur(26px) saturate(200%)",
    borderColor: "rgba(255, 255, 255, 0.82)",
    boxShadow:
      "0 14px 36px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(153, 27, 27, 0.06), inset 0 1.5px 0 rgba(255, 255, 255, 0.95)",
  },
  toast: {
    backdropFilter: "blur(20px) saturate(180%)",
    WebkitBackdropFilter: "blur(20px) saturate(180%)",
    boxShadow:
      "0 12px 32px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.75)",
  },
  pill: {
    backgroundColor: "rgba(255, 255, 255, 0.68)",
    backdropFilter: "blur(16px) saturate(180%)",
    WebkitBackdropFilter: "blur(16px) saturate(180%)",
    borderColor: "rgba(255, 255, 255, 0.82)",
    boxShadow:
      "0 4px 14px rgba(15, 23, 42, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
  },
};

const NATIVE_SURFACE_STYLES: Record<GlassSurfaceVariant, ViewStyle> = {
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderColor: "rgba(255, 255, 255, 0.92)",
    shadowColor: "#0F172A",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  chrome: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderBottomColor: "rgba(226, 232, 240, 0.8)",
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  sidebar: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRightColor: "rgba(226, 232, 240, 0.85)",
  },
  modal: {
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderColor: "rgba(255, 255, 255, 0.98)",
    shadowColor: "#0F172A",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  dock: {
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderColor: "rgba(255, 255, 255, 0.96)",
    shadowColor: "#0F172A",
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  toast: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  pill: {
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderColor: "rgba(255, 255, 255, 0.95)",
    shadowColor: "#0F172A",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
};

export function getGlassSurfaceStyle(variant: GlassSurfaceVariant): ViewStyle {
  if (Platform.OS === "web") {
    return WEB_SURFACE_STYLES[variant] as ViewStyle;
  }
  return NATIVE_SURFACE_STYLES[variant];
}

export function getLiquidButtonStyle(
  variant: LiquidButtonVariant,
  isMobile: boolean
): ViewStyle {
  if (Platform.OS === "web") {
    const mobileShadowBoost = isMobile ? "0 10px 24px" : "0 6px 18px";
    switch (variant) {
      case "primary":
        return {
          backgroundColor: "rgba(153, 27, 27, 0.88)",
          backgroundImage:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.04) 48%, rgba(127, 29, 29, 0.16) 100%)",
          backdropFilter: "blur(18px) saturate(185%)",
          WebkitBackdropFilter: "blur(18px) saturate(185%)",
          borderColor: "rgba(255, 255, 255, 0.34)",
          boxShadow: `${mobileShadowBoost} rgba(153, 27, 27, 0.28), inset 0 1.5px 0 rgba(255, 255, 255, 0.42), inset 0 -1px 0 rgba(88, 12, 12, 0.28)`,
        } as ViewStyle;
      case "whatsapp":
        return {
          backgroundColor: "rgba(16, 185, 129, 0.86)",
          backgroundImage:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.04) 50%, rgba(5, 150, 105, 0.16) 100%)",
          backdropFilter: "blur(18px) saturate(185%)",
          WebkitBackdropFilter: "blur(18px) saturate(185%)",
          borderColor: "rgba(255, 255, 255, 0.38)",
          boxShadow: `${mobileShadowBoost} rgba(16, 185, 129, 0.26), inset 0 1.5px 0 rgba(255, 255, 255, 0.45)`,
        } as ViewStyle;
      case "danger":
        return {
          backgroundColor: "rgba(239, 68, 68, 0.88)",
          backgroundImage:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.03) 50%, rgba(185, 28, 28, 0.16) 100%)",
          backdropFilter: "blur(18px) saturate(185%)",
          WebkitBackdropFilter: "blur(18px) saturate(185%)",
          borderColor: "rgba(255, 255, 255, 0.35)",
          boxShadow: `${mobileShadowBoost} rgba(239, 68, 68, 0.26), inset 0 1.5px 0 rgba(255, 255, 255, 0.42)`,
        } as ViewStyle;
      case "secondary":
        return {
          backgroundColor: "rgba(255, 255, 255, 0.74)",
          backgroundImage:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.9) 0%, rgba(248, 250, 252, 0.64) 100%)",
          backdropFilter: "blur(18px) saturate(180%)",
          WebkitBackdropFilter: "blur(18px) saturate(180%)",
          borderColor: "rgba(255, 255, 255, 0.88)",
          boxShadow:
            "0 4px 16px rgba(15, 23, 42, 0.07), inset 0 1.5px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(148, 163, 184, 0.18)",
        } as ViewStyle;
      case "ghost":
        return {
          backgroundColor: "rgba(255, 255, 255, 0.38)",
          backdropFilter: "blur(12px) saturate(160%)",
          WebkitBackdropFilter: "blur(12px) saturate(160%)",
          borderColor: "rgba(255, 255, 255, 0.55)",
        } as ViewStyle;
    }
  }

  // Native iOS / Android tactile liquid glass approximation
  switch (variant) {
    case "primary":
      return {
        backgroundColor: "rgba(153, 27, 27, 0.92)",
        borderColor: "rgba(255, 255, 255, 0.35)",
        shadowColor: "#991B1B",
        shadowOpacity: 0.28,
        shadowRadius: isMobile ? 14 : 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 5,
      };
    case "whatsapp":
      return {
        backgroundColor: "rgba(16, 185, 129, 0.92)",
        borderColor: "rgba(255, 255, 255, 0.38)",
        shadowColor: "#10B981",
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 4,
      };
    case "danger":
      return {
        backgroundColor: "rgba(239, 68, 68, 0.92)",
        borderColor: "rgba(255, 255, 255, 0.35)",
        shadowColor: "#EF4444",
        shadowOpacity: 0.24,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 4,
      };
    case "secondary":
      return {
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        borderColor: "rgba(255, 255, 255, 0.95)",
        shadowColor: "#0F172A",
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      };
    case "ghost":
      return {
        backgroundColor: "rgba(255, 255, 255, 0.55)",
        borderColor: "rgba(255, 255, 255, 0.7)",
      };
  }
}

export function getAmbientCanvasStyle(): ViewStyle {
  if (Platform.OS === "web") {
    return {
      backgroundColor: "#F3F6FA",
      backgroundImage:
        "radial-gradient(circle at 12% 10%, rgba(153, 27, 27, 0.09) 0%, rgba(153, 27, 27, 0) 42%), radial-gradient(circle at 88% 16%, rgba(59, 130, 246, 0.07) 0%, rgba(59, 130, 246, 0) 40%), radial-gradient(circle at 74% 88%, rgba(153, 27, 27, 0.07) 0%, rgba(153, 27, 27, 0) 44%)",
      backgroundAttachment: "fixed",
    } as ViewStyle;
  }
  return {
    backgroundColor: "#F3F6FA",
  };
}
