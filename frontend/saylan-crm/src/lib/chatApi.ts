import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { apiClient } from "@/lib/api";
import { DEMO_USERS, useAuthStore } from "@/store/authStore";
import { ROLE_LABELS, UserRole } from "@/types/auth";

export type ChatChannelKind = "group" | "dm";

export interface ChatChannel {
  id: string;
  name: string;
  kind: ChatChannelKind;
  unreadCount: number;
  peerUserId?: string;
  peerRole?: UserRole;
  lastMessageAt?: string;
}

export interface ChatStaffMember {
  id: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  online: boolean;
  statusText: string;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  senderRoleLabel: string;
  text: string;
  time: string;
  read: boolean;
  attachmentLabel?: string;
}

export interface ChatChannelsResponse {
  channels: ChatChannel[];
  staff: ChatStaffMember[];
  onlineCount: number;
  totalUnread: number;
}

export interface ChatMessagesResponse {
  channelId: string;
  messages: ChatMessage[];
}

export interface SendChatMessagePayload {
  text: string;
  attachmentLabel?: string;
}

export interface SendChatMessageResponse {
  success: boolean;
  message: ChatMessage;
}

// ============================================================================
// REST API Functions (GET/POST /api/v1/chat/...)
// ============================================================================

export async function fetchChatChannels(): Promise<ChatChannelsResponse> {
  const response = await apiClient.get<ChatChannelsResponse>("/chat/channels");
  return response.data;
}

export async function fetchChatMessages(
  channelId: string
): Promise<ChatMessagesResponse> {
  const response = await apiClient.get<ChatMessagesResponse>(
    `/chat/channels/${encodeURIComponent(channelId)}/messages`
  );
  return response.data;
}

export async function sendChatMessage(
  channelId: string,
  payload: SendChatMessagePayload
): Promise<SendChatMessageResponse> {
  const response = await apiClient.post<SendChatMessageResponse>(
    `/chat/channels/${encodeURIComponent(channelId)}/messages`,
    payload
  );
  return response.data;
}

// ============================================================================
// WebSocket Client (/ws/chat) — ready for real-time backend when enabled
// ============================================================================

export interface ChatWsNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  kind?: string;
  target?: string;
  createdAt?: string;
}

export interface ChatWsEvent {
  type: "message" | "presence" | "unread" | "notification";
  channelId?: string;
  message?: ChatMessage;
  onlineCount?: number;
  staffId?: string;
  online?: boolean;
  unreadCount?: number;
  notification?: ChatWsNotification;
}

export function getChatWebSocketUrl(token?: string | null): string | null {
  const base = process.env.EXPO_PUBLIC_WS_URL || "";
  if (!base.trim()) return null;
  const clean = base.trim().replace(/\/+$/, "");
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  return `${clean}/ws/chat${query}`;
}

const RECONNECT_DELAYS_MS = [2_000, 5_000, 10_000, 30_000];

export function connectChatWebSocket(
  token: string | null,
  onEvent: (event: ChatWsEvent) => void,
  onReconnect?: () => void
): () => void {
  const url = getChatWebSocketUrl(token);
  if (!url || typeof WebSocket === "undefined") {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let hasConnectedOnce = false;

  const scheduleReconnect = () => {
    if (closed) return;
    const delay =
      RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)];
    attempt += 1;
    retryTimer = setTimeout(openSocket, delay);
  };

  const openSocket = () => {
    if (closed) return;
    try {
      ws = new WebSocket(url);
      ws.onopen = () => {
        if (closed) return;
        attempt = 0;
        if (hasConnectedOnce) {
          onReconnect?.();
        }
        hasConnectedOnce = true;
      };
      ws.onmessage = (evt) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(String(evt.data)) as ChatWsEvent;
          if (parsed && parsed.type) {
            onEvent(parsed);
          }
        } catch {
          // Ignore malformed frames
        }
      };
      ws.onerror = () => {
        // Gracefully fall back to REST polling without noisy errors
      };
      ws.onclose = (evt) => {
        if (closed) return;
        // 4401 means session ended / token revoked — stop reconnecting
        if (evt.code === 4401) return;
        scheduleReconnect();
      };
    } catch {
      scheduleReconnect();
    }
  };

  openSocket();

  return () => {
    closed = true;
    if (retryTimer) clearTimeout(retryTimer);
    try {
      ws?.close();
    } catch {
      // Ignore close errors
    }
  };
}

// ============================================================================
// Mock Store & Interceptor Handler (for offline / local dev continuity)
// ============================================================================

const INITIAL_STAFF: ChatStaffMember[] = [
  {
    id: DEMO_USERS.BOSS.id,
    name: "Döwran S.",
    role: "BOSS",
    roleLabel: "Başlyk",
    online: true,
    statusText: "Onlaýn • Ofis",
  },
  {
    id: DEMO_USERS.KOMMERSIYA_DIR.id,
    name: "Aman G.",
    role: "KOMMERSIYA_DIR",
    roleLabel: "Kommersiýa Dir.",
    online: true,
    statusText: "Onlaýn • Ofis",
  },
  {
    id: DEMO_USERS.SKLADCY.id,
    name: "Myrat B.",
    role: "SKLADCY",
    roleLabel: "Skladçy",
    online: true,
    statusText: "Onlaýn • Sklad",
  },
  {
    id: DEMO_USERS.ELTIP_BERIJI.id,
    name: "Serdar N.",
    role: "ELTIP_BERIJI",
    roleLabel: "Eltip beriji",
    online: true,
    statusText: "Onlaýn • Ýolda",
  },
  {
    id: DEMO_USERS.SATYJY.id,
    name: "Merdan K.",
    role: "SATYJY",
    roleLabel: "Satyjy",
    online: true,
    statusText: "Onlaýn • Salon",
  },
  {
    id: DEMO_USERS.KASSIR.id,
    name: "Aýna M.",
    role: "KASSIR",
    roleLabel: "Kassir",
    online: true,
    statusText: "Onlaýn • Kassa",
  },
  {
    id: DEMO_USERS.BUHGALTER.id,
    name: "Maral O.",
    role: "BUHGALTER",
    roleLabel: "Buhgalter",
    online: true,
    statusText: "Onlaýn • Buhgalteriýa",
  },
  {
    id: DEMO_USERS.HR.id,
    name: "Gözel M.",
    role: "HR",
    roleLabel: "Otdel Kadr",
    online: true,
    statusText: "Onlaýn • HR",
  },
  {
    id: "emp-satyjy-02",
    name: "Batyr K.",
    role: "SATYJY",
    roleLabel: "Satyjy",
    online: false,
    statusText: "15 min öň görüldi",
  },
  {
    id: "emp-satyjy-03",
    name: "Jemal S.",
    role: "SATYJY",
    roleLabel: "Satyjy",
    online: false,
    statusText: "32 min öň görüldi",
  },
];

let mockChannels: ChatChannel[] = [
  { id: "ch-general", name: "# Umumy", kind: "group", unreadCount: 0 },
  { id: "ch-sales-warehouse", name: "# Satuw & Sklad", kind: "group", unreadCount: 2 },
  { id: "ch-cashier", name: "# Kassa", kind: "group", unreadCount: 0 },
  {
    id: "dm-boss",
    name: "Döwran S. (Başlyk)",
    kind: "dm",
    unreadCount: 1,
    peerUserId: DEMO_USERS.BOSS.id,
    peerRole: "BOSS",
  },
  {
    id: "dm-warehouse",
    name: "Myrat B. (Skladçy)",
    kind: "dm",
    unreadCount: 1,
    peerUserId: DEMO_USERS.SKLADCY.id,
    peerRole: "SKLADCY",
  },
  {
    id: "dm-cashier",
    name: "Aýna M. (Kassir)",
    kind: "dm",
    unreadCount: 0,
    peerUserId: DEMO_USERS.KASSIR.id,
    peerRole: "KASSIR",
  },
  {
    id: "dm-delivery",
    name: "Serdar N. (Eltip beriji)",
    kind: "dm",
    unreadCount: 0,
    peerUserId: DEMO_USERS.ELTIP_BERIJI.id,
    peerRole: "ELTIP_BERIJI",
  },
  {
    id: "dm-seller",
    name: "Merdan K. (Satyjy)",
    kind: "dm",
    unreadCount: 0,
    peerUserId: DEMO_USERS.SATYJY.id,
    peerRole: "SATYJY",
  },
];

const mockMessagesByChannel: Record<string, ChatMessage[]> = {
  "ch-general": [
    {
      id: "msg-101",
      channelId: "ch-general",
      senderId: DEMO_USERS.SKLADCY.id,
      senderName: "Myrat B.",
      senderRole: "SKLADCY",
      senderRoleLabel: "Skladçy",
      text: "Sargyt #1024 gaplandy, Serdar ulaga ýükläp biler.",
      time: "11:40",
      read: true,
    },
    {
      id: "msg-102",
      channelId: "ch-general",
      senderId: DEMO_USERS.ELTIP_BERIJI.id,
      senderName: "Serdar N.",
      senderRole: "ELTIP_BERIJI",
      senderRoleLabel: "Eltip beriji",
      text: "Bolýar, 10 minutdan sklada barýan.",
      time: "11:42",
      read: true,
    },
    {
      id: "msg-103",
      channelId: "ch-general",
      senderId: "CURRENT_USER",
      senderName: "Men",
      senderRole: "BOSS",
      senderRoleLabel: "Başlyk",
      text: "Gowy! Müşderä jaň edildi, sagat 13:00-da garaşýar.",
      time: "11:45",
      read: true,
    },
  ],
  "ch-sales-warehouse": [
    {
      id: "msg-201",
      channelId: "ch-sales-warehouse",
      senderId: DEMO_USERS.SATYJY.id,
      senderName: "Merdan K.",
      senderRole: "SATYJY",
      senderRoleLabel: "Satyjy",
      text: "Ugolok Diwan Loft (Çal) boýunça sargyt #1028 kassa ugradyldy.",
      time: "11:15",
      read: true,
    },
    {
      id: "msg-202",
      channelId: "ch-sales-warehouse",
      senderId: DEMO_USERS.SKLADCY.id,
      senderName: "Myrat B.",
      senderRole: "SKLADCY",
      senderRoleLabel: "Skladçy",
      text: "Kabul edildi! #1028 üçin ammar galyndysy 2 sany galdy.",
      time: "11:22",
      read: false,
    },
  ],
  "ch-cashier": [
    {
      id: "msg-301",
      channelId: "ch-cashier",
      senderId: DEMO_USERS.KASSIR.id,
      senderName: "Aýna M.",
      senderRole: "KASSIR",
      senderRoleLabel: "Kassir",
      text: "#1024 we #1026 tölegleri Logo Tiger bilen 100% deňeşdirildi.",
      time: "10:55",
      read: true,
    },
  ],
  "dm-boss": [
    {
      id: "msg-401",
      channelId: "dm-boss",
      senderId: DEMO_USERS.BOSS.id,
      senderName: "Döwran S.",
      senderRole: "BOSS",
      senderRoleLabel: "Başlyk",
      text: "Sagat 14:00-a çenli gündelik hasabaty we #1024 ýagdaýyny barlaň.",
      time: "10:30",
      read: false,
    },
  ],
  "dm-warehouse": [
    {
      id: "msg-501",
      channelId: "dm-warehouse",
      senderId: DEMO_USERS.SKLADCY.id,
      senderName: "Myrat B.",
      senderRole: "SKLADCY",
      senderRoleLabel: "Skladçy",
      text: "Aşhana stoly (Ak) täze partiýasy sklada geldi.",
      time: "09:50",
      read: false,
    },
  ],
  "dm-cashier": [
    {
      id: "msg-601",
      channelId: "dm-cashier",
      senderId: DEMO_USERS.KASSIR.id,
      senderName: "Aýna M.",
      senderRole: "KASSIR",
      senderRoleLabel: "Kassir",
      text: "Nagt we terminal galyndysy taýýar.",
      time: "10:15",
      read: true,
    },
  ],
  "dm-delivery": [
    {
      id: "msg-701",
      channelId: "dm-delivery",
      senderId: DEMO_USERS.ELTIP_BERIJI.id,
      senderName: "Serdar N.",
      senderRole: "ELTIP_BERIJI",
      senderRoleLabel: "Eltip beriji",
      text: "#1026 gurnaldy, müşderi gol çekdi.",
      time: "11:05",
      read: true,
    },
  ],
  "dm-seller": [
    {
      id: "msg-801",
      channelId: "dm-seller",
      senderId: DEMO_USERS.SATYJY.id,
      senderName: "Merdan K.",
      senderRole: "SATYJY",
      senderRoleLabel: "Satyjy",
      text: "Müşderi #1029 üçin arzanladyş rugsadyny soraýar.",
      time: "11:30",
      read: true,
    },
  ],
};

function okResponse<T>(
  data: T,
  config: InternalAxiosRequestConfig
): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  };
}

function getCurrentTimeHHMM(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export async function resolveChatMockResponse(
  rawMethod: string,
  path: string,
  config: InternalAxiosRequestConfig
): Promise<AxiosResponse | null> {
  const method = rawMethod.toLowerCase();
  await new Promise((r) => setTimeout(r, 140));

  // GET /chat/channels
  if (method === "get" && path === "/chat/channels") {
    const onlineCount = INITIAL_STAFF.filter((s) => s.online).length;
    const totalUnread = mockChannels.reduce((sum, ch) => sum + ch.unreadCount, 0);
    return okResponse<ChatChannelsResponse>(
      {
        channels: mockChannels.map((c) => ({ ...c })),
        staff: INITIAL_STAFF,
        onlineCount,
        totalUnread,
      },
      config
    );
  }

  // GET /chat/channels/:id/messages
  const msgMatch = path.match(/^\/chat\/channels\/([^/]+)\/messages$/);
  if (msgMatch) {
    const channelId = decodeURIComponent(msgMatch[1]);
    const currentUser = useAuthStore.getState().user;

    if (method === "get") {
      // Clear unread for opened channel
      mockChannels = mockChannels.map((ch) =>
        ch.id === channelId ? { ...ch, unreadCount: 0 } : ch
      );

      const rawList = mockMessagesByChannel[channelId] ?? [];
      const normalized = rawList.map((m) => {
        if (m.senderId === "CURRENT_USER" && currentUser) {
          return {
            ...m,
            senderId: currentUser.id,
            senderName: currentUser.name,
            senderRole: currentUser.role,
            senderRoleLabel: ROLE_LABELS[currentUser.role],
          };
        }
        return m;
      });
      return okResponse<ChatMessagesResponse>(
        { channelId, messages: normalized },
        config
      );
    }

    if (method === "post") {
      let body: SendChatMessagePayload = { text: "" };
      if (typeof config.data === "string") {
        try {
          body = JSON.parse(config.data) as SendChatMessagePayload;
        } catch {
          body = { text: "" };
        }
      } else if (config.data && typeof config.data === "object") {
        body = config.data as SendChatMessagePayload;
      }

      const sender = currentUser ?? DEMO_USERS.BOSS;
      const newMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        channelId,
        senderId: sender.id,
        senderName: sender.name,
        senderRole: sender.role,
        senderRoleLabel: ROLE_LABELS[sender.role],
        text: (body.text || "").trim(),
        time: getCurrentTimeHHMM(),
        read: true,
        attachmentLabel: body.attachmentLabel,
      };

      if (!mockMessagesByChannel[channelId]) {
        mockMessagesByChannel[channelId] = [];
      }
      mockMessagesByChannel[channelId].push(newMessage);

      return okResponse<SendChatMessageResponse>(
        { success: true, message: newMessage },
        config
      );
    }
  }

  return null;
}
