import React from "react";
import { Pressable, Text, View } from "react-native";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react-native";
import { ToastType, useUiStore } from "@/store/uiStore";
import { getGlassSurfaceStyle } from "@/lib/liquidGlass";

const CONFIG: Record<ToastType, { bg: string; border: string; text: string; icon: React.ReactNode }> = {
  success: {
    bg: "bg-[#ECFDF5]/85",
    border: "border-[#A7F3D0]",
    text: "text-[#065F46]",
    icon: <CheckCircle2 size={18} color="#10B981" />,
  },
  warning: {
    bg: "bg-[#FFFBEB]/85",
    border: "border-[#FDE68A]",
    text: "text-[#92400E]",
    icon: <AlertTriangle size={18} color="#F59E0B" />,
  },
  error: {
    bg: "bg-[#FEF2F2]/85",
    border: "border-[#FECACA]",
    text: "text-[#991B1B]",
    icon: <XCircle size={18} color="#EF4444" />,
  },
  info: {
    bg: "bg-white/80",
    border: "border-white/90",
    text: "text-slate-ink",
    icon: <Info size={18} color="#64748B" />,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useUiStore();

  if (toasts.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      className="fixed bottom-5 right-5 z-50 gap-2 max-w-[380px] w-[92%] md:w-auto"
    >
      {toasts.map((toast) => {
        const cfg = CONFIG[toast.type];
        return (
          <View
            key={toast.id}
            style={getGlassSurfaceStyle("toast")}
            className={`liquid-surface flex-row items-center gap-3 px-4 py-3 rounded-[16px] border ${cfg.bg} ${cfg.border}`}
          >
            {cfg.icon}
            <Text className={`text-[13px] font-medium flex-1 ${cfg.text}`}>
              {toast.message}
            </Text>
            <Pressable
              onPress={() => dismissToast(toast.id)}
              accessibilityRole="button"
              accessibilityLabel="Ýapmak"
              className="p-1"
            >
              <X size={16} color="#64748B" />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
