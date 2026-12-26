import React, { useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Bot,
  Minus,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react-native";
import {
  fetchExternalDailyStaffDigest,
  fetchExternalWebOrdersSummary,
  isExternalAiConfigured,
  sendExternalAiQuery,
} from "@/config/externalAiApi";
import { useAuthStore } from "@/store/authStore";

interface BossAiAssistantDrawerProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Vertical offset for the floating trigger button when collapsed */
  triggerBottomOffset?: number;
  triggerRightOffset?: number;
}

interface AssistantMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  time: string;
}

const QUICK_CHIPS = [
  "Şu günki hasabat",
  "Web-zakazlar",
  "KPI barlag",
] as const;

export function BossAiAssistantDrawer({
  isOpen,
  onOpen,
  onClose,
  triggerBottomOffset = 76,
  triggerRightOffset = 20,
}: BossAiAssistantDrawerProps) {
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user);
  const scrollRef = useRef<ScrollView>(null);

  // Strict Boss-only guard
  const isBoss = user?.role === "BOSS";
  const apiConfigured = isExternalAiConfigured();

  const [promptInput, setPromptInput] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: "ai-welcome",
      sender: "ai",
      text: apiConfigured
        ? `Salam ${user?.name || "Döwran S."}! Daşky AI serweri aktiw. Gündelik hasabat, web-sargytlar ýa-da KPI barada soraň.`
        : `Salam ${user?.name || "Döwran S."}! Saýlan AI Assistent taýýar. Daşky AI serweri (VITE_EXTERNAL_AI_API_URL) birikdirilenden soň hakyky wagtda maglumatlar we jogaplar awtomatiki işlär.`,
      time: new Date().toLocaleTimeString("tk-TM", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);

  const webOrdersQuery = useQuery({
    queryKey: ["boss-ai", "web-orders-summary"],
    queryFn: fetchExternalWebOrdersSummary,
    enabled: isBoss && isOpen,
    staleTime: 60_000,
  });

  const staffDigestQuery = useQuery({
    queryKey: ["boss-ai", "daily-staff-digest"],
    queryFn: fetchExternalDailyStaffDigest,
    enabled: isBoss && isOpen,
    staleTime: 60_000,
  });

  const queryMutation = useMutation({
    mutationFn: (prompt: string) =>
      sendExternalAiQuery({
        prompt,
        contextDate: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: (res) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: res.reply,
          time: res.timestamp,
        },
      ]);
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: "Jogap alyp bolmady. Biraz soň gaýtadan soraň.",
          time: "",
        },
      ]);
    },
  });

  if (!isBoss) {
    return null;
  }

  const handleSubmitPrompt = (rawText?: string) => {
    const text = (rawText ?? promptInput).trim();
    if (!text || queryMutation.isPending) return;
    const now = new Date().toLocaleTimeString("tk-TM", {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prev) => [
      ...prev,
      { id: `usr-${Date.now()}`, sender: "user", text, time: now },
    ]);
    if (!rawText) setPromptInput("");
    queryMutation.mutate(text);
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 40);
  };

  const drawerWidth = Math.min(400, width);
  const webOrders = webOrdersQuery.data;
  const staffDigest = staffDigestQuery.data;
  const isConnected =
    apiConfigured &&
    webOrders?.status !== "error" &&
    staffDigest?.status !== "error";

  // Collapsed Trigger Button (stacked cleanly above Team Chat pill)
  if (!isOpen) {
    return (
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          right: triggerRightOffset,
          bottom: triggerBottomOffset,
          zIndex: 50,
        }}
      >
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel="Saýlan AI Assistenti açmak"
          style={
            Platform.OS === "web"
              ? ({
                  boxShadow: "0 8px 20px rgba(15, 23, 42, 0.14)",
                } as object)
              : undefined
          }
          className="flex-row items-center gap-2 bg-white active:bg-[#FEF2F2] border border-[#E2E8F0] px-3.5 py-2.5 rounded-full shadow-lg"
        >
          <Sparkles size={16} color="#991B1B" />
          <Text className="text-[13px] font-semibold text-[#1E293B]">
            Saýlan AI
          </Text>
          <View
            className={`w-2 h-2 rounded-full ${
              apiConfigured ? "bg-[#10B981]" : "bg-[#F59E0B]"
            }`}
          />
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: drawerWidth,
        zIndex: 50,
        ...(Platform.OS === "web"
          ? ({
              boxShadow: "-12px 0 36px rgba(15, 23, 42, 0.14)",
            } as object)
          : {}),
      }}
      className="bg-white border-l border-[#E2E8F0] shadow-2xl flex-col"
    >
      {/* Header */}
      <View className="px-5 pt-4 pb-3.5 border-b border-[#E2E8F0]">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-row items-center gap-3 flex-1">
            <View className="w-10 h-10 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA]/60 items-center justify-center">
              <Sparkles size={20} color="#991B1B" />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-bold text-[#1E293B] leading-tight">
                Saýlan AI Assistent
              </Text>
              <Text className="text-[12px] text-[#64748B] mt-0.5">
                Daşky serwer (API) • Başlyk üçin
              </Text>
            </View>
          </View>
          <View className="flex-row items-center gap-1">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Kiçeltmek"
              className="w-8 h-8 rounded-[8px] items-center justify-center active:bg-slate-100"
            >
              <Minus size={17} color="#475569" />
            </Pressable>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Ýapmak"
              className="w-8 h-8 rounded-[8px] items-center justify-center active:bg-slate-100"
            >
              <X size={17} color="#475569" />
            </Pressable>
          </View>
        </View>

        {/* Status Pill */}
        <View className="flex-row items-center justify-between mt-3">
          <View className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0]">
            <View
              className={`w-2 h-2 rounded-full ${
                isConnected ? "bg-[#10B981]" : "bg-[#F59E0B]"
              }`}
            />
            <Text className="text-[11.5px] font-medium text-[#475569]">
              {isConnected ? "API Endpoint" : "Garaşylýar"}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              webOrdersQuery.refetch();
              staffDigestQuery.refetch();
            }}
            accessibilityRole="button"
            accessibilityLabel="Täzele"
            className="flex-row items-center gap-1 px-2 py-1 rounded-[8px] active:bg-slate-100"
          >
            <RefreshCw size={12.5} color="#64748B" />
            <Text className="text-[11.5px] font-medium text-[#64748B]">
              Täzele
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Scrollable Content */}
      <ScrollView
        ref={scrollRef}
        className="flex-1 bg-[#F8FAFC]"
        contentContainerStyle={{ padding: 16, gap: 14 }}
      >
        {/* Card 1: Web-saýtdan gelen täze sargytlar */}
        <View className="bg-white border border-[#E2E8F0] rounded-[12px] p-4">
          <View className="flex-row items-center justify-between gap-2 mb-2.5">
            <Text className="text-[14px] font-bold text-[#1E293B] flex-1">
              Web-saýtdan gelen täze sargytlar
            </Text>
            <View className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0]">
              <Text className="text-[11px] font-semibold text-[#475569]">
                {webOrders?.status === "connected"
                  ? `${webOrders.newCount} täze`
                  : "Garaşylýar"}
              </Text>
            </View>
          </View>

          {webOrders?.status === "connected" && webOrders.items.length > 0 ? (
            <View className="gap-2">
              {webOrders.items.map((item) => (
                <Text
                  key={item.id}
                  className="text-[12.5px] text-[#334155] leading-[18px]"
                >
                  •{" "}
                  <Text className="font-semibold text-[#1E293B]">
                    {item.orderCode}
                  </Text>{" "}
                  • {item.productName} —{" "}
                  {item.amountTmt.toLocaleString("fr-FR")} TMT (
                  {item.statusLabel})
                </Text>
              ))}
              <Text className="text-[11.5px] text-[#64748B] mt-1">
                {webOrders.integrationActive
                  ? "Web-saýt integrasiýasy aktiw"
                  : "Web-saýt integrasiýasy garaşylýar"}
              </Text>
            </View>
          ) : (
            <View className="bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-[10px] p-3">
              <Text className="text-[12.5px] font-medium text-[#475569]">
                {webOrders?.message ||
                  "Daşky Web/AI serweri entek birikdirilmedi."}
              </Text>
              <Text className="text-[11px] text-[#64748B] mt-1">
                Endpoint: GET /boss/web-orders-summary
              </Text>
            </View>
          )}
        </View>

        {/* Card 2: Şu günki işgärleriň iş prosesi (Jemleme) */}
        <View className="bg-white border border-[#E2E8F0] rounded-[12px] p-4">
          <Text className="text-[14px] font-bold text-[#1E293B] mb-2.5">
            Şu günki işgärleriň iş prosesi (Jemleme)
          </Text>

          {staffDigest?.status === "connected" && staffDigest.items.length > 0 ? (
            <View className="gap-1.5">
              {staffDigest.items.map((row) => (
                <Text
                  key={row.id}
                  className="text-[12.5px] text-[#334155] leading-[18px]"
                >
                  •{" "}
                  <Text className="font-semibold text-[#1E293B]">
                    {row.label}:
                  </Text>{" "}
                  {row.detail}
                </Text>
              ))}
            </View>
          ) : (
            <View className="bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-[10px] p-3">
              <Text className="text-[12.5px] font-medium text-[#475569]">
                {staffDigest?.message ||
                  "Gündelik işgär jemlemesi daşky AI serweri birikdirilenden soň görkeziler."}
              </Text>
              <Text className="text-[11px] text-[#64748B] mt-1">
                Endpoint: GET /boss/daily-staff-digest
              </Text>
            </View>
          )}
        </View>

        {/* Quick Chips */}
        <View className="flex-row flex-wrap gap-2">
          {QUICK_CHIPS.map((chip) => (
            <Pressable
              key={chip}
              onPress={() => handleSubmitPrompt(chip)}
              disabled={queryMutation.isPending}
              className="px-3 py-1.5 rounded-full bg-white border border-[#E2E8F0] active:bg-[#FEF2F2] active:border-[#FECACA]"
            >
              <Text className="text-[12px] font-medium text-[#334155]">
                {chip}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Assistant Conversation Feed */}
        <View className="gap-2.5">
          {messages.map((msg) =>
            msg.sender === "user" ? (
              <View key={msg.id} className="items-end">
                <View className="max-w-[85%] bg-[#991B1B] rounded-[12px] rounded-br-[4px] px-3.5 py-2.5">
                  <Text className="text-[12.5px] text-white leading-[18px]">
                    {msg.text}
                  </Text>
                </View>
                <Text className="text-[10px] text-[#64748B] mt-1 pr-1">
                  {msg.time}
                </Text>
              </View>
            ) : (
              <View
                key={msg.id}
                className="bg-white border border-[#E2E8F0] rounded-[12px] p-3.5"
              >
                <View className="flex-row items-start gap-2">
                  <View className="w-6 h-6 rounded-full bg-[#FEF2F2] items-center justify-center mt-0.5">
                    <Bot size={14} color="#991B1B" />
                  </View>
                  <Text className="flex-1 text-[12.5px] text-[#334155] leading-[18px]">
                    {msg.text}
                  </Text>
                </View>
              </View>
            )
          )}
          {queryMutation.isPending ? (
            <View className="bg-white border border-[#E2E8F0] rounded-[12px] p-3">
              <Text className="text-[12px] text-[#64748B]">
                AI jogap taýýarlaýar...
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Bottom Input */}
      <View className="border-t border-[#E2E8F0] bg-white px-4 py-3 flex-row items-center gap-2">
        <TextInput
          value={promptInput}
          onChangeText={setPromptInput}
          onSubmitEditing={() => handleSubmitPrompt()}
          returnKeyType="send"
          placeholder="AI assistente sorag beriň..."
          placeholderTextColor="#94A3B8"
          className="flex-1 h-10 px-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-[#1E293B] outline-none"
        />
        <Pressable
          onPress={() => handleSubmitPrompt()}
          disabled={!promptInput.trim() || queryMutation.isPending}
          accessibilityRole="button"
          accessibilityLabel="Sorag ugratmak"
          className={`w-10 h-10 rounded-[10px] items-center justify-center ${
            promptInput.trim()
              ? "bg-[#991B1B] active:bg-[#7F1D1D]"
              : "bg-[#991B1B]/45"
          }`}
        >
          <Send size={16} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}
