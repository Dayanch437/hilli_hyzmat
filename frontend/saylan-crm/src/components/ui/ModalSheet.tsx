import React, { useEffect } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { X } from "lucide-react-native";
import { getGlassSurfaceStyle } from "@/lib/liquidGlass";

interface ModalSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function ModalSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: ModalSheetProps) {
  useEffect(() => {
    if (!visible || Platform.OS !== "web") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [visible, onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        className="flex-1 bg-slate-900/35 items-center justify-center p-4"
        style={
          Platform.OS === "web"
            ? ({ backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" } as object)
            : undefined
        }
      >
        <Pressable className="absolute inset-0" onPress={onClose} />
        <View
          style={getGlassSurfaceStyle("modal")}
          className="liquid-surface border rounded-[20px] w-full max-w-[520px] max-h-[88%] overflow-hidden"
        >
          <View className="flex-row items-start justify-between px-5 py-4 border-b border-slate-200/70">
            <View className="flex-1 pr-3">
              <Text className="text-[18px] font-semibold text-slate-ink">{title}</Text>
              {subtitle ? (
                <Text className="text-[13px] text-slate-muted mt-0.5">{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Ýapmak"
              className="w-9 h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
            >
              <X size={20} color="#64748B" />
            </Pressable>
          </View>
          <ScrollView className="p-5" keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
