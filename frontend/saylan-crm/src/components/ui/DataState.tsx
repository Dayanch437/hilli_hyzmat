import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { AlertCircle, Inbox } from "lucide-react-native";
import { Button } from "./Button";

export function LoadingState({ label = "Maglumatlar ýüklenýär..." }: { label?: string }) {
  return (
    <View className="py-12 items-center justify-center gap-3">
      <ActivityIndicator size="large" color="#991B1B" />
      <Text className="text-[14px] text-slate-muted">{label}</Text>
    </View>
  );
}

export function EmptyState({
  title = "Maglumat tapylmady",
  description = "Saýlanan süzgüç boýunça ýazgy ýok.",
  actionLabel,
  onAction,
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="py-10 px-4 items-center justify-center gap-2">
      <View className="w-11 h-11 rounded-full bg-slate-100 items-center justify-center mb-1">
        <Inbox size={20} color="#64748B" />
      </View>
      <Text className="text-[15px] font-semibold text-slate-ink text-center">{title}</Text>
      <Text className="text-[13px] text-slate-muted text-center max-w-[320px]">
        {description}
      </Text>
      {actionLabel && onAction ? (
        <View className="mt-2">
          <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" />
        </View>
      ) : null}
    </View>
  );
}

export function ErrorState({
  message = "Maglumatlary ýükläp bolmady. Täzeden synanyşyň.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <View className="py-10 px-4 items-center justify-center gap-2">
      <View className="w-11 h-11 rounded-full bg-[#FEF2F2] items-center justify-center mb-1">
        <AlertCircle size={20} color="#EF4444" />
      </View>
      <Text className="text-[15px] font-semibold text-slate-ink text-center">
        Näsazlyk ýüze çykdy
      </Text>
      <Text className="text-[13px] text-slate-muted text-center max-w-[340px]">{message}</Text>
      {onRetry ? (
        <View className="mt-2">
          <Button label="Täzeden synanyş" onPress={onRetry} variant="primary" size="sm" />
        </View>
      ) : null}
    </View>
  );
}
