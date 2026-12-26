import React, { useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Download, Printer, Send } from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { ModalSheet } from "@/components/ui/ModalSheet";

export interface DocumentPreviewData {
  title: string;
  fileName: string;
  meta: string;
  lines: { label: string; value: string }[];
}

export function DocumentPreviewModal({
  doc,
  onClose,
  onDownloaded,
}: {
  doc: DocumentPreviewData | null;
  onClose: () => void;
  onDownloaded?: (fileName: string) => void;
}) {
  if (!doc) return null;

  const handleDownload = () => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const html = `<!doctype html><html lang="tk"><head><meta charset="utf-8"><title>${doc.title}</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#0f172a;max-width:720px;margin:auto}h1{font-size:20px;margin:0 0 6px}p.meta{color:#475569;font-size:13px;margin:0 0 20px}table{width:100%;border-collapse:collapse}td{padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:14px}td.k{color:#475569;width:40%}td.v{font-weight:600}</style></head><body><h1>${doc.title}</h1><p class="meta">${doc.meta}</p><table>${doc.lines
        .map((l) => `<tr><td class="k">${l.label}</td><td class="v">${l.value}</td></tr>`)
        .join("")}</table></body></html>`;
      const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName.replace(/\.pdf$/i, ".html");
      a.click();
      URL.revokeObjectURL(url);
    }
    onDownloaded?.(doc.fileName);
    onClose();
  };

  const handlePrint = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.print();
    }
    onDownloaded?.(doc.fileName);
  };

  return (
    <ModalSheet
      visible={Boolean(doc)}
      title={doc.title}
      subtitle={doc.meta}
      onClose={onClose}
    >
      <View className="gap-3">
        <View className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] p-3.5 gap-2">
          {doc.lines.map((row) => (
            <View
              key={row.label}
              className="flex-row items-center justify-between gap-2 py-1 border-b border-[#E2E8F0]/60 last:border-b-0"
            >
              <Text className="text-[12.5px] text-slate-600">{row.label}</Text>
              <Text className="text-[12.5px] font-semibold text-slate-ink text-right flex-1">
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        <View className="flex-row gap-2.5 pt-1">
          <View className="flex-1">
            <Button
              label="Çap et"
              variant="secondary"
              icon={<Printer size={15} color="#334155" />}
              onPress={handlePrint}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              label="Ýükle"
              icon={<Download size={15} color="#FFFFFF" />}
              onPress={handleDownload}
              fullWidth
            />
          </View>
        </View>
      </View>
    </ModalSheet>
  );
}

export interface QuickChatTarget {
  recipientName: string;
  recipientRole: string;
  contextRef: string;
}

export function QuickChatModal({
  target,
  sending,
  onClose,
  onSend,
}: {
  target: QuickChatTarget | null;
  sending?: boolean;
  onClose: () => void;
  onSend: (message: string) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  if (!target) return null;

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Habar ýazgysyny giriziň");
      return;
    }
    setError("");
    onSend(trimmed);
    setText("");
  };

  return (
    <ModalSheet
      visible={Boolean(target)}
      title={`${target.recipientName} bilen habarlaş`}
      subtitle={`${target.recipientRole} | ${target.contextRef}`}
      onClose={() => {
        setError("");
        onClose();
      }}
    >
      <View className="gap-3">
        <View className="gap-1">
          <Text className="text-[12.5px] font-semibold text-slate-700">
            Habar ýazgysy
          </Text>
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              if (error) setError("");
            }}
            placeholder="Mysal: Sargyt boýunça soňky ýagdaýy tassyklaň..."
            placeholderTextColor="#64748B"
            multiline
            numberOfLines={3}
            className={`border rounded-[10px] px-3 py-2.5 min-h-[88px] text-[14px] text-slate-ink bg-[#F8FAFC] ${
              error ? "border-[#DC2626]" : "border-[#E2E8F0]"
            }`}
          />
          {error ? (
            <Text className="text-[12px] font-medium text-[#B91C1C]">
              {error}
            </Text>
          ) : null}
        </View>

        <View className="flex-row gap-2.5 pt-1">
          <View className="flex-1">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => {
                setError("");
                onClose();
              }}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              label="Iber"
              icon={<Send size={14} color="#FFFFFF" />}
              loading={sending}
              onPress={handleSubmit}
              fullWidth
            />
          </View>
        </View>
      </View>
    </ModalSheet>
  );
}

export function CompactFilterDropdown({
  valueLabel,
  options,
  activeValue,
  isOpen,
  onToggle,
  onSelect,
  accessibilityLabel,
}: {
  valueLabel: string;
  options: { value: string; label: string }[];
  activeValue: string;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (val: string) => void;
  accessibilityLabel: string;
}) {
  return (
    <View className="w-full sm:w-[175px]">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: isOpen }}
        className="flex-row items-center justify-between bg-white border border-[#CBD5E1] rounded-[10px] px-3 min-h-[44px] lg:min-h-[36px]"
      >
        <Text
          className="text-[12.5px] font-medium text-slate-700 flex-1 pr-1"
          numberOfLines={1}
        >
          {valueLabel}
        </Text>
        <Text className="text-[11px] text-slate-600">{isOpen ? "▲" : "▼"}</Text>
      </Pressable>

      {isOpen && (
        <View className="mt-1 bg-white border border-[#CBD5E1] rounded-[10px] overflow-hidden">
          {options.map((opt, idx) => {
            const active = opt.value === activeValue;
            return (
              <Pressable
                key={opt.value}
                onPress={() => onSelect(opt.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`px-3 min-h-[44px] lg:min-h-[36px] justify-center ${
                  idx < options.length - 1 ? "border-b border-[#F1F5F9]" : ""
                } ${active ? "bg-[#FEF2F2]" : "bg-white"}`}
              >
                <Text
                  className={`text-[12.5px] ${
                    active ? "font-semibold text-[#991B1B]" : "text-slate-700"
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
