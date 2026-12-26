import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { dayLabel } from "@/lib/dates";
import { salesBonus, SalesBonusTier } from "@/lib/bonus";
import {
  BossArchiveSaleRow,
  BossBonusRow,
  BossProfileResponse,
  BossSettingsResponse,
} from "@/types/boss";

function reply<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: "OK",
    headers: { "x-mock-fallback": "true" },
    config,
  };
}

function body<T>(config: InternalAxiosRequestConfig): T {
  const raw = config.data;
  return (typeof raw === "string" ? JSON.parse(raw || "{}") : raw ?? {}) as T;
}

const nowLabel = () =>
  `${dayLabel()}, ${new Date().toTimeString().slice(0, 5)}`;

let bonusRows: BossBonusRow[] = [
  {
    id: "mb-1",
    name: "Merdan K.",
    role: "Satyjy",
    kpiText: "114 200 TMT (104% plan)",
    attendance: "100%",
    taskPct: "96%",
    bonusTmt: 2284,
    salesTmt: 114200,
    planPercent: 104,
    status: "Tassyklanan",
  },
  {
    id: "mb-2",
    name: "Aýna M.",
    role: "Kassir",
    kpiText: "74 çek uruldy (100%)",
    attendance: "100%",
    taskPct: "100%",
    bonusTmt: 1500,
    status: "Tassyklanan",
  },
  {
    id: "mb-3",
    name: "Jemal S.",
    role: "Satyjy",
    kpiText: "82 500 TMT (92% plan)",
    attendance: "100%",
    taskPct: "94%",
    bonusTmt: 1238,
    salesTmt: 82500,
    planPercent: 92,
    status: "Garaşylýan",
  },
  {
    id: "mb-4",
    name: "Serdar N.",
    role: "Eltip beriji",
    kpiText: "32 sargyt (88% plan)",
    attendance: "88%",
    taskPct: "85%",
    bonusTmt: 950,
    status: "Tassyklanan",
  },
  {
    id: "mb-5",
    name: "Batyr K.",
    role: "Satyjy",
    kpiText: "42 100 TMT (76% plan)",
    attendance: "84%",
    taskPct: "80%",
    bonusTmt: 421,
    salesTmt: 42100,
    planPercent: 76,
    status: "Garaşylýan",
  },
  {
    id: "mb-6",
    name: "Döwran P.",
    role: "Eltip beriji",
    kpiText: "28 sargyt (90% plan)",
    attendance: "96%",
    taskPct: "92%",
    bonusTmt: 850,
    status: "Tassyklanan",
  },
  {
    id: "mb-7",
    name: "Myrat B.",
    role: "Skladçy",
    kpiText: "100% sklad swerka",
    attendance: "100%",
    taskPct: "90%",
    bonusTmt: 450,
    status: "Tassyklanan",
  },
];

/** Mock server's copy of the rule the Boss saved. */
let salesTiers: SalesBonusTier[] = [
  { minPlanPercent: 100, ratePercent: 2 },
  { minPlanPercent: 90, ratePercent: 1.5 },
  { minPlanPercent: 70, ratePercent: 1 },
];
export const getDemoSalesTiers = () => salesTiers;

/** Approved bonuses are fixed, the rest follow the rule. */
const withSalesBonus = (r: BossBonusRow): BossBonusRow =>
  r.salesTmt === undefined || r.status === "Tassyklanan"
    ? r
    : { ...r, bonusTmt: salesBonus(r.salesTmt, r.planPercent ?? 0, salesTiers) + (r.extraTmt ?? 0) };

const BONUS_REASONS = [
  "Ýokary satuw görkezijisi",
  "Gijikmesiz gatnaşyk",
  "Gündelik check-list 100%",
  "Müşderi razylygy >95%",
];

const ARCHIVE_ROWS: BossArchiveSaleRow[] = [
  {
    code: "#1024",
    productName: "Ugolok Diwan Loft",
    seller: "Merdan K. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 8500,
    dateTime: "17.12 • 10:20",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1025",
    productName: "Ýatylýan otag MDF Premium",
    seller: "Web-saýt",
    paymentMethod: "Karta (Onlaýn)",
    paymentGroup: "card",
    amountTmt: 15200,
    dateTime: "17.12 • 09:45",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1026",
    productName: "Aşhana stoly (6 oturgyç)",
    seller: "Jemal S. (Satyjy)",
    paymentMethod: "Karta terminal",
    paymentGroup: "card",
    amountTmt: 4200,
    dateTime: "17.12 • 09:12",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1027",
    productName: "Tumboçka MDF (2 sany)",
    seller: "Merdan K. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 1600,
    dateTime: "16.12 • 18:15",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1028",
    productName: "Şkaf-kupe 3 gapy Ak",
    seller: "Aýna M. (Kassir)",
    paymentMethod: "Karta terminal",
    paymentGroup: "card",
    amountTmt: 9800,
    dateTime: "16.12 • 16:30",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1029",
    productName: "Ýumşak diwan Çal",
    seller: "Jemal S. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 7200,
    dateTime: "16.12 • 14:10",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
];

const ARCHIVE_CATEGORIES = [
  {
    label: "Myhman otagy (Diwanlar)",
    pct: 42,
    amountTmt: 119800,
  },
  {
    label: "Ýatylýan otaglar",
    pct: 28,
    amountTmt: 79900,
  },
  {
    label: "Aşhana mebelleri",
    pct: 18,
    amountTmt: 51400,
  },
  {
    label: "Şkaflar we beýlekiler",
    pct: 12,
    amountTmt: 34300,
  },
];

const REPORT_CATEGORIES = [
  {
    category: "Myhman otagy (Diwanlar)",
    plan: "100 000 TMT",
    actual: "119 800 TMT",
    pct: "119%",
    variant: "success" as const,
  },
  {
    category: "Ýatylýan otaglar (MDF)",
    plan: "80 000 TMT",
    actual: "79 900 TMT",
    pct: "99.8%",
    variant: "success" as const,
  },
  {
    category: "Aşhana mebelleri",
    plan: "60 000 TMT",
    actual: "51 400 TMT",
    pct: "85.6%",
    variant: "warning" as const,
  },
  {
    category: "Eltip bermek & Gurnamak",
    plan: "75 sargyt",
    actual: "74 sargyt",
    pct: "98.6%",
    variant: "success" as const,
  },
];

const NON_BUY_REASONS = [
  { label: "Baha gymmat", pct: 42, count: 142 },
  { label: "Isleýän reňki ýok", pct: 28, count: 95 },
  { label: "Ölçegi gabat gelmedi", pct: 19, count: 64 },
  { label: "Beýleki sebäpler", pct: 11, count: 37 },
];

let lastSyncLabel = nowLabel();

let settings: BossSettingsResponse = {
  settings: {
    storeName: "Saýlan Mebel",
    addressPhone: "Aşgabat • +993 12 45-67-89",
    workHours: "08:30 – 19:00",
    graceLimit: "15 minut",
    aiLang: "Türkmençe / Rusça (Awtomatiki)",
    qrAttendance: true,
    gpsTracking: true,
    lateWhatsapp: true,
    autoBackup: true,
  },
  integrations: [
    { id: "logo-tiger", title: "Logo Tiger (SQL / REST Swerka)", statusLabel: "Demo", variant: "neutral" },
    { id: "whatsapp-telegram", title: "WhatsApp & Telegram Habarnamalar", statusLabel: "Birikdirilmedik", variant: "warning" },
    { id: "ai-jarvis", title: "AI Jarvis (Sesli & Dil Moduly)", statusLabel: "Demo", variant: "neutral" },
    { id: "imo-instagram", title: "IMO & Instagram Desktop Bridge", statusLabel: "Birikdirilmedik", variant: "warning" },
  ],
};

let profile: BossProfileResponse = {
  profile: {
    fullName: "Döwran Saparow",
    roleTitle: "Başlyk / Dükanyň eýesi",
    phone: "+993 61 23-45-67",
    email: "dowran.s@saylanmebel.com",
    language: "Türkmençe (TM)",
    twoFactorEnabled: true,
    notifOrders: true,
    notifLate: true,
    notifCashier: true,
    notifDigest: false,
  },
  createdLabel: "12 Sentýabr 2020",
  lastLoginLabel: "Şu gün, 11:45 (PC / Chrome)",
  devicesLabel: "Windows PC, iPhone 15 Pro",
  stats: { directivesThisMonth: 18, approvedBonusesTmt: 8400 },
  activity: [
  { time: "Şu gün 10:45", text: "Merdan K. üçin täze görkezme iberildi." },
  { time: "Düýn 19:15", text: "Aýlyk hasabat PDF ýüklenildi." },
  {
    time: "16.12.2026",
    text: "Batyr K. täze işgär hökmünde goşuldy we panel düzüldi.",
  },
  { time: "15.12.2026", text: "Logo Tiger swerka tassyklanyldy." },
],
};

/** Demo answers for the Boss screens. Used only when the mock fallback is on. */
export function resolveBossMock(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  const period = String(
    (config.params as Record<string, string> | undefined)?.period ?? ""
  );
  const route = `${method} ${path}`;

  switch (route) {
    case "GET /boss/bonuses":
      return reply(config, {
        period,
        planPercent: 92.4,
        salesTiers,
        reasons: BONUS_REASONS,
        rows: bonusRows.map(withSalesBonus),
      });

    case "PUT /boss/bonus-rule":
      salesTiers = body<{ tiers: SalesBonusTier[] }>(config).tiers;
      return reply(config, { success: true, message: "Bonus düzgüni saklandy" });

    case "POST /boss/bonuses": {
      const b = body<{ rowId: string; amountTmt: number }>(config);
      bonusRows = bonusRows.map((r) =>
        r.id === b.rowId
          ? {
              ...r,
              bonusTmt: withSalesBonus(r).bonusTmt + b.amountTmt,
              extraTmt: (r.extraTmt ?? 0) + b.amountTmt,
            }
          : r
      );
      return reply(config, { success: true, message: "Bonus goşuldy" }, 201);
    }

    case "GET /boss/sales-archive":
      return reply(config, {
        period,
        kpi: {
          monthSalesTmt: 285400,
          monthDeltaPercent: 18.4,
          itemsSold: 74,
          todaySalesTmt: 48500,
          todayOrders: 34,
          netProfitTmt: 92800,
        },
        tabCounts: {
          all: ARCHIVE_ROWS.length,
          cash: ARCHIVE_ROWS.filter((r) => r.paymentGroup === "cash").length,
          card: ARCHIVE_ROWS.filter((r) => r.paymentGroup === "card").length,
          credit: ARCHIVE_ROWS.filter((r) => r.paymentGroup === "credit").length,
        },
        rows: ARCHIVE_ROWS,
        categories: ARCHIVE_CATEGORIES,
        tiger: { inSync: true, lastSyncLabel, receiptsCount: 74 },
      });

    case "GET /boss/monthly-report":
      return reply(config, {
        period,
        kpi: {
          salesTmt: 285400,
          salesDeltaPercent: 18.4,
          netProfitTmt: 92800,
          marginPercent: 32.5,
          customers: 412,
          buyers: 74,
          expensesTmt: 46200,
        },
        weeks: [
          { label: "1-nji hepde", salesTmt: 62000, customers: 96 },
          { label: "2-nji hepde", salesTmt: 71400, customers: 104 },
          { label: "3-nji hepde", salesTmt: 84500, customers: 125 },
          { label: "4-nji hepde", salesTmt: 67500, customers: 87 },
        ],
        categories: REPORT_CATEGORIES,
        nonBuyReasons: NON_BUY_REASONS,
        tiger: { inSync: true, lastSyncLabel },
      });

    case "POST /boss/tiger-sync":
      lastSyncLabel = nowLabel();
      return reply(config, { success: true, message: "Demo swerka tamamlandy" });

    case "GET /boss/settings":
      return reply(config, settings);
    case "PATCH /boss/settings":
      settings = {
        ...settings,
        settings: { ...settings.settings, ...body<object>(config) },
      };
      return reply(config, settings);

    case "POST /boss/backup":
      return reply(config, {
        success: true,
        message: "Demo: arhiw sargydy kabul edildi",
      });

    case "GET /boss/profile":
      return reply(config, profile);
    case "PATCH /boss/profile":
      profile = {
        ...profile,
        profile: { ...profile.profile, ...body<object>(config) },
      };
      return reply(config, profile);
  }

  const bonusApprove = path.match(/^\/boss\/bonuses\/([^/]+)\/approve$/);
  if (method === "POST" && bonusApprove) {
    const id = decodeURIComponent(bonusApprove[1]);
    bonusRows = bonusRows.map((r) =>
      r.id === id ? { ...withSalesBonus(r), status: "Tassyklanan" } : r
    );
    return reply(config, { success: true, message: "Bonus tassyklandy" });
  }

  if (method === "POST" && /^\/boss\/integrations\/[^/]+\/test$/.test(path)) {
    return reply(config, {
      success: true,
      message: "Demo: hakyky baglanyşyk barlanmady",
    });
  }

  return null;
}
