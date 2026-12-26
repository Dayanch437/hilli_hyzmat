import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui/Button";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { useChangePasswordMutation } from "@/hooks/useCrmQueries";
import { apiErrorText } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";

export const MIN_PASSWORD_LENGTH = 6;

export function PasswordChangeModal({
  visible,
  title,
  onClose,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
}) {
  const showToast = useUiStore((s) => s.showToast);
  const mutation = useChangePasswordMutation();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");

  const close = () => {
    setCurrent("");
    setNext("");
    setError("");
    onClose();
  };

  const submit = async () => {
    if (!current) {
      setError("Häzirki paroly giriziň");
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`Täze parol azyndan ${MIN_PASSWORD_LENGTH} simwol bolmaly`);
      return;
    }
    try {
      await mutation.mutateAsync({ currentPassword: current, newPassword: next });
      close();
      showToast("Parol täzelendi", "success");
    } catch (err) {
      setError(apiErrorText(err, "Paroly täzeläp bolmady"));
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={title}
      subtitle={`Täze parol azyndan ${MIN_PASSWORD_LENGTH} simwoldan ybarat bolmaly`}
      onClose={close}
    >
      <View className="gap-3.5">
        <TextInput
          value={current}
          onChangeText={setCurrent}
          secureTextEntry
          placeholder="Häzirki parol"
          accessibilityLabel="Häzirki parol"
          placeholderTextColor="#64748B"
          className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
        />
        <TextInput
          value={next}
          onChangeText={setNext}
          secureTextEntry
          placeholder="Täze parol"
          accessibilityLabel="Täze parol"
          placeholderTextColor="#64748B"
          className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink bg-white outline-none"
        />
        {error ? <Text className="text-[12.5px] text-[#B91C1C]">{error}</Text> : null}
        <Button
          label="Paroly täzele"
          loading={mutation.isPending}
          onPress={submit}
          fullWidth
        />
      </View>
    </ModalSheet>
  );
}
