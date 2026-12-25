/**
 * Decoupled External AI / Web-Order Server API configuration (Boss-only).
 *
 * Configure via environment variables when the external AI server is ready:
 *   VITE_EXTERNAL_AI_API_URL=""   (or EXPO_PUBLIC_EXTERNAL_AI_API_URL="")
 *   VITE_EXTERNAL_AI_API_KEY=""   (or EXPO_PUBLIC_EXTERNAL_AI_API_KEY="")
 *
 * Until EXTERNAL_AI_API_URL is configured, all service functions return a clean
 * typed `awaiting_connection` placeholder response without throwing network errors.
 */

const rawBaseUrl =
  process.env.VITE_EXTERNAL_AI_API_URL ??
  process.env.EXPO_PUBLIC_EXTERNAL_AI_API_URL ??
  "";

const rawApiKey =
  process.env.VITE_EXTERNAL_AI_API_KEY ??
  process.env.EXPO_PUBLIC_EXTERNAL_AI_API_KEY ??
  "";

export const EXTERNAL_AI_API_URL = rawBaseUrl.trim().replace(/\/+$/, "");
export const EXTERNAL_AI_API_KEY = rawApiKey.trim();

/**
 * Planned CRM backend webhook endpoint for incoming website orders.
 * Kept as a typed contract stub on the frontend (backend is managed separately).
 */
export const EXTERNAL_WEB_ORDER_WEBHOOK_PATH =
  "/api/v1/webhooks/external-web-order";

export type ExternalApiConnectionStatus =
  | "connected"
  | "awaiting_connection"
  | "error";

export interface ExternalWebOrderItem {
  id: string;
  orderCode: string;
  productName: string;
  amountTmt: number;
  statusLabel: string;
  createdAt?: string;
}

export interface ExternalWebOrdersSummaryResponse {
  status: ExternalApiConnectionStatus;
  newCount: number;
  integrationActive: boolean;
  items: ExternalWebOrderItem[];
  message?: string;
  updatedAt?: string;
}

export interface ExternalDailyStaffDigestItem {
  id: string;
  label: string;
  detail: string;
}

export interface ExternalDailyStaffDigestResponse {
  status: ExternalApiConnectionStatus;
  date: string;
  items: ExternalDailyStaffDigestItem[];
  message?: string;
}

export interface ExternalAiQueryPayload {
  prompt: string;
  contextDate?: string;
}

export interface ExternalAiQueryResponse {
  status: ExternalApiConnectionStatus;
  reply: string;
  timestamp: string;
  sources?: string[];
}

export interface ExternalWebOrderWebhookPayload {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  productName: string;
  amountTmt: number;
  notes?: string;
  receivedAt: string;
}

export function isExternalAiConfigured(): boolean {
  return EXTERNAL_AI_API_URL.length > 0;
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Accept-Language": "tk-TM",
  };
  if (EXTERNAL_AI_API_KEY) {
    headers.Authorization = `Bearer ${EXTERNAL_AI_API_KEY}`;
    headers["X-API-Key"] = EXTERNAL_AI_API_KEY;
  }
  return headers;
}

/**
 * GET ${EXTERNAL_AI_API_URL}/boss/web-orders-summary
 */
export async function fetchExternalWebOrdersSummary(): Promise<ExternalWebOrdersSummaryResponse> {
  if (!isExternalAiConfigured()) {
    return {
      status: "awaiting_connection",
      newCount: 0,
      integrationActive: false,
      items: [],
      message:
        "Daşky Web/AI serweri (VITE_EXTERNAL_AI_API_URL) entek birikdirilmedi.",
    };
  }

  try {
    const res = await fetch(`${EXTERNAL_AI_API_URL}/boss/web-orders-summary`, {
      method: "GET",
      headers: buildHeaders(),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as Partial<ExternalWebOrdersSummaryResponse>;
    return {
      status: "connected",
      newCount: data.newCount ?? data.items?.length ?? 0,
      integrationActive: data.integrationActive ?? true,
      items: Array.isArray(data.items) ? data.items : [],
      updatedAt: data.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return {
      status: "error",
      newCount: 0,
      integrationActive: false,
      items: [],
      message: "Daşky serwer bilen baglanyşyk alynmady. Birazdan täzeden barlaň.",
    };
  }
}

/**
 * GET ${EXTERNAL_AI_API_URL}/boss/daily-staff-digest
 */
export async function fetchExternalDailyStaffDigest(): Promise<ExternalDailyStaffDigestResponse> {
  const today = new Date().toISOString().slice(0, 10);

  if (!isExternalAiConfigured()) {
    return {
      status: "awaiting_connection",
      date: today,
      items: [],
      message:
        "Gündelik işgär jemlemesi daşky AI serweri birikdirilenden soň awtomatiki ýüklener.",
    };
  }

  try {
    const res = await fetch(`${EXTERNAL_AI_API_URL}/boss/daily-staff-digest`, {
      method: "GET",
      headers: buildHeaders(),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as Partial<ExternalDailyStaffDigestResponse>;
    return {
      status: "connected",
      date: data.date ?? today,
      items: Array.isArray(data.items) ? data.items : [],
    };
  } catch {
    return {
      status: "error",
      date: today,
      items: [],
      message: "Gündelik jemleme maglumatyny alyp bolmady.",
    };
  }
}

/**
 * POST ${EXTERNAL_AI_API_URL}/boss/assistant/query
 */
export async function sendExternalAiQuery(
  payload: ExternalAiQueryPayload
): Promise<ExternalAiQueryResponse> {
  const now = new Date().toLocaleTimeString("tk-TM", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const contextDate = payload.contextDate ?? new Date().toISOString().slice(0, 10);

  if (!isExternalAiConfigured()) {
    return {
      status: "awaiting_connection",
      reply:
        "Daşky AI serweri entek sazlanmady (VITE_EXTERNAL_AI_API_URL boş). Serwer salgysy girizilenden soň soraglaryňyza hakyky wagtda jogap berler.",
      timestamp: now,
    };
  }

  try {
    const res = await fetch(`${EXTERNAL_AI_API_URL}/boss/assistant/query`, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify({
        prompt: payload.prompt,
        contextDate,
      }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as Partial<ExternalAiQueryResponse>;
    return {
      status: "connected",
      reply: data.reply ?? "Jogap alyndy.",
      timestamp: data.timestamp ?? now,
      sources: data.sources,
    };
  } catch {
    return {
      status: "error",
      reply: "Daşky AI serwerine baglanyp bolmady. Baglanyşygy barlaň.",
      timestamp: now,
    };
  }
}
