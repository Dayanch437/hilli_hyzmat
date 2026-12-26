import React from "react";
import { Pressable, Text, View } from "react-native";
import { Paperclip } from "lucide-react-native";
import { pickFile } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

export const MAX_FILE_MB = 5;

/** File chooser row. Keeps the real file, not only its name. */
export function FileField({
  label,
  accept,
  file,
  onChange,
}: {
  label: string;
  /** Same format as the HTML accept attribute, e.g. ".pdf,.jpg". */
  accept: string;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const showToast = useUiStore((s) => s.showToast);

  const choose = async () => {
    const picked = await pickFile(accept);
    if (!picked) return;
    if (picked.size > MAX_FILE_MB * 1024 * 1024) {
      showToast(`Faýl ${MAX_FILE_MB} MB-dan uly bolmaly däl`, "error");
      return;
    }
    onChange(picked);
  };

  return (
    <View className="gap-1.5">
      <Text className="text-[12.5px] font-semibold text-slate-700">{label}</Text>
      <Pressable
        onPress={choose}
        accessibilityRole="button"
        accessibilityLabel={`${label}: faýl saýla`}
        className="flex-row items-center gap-2 min-h-[44px] px-3 rounded-[10px] border border-dashed border-[#94A3B8] bg-[#F8FAFC]"
      >
        <Paperclip size={15} color="#475569" />
        <Text className="flex-1 text-[13px] text-slate-ink" numberOfLines={1}>
          {file ? file.name : `Faýl saýlaň (${accept.replace(/\./g, "")})`}
        </Text>
      </Pressable>
    </View>
  );
}
