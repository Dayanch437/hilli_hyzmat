import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCheck,
  MessageSquare,
  Minus,
  Paperclip,
  Send,
  X,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import {
  ChatChannel,
  ChatMessage,
  ChatStaffMember,
  connectChatWebSocket,
  fetchChatChannels,
  fetchChatMessages,
  sendChatMessage,
} from "@/lib/chatApi";
import { useAuthStore } from "@/store/authStore";
import { playNotificationBeep, useUiStore } from "@/store/uiStore";
import { apiErrorText } from "@/lib/fileActions";

type ChatTab = "groups" | "dm" | "staff";

interface TeamChatOverlayProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Horizontal offset from right edge (e.g. when Boss AI drawer is open on desktop) */
  rightOffset?: number;
  /** Vertical offset from bottom edge (e.g. above mobile nav dock) */
  bottomOffset?: number;
}

const QUICK_ORDER_TAGS = ["#1024", "#1028", "#WEB-409"];

function renderMessageWithOrderTags(text: string) {
  const parts = text.split(/(#[A-Za-z0-9-]+)/g);
  return parts.map((part, idx) => {
    if (/^#[A-Za-z0-9-]+$/.test(part)) {
      return (
        <Text key={`${part}-${idx}`} className="font-bold text-[#991B1B]">
          {part}
        </Text>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function TeamChatOverlay({
  isOpen,
  onOpen,
  onClose,
  rightOffset = 20,
  bottomOffset = 20,
}: TeamChatOverlayProps) {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const queryClient = useQueryClient();
  const { user, token } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const prependNotification = useUiStore((s) => s.prependNotification);
  const requestedChatChannelId = useUiStore((s) => s.requestedChatChannelId);
  const wsConnected = useUiStore((s) => s.wsConnected);
  const setWsConnected = useUiStore((s) => s.setWsConnected);
  const requestOpenChatChannel = useUiStore((s) => s.requestOpenChatChannel);

  const [activeTab, setActiveTab] = useState<ChatTab>("groups");
  const [selectedChannelId, setSelectedChannelId] = useState<string>("ch-general");
  const [draft, setDraft] = useState("");
  const [showTagBar, setShowTagBar] = useState(false);
  const [wsOnlineOverride, setWsOnlineOverride] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const isOpenRef = useRef(isOpen);
  const selectedChannelRef = useRef(selectedChannelId);
  isOpenRef.current = isOpen;
  selectedChannelRef.current = selectedChannelId;

  useEffect(() => {
    if (!requestedChatChannelId) return;
    setActiveTab(requestedChatChannelId.startsWith("dm-") ? "dm" : "groups");
    setSelectedChannelId(requestedChatChannelId);
    requestOpenChatChannel(null);
  }, [requestedChatChannelId, requestOpenChatChannel]);

  const channelsQuery = useQuery({
    queryKey: ["team-chat", "channels"],
    queryFn: fetchChatChannels,
    enabled: Boolean(user),
    staleTime: 15_000,
    // Live events keep this fresh; the slow timer is only a safety net
    refetchInterval: wsConnected ? 60_000 : isOpen ? 15_000 : 30_000,
  });

  const messagesQuery = useQuery({
    queryKey: ["team-chat", "messages", selectedChannelId],
    queryFn: () => fetchChatMessages(selectedChannelId),
    enabled: Boolean(user) && isOpen && activeTab !== "staff" && Boolean(selectedChannelId),
    // Loading a chat marks it as read, so opening one always asks the server
    staleTime: 0,
    refetchInterval:
      isOpen && activeTab !== "staff" && !wsConnected ? 5_000 : false,
  });

  const sendMutation = useMutation({
    mutationFn: (payload: { channelId: string; text: string }) =>
      sendChatMessage(payload.channelId, { text: payload.text }),
    onSuccess: (res, vars) => {
      queryClient.setQueryData(
        ["team-chat", "messages", vars.channelId],
        (prev: { channelId: string; messages: ChatMessage[] } | undefined) => {
          const list = prev?.messages ?? [];
          if (list.some((m) => m.id === res.message.id)) return prev;
          return {
            channelId: vars.channelId,
            messages: [...list, res.message],
          };
        }
      );
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
    },
    onError: () => {
      showToast("Habar ugradylyp bilinmedi", "error");
    },
  });

  // Real-time WebSocket subscription (/ws/chat) with auto-reconnect
  useEffect(() => {
    if (!user) return;
    const disconnect = connectChatWebSocket(
      token,
      (event) => {
        if (event.type === "presence") {
          if (typeof event.onlineCount === "number") {
            setWsOnlineOverride(event.onlineCount);
          }
          if (event.staffId && typeof event.online === "boolean") {
            queryClient.setQueryData(
              ["team-chat", "channels"],
              (prev: { channels: ChatChannel[]; staff: ChatStaffMember[]; onlineCount: number; totalUnread: number } | undefined) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  onlineCount:
                    typeof event.onlineCount === "number"
                      ? event.onlineCount
                      : prev.onlineCount,
                  staff: prev.staff.map((m) =>
                    m.id === event.staffId ? { ...m, online: event.online! } : m
                  ),
                };
              }
            );
          }
        }
        if (event.type === "notification" && event.notification) {
          prependNotification(event.notification);
          showToast(`${event.notification.title}: ${event.notification.body}`, "info");
          playNotificationBeep();
        }
        if (event.type === "message" && event.channelId && event.message) {
          queryClient.setQueryData(
            ["team-chat", "messages", event.channelId],
            (prev: { channelId: string; messages: ChatMessage[] } | undefined) => {
              if (!prev) return prev;
              if (prev.messages.some((m) => m.id === event.message?.id)) return prev;
              return {
                channelId: prev.channelId,
                messages: [...prev.messages, event.message!],
              };
            }
          );
          queryClient.invalidateQueries({ queryKey: ["team-chat", "channels"] });

          const isOwn = event.message.senderId === user.id;
          const isCurrentOpen =
            isOpenRef.current && selectedChannelRef.current === event.channelId;
          const isDm = event.channelId.startsWith("dm-");
          // Load once to mark it as read, but not while the tab is hidden
          if (
            !isOwn &&
            isCurrentOpen &&
            (Platform.OS !== "web" || document.visibilityState === "visible")
          ) {
            queryClient.invalidateQueries({
              queryKey: ["team-chat", "messages", event.channelId],
            });
          }
          // DM messages also arrive as a `notification` event — alert only once
          if (!isOwn && !isCurrentOpen && !isDm) {
            showToast(
              `${event.message.senderName}: ${event.message.text}`,
              "info"
            );
            playNotificationBeep();
          }
        }
        if (event.type === "unread") {
          queryClient.invalidateQueries({ queryKey: ["team-chat", "channels"] });
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
        }
      },
      (connected) => {
        setWsConnected(connected);
        if (!connected) {
          setWsOnlineOverride(null);
          return;
        }
        // The server does not repeat what was missed while disconnected
        queryClient.invalidateQueries({ queryKey: ["team-chat"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
    );
    return disconnect;
  }, [user, token, queryClient, prependNotification, showToast, setWsConnected]);

  // Refresh channel unread badge when opening a channel
  useEffect(() => {
    if (isOpen && activeTab !== "staff" && selectedChannelId) {
      queryClient.invalidateQueries({ queryKey: ["team-chat", "channels"] });
    }
  }, [isOpen, activeTab, selectedChannelId, queryClient]);

  const channels = channelsQuery.data?.channels ?? [];
  const staff = channelsQuery.data?.staff ?? [];
  const onlineCount = wsOnlineOverride ?? channelsQuery.data?.onlineCount ?? 8;
  const totalUnread = channelsQuery.data?.totalUnread ?? 0;

  const groupChannels = useMemo(
    () => channels.filter((c) => c.kind === "group"),
    [channels]
  );
  const dmChannels = useMemo(
    () => channels.filter((c) => c.kind === "dm" && c.peerUserId !== user?.id),
    [channels, user?.id]
  );

  const visibleChannels = activeTab === "groups" ? groupChannels : dmChannels;
  const messages = messagesQuery.data?.messages ?? [];

  const handleSelectTab = (tab: ChatTab) => {
    setActiveTab(tab);
    if (tab === "groups" && groupChannels.length > 0) {
      const stillInGroups = groupChannels.some((c) => c.id === selectedChannelId);
      if (!stillInGroups) setSelectedChannelId(groupChannels[0].id);
    } else if (tab === "dm" && dmChannels.length > 0) {
      const stillInDm = dmChannels.some((c) => c.id === selectedChannelId);
      if (!stillInDm) setSelectedChannelId(dmChannels[0].id);
    }
  };

  const handleStartDmWithStaff = (member: ChatStaffMember) => {
    const existing = channels.find(
      (c) => c.kind === "dm" && c.peerUserId === member.id
    );
    if (existing) {
      setActiveTab("dm");
      setSelectedChannelId(existing.id);
    } else {
      setActiveTab("groups");
      setSelectedChannelId("ch-general");
      setDraft(`@${member.name} `);
    }
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed || sendMutation.isPending) return;
    const targetChannel =
      activeTab === "staff" ? "ch-general" : selectedChannelId;
    if (activeTab === "staff") {
      setActiveTab("groups");
      setSelectedChannelId("ch-general");
    }
    setDraft("");
    setShowTagBar(false);
    sendMutation.mutate(
      { channelId: targetChannel, text: trimmed },
      { onError: () => setDraft(trimmed) }
    );
  };

  const cardWidth = Math.min(380, width - 24);
  const cardMaxHeight = Math.min(Math.round(height * 0.72), isDesktop ? 590 : 520);

  if (!isOpen) {
    return (
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          right: rightOffset,
          bottom: bottomOffset,
          zIndex: 50,
        }}
      >
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel="Işgärler çatyny açmak"
          style={
            Platform.OS === "web"
              ? ({
                  boxShadow: "0 10px 24px rgba(153, 27, 27, 0.30)",
                } as object)
              : undefined
          }
          className="flex-row items-center gap-2.5 bg-[#991B1B] active:bg-[#7F1D1D] px-4 min-h-[44px] lg:min-h-[36px] rounded-full shadow-xl relative"
        >
          <MessageSquare size={18} color="#FFFFFF" />
          <Text className="text-[13.5px] font-semibold text-white">
            Işgärler çaty
          </Text>
          {totalUnread > 0 ? (
            <View className="absolute -top-2 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full bg-[#EF4444] border-2 border-white items-center justify-center">
              <Text className="text-[11px] font-bold text-white">
                {totalUnread > 99 ? "99+" : totalUnread}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={{
        position: "absolute",
        right: isDesktop ? rightOffset : 12,
        bottom: bottomOffset,
        width: cardWidth,
        height: cardMaxHeight,
        zIndex: 50,
        ...(Platform.OS === "web"
          ? ({
              boxShadow: "0 20px 44px rgba(15, 23, 42, 0.18)",
            } as object)
          : {}),
      }}
      className="bg-white rounded-[12px] border border-[#E2E8F0] shadow-xl overflow-hidden flex-col"
    >
      {/* Header (#991B1B) */}
      <View className="bg-[#991B1B] px-4 py-3 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5 flex-1">
          <View className="w-8 h-8 rounded-[8px] bg-white/15 items-center justify-center">
            <MessageSquare size={17} color="#FFFFFF" />
          </View>
          <View className="flex-1">
            <Text className="text-[14.5px] font-bold text-white leading-tight">
              Işgärler Çaty
            </Text>
            <Text className="text-[11.5px] text-white/85 mt-0.5">
              Saýlan Topary • {onlineCount} onlaýn
            </Text>
          </View>
        </View>
        <View className="flex-row items-center gap-1">
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Kiçeltmek"
            className="w-8 h-8 rounded-[8px] items-center justify-center active:bg-white/15"
          >
            <Minus size={17} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Ýapmak"
            className="w-8 h-8 rounded-[8px] items-center justify-center active:bg-white/15"
          >
            <X size={17} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Tabs: Toparlar | Şahsy | Işgärler */}
      <View className="flex-row border-b border-[#E2E8F0] bg-white px-2">
        {(
          [
            {
              key: "groups" as ChatTab,
              label: `Toparlar (${groupChannels.length})`,
            },
            {
              key: "dm" as ChatTab,
              label: `Şahsy (${dmChannels.length})`,
            },
            {
              key: "staff" as ChatTab,
              label: `Işgärler (${staff.length})`,
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => handleSelectTab(tab.key)}
              className={`flex-1 py-2.5 items-center border-b-2 ${
                active ? "border-[#991B1B]" : "border-transparent"
              }`}
            >
              <Text
                numberOfLines={1}
                className={`text-[12.5px] ${
                  active
                    ? "font-bold text-[#991B1B]"
                    : "font-medium text-[#64748B]"
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Channel / DM Horizontal Selector */}
      {activeTab !== "staff" ? (
        <View className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-2">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 6 }}
          >
            {visibleChannels.map((ch: ChatChannel) => {
              const selected = ch.id === selectedChannelId;
              return (
                <Pressable
                  key={ch.id}
                  onPress={() => setSelectedChannelId(ch.id)}
                  className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-full border ${
                    selected
                      ? "bg-[#FEF2F2] border-[#FECACA]"
                      : "bg-white border-[#E2E8F0]"
                  }`}
                >
                  <Text
                    className={`text-[12px] ${
                      selected
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-[#475569]"
                    }`}
                  >
                    {ch.name}
                  </Text>
                  {ch.unreadCount > 0 ? (
                    <View className="min-w-[16px] h-4 px-1 rounded-full bg-[#991B1B] items-center justify-center">
                      <Text className="text-[10px] font-bold text-white">
                        {ch.unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Body: Staff Directory OR Message Feed */}
      {activeTab === "staff" ? (
        <ScrollView
          className="flex-1 bg-white"
          contentContainerStyle={{ padding: 12, gap: 8 }}
        >
          {staff.map((member) => {
            const isSelf = member.id === user?.id;
            return (
              <Pressable
                key={member.id}
                disabled={isSelf}
                onPress={() => handleStartDmWithStaff(member)}
                className="flex-row items-center justify-between p-2.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] active:bg-[#FEF2F2]"
              >
                <View className="flex-row items-center gap-2.5 flex-1">
                  <View className="relative">
                    <Avatar name={member.name} size="sm" accent={member.role === "BOSS"} />
                    <View
                      className={`w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-[1.5px] border-white ${
                        member.online ? "bg-[#10B981]" : "bg-[#94A3B8]"
                      }`}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-semibold text-[#1E293B]">
                      {member.name} {isSelf ? "(Siz)" : ""}
                    </Text>
                    <Text className="text-[11px] text-[#64748B]">
                      {member.statusText}
                    </Text>
                  </View>
                </View>
                <View className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0]">
                  <Text className="text-[10.5px] font-medium text-[#475569]">
                    {member.roleLabel}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView
          ref={scrollRef}
          className="flex-1 bg-white"
          contentContainerStyle={{ padding: 14, gap: 12 }}
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          {messages.length === 0 ? (
            <View className="py-10 items-center justify-center">
              <Text className="text-[13px] text-[#64748B]">
                Bu kanalda entek habar ýok. Ilkinji habary ýazyň.
              </Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isOutgoing =
                msg.senderId === user?.id || msg.senderId === "CURRENT_USER";
              if (isOutgoing) {
                return (
                  <View key={msg.id} className="items-end">
                    <View className="max-w-[82%] bg-[#FDF2F2] border border-[#FECACA]/70 rounded-[12px] rounded-br-[4px] px-3.5 py-2.5">
                      <Text className="text-[13px] text-[#1E293B] leading-[18px]">
                        {renderMessageWithOrderTags(msg.text)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-1 mt-1 pr-1">
                      <Text className="text-[10.5px] text-[#64748B]">
                        {msg.time}
                      </Text>
                      <CheckCheck
                        size={13}
                        color={msg.read ? "#10B981" : "#94A3B8"}
                      />
                    </View>
                  </View>
                );
              }

              return (
                <View key={msg.id} className="flex-row items-end gap-2">
                  <Avatar name={msg.senderName} size="sm" />
                  <View className="flex-1 max-w-[82%]">
                    <Text className="text-[11px] text-[#64748B] mb-1 ml-0.5">
                      {msg.senderName} ({msg.senderRoleLabel}) • {msg.time}
                    </Text>
                    <View className="bg-[#F1F5F9] border border-[#E2E8F0] rounded-[12px] rounded-bl-[4px] px-3.5 py-2.5">
                      <Text className="text-[13px] text-[#1E293B] leading-[18px]">
                        {renderMessageWithOrderTags(msg.text)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Quick #order Tag Picker (when Attachment icon clicked) */}
      {showTagBar && activeTab !== "staff" ? (
        <View className="px-3 py-1.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex-row items-center gap-1.5 flex-wrap">
          <Text className="text-[11px] font-medium text-[#64748B]">
            Sargyt belle:
          </Text>
          {QUICK_ORDER_TAGS.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => {
                setDraft((prev) =>
                  prev.trim().length > 0 ? `${prev.trim()} ${tag} ` : `${tag} `
                );
                setShowTagBar(false);
              }}
              className="px-2 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA]"
            >
              <Text className="text-[11px] font-semibold text-[#991B1B]">
                {tag}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Composer */}
      {activeTab !== "staff" ? (
        <View className="border-t border-[#E2E8F0] bg-white px-3 py-2.5 flex-row items-center gap-2">
          <Pressable
            onPress={() => setShowTagBar((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Sargyt ýa-da faýl goşmak"
            className={`w-9 h-9 rounded-[10px] items-center justify-center ${
              showTagBar ? "bg-[#FEF2F2]" : "active:bg-slate-100"
            }`}
          >
            <Paperclip
              size={18}
              color={showTagBar ? "#991B1B" : "#64748B"}
            />
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            placeholder="Habar ýazyň ýa-da #sargyt belläň..."
            placeholderTextColor="#94A3B8"
            className="flex-1 h-10 px-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-[#1E293B] outline-none"
          />
          <Pressable
            onPress={handleSend}
            disabled={!draft.trim() || sendMutation.isPending}
            accessibilityRole="button"
            accessibilityLabel="Habar ugratmak"
            className={`w-10 h-10 rounded-[10px] items-center justify-center ${
              draft.trim()
                ? "bg-[#991B1B] active:bg-[#7F1D1D]"
                : "bg-[#991B1B]/45"
            }`}
          >
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
