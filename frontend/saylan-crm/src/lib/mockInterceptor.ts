import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { ENABLE_MOCK_FALLBACK } from "@/config/env";
import { resolveHrMockResponse } from "@/lib/hrMockHandlers";
import { resolveWarehouseMockResponse } from "@/lib/warehouseMockHandlers";
import { resolveCommercialMockResponse } from "@/lib/commercialMockHandlers";
import { resolveLogisticsMockResponse } from "@/lib/logisticsMockHandlers";
import { resolveProcurementMockResponse } from "@/lib/procurementMockHandlers";
import { resolveChatMockResponse } from "@/lib/chatApi";
import { resolveBossManagementMock, withDemoAccess } from "@/lib/bossManagementApi";
import { getDemoSalesTiers, resolveBossMock } from "@/lib/bossMockHandlers";
import { resolveBossValuationMock } from "@/lib/logisticsMockHandlers";
import { resolvePurchaseApprovalMock } from "@/lib/procurementMockHandlers";
import { dayLabel } from "@/lib/dates";
import { useEmployeeQuickStore } from "@/store/useEmployeeQuickStore";
import { isDemoRoleEnabled } from "@/store/useRbacStore";
import {
  MOCK_ACCOUNTING_ENTRIES,
  MOCK_ATTENDANCE,
  MOCK_BONUSES,
  MOCK_CASHIER_CHECKLIST,
  MOCK_CONFIRMED_TRANSACTIONS,
  MOCK_DELIVERY_CHECKLIST,
  MOCK_DELIVERY_ORDERS,
  MOCK_DIRECTIVES,
  MOCK_EMPLOYEES,
  MOCK_INVENTORY,
  MOCK_PENDING_PAYMENTS,
  MOCK_SELLER_CHECKLIST,
  MOCK_VEHICLES,
  MOCK_WEEKLY_SALES,
} from "@/data/mockData";
import { DEMO_USERS, useAuthStore } from "@/store/authStore";
import { AuthUser, LoginResponse, UserRole } from "@/types/auth";
import {
  AcceptCashierPaymentResponse,
  AccountantAccountItem,
  AccountantAccountsResponse,
  AccountantBalanceResponse,
  AccountantDashboardResponse,
  AccountantExpenseItem,
  AccountantExpensesResponse,
  AccountantPayrollEmployee,
  AccountantPayrollResponse,
  AccountantProfileResponse,
  AccountantReportItem,
  AccountantReportsTaxResponse,
  AccountantSaleRevenueItem,
  AccountantSalesRevenueResponse,
  AccountantSettingsResponse,
  AccountantTigerSyncResponse,
  AccountantTransaction,
  BossDashboardResponse,
  CashierBonusesResponse,
  CashierChecklistResponse,
  CashierChecklistTask,
  CashierDashboardResponse,
  CashierPendingPaymentItem,
  CashierPendingPaymentsResponse,
  CashierPrinterTestResponse,
  CashierProfileResponse,
  CashierSettingsResponse,
  CashierTigerSyncDetailResponse,
  CashierTigerSyncExportResponse,
  CashierTigerSyncRecord,
  CashierTigerSyncResponse,
  CashierXReportResponse,
  CashierZReportArchiveItem,
  CashierZReportResponse,
  CaptureDeliverySignaturePayload,
  CaptureDeliverySignatureResponse,
  ChangePasswordPayload,
  ChecklistItem,
  CloseCashierZReportResponse,
  CompleteCashierChecklistPayload,
  CompleteChecklistTaskPayload,
  CompleteDeliveryOrderPayload,
  CompleteDeliveryOrderResponse,
  ConfirmCashierPaymentPayload,
  ConfirmDeliveryToolsResponse,
  CreateDirectivePayload,
  CreateDirectiveResponse,
  CreateManualCashierPaymentPayload,
  CreateSellerQuickLeadPayload,
  CreateSellerQuickLeadResponse,
  CreateSellerSalePayload,
  CreateSellerSaleResponse,
  DeliveryBonusesResponse,
  DeliveryDashboardResponse,
  DeliveryOrder,
  DeliveryOrderStepPayload,
  DeliveryOrderStepResponse,
  DeliveryPhotoOrderItem,
  DeliveryPhotosResponse,
  DeliveryProfileResponse,
  DeliveryRouteResponse,
  DeliveryRouteStop,
  DeliverySettingsResponse,
  DeliveryVehicleToolsResponse,
  Directive,
  ExportBonusPdfResponse,
  ExportDeliveryBonusPdfResponse,
  OptimizeDeliveryRouteResponse,
  RejectCashierPaymentPayload,
  RejectCashierPaymentResponse,
  ReportVehicleIssuePayload,
  ReportVehicleIssueResponse,
  SaleOrder,
  SellerBonusesResponse,
  SellerBonusItem,
  SellerChecklistResponse,
  SellerChecklistSubTask,
  SellerChecklistTask,
  SellerDashboardResponse,
  SellerDirectiveItem,
  SellerDirectivesResponse,
  SellerProfileResponse,
  SellerSaleItem,
  SellerSalesResponse,
  SubmitDirectiveReportPayload,
  ToggleDeliveryChecklistResponse,
  UpdateCashierProfilePayload,
  UpdateCashierSettingsPayload,
  UpdateDeliveryProfilePayload,
  UpdateDeliverySettingsPayload,
  UpdateSellerProfilePayload,
  UpdateSellerTaskPayload,
  UploadDeliveryPhotoPayload,
  UploadDeliveryPhotoResponse,
} from "@/types/crm";

export const MOCK_LATENCY_MS = 400;

const DEMO_PASSWORDS = new Set(["saylan2026", "1234", "admin123"]);

// Stateful in-memory copies so mock mutations persist across views in offline mode
let mockDirectives: Directive[] = [...MOCK_DIRECTIVES];
let mockInventory = MOCK_INVENTORY.map((item) => ({ ...item }));
let mockPendingPayments: SaleOrder[] = [...MOCK_PENDING_PAYMENTS];
let mockCashierTransactions: SaleOrder[] = [...MOCK_CONFIRMED_TRANSACTIONS];
let mockDeliveryOrders: DeliveryOrder[] = MOCK_DELIVERY_ORDERS.map((item) => ({
  ...item,
}));
let mockDeliveryOrdersList: DeliveryOrder[] = [
  {
    id: "del-1024",
    code: "#1024",
    productName: "Ugolok Diwan Loft",
    colorVariant: "Çal reňk",
    productDetails: "Ugolok Diwan Loft (Çal reňkli, 3 bölek, gurnama gerek)",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    address: "30-njy mkr, jaý 12, kw. 44",
    floorInfo: "2-nji gat, lift bar",
    status: "Ýolda",
    timeWindow: "09:30 - 11:30",
    loadedAt: "09:15",
    departedAt: "09:42",
    hasPhotoProof: false,
    photoCount: 0,
    signatureCaptured: false,
    distanceKm: 8,
  },
  {
    id: "del-1025",
    code: "#1025",
    productName: "Ýatylýan mebel MDF Premium",
    colorVariant: "Ak / Hoz",
    productDetails: "Ýatylýan mebel MDF Premium (4 bölek, gurnama tamam)",
    customerName: "Jeren S.",
    customerPhone: "+993 63 98-76-54",
    address: "Parahat 4, jaý 8, kw. 15",
    floorInfo: "4-nji gat, lift bar",
    status: "Gurnaldy",
    loadedAt: "08:30",
    departedAt: "08:45",
    installedAt: "09:20",
    photoUploadedAt: "09:24",
    signatureCaptured: true,
    signatureAt: "09:26",
    hasPhotoProof: true,
    photoCount: 2,
    distanceKm: 7,
  },
  {
    id: "del-1026",
    code: "#1026",
    productName: "Aşhana stoly (6 oturgyç)",
    colorVariant: "Tebigy agaç",
    productDetails: "Aşhana stoly we 6 sany oturgyç (Tebigy agaç)",
    customerName: "Kakajan N.",
    customerPhone: "+993 61 45-67-89",
    address: "Berkarar ýany, jaý 24",
    floorInfo: "1-nji gat",
    status: "Gurnaldy",
    loadedAt: "08:50",
    departedAt: "09:00",
    installedAt: "09:35",
    photoUploadedAt: "09:38",
    signatureCaptured: true,
    signatureAt: "09:40",
    hasPhotoProof: true,
    photoCount: 3,
    distanceKm: 6,
  },
  {
    id: "del-1023",
    code: "#1023",
    productName: "Krowat MDF Premium",
    colorVariant: "Hoz",
    productDetails: "Krowat MDF Premium (210x180, ortopedik esas)",
    customerName: "Merdan T.",
    customerPhone: "+993 64 23-45-67",
    address: "Köşi, jaý 40",
    floorInfo: "Howly jaý",
    status: "Gurnaldy",
    loadedAt: "08:15",
    departedAt: "08:25",
    installedAt: "09:05",
    photoUploadedAt: "09:08",
    signatureCaptured: true,
    signatureAt: "09:10",
    hasPhotoProof: true,
    photoCount: 2,
    distanceKm: 5,
  },
  {
    id: "del-1027",
    code: "#1027",
    productName: "Tumboçka MDF (2 sany)",
    colorVariant: "Ak matowy",
    productDetails: "Tumboçka MDF 2 sany (Ammardan ýüklenmeli)",
    customerName: "Aýlar K.",
    customerPhone: "+993 62 11-22-33",
    address: "Gurtly, jaý 15, kw. 3",
    floorInfo: "2-nji gat",
    status: "Ammarda",
    hasPhotoProof: false,
    photoCount: 0,
    signatureCaptured: false,
    distanceKm: 6,
  },
];
let mockDeliveryChecklist: ChecklistItem[] = MOCK_DELIVERY_CHECKLIST.map(
  (item) => ({ ...item })
);
let mockDeliveryRouteOptimizedToggle = false;
let mockDeliveryRouteStops: DeliveryRouteStop[] = [
  {
    id: "stop-1",
    orderIndex: 1,
    title: "1. Ammar (Başlangyç)",
    warehouseNote: "Saýlan Mebel Sklady • Gurtly • 09:15-de mebel ýüklenildi",
    address: "Saýlan Mebel Sklady • Gurtly",
    status: "completed",
    statusBadge: "Tamamlandy",
    mapX: 19,
    mapY: 73,
    mapPinLabel: "1. Ammar (Sklad)",
    lat: 37.9592,
    lng: 58.3168,
  },
  {
    id: "stop-2",
    orderIndex: 2,
    title: "2. Sargyt #1024 — Ugolok Diwan Loft",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    address: "30-njy mkr, jaý 12, kw. 44 (2-nji gat, lift bar)",
    distanceLabel: "8.4 km (Ammardan)",
    etaLabel: "~14 min galdy",
    status: "active",
    statusBadge: "Häzirki ugur / Ýolda",
    mapX: 54,
    mapY: 32,
    mapPinLabel: "2. Sargyt #1024 (Häzirki)",
    lat: 37.9395,
    lng: 58.3842,
  },
  {
    id: "stop-3",
    orderIndex: 3,
    title: "3. Sargyt #1025 — Ýatylýan mebel MDF",
    customerName: "Jeren S.",
    customerPhone: "+993 63 98-76-54",
    address: "Parahat 4, jaý 8, kw. 15",
    distanceLabel: "+12.2 km",
    etaLabel: "~20 min",
    status: "pending",
    statusBadge: "Garaşylýar",
    mapX: 75,
    mapY: 16,
    mapPinLabel: "3. Sargyt #1025",
    lat: 37.9125,
    lng: 58.4148,
  },
  {
    id: "stop-4",
    orderIndex: 4,
    title: "4. Sargyt #1026 — Aşhana stoly (6 oturgyç)",
    customerName: "Kakajan N.",
    customerPhone: "+993 61 45-67-89",
    address: "Berkarar ýany, jaý 24",
    distanceLabel: "+6.8 km",
    etaLabel: "~12 min",
    status: "pending",
    statusBadge: "Garaşylýar",
    mapX: 84,
    mapY: 40,
    mapPinLabel: "4. Sargyt #1026",
    lat: 37.9242,
    lng: 58.3991,
  },
  {
    id: "stop-5",
    orderIndex: 5,
    title: "5. Sargyt #1027 — Tumboçka MDF (2 sany)",
    customerName: "Aýlar K.",
    customerPhone: "+993 62 11-22-33",
    address: "Gurtly, jaý 15, kw. 3",
    distanceLabel: "+9.5 km",
    etaLabel: "~15 min",
    status: "pending",
    statusBadge: "Garaşylýar",
    mapX: 73,
    mapY: 79,
    mapPinLabel: "5. Sargyt #1027",
    lat: 37.9621,
    lng: 58.3284,
  },
];

function buildDeliveryRoutePayload(): DeliveryRouteResponse {
  return {
    kpi: {
      totalDistanceLabel: mockDeliveryRouteOptimizedToggle
        ? "29.8 km"
        : "32.4 km",
      totalStopsSummary: `${mockDeliveryRouteStops.length} duralga • Aşgabat şäheri`,
      currentStatusLabel: "Ýolda (2-nji duralga)",
      currentStatusSub: "Müşderä tarap barýar",
      etaLabel: mockDeliveryRouteOptimizedToggle ? "~12 min" : "~14 min",
      etaSub: "Müşderä barmana galan wagt",
      vehicleLabel: "Toyota HiAce (10-AG-345)",
      vehicleSub: "Ýangyç: 82% • Gurallar: Doly",
    },
    optimized: true,
    etaOverlay: {
      title: "Gurban B. • 30-njy mkr",
      distanceEta: mockDeliveryRouteOptimizedToggle
        ? "1.9 km galdy • ~5 min"
        : "2.1 km galdy • ~6 min",
      traffic: "Ýol ýagdaýy: Ýeňil / Açyk",
    },
    stops: mockDeliveryRouteStops.map((s) => ({ ...s })),
  };
}

let mockDeliveryPhotoOrders: DeliveryPhotoOrderItem[] = [
  {
    id: "del-1025",
    code: "#1025",
    productName: "Ýatylýan mebel MDF Premium",
    customerName: "Jeren S.",
    customerPhone: "+993 63 98-76-54",
    address: "Parahat 4, jaý 8, kw. 15",
    status: "approved",
    statusBadge: "✓ Tassyklanan",
    approvedAt: "11:42",
    metaSummary: "11:42 ýüklenildi • 2 foto + 1 gol",
    reportSentToBoss: true,
    assets: [
      {
        id: "ph-1025-1",
        label: "Gurnalan mebel (Krowat) • Foto 1",
        timestamp: "11:41",
        kind: "photo",
        previewTheme: "bedroom",
      },
      {
        id: "ph-1025-2",
        label: "Şkaf we otag (Umumy görnüş) • Foto 2",
        timestamp: "11:41",
        kind: "photo",
        previewTheme: "wardrobe",
      },
      {
        id: "ph-1025-3",
        label: "Kabul ediş goly & Sanly gol",
        timestamp: "11:42",
        kind: "signature",
        previewTheme: "signature",
        signerName: "Jeren S.",
      },
    ],
  },
  {
    id: "del-1026",
    code: "#1026",
    productName: "Aşhana stoly + 6 oturgyç",
    customerName: "Kakajan N.",
    customerPhone: "+993 61 45-67-89",
    address: "Berkarar ýany, jaý 24",
    status: "approved",
    statusBadge: "✓ Tassyklanan",
    approvedAt: "13:50",
    metaSummary: "13:50 ýüklenildi • 2 foto + 1 gol",
    reportSentToBoss: true,
    assets: [
      {
        id: "ph-1026-1",
        label: "Aşhana stoly (Öň görnüş) • Foto 1",
        timestamp: "13:48",
        kind: "photo",
        previewTheme: "dining",
      },
      {
        id: "ph-1026-2",
        label: "6 oturgyç we otag • Foto 2",
        timestamp: "13:49",
        kind: "photo",
        previewTheme: "dining",
      },
      {
        id: "ph-1026-3",
        label: "Kabul ediş goly & Sanly gol",
        timestamp: "13:50",
        kind: "signature",
        previewTheme: "signature",
        signerName: "Kakajan N.",
      },
    ],
  },
  {
    id: "del-1023",
    code: "#1023",
    productName: "Krowat MDF Premium",
    customerName: "Merdan T.",
    customerPhone: "+993 64 23-45-67",
    address: "Köşi, jaý 40",
    status: "approved",
    statusBadge: "✓ Tassyklanan",
    approvedAt: "09:12",
    metaSummary: "09:12 ýüklenildi • 2 foto + 1 gol",
    reportSentToBoss: true,
    assets: [
      {
        id: "ph-1023-1",
        label: "Krowat MDF (Gurnalan) • Foto 1",
        timestamp: "09:10",
        kind: "photo",
        previewTheme: "bedroom",
      },
      {
        id: "ph-1023-2",
        label: "Ýatylýan otag umumy • Foto 2",
        timestamp: "09:11",
        kind: "photo",
        previewTheme: "wardrobe",
      },
      {
        id: "ph-1023-3",
        label: "Kabul ediş goly & Sanly gol",
        timestamp: "09:12",
        kind: "signature",
        previewTheme: "signature",
        signerName: "Merdan T.",
      },
    ],
  },
  {
    id: "del-1024",
    code: "#1024",
    productName: "Ugolok Diwan Loft (Çal)",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    address: "30-njy mkr, jaý 12",
    status: "awaiting_photo",
    statusBadge: "⚠ Foto garaşylýar",
    metaSummary: "Häzirki sargyt • Garaşýar",
    reportSentToBoss: false,
    assets: [],
  },
  {
    id: "del-1027",
    code: "#1027",
    productName: "Tumboçka MDF (2 sany)",
    customerName: "Aýlar K.",
    customerPhone: "+993 62 11-22-33",
    address: "Gurtly, jaý 15",
    status: "pending",
    statusBadge: "Garaşylýar",
    metaSummary: "Eltilmedik • Garaşylýar",
    reportSentToBoss: false,
    assets: [],
  },
];

function buildDeliveryPhotosPayload(): DeliveryPhotosResponse {
  const total = mockDeliveryPhotoOrders.length;
  const approved = mockDeliveryPhotoOrders.filter(
    (o) => o.status === "approved"
  ).length;
  const pending = total - approved;
  const signatures = mockDeliveryPhotoOrders.filter((o) =>
    o.assets.some((a) => a.kind === "signature")
  ).length;

  return {
    kpi: {
      todayRatioLabel: `${approved} / ${total} sargyt`,
      todaySub: `${approved} tamam • ${pending} garaşylýar`,
      approvedCountLabel: `${approved} subutnama`,
      approvedSub: "Awtomatiki arhiwe geçirildi",
      pendingCountLabel: `${pending} sargyt`,
      pendingSub: "Gurnaldygyndan ýüklenmeli",
      signaturesCountLabel: `${signatures} gol`,
      signaturesSub: "Müşderileriň sanly gollary",
    },
    orders: mockDeliveryPhotoOrders.map((o) => ({
      ...o,
      assets: o.assets.map((a) => ({ ...a })),
    })),
  };
}

let mockDeliveryToolsConfirmedAt = "08:45";

let mockDeliverySettings: DeliverySettingsResponse = {
  navigation: {
    defaultNavApp: "Google Maps",
    routeMode: "Iň gysga aralyk (Awto.)",
    voiceGuidance: true,
    autoSmsOnDepart: true,
    delayAlertToBoss: true,
    liveGpsTracking: true,
  },
  photos: {
    imageQuality: "Ýokary (HD • 2-5 MB)",
    autoWatermarkGps: true,
    autoSendReportToBoss: true,
    requireCustomerSignature: true,
    offlineQueueUpload: true,
  },
  notifications: {
    soundOnNewOrder: true,
    pushOnAddressChange: true,
    telegramOnBonus: true,
    vehicleMaintenanceAlert: true,
  },
  security: {
    twoFactorEnabled: true,
    activeSession: "iPhone 15 Pro • Aşgabat (Häzirki)",
    lastLogin: "17 Dekabr 2026, 08:45",
  },
};

let mockDeliveryProfile: DeliveryProfileResponse = {
  fullName: "Serdar Nurmyradow",
  employeeCode: "EMP-DEL-04",
  roleBadge: "Eltip beriji / Ussa",
  position: "Uly eltip beriji we mebel gurnaýjy ussa",
  phone: "+993 65 44-66-88",
  telegram: "@serdar_saylan",
  email: "serdar.n@saylanmebel.tm",
  driverLicense: "B, C • TM-2019-88412",
  assignedVehicle: "Toyota HiAce (10-AG-345)",
  schedule: "08:45 - 19:00 (Duş - Şen)",
  startDate: "12.03.2023",
  satisfactionPct: 100,
  monthlyBonusTmt: 1850,
  monthlyInstallations: 48,
  language: "Türkmençe (TM)",
  lastLogin: "17 Dekabr 2026, 08:45 • Aşgabat",
  notifications: {
    whatsappCustomerUpdates: true,
    telegramRouteAlerts: true,
    soundOnNewOrder: true,
  },
};

function buildDeliveryVehicleToolsPayload(): DeliveryVehicleToolsResponse {
  return {
    kpi: {
      vehicleName: "Toyota HiAce",
      vehicleSub: "Belgi: 10-AG-345 • Ak reňkli",
      fuelLevel: "82% (Ýeterlik)",
      fuelSub: "Sarp edilen: ~4.5L • 65L bäk",
      todayDistance: "32.4 km",
      odometerSub: "Spidometr: 142 850 km",
      toolsStatus: "Doly (12 / 12)",
      toolsSub: "Ähli gurallar bar we işjeň",
    },
    vehicleTitle: "Ulagyň tehniki ýagdaýy (10-AG-345)",
    vehiclePlate: "10-AG-345",
    vehicleModelLabel: "Toyota HiAce Van (2018)",
    specs: [
      { label: "Model", value: "Toyota HiAce Van, 2018" },
      { label: "Döwlet belgisi", value: "10-AG-345" },
      { label: "Spidometr", value: "142 850 km" },
      { label: "Motor ýagy", value: "Kadaly • Çalyşmaly: 145 000 km" },
      { label: "Tekerler & Tormozlar", value: "Kadaly • 08:40-da barlanyldy" },
      { label: "Teh-gözegçilik", value: "Geçen • Srok: 24.08.2027" },
    ],
    checklist: [
      {
        id: "vc-1",
        title: "Şinleriň we tormozlaryň barlagy (08:40)",
        completed: true,
        completedAt: "08:40",
      },
      {
        id: "vc-2",
        title: "Ýangyç, ýag we suw derejeleri (08:42)",
        completed: true,
        completedAt: "08:42",
      },
      {
        id: "vc-3",
        title: "Ulagyň daşky we içki arassalygy (08:45)",
        completed: true,
        completedAt: "08:45",
      },
      {
        id: "vc-4",
        title: "Eltip berme dokumentleri & Nakladnoýlar (08:48)",
        completed: true,
        completedAt: "08:48",
      },
    ],
    toolBagTitle: "Gurnama gurallarynyň sanawy (Ussa sumkasy #4)",
    toolKitSub: "Ussa gural toplumy (12 element)",
    confirmedBadge: `✓ Doly barlandy • ${mockDeliveryToolsConfirmedAt}`,
    confirmedNote: `Ussa Serdar N. tarapyndan ${mockDeliveryToolsConfirmedAt}-de barlanyldy. Ähli gurallar jemlenen we gurnamaga taýýar.`,
    tools: [
      {
        id: "tl-1",
        name: "Şurupowýort (DeWalt 18V) + 2 batareýa",
        qty: "1 sany",
        status: "Bar",
        note: "Işjeň",
      },
      {
        id: "tl-2",
        name: "Perforator / Drel (Bosch)",
        qty: "1 sany",
        status: "Bar",
        note: "Işjeň",
      },
      {
        id: "tl-3",
        name: "Nabor açarlar we golowkalar",
        qty: "1 toplum",
        status: "Bar",
        note: "Doly",
      },
      {
        id: "tl-4",
        name: "Nurbatlar, şuruplar we dýubeller",
        qty: "1 guty",
        status: "Bar",
        note: "Doly",
      },
      {
        id: "tl-5",
        name: "Ruletka (5m) we urowen / lazer",
        qty: "2 sany",
        status: "Bar",
        note: "Işjeň",
      },
      {
        id: "tl-6",
        name: "Çekiç we rezin çekiç (Kiýanka)",
        qty: "2 sany",
        status: "Bar",
        note: "Işjeň",
      },
      {
        id: "tl-7",
        name: "Gurnama furnitura & zapçastlar",
        qty: "1 toplum",
        status: "Bar",
        note: "Doly",
      },
      {
        id: "tl-8",
        name: "Eltip beriş plýonkasy & örtükler",
        qty: "5 sany",
        status: "Bar",
        note: "Doly",
      },
    ],
  };
}
let mockCashierCashTmt = 22500;
let mockCashierCardTmt = 11800;
let mockCashierPendingTotalTmt = 18500;
let mockCashierReceiptsCount = 14;
let mockCashierLastSyncTime = "10:45";
let mockCashierTigerLastRunTime = "18:30";
let mockCashierZReportClosed = false;
let mockCashierSettings: CashierSettingsResponse = {
  registerPoint: "Esasy Kassa #1 (Aşgabat Baş Salon)",
  receiptPrinter: "Epson TM-T20III — Baglanan (Aktiw)",
  posTerminal: "Senagat Bank POS — Online",
  language: "Türkmençe (TM)",
  autoPrintReceipt: true,
  autoTigerSync: true,
  soundAlertOnPending: true,
  whatsappZReportToBoss: true,
  twoFactorEnabled: true,
  theme: "light",
  hotkeysEnabled: true,
  activeSessions: ["Kassa PC #1 (Häzir aktiw)", "iPhone 14 (Aşgabat)"],
};
let mockCashierProfile: CashierProfileResponse = {
  fullName: "Aýna Meredowa",
  employeeCode: "#SYL-014",
  roleBadge: "Kassir • Esasy dükan",
  position: "Kassir • Esasy kassa",
  phone: "+993 64 55-22-11",
  telegram: "@ayna_saylan",
  email: "ayna.m@saylanmebel.tm",
  schedule: "09:00 – 19:00 • Duş – Şen",
  startDate: "14 Mart 2024",
  monthlyKpiPct: 100,
  monthlyBonusTmt: 950,
  language: "Türkmençe (TM)",
  lastLogin: "Şu gün 08:50 • Dükan Wi-Fi",
  avatarUri: null,
  notifications: {
    whatsappDirectives: true,
    telegramUrgent: true,
    soundOnNewOrder: true,
  },
};
let mockCashierChecklistTasks: CashierChecklistTask[] = [
  {
    id: "cchk-1",
    title: "Kassa açyş barlagy (Kassany açmak, seýfi we galyndyny barlamak)",
    shortTitle: "Kassa açyş barlagy",
    subtitle: "Sagat 08:55 • Galyndy: 2 000 TMT tassyklanyldy",
    phase: "morning",
    status: "Tamamlandy",
    deadlineLabel: "Sagat 09:00-a çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "Kassa başlangyç galyndysyny (2 000 TMT) we seýf açarlaryny tassyklamak",
    subSteps: [
      { id: "cs1-1", label: "Başlangyç nagt galyndyny sanamak (2 000 TMT)", completed: true },
      { id: "cs1-2", label: "Seýf we kassa gutusyny barlamak", completed: true },
    ],
  },
  {
    id: "cchk-2",
    title: "Terminal we printer barlagy (POS terminal we çek printeri)",
    shortTitle: "Terminal we printer barlagy",
    subtitle: "Sagat 09:05 • Çek kagyzy barlanyldy, terminal işjeň",
    phase: "morning",
    status: "Tamamlandy",
    deadlineLabel: "Sagat 09:15-e çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "POS terminal internet baglanyşygyny we çek printer kagyzyny barlamak",
    subSteps: [
      { id: "cs2-1", label: "POS terminal test birikmesini barlamak", completed: true },
      { id: "cs2-2", label: "Çek printerinde kagyz rulonyny barlamak", completed: true },
    ],
  },
  {
    id: "cchk-3",
    title: "Gündelik tölegleri deňeşdirmek (Logo Tiger swerka)",
    shortTitle: "Gündelik tölegleri deňeşdirmek",
    subtitle: "Sagat 14:00 • 1-nji swerka tamam: 0 tapawut",
    phase: "midday",
    status: "Tamamlandy",
    deadlineLabel: "Sagat 14:30-a çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "CRM çekleri bilen Logo Tiger ERP hasaplarynyň 1-nji swerkasyny geçirmek",
    subSteps: [
      { id: "cs3-1", label: "CRM we Logo Tiger çek sanlaryny deňeşdirmek", completed: true },
      { id: "cs3-2", label: "Tapawut ýokdugyny tassyklamak", completed: true },
    ],
  },
  {
    id: "cchk-4",
    title: "Kassadaky nagt puly we çekleri barlamak (Aralyk barlag)",
    shortTitle: "Kassadaky nagt puly we çekleri barlamak",
    subtitle: "Sagat 16:30 • 2-nji barlag tamam: Gabat gelýär",
    phase: "midday",
    status: "Tamamlandy",
    deadlineLabel: "Sagat 17:00-a çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "Öýlänki nagt we karta çeklerini kassa galyndysy bilen deňeşdirmek",
    subSteps: [
      { id: "cs4-1", label: "Kassadaky nagt pullary aralyk hasaplamak", completed: true },
      { id: "cs4-2", label: "POS slip çeklerini jemlemek", completed: true },
    ],
  },
  {
    id: "cchk-5",
    title: "Gün ahyry nagt hasaplama we seýfe geçirmek",
    shortTitle: "Gün ahyry nagt hasaplama",
    subtitle: "Garaşylýar • Kassa jemi hasaplanmaly",
    phase: "closing",
    status: "Işlenilýär",
    deadlineLabel: "Sagat 19:00-a çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "Kassadaky nagt puly (22 500 TMT) hasaplamak we seýfe geçirmek",
    subSteps: [
      { id: "cs5-1", label: "Nagt pullary we çekleri bölekleýin hasapla", completed: false },
      { id: "cs5-2", label: "Kassadaky jemi nagt puly tassykla (22 500 TMT)", completed: false },
      { id: "cs5-3", label: "POS terminaldan günüň jemi hasabatyny çap et", completed: false },
      { id: "cs5-4", label: "Nagt puly seýfe geçirmek we seýfi gulplamak", completed: false },
    ],
  },
  {
    id: "cchk-6",
    title: "Z-Atçot ýapmak we kassa hasabatyny tassyklama",
    shortTitle: "Z-Atçot ýapmak we tassyklama",
    subtitle: "Garaşylýar • Agşam sagat 19:00-dan soň",
    phase: "closing",
    status: "Garaşylýar",
    deadlineLabel: "Sagat 19:30-a çenli",
    roleLabel: "Kassir (Aýna M.)",
    goal: "Gündelik Z-Atçody ýapyp arhiwe we Logo Tiger-a geçirmek",
    subSteps: [
      { id: "cs6-1", label: "Soňky Logo Tiger swerkasyny geçirmek", completed: false },
      { id: "cs6-2", label: "Z-Atçot ýapmak we arhiwe geçirmek", completed: false },
    ],
  },
];
let mockCashierZReportArchive: CashierZReportArchiveItem[] = [
  {
    id: "Z-20261216",
    dateLabel: "16 Dekabr 2026",
    closedAt: "19:55",
    cashierName: "Aýna M.",
    receiptsCount: 16,
    totalTmt: 41200,
    cashTmt: 26400,
    cardTmt: 14800,
    status: "Arhiwde • Logo Tiger",
  },
  {
    id: "Z-20261215",
    dateLabel: "15 Dekabr 2026",
    closedAt: "19:50",
    cashierName: "Aýna M.",
    receiptsCount: 12,
    totalTmt: 29800,
    cashTmt: 18500,
    cardTmt: 11300,
    status: "Arhiwde • Logo Tiger",
  },
  {
    id: "Z-20261214",
    dateLabel: "14 Dekabr 2026",
    closedAt: "19:48",
    cashierName: "Aýna M.",
    receiptsCount: 15,
    totalTmt: 37600,
    cashTmt: 23100,
    cardTmt: 14500,
    status: "Arhiwde • Logo Tiger",
  },
];
const SEEDED_TIGER_SYNC_RECORDS: CashierTigerSyncRecord[] = [
  {
    id: "ts-0988",
    receiptCode: "#0988",
    timeLabel: "18:20",
    productName: "Ugolok Diwan Loft",
    customerName: "Gurban B.",
    sellerName: "Merdan K.",
    amountTmt: 8500,
    tigerRef: "#TRX2048",
    status: "matched",
  },
  {
    id: "ts-0987",
    receiptCode: "#0987",
    timeLabel: "16:45",
    productName: "Ýatylýan krowat MDF",
    customerName: "Jeren S.",
    sellerName: "Jemal S.",
    amountTmt: 5700,
    tigerRef: "#TRX2047",
    status: "matched",
  },
  {
    id: "ts-0986",
    receiptCode: "#0986",
    timeLabel: "15:12",
    productName: "Aşhana stoly (6 oturgyç)",
    customerName: "Kakajan N.",
    sellerName: "Merdan K.",
    amountTmt: 4200,
    tigerRef: "#TRX2046",
    status: "matched",
  },
  {
    id: "ts-0985",
    receiptCode: "#0985",
    timeLabel: "14:30",
    productName: "Tumboçka MDF (2 sany)",
    customerName: "Aýlar K.",
    sellerName: "Merdan K.",
    amountTmt: 1600,
    tigerRef: "#TRX2045",
    status: "matched",
  },
  {
    id: "ts-0984",
    receiptCode: "#0984",
    timeLabel: "12:15",
    productName: "Şkaf-kupe 3 gapy Ak",
    customerName: "Merdan T.",
    sellerName: "Jemal S.",
    amountTmt: 9800,
    tigerRef: "#TRX2044",
    status: "matched",
  },
  {
    id: "ts-0983",
    receiptCode: "#0983",
    timeLabel: "10:45",
    productName: "Ofis kreslosy Comfort",
    customerName: "Döwran S.",
    sellerName: "Merdan K.",
    amountTmt: 2100,
    tigerRef: "#TRX2043",
    status: "matched",
  },
];
let mockBossSalesToday = 48500;
let mockSellerTasks: ChecklistItem[] = [...MOCK_SELLER_CHECKLIST];
let mockSellerSalesToday = 14200;
let mockSellerSoldCount = 2;
let mockSellerCustomersServed = 12;
let mockSellerBoughtCount = 4;
let mockSellerInquiryCount = 8;
let mockSellerBonusToday = 350;
let mockSellerExtraSales: SellerSaleItem[] = [];
const SEEDED_SELLER_SALES: SellerSaleItem[] = [
  {
    id: "so-1024",
    code: "#1024",
    productName: "Ugolok Diwan Loft",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    amountTmt: 8500,
    paymentMethod: "Nagt",
    dateLabel: "17.12 • 10:20",
    statusLabel: "Kassirde (Tölenildi)",
    statusVariant: "success",
    isToday: true,
    bucket: "confirmed",
  },
  {
    id: "so-1025",
    code: "#1025",
    productName: "Ýatylýan krowat MDF Premium",
    customerName: "Aýna S.",
    customerPhone: "+993 64 22-33-44",
    amountTmt: 5700,
    paymentMethod: "Karta",
    dateLabel: "17.12 • 09:15",
    statusLabel: "Eltilýär (Ýolda)",
    statusVariant: "warning",
    isToday: true,
    bucket: "ongoing",
  },
  {
    id: "so-1022",
    code: "#1022",
    productName: "Aşhana stoly (5 oturgyç)",
    customerName: "Myrat A.",
    customerPhone: "+993 63 44-55-66",
    amountTmt: 4200,
    paymentMethod: "Karta",
    dateLabel: "16.12 • 15:40",
    statusLabel: "Gurnaldy / Tamam",
    statusVariant: "success",
    isToday: false,
    bucket: "confirmed",
  },
  {
    id: "so-1021",
    code: "#1021",
    productName: "Şkaf-kupe 3 gapy Ak",
    customerName: "Arslan K.",
    customerPhone: "+993 65 55-66-77",
    amountTmt: 9800,
    paymentMethod: "Garaşaryna",
    dateLabel: "15.12 • 11:10",
    statusLabel: "Gurnama garaşýar",
    statusVariant: "warning",
    isToday: false,
    bucket: "ongoing",
  },
  {
    id: "so-1020",
    code: "#1020",
    productName: "Ýumşak diwan Çal",
    customerName: "Jeren O.",
    customerPhone: "+993 61 77-88-99",
    amountTmt: 7200,
    paymentMethod: "Nagt",
    dateLabel: "14.12 • 14:30",
    statusLabel: "Logo Tiger-a geçdi",
    statusVariant: "success",
    isToday: false,
    bucket: "confirmed",
  },
  {
    id: "so-1018",
    code: "#1018",
    productName: "Tumboçka MDF (2 sany)",
    customerName: "Begli D.",
    customerPhone: "+993 62 11-22-33",
    amountTmt: 1600,
    paymentMethod: "Nagt",
    dateLabel: "13.12 • 10:05",
    statusLabel: "Tassyklanan",
    statusVariant: "success",
    isToday: false,
    bucket: "confirmed",
  },
];
let mockSellerSales: SaleOrder[] = [
  {
    id: "so-1024",
    code: "#1024",
    productName: "Ugolok Diwan Loft",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    sellerName: "Merdan K.",
    source: "Satyjydan",
    amountTmt: 8500,
    paymentMethod: "Nagt",
    status: "Garaşylýar",
    createdAt: "10:35",
    logoTigerSynced: false,
  },
  {
    id: "so-1021",
    code: "#1021",
    productName: "Ýatylýan krowat MDF Premium",
    customerName: "Jeren S.",
    customerPhone: "+993 63 98-76-54",
    sellerName: "Merdan K.",
    source: "Satyjydan",
    amountTmt: 5700,
    paymentMethod: "Karta terminal",
    status: "Tassyklandy",
    createdAt: "09:42",
    logoTigerSynced: true,
  },
];

let mockSellerChecklistTasks: SellerChecklistTask[] = [
  {
    id: "sc-1",
    title: "Dükany we mebelleri tertibe salmak",
    subtitle: "08:58-de tamamlandy • Sergi zaly tertiplendi we arassalandy",
    status: "Tamamlandy",
    deadline: "09:00",
    deadlineLabel: "09:00-a çenli",
    category: "Düzgün boýunça",
    department: "Sergi zaly",
    supervisor: "Döwran S. (Başlyk)",
    subTasks: [
      { id: "cs-11", label: "Diwan we oturgyçlary tertiplemek", completed: true },
      { id: "cs-12", label: "Ýagtylandyryş we aýnalary barlamak", completed: true },
    ],
  },
  {
    id: "sc-2",
    title: "Täze bahalary we aksiýalary barlamak (Logo Tiger)",
    subtitle: "09:15-de tamamlandy • Baha tagtalary barlanyldy",
    status: "Tamamlandy",
    deadline: "09:30",
    deadlineLabel: "09:30-a çenli",
    category: "Düzgün boýunça",
    department: "Satuw we Kassa",
    supervisor: "Döwran S. (Başlyk)",
    subTasks: [
      { id: "cs-21", label: "Logo Tiger täze baha sanawyny açmak", completed: true },
      { id: "cs-22", label: "Aksiýa tagtalaryny deňeşdirmek", completed: true },
    ],
  },
  {
    id: "sc-3",
    title: "Düýnki gyzyklanan müşderilere jaň etmek",
    subtitle: "10:30-da tamamlandy • 4 müşderi bilen habarlaşyldy",
    status: "Tamamlandy",
    deadline: "11:00",
    deadlineLabel: "11:00-a çenli",
    category: "Möhletli",
    department: "Müşderi gatnaşyklary",
    supervisor: "Döwran S. (Başlyk)",
    subTasks: [
      { id: "cs-31", label: "4 müşderä jaň edip baha teklibini bermek", completed: true },
      { id: "cs-32", label: "Jogaplary CRM belliklerine ýazmak", completed: true },
    ],
  },
  {
    id: "sc-4",
    title: "Sklad galyndylaryny barlamak (Logo Tiger swerka)",
    subtitle: "Sagat 11:30-dan bäri dowam edýär • Sergi mebellerini hasaplamak",
    status: "Işlenilýär",
    deadline: "13:00",
    deadlineLabel: "13:00-a çenli",
    category: "Sklad",
    department: "Sergi zaly we Sklad hasaby",
    supervisor: "Döwran S. (Başlyk)",
    subTasks: [
      {
        id: "cs-41",
        label: "Ugolok Diwan Loft galyndysy barlamak",
        metaRight: "4 sany",
        completed: true,
      },
      {
        id: "cs-42",
        label: "Krowat MDF Premium barlamak",
        metaRight: "2 sany",
        completed: true,
      },
      {
        id: "cs-43",
        label: "Aşhana stoly (5 oturgyç) barlamak",
        metaRight: "3 sany",
        completed: false,
      },
      {
        id: "cs-44",
        label: "Şkaf-kupe 3 gapy barlamak",
        metaRight: "1 sany",
        completed: false,
      },
    ],
  },
  {
    id: "sc-5",
    title: "Müşderilerden gelen sargytlary kassire geçirmek",
    subtitle: "Möhleti: 14:30-a çenli • Garaşylýar",
    status: "Garaşylýar",
    deadline: "14:30",
    deadlineLabel: "14:30-a çenli",
    category: "Möhletli",
    department: "Satuw we Kassa",
    supervisor: "Aýna M. (Kassir)",
    subTasks: [
      { id: "cs-51", label: "#1024 zakaz çekini kassire tabşyrmak", completed: false },
      { id: "cs-52", label: "Eltip beriş salgy blankasyny tassyklamak", completed: false },
    ],
  },
  {
    id: "sc-6",
    title: "Gün ahyrynda satuw hasabatyny tabşyrmak",
    subtitle: "Möhleti: 16:00-a çenli • Garaşylýar",
    status: "Garaşylýar",
    deadline: "16:00",
    deadlineLabel: "16:00-a çenli",
    category: "Möhletli",
    department: "Satuw bölümi",
    supervisor: "Döwran S. (Başlyk)",
    subTasks: [
      { id: "cs-61", label: "Gündelik satuw jemini barlamak", completed: false },
      { id: "cs-62", label: "Müşderi hasabatyny başlyga ugratmak", completed: false },
    ],
  },
];

const SEEDED_SELLER_BONUSES: SellerBonusItem[] = [
  {
    id: "sb-1",
    dateLabel: "17.12 • 10:20",
    orderProduct: "#1024 — Ugolok Diwan Loft",
    kind: "Satuw",
    categoryTag: "Aksiýa bonusy",
    saleTotalLabel: "8 500 TMT",
    bonusRateLabel: "3.0% + 50 TMT",
    earnedTmt: 305,
    status: "Tassyklanyldy",
    isToday: true,
    isThisMonth: true,
  },
  {
    id: "sb-2",
    dateLabel: "17.12 • 09:15",
    orderProduct: "#1025 — Ýatylýan krowat MDF",
    kind: "Satuw",
    categoryTag: "Satuw bonusy",
    saleTotalLabel: "5 700 TMT",
    bonusRateLabel: "3.0%",
    earnedTmt: 171,
    status: "Tassyklanyldy",
    isToday: true,
    isThisMonth: true,
  },
  {
    id: "sb-3",
    dateLabel: "16.12 • 15:40",
    orderProduct: "#1022 — Aşhana stoly (5 oturgyç)",
    kind: "Satuw",
    categoryTag: "Satuw bonusy",
    saleTotalLabel: "4 200 TMT",
    bonusRateLabel: "2.5%",
    earnedTmt: 105,
    status: "Tassyklanyldy",
    isToday: false,
    isThisMonth: true,
  },
  {
    id: "sb-4",
    dateLabel: "15.12 • 11:10",
    orderProduct: "#1021 — Şkaf-kupe 3 gapy Ak",
    kind: "Satuw",
    categoryTag: "Satuw bonusy",
    saleTotalLabel: "9 800 TMT",
    bonusRateLabel: "3.5%",
    earnedTmt: 343,
    status: "Tassyklanyldy",
    isToday: false,
    isThisMonth: true,
  },
  {
    id: "sb-5",
    dateLabel: "14.12 • 14:30",
    orderProduct: "#1020 — Ýumşak diwan Çal",
    kind: "Satuw",
    categoryTag: "Satuw bonusy",
    saleTotalLabel: "7 200 TMT",
    bonusRateLabel: "3.0%",
    earnedTmt: 216,
    status: "Tassyklanyldy",
    isToday: false,
    isThisMonth: true,
  },
  {
    id: "sb-6",
    dateLabel: "12.12 • 08:55",
    orderProduct: "Gündelik tabşyryk: Sklad barlagy",
    kind: "Tabşyryk",
    categoryTag: "Tabşyryk bonusy",
    saleTotalLabel: "—",
    bonusRateLabel: "Fiks bonus",
    earnedTmt: 50,
    status: "Tassyklanyldy",
    isToday: false,
    isThisMonth: true,
  },
  {
    id: "sb-7",
    dateLabel: "10.12 • 16:30",
    orderProduct: '#1015 — Ýatylýan otag "Klassika"',
    kind: "Satuw",
    categoryTag: "Satuw bonusy",
    saleTotalLabel: "14 500 TMT",
    bonusRateLabel: "3.5%",
    earnedTmt: 507,
    status: "Garaşylýar",
    isToday: false,
    isThisMonth: true,
  },
];

let mockSellerProfile: SellerProfileResponse = {
  fullName: "Merdan Kulyýew",
  role: "Satyjy",
  roleSubtitle: "Satyjy / Sergi zaly hünärmeni",
  phone: "+993 65 44-55-66",
  email: "merdan.k@saylanmebel.com",
  language: "Türkmençe (TM)",
  startedAt: "15 Mart 2023",
  active: true,
  avatarUri: null,
  twoFactorEnabled: true,
  lastLogin: "Şu gün, 08:55 (Aşgabat, PC / Chrome)",
  activeDevices: "Şu kompýuter (Aktiw) • iPhone 14 (Aşgabat)",
  notifications: {
    newDirective: true,
    checklistReminders: true,
    bonusApproved: true,
    lowStockAlert: false,
  },
  kpi: {
    monthlySalesTmt: 114200,
    monthlyBonusTmt: 1200,
    attendanceDays: 22,
  },
  recentActivity: [
    {
      id: "act-1",
      timestamp: "Şu gün 10:20",
      text: "#1024 Ugolok Diwan Loft satuwy hasaba alyndy.",
    },
    {
      id: "act-2",
      timestamp: "Şu gün 08:55",
      text: "Işe geldim (Gatnaşyk bellendi).",
    },
    {
      id: "act-3",
      timestamp: "Düýn 17:45",
      text: "Gündelik Check-list 100% tamamlandy.",
    },
    {
      id: "act-4",
      timestamp: "16.12.2026",
      text: "Başlygyň görkezmesi ýerine ýetirildi.",
    },
  ],
  fullActivity: [
    {
      id: "act-1",
      timestamp: "Şu gün 10:20",
      text: "#1024 Ugolok Diwan Loft satuwy hasaba alyndy.",
    },
    {
      id: "act-2",
      timestamp: "Şu gün 08:55",
      text: "Işe geldim (Gatnaşyk bellendi).",
    },
    {
      id: "act-3",
      timestamp: "Düýn 17:45",
      text: "Gündelik Check-list 100% tamamlandy.",
    },
    {
      id: "act-4",
      timestamp: "16.12.2026",
      text: "Başlygyň görkezmesi ýerine ýetirildi.",
    },
    {
      id: "act-5",
      timestamp: "16.12.2026",
      text: "#1022 Aşhana stoly (5 oturgyç) kassire geçirildi.",
    },
    {
      id: "act-6",
      timestamp: "15.12.2026",
      text: "#1021 Şkaf-kupe 3 gapy Ak garaşaryna resmileşdirildi.",
    },
    {
      id: "act-7",
      timestamp: "14.12.2026",
      text: "Sklad galyndylary Logo Tiger bilen deňeşdirildi.",
    },
    {
      id: "act-8",
      timestamp: "12.12.2026",
      text: "+50 TMT Gündelik tabşyryk bonusu tassyklandy.",
    },
  ],
};

let mockSellerDirectives: SellerDirectiveItem[] = [
  {
    id: "dir-1",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Sagat 08:12 ugratdy",
    isToday: true,
    urgent: true,
    deadline: "14:00",
    deadlineNote: "35 minut galdy",
    status: "Ýerine ýetirilýär",
    text: "Sagat 14:00-a çenli sklad galyndylaryny barlap, Logo Tiger swerka ediň we satyjy hasabatyny tamamlaň.",
    sentViaWhatsApp: true,
    subSteps: [
      { id: "ss-1", label: "Sklad galyndylaryny barlamak", completed: true },
      { id: "ss-2", label: "Logo Tiger bilen deňeşdirmek", completed: true },
      { id: "ss-3", label: "Satyjy hasabatyny tamamlamak", completed: false },
      { id: "ss-4", label: "Foto subutnama goşmak", completed: false },
    ],
  },
  {
    id: "dir-s2",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Sagat 09:30 ugratdy",
    isToday: true,
    urgent: true,
    deadline: "16:00",
    deadlineNote: "2 sagat 15 min galdy",
    status: "Ýerine ýetirilýär",
    text: "Düýn baha soran we garaşýan 4 müşderä jaň edip, täze MDF ýatylýan otag toplumynyň teklibini ugradyň.",
    sentViaWhatsApp: true,
    subSteps: [
      { id: "ss-21", label: "Müşderi sanawyny çykarmak", completed: true },
      { id: "ss-22", label: "4 müşderä jaň etmek", completed: false },
      { id: "ss-23", label: "Täze MDF teklibini WhatsApp-dan ugratmak", completed: false },
    ],
  },
  {
    id: "dir-s3",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Sagat 10:45 ugratdy",
    isToday: true,
    urgent: false,
    deadline: "17:30",
    deadlineNote: "3 sagat 45 min galdy",
    status: "Garaşylýar",
    text: "Sergi salonyndaky täze gelen mebelleriň baha tagtalaryny kassa bilen barlap, gaplamalaryny aýyryň.",
    sentViaWhatsApp: false,
    subSteps: [
      { id: "ss-31", label: "Täze mebelleriň bahasyny kassa bilen deňeşdirmek", completed: false },
      { id: "ss-32", label: "Baha tagtalaryny ýerleşdirmek", completed: false },
      { id: "ss-33", label: "Gaplamalary aýyrmak", completed: false },
    ],
  },
  {
    id: "dir-s4",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Düýn, 15:10",
    isToday: false,
    urgent: false,
    deadline: "18:00",
    status: "Tamamlandy",
    text: "Satuw hasabatyny we kassa galyndysyny z-atçot bilen deňeşdiriň.",
    sentViaWhatsApp: true,
    subSteps: [
      { id: "ss-41", label: "Satuw hasabatyny taýýarlamak", completed: true },
      { id: "ss-42", label: "Z-atçot bilen deňeşdirmek", completed: true },
    ],
    reportNote: "Kassa bilen 100% gabat geldi, arhiwe geçirdim.",
  },
  {
    id: "dir-s5",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Sagat 11:05 ugratdy",
    isToday: true,
    urgent: false,
    deadline: "17:00",
    status: "Ýerine ýetirilýär",
    text: "Ugolok Diwan Loft çal reňkli nusganyň täze suratlaryny katalogyna goşuň.",
    sentViaWhatsApp: false,
    subSteps: [
      { id: "ss-51", label: "Ýagtylykda 3 surat almak", completed: true },
      { id: "ss-52", label: "Kataloga ýüklemek", completed: false },
    ],
  },
  {
    id: "dir-s6",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "Sagat 11:20 ugratdy",
    isToday: true,
    urgent: false,
    deadline: "18:00",
    status: "Garaşylýar",
    text: "Şkaf-kupe 3 gapy Ak üçin ammar sargydyny skladçy bilen takyklaň.",
    sentViaWhatsApp: false,
    subSteps: [
      { id: "ss-61", label: "Ammar galyndysyny takyklamak", completed: false },
    ],
  },
  {
    id: "dir-s7",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "18.12, 16:00",
    isToday: false,
    urgent: false,
    deadline: "18:00",
    status: "Tamamlandy",
    text: "Aşhana stoly (5 oturgyç) aksiýa bahasyny sergi tagtasyna ýazyň.",
    sentViaWhatsApp: false,
    subSteps: [{ id: "ss-71", label: "Aksiýa tagtasyny täzelemek", completed: true }],
  },
  {
    id: "dir-s8",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "17.12, 14:20",
    isToday: false,
    urgent: false,
    deadline: "17:00",
    status: "Tamamlandy",
    text: "VIP müşderi Gurban B. üçin eltip beriş wagtyny tassyklaň.",
    sentViaWhatsApp: true,
    subSteps: [{ id: "ss-81", label: "Eltip beriş wagtyny tassyklamak", completed: true }],
  },
  {
    id: "dir-s9",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "16.12, 10:15",
    isToday: false,
    urgent: false,
    deadline: "15:00",
    status: "Tamamlandy",
    text: "Haftalyk müşderi soraglarynyň sanawyny Excel-e geçiriň.",
    sentViaWhatsApp: false,
    subSteps: [{ id: "ss-91", label: "Hasabaty taýýarlamak", completed: true }],
  },
  {
    id: "dir-s10",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "15.12, 09:40",
    isToday: false,
    urgent: false,
    deadline: "16:00",
    status: "Tamamlandy",
    text: "Myhman otagy bölegindäki diwanlaryň ýerleşişini täzeläň.",
    sentViaWhatsApp: false,
    subSteps: [{ id: "ss-101", label: "Sergini tertiplemek", completed: true }],
  },
  {
    id: "dir-s11",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "14.12, 13:00",
    isToday: false,
    urgent: false,
    deadline: "17:00",
    status: "Tamamlandy",
    text: "Täze gelen Tumboçka MDF partiýasynyň kodlaryny barlaň.",
    sentViaWhatsApp: true,
    subSteps: [{ id: "ss-111", label: "SKU kodlaryny barlamak", completed: true }],
  },
  {
    id: "dir-s12",
    author: "Döwran S. (Başlyk)",
    authorFullName: "Döwran Saparow (Başlyk)",
    authorEmail: "dowran.saparow@mebel.com",
    createdAt: "13.12, 11:30",
    isToday: false,
    urgent: false,
    deadline: "18:00",
    status: "Tamamlandy",
    text: "Dekabr aýynyň ilkinji hepdesiniň satuw jemi hasabatyny tabşyryň.",
    sentViaWhatsApp: false,
    subSteps: [{ id: "ss-121", label: "Hepdelik hasabaty tabşyrmak", completed: true }],
  },
];

let accountantTransactionsState: AccountantTransaction[] = [
  {
    id: "am-2401",
    code: "#AM-2401",
    dateTime: "19.12 • 11:45",
    description: "Müşderi tölegi (Sargyt #1024)",
    counterparty: "Gurban B. (Ugolok Diwan)",
    accountLabel: "Esasy Kassa (Nagt)",
    accountKey: "nagt",
    amountTmt: 8500,
    category: "income",
    status: "Tassyklanan",
  },
  {
    id: "am-2400",
    code: "#AM-2400",
    dateTime: "19.12 • 10:15",
    description: "Mebel materiallary satyn almak (MDF)",
    counterparty: 'Sklad üpjünçi "MDF-Turkmen"',
    accountLabel: "Halkbank (Bank)",
    accountKey: "halkbank",
    amountTmt: -24500,
    category: "expense",
    status: "Tassyklanan",
  },
  {
    id: "am-2398",
    code: "#AM-2398",
    dateTime: "18.12 • 16:30",
    description: "Müşderi tölegi (Sargyt #1022)",
    counterparty: "Myrat A. (Aşhana stoly)",
    accountLabel: "Senagat (Karta)",
    accountKey: "senagat",
    amountTmt: 4200,
    category: "income",
    status: "Tassyklanan",
  },
  {
    id: "am-2395",
    code: "#AM-2395",
    dateTime: "18.12 • 14:00",
    description: "Salon kärendesi (Dekabr)",
    counterparty: 'Kärendeçi "Mebel Plaza"',
    accountLabel: "Halkbank (Bank)",
    accountKey: "halkbank",
    amountTmt: -12000,
    category: "expense",
    status: "Tassyklanan",
  },
  {
    id: "am-2390",
    code: "#AM-2390",
    dateTime: "17.12 • 17:15",
    description: "Işgär bonus & aýlyklary (Batyr K.)",
    counterparty: "Satyjy Batyr Kakajanow",
    accountLabel: "Esasy Kassa (Nagt)",
    accountKey: "nagt",
    amountTmt: -1200,
    category: "payroll",
    status: "Tassyklanan",
  },
  {
    id: "am-2388",
    code: "#AM-2388",
    dateTime: "17.12 • 11:00",
    description: "Ýangyç we ulag çykdajylary",
    counterparty: "Eltip berijiler hasaby",
    accountLabel: "Kassa (Ulag)",
    accountKey: "ulag",
    amountTmt: -1850,
    category: "expense",
    status: "Tassyklanan",
  },
  {
    id: "am-2384",
    code: "#AM-2384",
    dateTime: "16.12 • 09:30",
    description: "Garaşaryna sargyt tölegi (Arslan K.)",
    counterparty: "Arslan K. (Şkaf-kupe)",
    accountLabel: "Halkbank (Bank)",
    accountKey: "halkbank",
    amountTmt: 9800,
    category: "income",
    status: "Tassyklanan",
  },
];

const accountantBalanceAdjustments: Record<
  AccountantTransaction["accountKey"],
  number
> = {
  nagt: 0,
  halkbank: 0,
  senagat: 0,
  ulag: 0,
};

let accountantRevenueDelta = 0;
let accountantExpenseDelta = 0;

function buildAccountantDashboardPayload(): AccountantDashboardResponse {
  const addedCount = Math.max(0, accountantTransactionsState.length - 7);
  const addedIncome = accountantTransactionsState
    .slice(0, addedCount)
    .filter((t) => t.category === "income").length;
  const addedExpense = accountantTransactionsState
    .slice(0, addedCount)
    .filter((t) => t.category === "expense").length;
  const addedPayroll = accountantTransactionsState
    .slice(0, addedCount)
    .filter((t) => t.category === "payroll").length;
  const addedPending = accountantTransactionsState
    .slice(0, addedCount)
    .filter((t) => t.category === "pending").length;

  const revenue = 285400 + accountantRevenueDelta;
  const expenses = 142800 + accountantExpenseDelta;
  const netProfit = revenue - expenses;

  const balances = [
    {
      id: "bal-nagt",
      label: "Esasy Kassa (Salon nagt)",
      amountTmt: 42350 + accountantBalanceAdjustments.nagt,
      accountKey: "nagt" as const,
    },
    {
      id: "bal-halkbank",
      label: "Halkbank (Bank hasaby)",
      amountTmt: 128450 + accountantBalanceAdjustments.halkbank,
      accountKey: "halkbank" as const,
    },
    {
      id: "bal-senagat",
      label: "Senagat Bank (Karta)",
      amountTmt: 64200 + accountantBalanceAdjustments.senagat,
      accountKey: "senagat" as const,
    },
    {
      id: "bal-ulag",
      label: "Ätiýaçlyk / Ulag kassa",
      amountTmt: 18500 + accountantBalanceAdjustments.ulag,
      accountKey: "ulag" as const,
    },
  ];

  const totalBalance = balances.reduce((sum, item) => sum + item.amountTmt, 0);

  return {
    kpi: {
      monthly_revenue_tmt: revenue,
      monthly_orders_count: 112 + addedIncome,
      monthly_growth_pct: "+14.2%",
      total_expenses_tmt: expenses,
      expenses_subtitle: "Material, aýlyk, arenda, ulag",
      net_profit_tmt: netProfit,
      plan_completion_pct: 118,
      tiger_sync_status: "100% Gabat gelýär",
      tiger_diff_tmt: 0,
      tiger_badge_count: 0,
    },
    tab_counts: {
      all: 42 + addedCount,
      income: 24 + addedIncome,
      expense: 12 + addedExpense,
      payroll: 6 + addedPayroll,
      pending: 3 + addedPending,
    },
    balances,
    total_balance_tmt: totalBalance,
    tiger_audit: {
      online: true,
      status_label: "Online (Aktiw)",
      crm_total_tmt: revenue,
      tiger_total_tmt: revenue,
      match_label: "100% Gabat gelýär (Tapawut ýok)",
    },
    pending_payments: [
      { id: "pend-salary", label: "Işgär aýlyklary (10 adam):", amountTmt: 45000 },
      { id: "pend-bonus", label: "Işgär bonuslary:", amountTmt: 8400 },
      { id: "pend-tax", label: "Döwlet salgytlary:", amountTmt: 14200 },
    ],
  };
}

let accountantAccountsState: AccountantAccountItem[] = [
  {
    id: "acc-ks-01",
    name: "Esasy Nagt Kassa (Salon)",
    code: "KS-01",
    accountTypeLabel: "Nagt kassa",
    category: "cash",
    branchName: "Saýlan Baş Salon",
    branchSub: "(Aşgabat)",
    balanceTmt: 42350,
    lastActivityDate: "19.12",
    lastActivityAmountTmt: 8500,
    lastActivityNote: "(Sargyt #1024)",
    status: "Aktiw",
    statusNote: "(Deňeşdirilen)",
  },
  {
    id: "acc-halkbank",
    name: "Halkbank Hasaplaşyk Hasaby",
    code: "№ ...450001",
    accountTypeLabel: "Bank hasaby",
    category: "bank",
    branchName: "Halkbank PTB",
    branchSub: "(Baş müdirlik)",
    balanceTmt: 128450,
    lastActivityDate: "19.12",
    lastActivityAmountTmt: -24500,
    lastActivityNote: "(MDF material)",
    status: "Aktiw",
    statusNote: "(Online)",
    accountNumber: "№ 232019931102450001",
  },
  {
    id: "acc-senagat",
    name: "Senagat Bank (Terminal & Karta)",
    code: "№ ...560002",
    accountTypeLabel: "Karta hasaby",
    category: "bank",
    branchName: "Senagat Bank PTB",
    branchSub: "(Baş müdirlik)",
    balanceTmt: 64200,
    lastActivityDate: "18.12",
    lastActivityAmountTmt: 4200,
    lastActivityNote: "(Aşhana stoly)",
    status: "Aktiw",
    statusNote: "(Online)",
    accountNumber: "№ 232049932204560002",
  },
  {
    id: "acc-ks-02",
    name: "Ätiýaçlyk we Ulag Kassa",
    code: "KS-02",
    accountTypeLabel: "Nagt kassa",
    category: "cash",
    branchName: "Tehniki & Ulag bölümi",
    balanceTmt: 18500,
    lastActivityDate: "17.12",
    lastActivityAmountTmt: -1850,
    lastActivityNote: "(Ýangyç tölegi)",
    status: "Aktiw",
  },
];

function buildAccountantAccountsPayload(): AccountantAccountsResponse {
  const activeAccounts = accountantAccountsState.filter(
    (a) => a.category !== "archived"
  );
  const totalBalance = activeAccounts.reduce((s, a) => s + a.balanceTmt, 0);
  const bankTotal = activeAccounts
    .filter((a) => a.category === "bank")
    .reduce((s, a) => s + a.balanceTmt, 0);
  const cashTotal = activeAccounts
    .filter((a) => a.category === "cash")
    .reduce((s, a) => s + a.balanceTmt, 0);

  const bankPercent =
    totalBalance > 0 ? Math.round((bankTotal / totalBalance) * 100) : 0;
  const cashPercent = totalBalance > 0 ? 100 - bankPercent : 0;

  const mainCash = accountantAccountsState.find((a) => a.id === "acc-ks-01");
  const halkbank = accountantAccountsState.find((a) => a.id === "acc-halkbank");
  const senagat = accountantAccountsState.find((a) => a.id === "acc-senagat");

  return {
    kpi: {
      total_balance_tmt: totalBalance,
      cash_register_tmt: mainCash?.balanceTmt ?? 42350,
      halkbank_tmt: halkbank?.balanceTmt ?? 128450,
      halkbank_number: halkbank?.accountNumber ?? "№ 232019931102450001",
      senagat_tmt: senagat?.balanceTmt ?? 64200,
      senagat_number: senagat?.accountNumber ?? "№ 232049932204560002",
    },
    distribution: {
      bank_total_tmt: bankTotal,
      bank_percent: bankPercent,
      cash_total_tmt: cashTotal,
      cash_percent: cashPercent,
    },
    accounts: accountantAccountsState,
  };
}

let accountantSalesRevenueState: AccountantSaleRevenueItem[] = [
  {
    id: "rev-1024",
    orderCode: "#1024",
    dateTime: "19.12 • 11:45",
    isToday: true,
    productName: "Ugolok Diwan Loft (Çal)",
    sellerName: "Merdan K.",
    customerName: "Gurban B.",
    customerPhone: "+993 65 12-34-56",
    paymentType: "Nagt",
    paymentLabel: "Nagt (Kassa)",
    amountTmt: 8500,
    status: "Tassyklanan",
  },
  {
    id: "rev-1026",
    orderCode: "#1026",
    dateTime: "19.12 • 10:30",
    isToday: true,
    productName: "Aşhana stoly (5 oturgyç)",
    sellerName: "Batyr K.",
    customerName: "Jeren M.",
    customerPhone: "+993 61 22-33-44",
    paymentType: "Karta",
    paymentLabel: "Karta (POS)",
    amountTmt: 4200,
    status: "Tassyklanan",
  },
  {
    id: "rev-1025",
    orderCode: "#1025",
    dateTime: "19.12 • 09:15",
    isToday: true,
    productName: "Ýatylýan krowat MDF Premium",
    sellerName: "Merdan K.",
    customerName: "Aýna S.",
    customerPhone: "+993 64 55-66-77",
    paymentType: "Karta",
    paymentLabel: "Karta (Bank)",
    amountTmt: 5700,
    status: "Tassyklanan",
  },
  {
    id: "rev-1023",
    orderCode: "#1023",
    dateTime: "18.12 • 16:20",
    isToday: false,
    productName: "Şkaf-kupe 3 gapy Ak",
    sellerName: "Batyr K.",
    customerName: "Myrat A.",
    customerPhone: "+993 62 11-22-33",
    paymentType: "Nagt",
    paymentLabel: "Nagt (Kassa)",
    amountTmt: 9800,
    status: "Tassyklanan",
  },
  {
    id: "rev-1021",
    orderCode: "#1021",
    dateTime: "18.12 • 11:10",
    isToday: false,
    productName: 'Diwan-krowat "Modern" Gök',
    sellerName: "Merdan K.",
    customerName: "Arslan K.",
    customerPhone: "+993 65 33-44-55",
    paymentType: "Garaşaryna",
    paymentLabel: "Garaşaryna",
    amountTmt: 7500,
    status: "Garaşylýar",
  },
  {
    id: "rev-1019",
    orderCode: "#1019",
    dateTime: "17.12 • 15:40",
    isToday: false,
    productName: "Tumboçka MDF (2 sany)",
    sellerName: "Batyr K.",
    customerName: "Sona P.",
    customerPhone: "+993 63 77-88-99",
    paymentType: "Nagt",
    paymentLabel: "Nagt (Kassa)",
    amountTmt: 1600,
    status: "Tassyklanan",
  },
  {
    id: "rev-1018",
    orderCode: "#1018",
    dateTime: "17.12 • 10:05",
    isToday: false,
    productName: 'Ýatylýan otag "Klassika"',
    sellerName: "Merdan K.",
    customerName: "Begli D.",
    customerPhone: "+993 64 88-99-00",
    paymentType: "Karta",
    paymentLabel: "Bank (Kredit)",
    amountTmt: 14500,
    status: "Tassyklanan",
  },
];

let accountantSalesExtraCash = 0;
let accountantSalesExtraBank = 0;
const accountantSellerExtras: Record<string, { amount: number; count: number }> =
  {};

function buildAccountantSalesRevenuePayload(): AccountantSalesRevenueResponse {
  const addedCount = Math.max(0, accountantSalesRevenueState.length - 7);
  const totalSales = 285400 + accountantSalesExtraCash + accountantSalesExtraBank;
  const cashTotal = 134600 + accountantSalesExtraCash;
  const bankTotal = 150800 + accountantSalesExtraBank;

  const sellers = [
    {
      id: "sel-merdan",
      name: "Merdan K.",
      roleLabel: "Senior",
      totalTmt: 114200 + (accountantSellerExtras["Merdan K."]?.amount || 0),
      ordersCount: 16 + (accountantSellerExtras["Merdan K."]?.count || 0),
      bonusTmt: 1200,
    },
    {
      id: "sel-batyr",
      name: "Batyr K.",
      roleLabel: "Satyjy",
      totalTmt: 92400 + (accountantSellerExtras["Batyr K."]?.amount || 0),
      ordersCount: 12 + (accountantSellerExtras["Batyr K."]?.count || 0),
      bonusTmt: 980,
    },
    {
      id: "sel-serdar",
      name: "Serdar N.",
      roleLabel: "Satyjy",
      totalTmt: 78800 + (accountantSellerExtras["Serdar N."]?.amount || 0),
      ordersCount: 10 + (accountantSellerExtras["Serdar N."]?.count || 0),
      bonusTmt: 820,
    },
  ];

  return {
    kpi: {
      monthly_total_tmt: totalSales,
      monthly_orders_count: 112 + addedCount,
      monthly_growth_pct: "+14.2%",
      cash_payments_tmt: cashTotal,
      bank_card_payments_tmt: bankTotal,
      completed_orders_count: 98 + addedCount,
      in_progress_orders_count: 14,
    },
    tab_counts: {
      all: 112 + addedCount,
      today: 8 + addedCount,
      month: 112 + addedCount,
      pending: 14,
      confirmed: 98 + addedCount,
    },
    items: accountantSalesRevenueState,
    sellers,
    sellers_total_tmt: sellers.reduce((s, x) => s + x.totalTmt, 0),
    sellers_total_orders: sellers.reduce((s, x) => s + x.ordersCount, 0),
    categories: [
      {
        id: "cat-soft",
        label: "Ýumşak mebeller (Diwanlar)",
        amountTmt: 118600,
        percent: 41.5,
        color: "#475569",
      },
      {
        id: "cat-bed",
        label: "Ýatylýan otag toplumlary",
        amountTmt: 98400,
        percent: 34.5,
        color: "#64748B",
      },
      {
        id: "cat-wardrobe",
        label: "Şkaflar we tumboçkalar",
        amountTmt: 42200,
        percent: 14.8,
        color: "#94A3B8",
      },
      {
        id: "cat-kitchen",
        label: "Aşhana mebelleri",
        amountTmt: 26200,
        percent: 9.2,
        color: "#CBD5E1",
      },
    ],
    tiger_status_note: "Logo Tiger ERP bilen 100% tassyklanan.",
  };
}

let accountantExpensesState: AccountantExpenseItem[] = [
  {
    id: "ck-2400",
    code: "#CK-2400",
    dateTime: "19.12 • 10:15",
    isToday: true,
    description: "MDF we mebel materiallary satyn almak",
    supplier: "MDF-Turkmen (Sklad)",
    accountLabel: "Halkbank (Bank)",
    category: "Materiallar",
    amountTmt: 24500,
    status: "Tassyklanan",
  },
  {
    id: "ck-2395",
    code: "#CK-2395",
    dateTime: "18.12 • 14:00",
    isToday: false,
    description: "Salon kärendesi (Dekabr aýy)",
    supplier: "Mebel Plaza (Salon)",
    accountLabel: "Halkbank (Bank)",
    category: "Arenda",
    amountTmt: 12000,
    status: "Tassyklanan",
  },
  {
    id: "ck-2390",
    code: "#CK-2390",
    dateTime: "17.12 • 17:15",
    isToday: false,
    description: "Işgär bonus & aýlyklary (Batyr K.)",
    supplier: "Satyjy Batyr Kakajanow",
    accountLabel: "Esasy Kassa (Nagt)",
    category: "Işgär tölegleri",
    amountTmt: 1200,
    status: "Tassyklanan",
  },
  {
    id: "ck-2388",
    code: "#CK-2388",
    dateTime: "17.12 • 11:00",
    isToday: false,
    description: "Ulag we ýangyç çykdajylary",
    supplier: "Eltip berijiler (Serdar N.)",
    accountLabel: "Kassa (Ulag)",
    category: "Ulag & Ýangyç",
    amountTmt: 1850,
    status: "Tassyklanan",
  },
  {
    id: "ck-2382",
    code: "#CK-2382",
    dateTime: "16.12 • 15:30",
    isToday: false,
    description: "Elektrik we jemagat hyzmatlary (Salon)",
    supplier: "Aşgabatenergo",
    accountLabel: "Esasy Kassa (Nagt)",
    category: "Kommunal",
    amountTmt: 1450,
    status: "Tassyklanan",
  },
  {
    id: "ck-2376",
    code: "#CK-2376",
    dateTime: "15.12 • 09:45",
    isToday: false,
    description: "Täze aksesuarlar & furnitura (Loft)",
    supplier: 'Üpjünçi "Furnitura-Mebel"',
    accountLabel: "Halkbank (Bank)",
    category: "Materiallar",
    amountTmt: 8600,
    status: "Tassyklanan",
  },
  {
    id: "ck-2370",
    code: "#CK-2370",
    dateTime: "14.12 • 16:00",
    isToday: false,
    description: "Reklama & Marketing çykdajylary",
    supplier: "Reklama agentligi (Aşgabat)",
    accountLabel: "Senagat (Karta)",
    category: "Marketing",
    amountTmt: 4500,
    status: "Tassyklanan",
  },
  {
    id: "ck-2365",
    code: "#CK-2365",
    dateTime: "19.12 • 12:30",
    isToday: true,
    description: "Sklad kärendesi (Dekabr aýy)",
    supplier: "Sklad Base",
    accountLabel: "Halkbank (Bank)",
    category: "Arenda",
    amountTmt: 6000,
    status: "Garaşylýar",
  },
];

let accountantExpensesExtraMaterials = 0;
let accountantExpensesExtraOpex = 0;
let accountantExpensesExtraPayroll = 0;

function buildAccountantExpensesPayload(): AccountantExpensesResponse {
  const addedCount = Math.max(0, accountantExpensesState.length - 8);
  const materials = 68500 + accountantExpensesExtraMaterials;
  const opex = 32300 + accountantExpensesExtraOpex;
  const payroll = 42000 + accountantExpensesExtraPayroll;
  const total = materials + opex + payroll;

  const rentComm = 21450 + Math.round(accountantExpensesExtraOpex * 0.65);
  const transportOther = Math.max(0, opex - rentComm);

  return {
    kpi: {
      monthly_total_tmt: total,
      monthly_count: 36 + addedCount,
      plan_note: "Plan çäginde",
      materials_tmt: materials,
      opex_tmt: opex,
      payroll_tmt: payroll,
    },
    tab_counts: {
      all: 36 + addedCount,
      today: 3 + addedCount,
      month: 36 + addedCount,
      pending: 2 + addedCount,
      confirmed: 34,
    },
    items: accountantExpensesState,
    breakdown: [
      {
        id: "exp-mat",
        label: "Haryt satyn almalar (MDF/Furnitura)",
        amountTmt: materials,
        percent: Number(((materials / Math.max(total, 1)) * 100).toFixed(1)),
        color: "#991B1B",
      },
      {
        id: "exp-pay",
        label: "Işgär tölegleri (Aýlyk & Bonus)",
        amountTmt: payroll,
        percent: Number(((payroll / Math.max(total, 1)) * 100).toFixed(1)),
        color: "#B94A48",
      },
      {
        id: "exp-rent",
        label: "Arenda & Kommunal",
        amountTmt: rentComm,
        percent: Number(((rentComm / Math.max(total, 1)) * 100).toFixed(1)),
        color: "#A89F91",
      },
      {
        id: "exp-trans",
        label: "Ulag, ýangyç & Beýlekiler",
        amountTmt: transportOther,
        percent: Number(
          ((transportOther / Math.max(total, 1)) * 100).toFixed(1)
        ),
        color: "#94A3B8",
      },
    ],
  };
}

let accountantPayrollEmployeesState: AccountantPayrollEmployee[] = [
  {
    id: "pay-merdan",
    fullName: "Merdan Kakajanow",
    position: "Satyjy (Senior)",
    employeeCode: "SK-2021-042",
    department: "Satyjylar",
    baseSalaryTmt: 4500,
    bonusTmt: 1200,
    advanceTmt: 1000,
    netPayTmt: 4700,
    status: "Garaşylýar",
  },
  {
    id: "pay-batyr",
    fullName: "Batyr Kakajanow",
    position: "Satyjy",
    employeeCode: "SK-2023-018",
    department: "Satyjylar",
    baseSalaryTmt: 3800,
    bonusTmt: 980,
    advanceTmt: 0,
    netPayTmt: 4780,
    status: "Garaşylýar",
  },
  {
    id: "pay-serdar",
    fullName: "Serdar Nurmyradow",
    position: "Eltip beriji / Ussa",
    employeeCode: "SK-2022-055",
    department: "Eltip beriji / Ussa",
    baseSalaryTmt: 4200,
    bonusTmt: 820,
    advanceTmt: 500,
    netPayTmt: 4520,
    status: "Garaşylýar",
  },
  {
    id: "pay-ayna",
    fullName: "Aýna Mämmedowa",
    position: "Kassir",
    employeeCode: "SK-2021-090",
    department: "Kassa & Ofis",
    baseSalaryTmt: 4000,
    bonusTmt: 600,
    advanceTmt: 0,
    netPayTmt: 4600,
    status: "Garaşylýar",
  },
  {
    id: "pay-dowlet",
    fullName: "Döwlet Geldiýew",
    position: "Eltip beriji / Ussa",
    employeeCode: "SK-2022-072",
    department: "Eltip beriji / Ussa",
    baseSalaryTmt: 3800,
    bonusTmt: 750,
    advanceTmt: 1000,
    netPayTmt: 3550,
    status: "Garaşylýar",
  },
  {
    id: "pay-gurban",
    fullName: "Gurban Berdiýew",
    position: "Ussa / Gurnawçy",
    employeeCode: "SK-2023-011",
    department: "Eltip beriji / Ussa",
    baseSalaryTmt: 4000,
    bonusTmt: 650,
    advanceTmt: 0,
    netPayTmt: 4650,
    status: "Garaşylýar",
  },
  {
    id: "pay-ayjemal",
    fullName: "Aýjemal Gurbanowa",
    position: "Baş buhgalter",
    employeeCode: "SK-2020-003",
    department: "Kassa & Ofis",
    baseSalaryTmt: 6500,
    bonusTmt: 0,
    advanceTmt: 0,
    netPayTmt: 6500,
    status: "Garaşylýar",
  },
  {
    id: "pay-mahri",
    fullName: "Mähri Tagandurdyýewa",
    position: "Ofis / Sklad",
    employeeCode: "SK-2024-002",
    department: "Kassa & Ofis",
    baseSalaryTmt: 3500,
    bonusTmt: 300,
    advanceTmt: 0,
    netPayTmt: 3800,
    status: "Garaşylýar",
  },
];

let accountantPayrollExtraAdvance = 0;
let accountantPayrollApproved = false;

function buildAccountantPayrollPayload(): AccountantPayrollResponse {
  const totalAdvance = 12500 + accountantPayrollExtraAdvance;
  const totalSalary = 45000;
  const totalBonus = 8400;
  const netRemaining = Math.max(0, totalSalary + totalBonus - totalAdvance);
  const pendingCount = accountantPayrollApproved ? 0 : 10;

  return {
    kpi: {
      total_salary_tmt: totalSalary,
      employees_count: 10,
      total_bonus_tmt: totalBonus,
      total_advance_tmt: totalAdvance,
      net_remaining_tmt: netRemaining,
    },
    tab_counts: {
      all: 10,
      sellers: 3,
      delivery: 3,
      office: 4,
      pending: pendingCount,
    },
    approved: accountantPayrollApproved,
    employees: accountantPayrollEmployeesState,
    rules: [
      "Awans limiti: Aýyň 15-ne çenli maks. 30%",
      "Satyjy bonusy: Başlygyň goýan satuw düzgüni boýunça",
      "Eltip beriji bonus: her gurnalan mebel üçin +50 TMT",
      "Kassa bonus: Z-atçot we Tiger swerka takyklygy üçin",
    ],
  };
}

let accountantTigerLastSyncShort = "Şu gün, 11:30";
let accountantTigerLastSyncExact = "Şu gün, 11:30:45";

function buildAccountantTigerSyncPayload(): AccountantTigerSyncResponse {
  return {
    synced_percent: 100,
    total_records: 148,
    reconciled_records: 148,
    pending_records: 0,
    last_sync_at: accountantTigerLastSyncShort,
    status: "synced",
    kpi: {
      compared_count: 148,
      matched_count: 148,
      accuracy_label: "100% Gabat gelýär",
      diff_tmt: 0,
      last_sync_short: accountantTigerLastSyncShort,
      last_sync_exact: accountantTigerLastSyncExact,
    },
    tab_counts: {
      all: 148,
      sales: 112,
      expenses: 36,
      inventory: 84,
      mismatched: 0,
    },
    connection: {
      online: true,
      status_pill: "Baglanyşyk: ONLINE (Aktiw)",
      api_server: "192.168.1.50:8080 / TigerREST",
      crm_total_tmt: 285400,
      tiger_total_tmt: 285400,
      diff_tmt: 0,
    },
    records: [
      {
        id: "ts-1024",
        code: "#1024",
        dateTime: "19.12 • 11:45",
        description: "Ugolok Diwan Loft (Sargyt)",
        crmAmountTmt: 8500,
        tigerAmountTmt: 8500,
        tigerId: "FT-0001024",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "sales",
      },
      {
        id: "ts-2400",
        code: "#CK-2400",
        dateTime: "19.12 • 10:15",
        description: "MDF material satyn almak (Çykdajy)",
        crmAmountTmt: -24500,
        tigerAmountTmt: -24500,
        tigerId: "FT-0002400",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "expense",
      },
      {
        id: "ts-1022",
        code: "#1022",
        dateTime: "18.12 • 16:30",
        description: "Aşhana stoly (5 oturgyç) (Sargyt)",
        crmAmountTmt: 4200,
        tigerAmountTmt: 4200,
        tigerId: "FT-0001022",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "sales",
      },
      {
        id: "ts-2395",
        code: "#CK-2395",
        dateTime: "18.12 • 14:00",
        description: "Salon kärendesi (Dekabr)",
        crmAmountTmt: -12000,
        tigerAmountTmt: -12000,
        tigerId: "FT-0002395",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "expense",
      },
      {
        id: "ts-2390",
        code: "#CK-2390",
        dateTime: "17.12 • 17:15",
        description: "Işgär bonus & aýlygy (Batyr K.)",
        crmAmountTmt: -1200,
        tigerAmountTmt: -1200,
        tigerId: "FT-0002390",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "expense",
      },
      {
        id: "ts-2388",
        code: "#CK-2388",
        dateTime: "17.12 • 11:00",
        description: "Ulag we ýangyç çykdajysy",
        crmAmountTmt: -1850,
        tigerAmountTmt: -1850,
        tigerId: "FT-0002388",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "expense",
      },
      {
        id: "ts-1015",
        code: "#1015",
        dateTime: "16.12 • 09:30",
        description: 'Ýatylýan otag "Klassika" (Sargyt)',
        crmAmountTmt: 14500,
        tigerAmountTmt: 14500,
        tigerId: "FT-0001015",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "sales",
      },
      {
        id: "ts-1018",
        code: "#1018",
        dateTime: "15.12 • 10:20",
        description: "Tumboçka MDF (2 sany) (Sargyt)",
        crmAmountTmt: 1600,
        tigerAmountTmt: 1600,
        tigerId: "FT-0001018",
        diffTmt: 0,
        status: "Gabat gelýär",
        category: "inventory",
      },
    ],
    categories: [
      {
        id: "tcat-sales",
        label: "Satuwlar & Gelirler",
        valueLabel: "285 400 TMT / 285 400 TMT",
        percentLabel: "(100% Gabat)",
      },
      {
        id: "tcat-exp",
        label: "Çykdajylar & Tölegler",
        valueLabel: "142 800 TMT / 142 800 TMT",
        percentLabel: "(100% Gabat)",
      },
      {
        id: "tcat-inv",
        label: "Sklad galyndylary",
        valueLabel: "342 sany / 342 sany",
        percentLabel: "(100% Gabat)",
      },
      {
        id: "tcat-pay",
        label: "Işgär zähmet haky",
        valueLabel: "45 000 TMT / 45 000 TMT",
        percentLabel: "(100% Gabat)",
      },
    ],
    alerts: [
      "Ähli kassa we bank amallary gabat geldi.",
      "Sklad galyndylary Logo Tiger bilen deňeşdirildi.",
    ],
  };
}

let accountantReportsState: AccountantReportItem[] = [
  {
    id: "rep-income-tax",
    title: "Girdeji salgydynyň deklarasiýasy (2% / 20%)",
    period: "4-nji çärýek (2026)",
    preparedDate: "18.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Tassyklanan & Tölendi",
    statusVariant: "success",
    actionsLabel: "PDF gör • Çek",
    category: "tax",
    tags: ["4-nji çärýek", "Salgyt"],
  },
  {
    id: "rep-pnl",
    title: "P&L — Girdeji we Çykdajy Hasabaty",
    period: "Dekabr 2026",
    preparedDate: "19.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Taýýar (Tassyklanan)",
    statusVariant: "success",
    actionsLabel: "PDF gör • Eksport",
    category: "financial",
    tags: ["Balans"],
  },
  {
    id: "rep-social",
    title: "Işgär salgydy we Sosial fond (Pensiýa)",
    period: "Dekabr 2026",
    preparedDate: "15.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Tassyklanan & Tölendi",
    statusVariant: "success",
    actionsLabel: "PDF gör • Çek",
    category: "tax",
    tags: ["Salgyt"],
  },
  {
    id: "rep-balance",
    title: "Maliýe balans hasabaty (Balance Sheet)",
    period: "4-nji çärýek (2026)",
    preparedDate: "19.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Taýýar (Audited)",
    statusVariant: "success",
    actionsLabel: "PDF gör • Eksport",
    category: "financial",
    tags: ["4-nji çärýek", "Balans"],
  },
  {
    id: "rep-turnover",
    title: "Söwda we Dolanyşyk Salgyt Hasabaty",
    period: "4-nji çärýek (2026)",
    preparedDate: "16.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Tassyklanan & Tölendi",
    statusVariant: "success",
    actionsLabel: "PDF gör • Çek",
    category: "tax",
    tags: ["4-nji çärýek", "Salgyt"],
  },
  {
    id: "rep-yearly",
    title: "Ýyllyk jemleýji maliýe hasabatlylygy",
    period: "2026-njy ýyl (Prognoz)",
    preparedDate: "19.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Işlenilýär",
    statusVariant: "warning",
    actionsLabel: "Dowam et • Draft",
    category: "financial",
    tags: ["Balans"],
  },
  {
    id: "rep-stat-1k",
    title: "Döwlet Statistika barada hasabat (1-K)",
    period: "4-nji çärýek (2026)",
    preparedDate: "14.12.2026",
    responsible: "Aýjemal G. (Buhgalter)",
    statusLabel: "Tassyklanan & Iberildi",
    statusVariant: "success",
    actionsLabel: "PDF gör • Çap et",
    category: "statistics",
    tags: ["4-nji çärýek"],
  },
];

let accountantTaxSubmitted = false;

function buildAccountantReportsTaxPayload(): AccountantReportsTaxResponse {
  const addedCount = Math.max(0, accountantReportsState.length - 7);
  return {
    kpi: {
      period_label: "Dekabr / 4-nji çärýek",
      period_sub: "4-nji kwartal hasabatlylygy",
      calculated_tax_tmt: 14200,
      paid_tax_tmt: 14200,
      readiness_label: "100% Taýýar",
    },
    tab_counts: {
      all: 12 + addedCount,
      tax: 4 + addedCount,
      financial: 4,
      statistics: 2,
      orders: 2,
    },
    reports: accountantReportsState,
    tax_breakdown: [
      {
        id: "tax-inc",
        label: "Girdeji salgydy (Dekabr)",
        sublabel: "285 400 TMT-dan",
        amountTmt: 5708,
      },
      {
        id: "tax-soc",
        label: "Sosial ätiýaçlandyryş (Pension)",
        sublabel: "Işgär aýlygyndan",
        amountTmt: 6300,
      },
      {
        id: "tax-loc",
        label: "Ýerli salgytlar & Ýygımlar",
        amountTmt: 2192,
      },
    ],
    tax_total_tmt: 14200,
    tax_payment_note: "Döwlet hazynasyna tölendi (Halkbank)",
    tax_submitted: accountantTaxSubmitted,
    deadlines: [
      {
        id: "dl-soc",
        label: "Işgär sosial tölegleri",
        dueLabel: "15-nji dekabr (Tölendi ✓)",
        paid: true,
      },
      {
        id: "dl-inc",
        label: "Girdeji salgydy (Dekabr)",
        dueLabel: "20-nji dekabr (Tölendi ✓)",
        paid: true,
      },
      {
        id: "dl-q4",
        label: "4-nji çärýek hasabaty",
        dueLabel: "25-nji ýanwar (Taýýar)",
        paid: false,
      },
      {
        id: "dl-stat",
        label: "Statistika hasabaty (1-K)",
        dueLabel: "10-njy ýanwar (Taýýar)",
        paid: false,
      },
    ],
    audit_note: "Logo Tiger ERP bilen 100% gabat geldi.",
  };
}

let accountantSettingsState: AccountantSettingsResponse = {
  kpi: {
    fiscal_period: "2026 / Dekabr",
    tiger_api_status: "Baglanan (Online)",
    tiger_api_host: "http://192.168.1.50:8080",
    security_label: "Iki basgançakly (2FA)",
    security_sub: "WhatsApp tassyklama aktiw",
    lang_currency: "Türkmen (TM) / TMT",
  },
  finance: {
    baseCurrency: "Türkmenistan Manady (TMT - TMT)",
    fiscalYearStart: "01.01.2026",
    taxMethod: "Ýönekeýleşdirilen salgyt (2% dolanyşykdan + zähmet haky fondy)",
    payrollDay: "Her aýyň 25-ne",
    autoPushTiger: true,
    autoSendCashier: true,
    alertPendingPayments: true,
  },
  tiger: {
    apiBaseUrl: "http://192.168.1.50:8080/TigerREST",
    apiUser: "SAÝLAN_CRM_API",
    companyNo: "026 (Saýlan Mebel 2020)",
    periodNo: "01 (2026)",
    syncInterval: "Her 15 minutdan (Awto.)",
    connectionOnline: true,
    connectionLabel: "Baglanyşyk tassyklanyldy (Online)",
  },
  configuredAccounts: [
    "Esasy Nagt Kassa (Salon - KS-01)",
    "Halkbank (Hasaplaşyk - № ...450001)",
    "Senagat Bank (Karta/POS - № ...560002)",
    "Ätiýaçlyk we Ulag Kassa (KS-02)",
  ],
  security: {
    fullName: "Aýjemal Gurbanowa",
    position: "Baş buhgalter",
    twoFactorEnabled: true,
    activeSessions: "Windows PC (Aşgabat), iPhone 14 Pro",
  },
  notifications: {
    newSalePayment: true,
    newExpenseRequest: true,
    payrollApproval: true,
    tigerDisbalanceAlert: true,
  },
  backup: {
    lastBackupAt: "Düýn, 23:45",
  },
};

let accountantProfileState: AccountantProfileResponse = {
  fullName: "Aýjemal Gurbanowa",
  employeeCode: "SK-2020-003",
  roleBadge: "Baş buhgalter",
  position: "Baş buhgalter (Maliýe & Audit)",
  phone: "+993 65 33-55-77",
  telegram: "@ayjemal_saylan",
  email: "ayjemal.g@saylanmebel.tm",
  schedule: "Duşenbe–Şenbe, 09:00–18:00",
  startDate: "15 Mart 2020",
  monthlyAccuracyPct: 100,
  monthlySalaryTmt: 6500,
  language: "Türkmençe (TM)",
  lastLogin: "Şu gün, 09:00 (Windows PC — Aşgabat)",
  notifications: {
    whatsappReports: true,
    telegramTigerAlerts: true,
    soundOnPayment: true,
  },
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveDemoRole(username: string): UserRole | null {
  const normalized = username.trim().toLowerCase();
  const digits = normalized.replace(/\D/g, "");

  if (
    normalized.includes("boss") ||
    normalized.includes("baslyk") ||
    normalized === "emp-boss-01" ||
    digits.endsWith("65100001") ||
    digits.endsWith("100001")
  ) {
    return "BOSS";
  }
  if (
    normalized.includes("satyjy") ||
    normalized.includes("seller") ||
    normalized === "emp-satyjy-01" ||
    digits.endsWith("65123456") ||
    digits.endsWith("123456")
  ) {
    return "SATYJY";
  }
  if (
    normalized.includes("kassir") ||
    normalized.includes("cashier") ||
    normalized === "emp-kassir-01" ||
    digits.endsWith("65224466") ||
    digits.endsWith("224466")
  ) {
    return "KASSIR";
  }
  if (
    normalized.includes("buhgalter") ||
    normalized.includes("accountant") ||
    normalized === "emp-buhgalter-01" ||
    digits.endsWith("65335577") ||
    digits.endsWith("335577")
  ) {
    return "BUHGALTER";
  }
  if (
    normalized.includes("eltip") ||
    normalized.includes("delivery") ||
    normalized.includes("ussa") ||
    normalized === "emp-delivery-01" ||
    digits.endsWith("65446688") ||
    digits.endsWith("446688")
  ) {
    return "ELTIP_BERIJI";
  }
  if (
    normalized.includes("hr") ||
    normalized.includes("kadr") ||
    normalized.includes("gozel") ||
    normalized.includes("gözel") ||
    normalized === "emp-hr-02" ||
    digits.endsWith("65778899") ||
    digits.endsWith("778899")
  ) {
    return "HR";
  }
  if (
    normalized.includes("sklad") ||
    normalized.includes("ammar") ||
    normalized.includes("warehouse") ||
    normalized.includes("myrat") ||
    normalized.includes("sk-031") ||
    normalized === "emp-skladcy-01" ||
    digits.endsWith("65889900") ||
    digits.endsWith("889900")
  ) {
    return "SKLADCY";
  }
  if (
    normalized.includes("kommers") ||
    normalized.includes("commercial") ||
    normalized.includes("aman") ||
    normalized.includes("kd-002") ||
    normalized === "emp-commercial-01" ||
    digits.endsWith("65900002") ||
    digits.endsWith("900002")
  ) {
    return "KOMMERSIYA_DIR";
  }
  if (
    normalized.includes("logistik") ||
    normalized.includes("logistics") ||
    normalized.includes("import") ||
    normalized.includes("begenc") ||
    normalized.includes("begenç") ||
    normalized === "emp-logistics-01" ||
    digits.endsWith("65910003") ||
    digits.endsWith("910003")
  ) {
    return "LOGISTIKACY";
  }
  if (
    normalized.includes("upjuncilik") ||
    normalized.includes("üpjünçilik") ||
    normalized.includes("procurement") ||
    normalized.includes("snab") ||
    normalized.includes("guwanc") ||
    normalized.includes("guwanç") ||
    normalized === "emp-procurement-01" ||
    digits.endsWith("65920004") ||
    digits.endsWith("920004")
  ) {
    return "UPJUNCILIK";
  }
  return null;
}

function parseBody<T>(raw: unknown): T {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return (raw || {}) as T;
}

function normalizePath(url?: string): string {
  if (!url) return "";
  const withoutOrigin = url.replace(/^https?:\/\/[^/]+/, "");
  const withoutPrefix = withoutOrigin.replace(/^\/api\/v1/, "");
  const [pathOnly] = withoutPrefix.split("?");
  return pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`;
}

function buildOkResponse<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? "Created" : "OK",
    headers: { "x-mock-fallback": "true" },
    config,
  };
}

function resolveUserFromAuthHeader(config: InternalAxiosRequestConfig): AuthUser | null {
  const authHeader =
    (config.headers?.Authorization as string | undefined) ||
    (config.headers?.authorization as string | undefined);
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();

  const currentUser = useAuthStore.getState().user;
  if (currentUser && token) return currentUser;
  if (!token) return null;

  if (token.includes("boss")) return DEMO_USERS.BOSS;
  if (token.includes("satyjy")) return DEMO_USERS.SATYJY;
  if (token.includes("kassir")) return DEMO_USERS.KASSIR;
  if (token.includes("buhgalter")) return DEMO_USERS.BUHGALTER;
  if (token.includes("eltip")) return DEMO_USERS.ELTIP_BERIJI;
  if (token.includes("hr")) return DEMO_USERS.HR;
  if (token.includes("skladcy")) return DEMO_USERS.SKLADCY;
  if (token.includes("kommersiya")) return DEMO_USERS.KOMMERSIYA_DIR;
  if (token.includes("logistik")) return DEMO_USERS.LOGISTIKACY;
  if (token.includes("upjuncilik")) return DEMO_USERS.UPJUNCILIK;
  return DEMO_USERS.BOSS;
}

/**
 * Structured mock interceptor for Saylan Mebel CRM REST API v1.
 * Mimics production response shapes with a 400ms delay when live endpoints are
 * unreachable or pending backend delivery.
 */
export async function resolveMockResponse(
  error: AxiosError
): Promise<AxiosResponse | null> {
  if (!ENABLE_MOCK_FALLBACK) return null;

  const config = error.config;
  if (!config) return null;

  const status = error.response?.status;
  // Never mask real backend auth/validation/rate-limit rejections
  if (status && [400, 401, 403, 409, 422, 429].includes(status)) {
    return null;
  }

  const method = (config.method || "get").toUpperCase();
  const path = normalizePath(config.url);

  await delay(MOCK_LATENCY_MS);

  const bossMgmtRes = resolveBossManagementMock(method, path, config);
  if (bossMgmtRes) return bossMgmtRes;

  const purchaseRes = resolvePurchaseApprovalMock(method, path, config);
  if (purchaseRes) return purchaseRes;
  const valuationRes = resolveBossValuationMock(method, path, config);
  if (valuationRes) return valuationRes;
  const bossRes = resolveBossMock(method, path, config);
  if (bossRes) return bossRes;

  const directiveStatus = path.match(/^\/boss\/directives\/([^/]+)\/status$/);
  if (method === "PATCH" && directiveStatus) {
    const id = decodeURIComponent(directiveStatus[1]);
    mockDirectives = mockDirectives.map((d) =>
      d.id === id ? { ...d, status: "Tamamlandy" } : d
    );
    return buildOkResponse(config, {
      success: true,
      message: "Görkezme tamamlandy bellendi",
    });
  }

  // 1. Auth endpoints
  if (method === "POST" && path === "/auth/login") {
    const body = parseBody<{ username?: string; password?: string }>(config.data);
    const username = (body.username || "").trim();
    const password = body.password || "";
    const role = resolveDemoRole(username);

    if (!role || !DEMO_PASSWORDS.has(password)) {
      throw new Error("Telefon belgi ýa-da parol nädogry");
    }

    if (!isDemoRoleEnabled(role)) {
      throw new Error("Bu panel wagtlaýynça ýapyk");
    }

    const demoUser = DEMO_USERS[role];
    if (useEmployeeQuickStore.getState().isUserRevoked(demoUser.id, demoUser.phone)) {
      throw new Error("Hasabyňyz wagtlaýynça bloklandy");
    }

    const res: LoginResponse = {
      success: true,
      token: `mock-jwt-${role.toLowerCase()}-${Date.now()}`,
      user: withDemoAccess(demoUser),
    };
    return buildOkResponse(config, res);
  }

  if (method === "GET" && path === "/auth/me") {
    const user = resolveUserFromAuthHeader(config);
    if (!user) {
      throw new Error("Sessiýa tapylmady");
    }
    return buildOkResponse<AuthUser>(config, withDemoAccess(user));
  }

  // 2. Boss / Baslyk endpoints
  if (method === "GET" && path === "/boss/dashboard") {
    const onlineCount = MOCK_ATTENDANCE.filter((a) => a.status !== "Ýok").length;
    const pendingDirectives = mockDirectives.filter(
      (d) => d.status !== "Tamamlandy"
    ).length;

    const payload: BossDashboardResponse = {
      kpi: {
        sales_today: mockBossSalesToday,
        staff_online: {
          online: onlineCount,
          total: MOCK_ATTENDANCE.length,
        },
        net_profit: 16250,
        pending_directives: pendingDirectives,
        sales_delta_percent: 14.2,
        customers: { total: 34, bought: 28, asked: 6 },
        tasks: { done: 24, total: 25 },
        month_net_profit: 92800,
        month_margin_percent: 32.5,
        open_positions: 3,
      },
      category_share: [
        { label: "Myhman otagy", pct: 42 },
        { label: "Ýatylýan otag", pct: 28 },
        { label: "Aşhana", pct: 18 },
        { label: "Şkaflar", pct: 12 },
      ],
      live_staff: MOCK_ATTENDANCE,
      recent_sales: MOCK_CONFIRMED_TRANSACTIONS,
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/boss/directives") {
    return buildOkResponse(config, mockDirectives);
  }

  if (method === "POST" && path === "/boss/directives") {
    const body = parseBody<CreateDirectivePayload>(config.data);
    const matchedEmp = MOCK_EMPLOYEES.find((e) => e.id === body.employee_id);
    const id = `dir-${Date.now()}`;

    const newDirective: Directive = {
      id,
      assignee: matchedEmp ? matchedEmp.name : body.employee_id || "Ähli işgärler",
      assigneeRole: matchedEmp ? matchedEmp.role : "Ähli bölümler",
      text: body.text,
      deadline: body.deadline,
      createdAt: "Häzir",
      author: "Döwran S. (Başlyk)",
      urgent: body.priority === "urgent",
      status: "Garaşýar",
      sentViaWhatsApp: Boolean(body.whatsapp_sync),
    };
    mockDirectives = [newDirective, ...mockDirectives];

    // Mirror directives assigned to sellers or all staff into the seller feed
    if (
      !body.employee_id ||
      body.employee_id === "all" ||
      body.employee_id === "dept-satyjy" ||
      body.employee_id === "emp-1" ||
      matchedEmp?.role === "Satyjy"
    ) {
      const sellerDirective: SellerDirectiveItem = {
        id,
        author: "Döwran S. (Başlyk)",
        authorFullName: "Döwran Saparow (Başlyk)",
        authorEmail: "dowran.saparow@mebel.com",
        createdAt: "Häzir ugratdy",
        isToday: true,
        urgent: body.priority === "urgent",
        deadline: body.deadline,
        status: "Garaşylýar",
        text: body.text,
        sentViaWhatsApp: Boolean(body.whatsapp_sync),
        subSteps: [
          { id: `ss-${Date.now()}-1`, label: "Tabşyrygy ýerine ýetirmek", completed: false },
          { id: `ss-${Date.now()}-2`, label: "Hasabat tabşyrmak", completed: false },
        ],
      };
      mockSellerDirectives = [sellerDirective, ...mockSellerDirectives];
    }

    const res: CreateDirectiveResponse = {
      success: true,
      directive: {
        id,
        status: "pending",
        employee_id: body.employee_id,
        text: body.text,
        priority: body.priority,
        deadline: body.deadline,
        whatsapp_sync: Boolean(body.whatsapp_sync),
        created_at: new Date().toISOString(),
      },
    };
    return buildOkResponse(config, res, 201);
  }

  // 3. Salesperson / Satyjy endpoints
  if (method === "GET" && path === "/seller/dashboard") {
    const pendingTasks = mockSellerTasks.filter((t) => !t.completed).length;
    const payload: SellerDashboardResponse = {
      sales_today: mockSellerSalesToday,
      customers_served: mockSellerCustomersServed,
      pending_tasks: pendingTasks,
      bonus_earned: 1200 + (mockSellerBonusToday - 350),
      sold_count: mockSellerSoldCount,
      bought_count: mockSellerBoughtCount,
      inquiry_count: mockSellerInquiryCount,
      plan_tmt: 25000,
      bonus_today_tmt: mockSellerBonusToday,
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/seller/sales") {
    const items: SellerSaleItem[] = [...mockSellerExtraSales, ...SEEDED_SELLER_SALES];
    const addedCount = mockSellerExtraSales.length;
    const payload: SellerSalesResponse = {
      summary: {
        today_tmt: mockSellerSalesToday,
        today_count: mockSellerSoldCount,
        plan_tmt: 25000,
        monthly_tmt: 114200 + Math.max(0, mockSellerSalesToday - 14200),
        monthly_count: 16 + addedCount,
        ongoing_count: 3 + addedCount,
        cashier_count: 12 + addedCount,
        confirmed_count: 11,
      },
      items,
    };
    return buildOkResponse(config, payload);
  }

  if (method === "POST" && path === "/seller/sales") {
    const body = parseBody<CreateSellerSalePayload>(config.data);
    const item = mockInventory.find((i) => i.id === body.item_id) || mockInventory[0];
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const amountTmt = (item?.priceTmt || 0) * quantity;
    const code = `#${1028 + mockSellerSales.length}`;
    const saleId = `sale-${Date.now()}`;

    if (item) {
      item.stock = Math.max(0, item.stock - quantity);
      item.lowStock = item.stock <= 1;
    }

    mockSellerSalesToday += amountTmt;
    mockBossSalesToday += amountTmt;
    mockSellerSoldCount += quantity;
    mockSellerCustomersServed += 1;
    mockSellerBoughtCount += 1;
    mockSellerBonusToday += Math.round(amountTmt * 0.025);

    const paymentLabel: SaleOrder["paymentMethod"] =
      body.payment_method === "card_terminal"
        ? "Karta terminal"
        : body.payment_method === "card_online"
        ? "Karta (Onlaýn)"
        : "Nagt";

    const newSaleOrder: SaleOrder = {
      id: saleId,
      code,
      productName: item?.name || "Mebel",
      customerName: body.customer_name || "Müşderi",
      customerPhone: body.phone,
      sellerName: "Merdan K.",
      source: "Satyjydan",
      amountTmt,
      paymentMethod: paymentLabel,
      status: "Garaşylýar",
      createdAt: "Häzir",
      logoTigerSynced: false,
    };
    mockSellerSales = [newSaleOrder, ...mockSellerSales];
    mockSellerExtraSales = [
      {
        id: saleId,
        code,
        productName: item?.name || "Mebel",
        customerName: body.customer_name || "Müşderi",
        customerPhone: body.phone,
        amountTmt,
        paymentMethod:
          body.payment_method === "installment"
            ? "Garaşaryna"
            : body.payment_method === "card_terminal" ||
              body.payment_method === "card_online"
            ? "Karta"
            : "Nagt",
        branchCode: body.branch_code,
        orderKind: body.order_kind,
        dateLabel: "Şu gün • Häzir",
        statusLabel: "Kassire iberildi",
        statusVariant: "warning",
        isToday: true,
        bucket: "ongoing",
      },
      ...mockSellerExtraSales,
    ];
    mockPendingPayments = [newSaleOrder, ...mockPendingPayments];

    const res: CreateSellerSaleResponse = {
      success: true,
      sale: {
        id: saleId,
        code,
        customer_name: body.customer_name,
        phone: body.phone,
        item_id: body.item_id,
        quantity,
        amount_tmt: amountTmt,
        payment_method: body.payment_method,
        status: "Kassire iberildi",
        note: body.note,
        created_at: new Date().toISOString(),
      },
    };
    return buildOkResponse(config, res, 201);
  }

  if (method === "POST" && path === "/seller/quick-lead") {
    const body = parseBody<CreateSellerQuickLeadPayload>(config.data);
    const item = mockInventory.find((i) => i.id === body.item_id) || mockInventory[0];
    const leadId = `lead-${Date.now()}`;
    let amountTmt: number | undefined;

    mockSellerCustomersServed += 1;

    if (body.mode === "sale" && item) {
      amountTmt = item.priceTmt;
      const code = `#${1028 + mockSellerSales.length}`;
      item.stock = Math.max(0, item.stock - 1);
      item.lowStock = item.stock <= 1;
      mockSellerSalesToday += item.priceTmt;
      mockBossSalesToday += item.priceTmt;
      mockSellerSoldCount += 1;
      mockSellerBoughtCount += 1;
      mockSellerBonusToday += Math.round(item.priceTmt * 0.025);

      const quickOrder: SaleOrder = {
        id: `sale-${Date.now()}`,
        code,
        productName: item.name,
        customerName: body.customer_name || "Müşderi",
        customerPhone: body.phone,
        sellerName: "Merdan K.",
        source: "Satyjydan",
        amountTmt: item.priceTmt,
        paymentMethod: "Nagt",
        status: "Garaşylýar",
        createdAt: "Häzir",
        logoTigerSynced: false,
      };
      mockSellerSales = [quickOrder, ...mockSellerSales];
      mockPendingPayments = [quickOrder, ...mockPendingPayments];
    } else if (body.mode === "inquiry") {
      mockSellerInquiryCount += 1;
    }

    const res: CreateSellerQuickLeadResponse = {
      success: true,
      lead: {
        id: leadId,
        mode: body.mode,
        status_label: body.status_label,
        item_id: body.item_id,
        phone: body.phone,
        amount_tmt: amountTmt,
        created_at: new Date().toISOString(),
      },
    };
    return buildOkResponse(config, res, 201);
  }

  if (method === "POST" && path === "/seller/customers") {
    const body = parseBody<{ type?: "visit" | "inquiry" }>(config.data);
    mockSellerCustomersServed += 1;
    if (body.type === "inquiry") {
      mockSellerInquiryCount += 1;
    }
    return buildOkResponse(config, { success: true }, 201);
  }

  if (method === "POST" && path === "/auth/change-password") {
    const body = parseBody<ChangePasswordPayload>(config.data);
    if (!body.newPassword || body.newPassword.length < 4) {
      throw new Error("Täze parol azyndan 4 simwol bolmaly");
    }
    return buildOkResponse(config, { success: true });
  }

  if (method === "GET" && path === "/seller/profile") {
    const payload: SellerProfileResponse = {
      ...mockSellerProfile,
      kpi: {
        monthlySalesTmt: 114200 + Math.max(0, mockSellerSalesToday - 14200),
        monthlyBonusTmt: 1200 + Math.max(0, mockSellerBonusToday - 350),
        attendanceDays: mockSellerProfile.kpi.attendanceDays,
      },
    };
    return buildOkResponse(config, payload);
  }

  if (method === "PATCH" && path === "/seller/profile") {
    const body = parseBody<UpdateSellerProfilePayload>(config.data);
    mockSellerProfile = {
      ...mockSellerProfile,
      fullName: body.fullName || mockSellerProfile.fullName,
      phone: body.phone || mockSellerProfile.phone,
      email: body.email || mockSellerProfile.email,
      language: body.language || mockSellerProfile.language,
      avatarUri:
        body.avatarUri !== undefined
          ? body.avatarUri
          : mockSellerProfile.avatarUri,
      twoFactorEnabled:
        typeof body.twoFactorEnabled === "boolean"
          ? body.twoFactorEnabled
          : mockSellerProfile.twoFactorEnabled,
      notifications: body.notifications || mockSellerProfile.notifications,
    };
    return buildOkResponse(config, { success: true, profile: mockSellerProfile });
  }

  if (method === "GET" && path === "/seller/bonuses") {
    const planCurrent = 114200 + Math.max(0, mockSellerSalesToday - 14200);
    const planTarget = 150000;
    const planPct = Math.min(100, Math.round((planCurrent / planTarget) * 100));
    const payload: SellerBonusesResponse = {
      summary: {
        monthly_bonus_tmt: 1200 + Math.max(0, mockSellerBonusToday - 350),
        today_bonus_tmt: mockSellerBonusToday,
        pending_bonus_tmt: 150,
        plan_pct: planPct,
        plan_current_tmt: planCurrent,
        plan_target_tmt: planTarget,
        counts: {
          all: 14,
          today: 2,
          month: 12,
          confirmed: 10,
          pending: 2,
        },
      },
      items: SEEDED_SELLER_BONUSES,
      rates: getDemoSalesTiers().map((t) => ({
        label: `Meýilnama ${t.minPlanPercent}% we ýokary:`,
        rate: `satuwdan ${t.ratePercent}%`,
      })),
      pastMonths: [
        { month: "Noýabr 2026:", value: "1 450 TMT (Tölendi)" },
        { month: "Oktýabr 2026:", value: "1 280 TMT (Tölendi)" },
        { month: "Sentýabr 2026:", value: "1 150 TMT (Tölendi)" },
      ],
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/seller/bonuses/export-pdf") {
    const res: ExportBonusPdfResponse = {
      success: true,
      filename: "Merdan_K_Bonus_Hasabaty_Dekabr_2026.pdf",
      generated_at: new Date().toISOString(),
    };
    return buildOkResponse(config, res);
  }

  if (method === "GET" && path === "/seller/directives") {
    const payload: SellerDirectivesResponse = {
      summary: {
        total: mockSellerDirectives.length,
        urgent: mockSellerDirectives.filter(
          (d) => d.urgent && d.status !== "Tamamlandy"
        ).length,
        in_progress: mockSellerDirectives.filter(
          (d) => d.status === "Ýerine ýetirilýär"
        ).length,
        completed: mockSellerDirectives.filter(
          (d) => d.status === "Tamamlandy"
        ).length,
      },
      items: mockSellerDirectives,
    };
    return buildOkResponse(config, payload);
  }

  const directiveStatusMatch = path.match(/^\/seller\/directives\/([^/]+)\/status$/);
  if (method === "PATCH" && directiveStatusMatch) {
    const directiveId = decodeURIComponent(directiveStatusMatch[1]);
    const body = parseBody<{ status?: SellerDirectiveItem["status"] }>(config.data);
    let updated: SellerDirectiveItem | undefined;
    mockSellerDirectives = mockSellerDirectives.map((d) => {
      if (d.id !== directiveId) return d;
      updated = { ...d, status: body.status || d.status };
      return updated;
    });
    mockDirectives = mockDirectives.map((d) => {
      if (d.id !== directiveId) return d;
      const mappedStatus: Directive["status"] =
        body.status === "Tamamlandy"
          ? "Tamamlandy"
          : body.status === "Ýerine ýetirilýär"
          ? "Ýerine ýetirilýär"
          : "Garaşýar";
      return { ...d, status: mappedStatus };
    });
    return buildOkResponse(config, { success: true, directive: updated });
  }

  const directiveReportMatch = path.match(/^\/seller\/directives\/([^/]+)\/report$/);
  if (method === "POST" && directiveReportMatch) {
    const directiveId = decodeURIComponent(directiveReportMatch[1]);
    const body = parseBody<SubmitDirectiveReportPayload>(config.data);
    let updated: SellerDirectiveItem | undefined;
    mockSellerDirectives = mockSellerDirectives.map((d) => {
      if (d.id !== directiveId) return d;
      updated = {
        ...d,
        status: "Tamamlandy",
        reportNote: body.note,
        subSteps: body.sub_steps || d.subSteps,
        photoProofName: body.photo_name || d.photoProofName,
      };
      return updated;
    });
    mockDirectives = mockDirectives.map((d) =>
      d.id === directiveId ? { ...d, status: "Tamamlandy" } : d
    );
    return buildOkResponse(config, { success: true, directive: updated }, 201);
  }

  if (method === "GET" && path === "/seller/checklist") {
    const completed = mockSellerChecklistTasks.filter(
      (t) => t.status === "Tamamlandy"
    ).length;
    const inProgress = mockSellerChecklistTasks.filter(
      (t) => t.status === "Işlenilýär"
    ).length;
    const pending = mockSellerChecklistTasks.filter(
      (t) => t.status === "Garaşylýar"
    ).length;
    const total = mockSellerChecklistTasks.length;
    const activeTask = mockSellerChecklistTasks.find(
      (t) => t.status === "Işlenilýär"
    );
    const payload: SellerChecklistResponse = {
      summary: {
        total,
        completed,
        in_progress: inProgress,
        pending,
        completion_pct: Math.round((completed / Math.max(total, 1)) * 100),
        active_task_label: activeTask
          ? activeTask.title
          : pending > 0
          ? "Garaşylýan tabşyryk bar"
          : "Ählisi tamamlandy",
      },
      items: mockSellerChecklistTasks,
    };
    return buildOkResponse(config, payload);
  }

  const checklistSubtasksMatch = path.match(/^\/seller\/checklist\/([^/]+)\/subtasks$/);
  if (method === "PATCH" && checklistSubtasksMatch) {
    const taskId = decodeURIComponent(checklistSubtasksMatch[1]);
    const body = parseBody<{ sub_tasks?: SellerChecklistSubTask[] }>(config.data);
    let updated: SellerChecklistTask | undefined;
    mockSellerChecklistTasks = mockSellerChecklistTasks.map((t) => {
      if (t.id !== taskId) return t;
      updated = { ...t, subTasks: body.sub_tasks || t.subTasks };
      return updated;
    });
    return buildOkResponse(config, { success: true, task: updated });
  }

  const checklistCompleteMatch = path.match(/^\/seller\/checklist\/([^/]+)\/complete$/);
  if (method === "POST" && checklistCompleteMatch) {
    const taskId = decodeURIComponent(checklistCompleteMatch[1]);
    const body = parseBody<CompleteChecklistTaskPayload>(config.data);
    let updated: SellerChecklistTask | undefined;
    mockSellerChecklistTasks = mockSellerChecklistTasks.map((t) => {
      if (t.id !== taskId) return t;
      updated = {
        ...t,
        status: "Tamamlandy",
        subtitle: "Häzir tamamlandy • Hasabat tabşyryldy",
        note: body.note || t.note,
        photoProofName: body.photo_name || t.photoProofName,
        subTasks: (body.sub_tasks || t.subTasks).map((s) => ({
          ...s,
          completed: true,
        })),
      };
      return updated;
    });
    mockSellerTasks = mockSellerTasks.map((t) =>
      t.id === taskId ? { ...t, completed: true, completedAt: "Häzir tamam" } : t
    );
    return buildOkResponse(config, { success: true, task: updated }, 201);
  }

  if (method === "GET" && path === "/seller/tasks") {
    return buildOkResponse(config, mockSellerTasks);
  }

  const sellerTaskMatch = path.match(/^\/seller\/tasks\/([^/]+)$/);
  if (method === "PATCH" && sellerTaskMatch) {
    const taskId = decodeURIComponent(sellerTaskMatch[1]);
    const body = parseBody<UpdateSellerTaskPayload>(config.data);
    let updated: ChecklistItem | undefined;

    mockSellerTasks = mockSellerTasks.map((task) => {
      if (task.id !== taskId) return task;
      updated = {
        ...task,
        completed: Boolean(body.completed),
        completedAt: body.completed ? "Häzir tamam" : undefined,
      };
      return updated;
    });

    mockSellerChecklistTasks = mockSellerChecklistTasks.map((task) => {
      if (task.id !== taskId) return task;
      const done = Boolean(body.completed);
      return {
        ...task,
        status: done ? "Tamamlandy" : "Garaşylýar",
        subtitle: done
          ? "Häzir tamamlandy • Check-list bellendi"
          : `Möhleti: ${task.deadlineLabel || "16:00-a çenli"} • Garaşylýar`,
        subTasks: task.subTasks.map((s) => ({ ...s, completed: done })),
      };
    });

    return buildOkResponse(config, {
      success: true,
      task: updated || { id: taskId, title: "", completed: Boolean(body.completed) },
    });
  }

  // 4. Accountant / Buhgalter endpoints
  if (method === "GET" && path === "/accountant/dashboard") {
    const payload = buildAccountantDashboardPayload();
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/accountant/balance") {
    const payload: AccountantBalanceResponse = {
      cash_tmt: 60850,
      bank_tmt: 192650,
      total_balance_tmt: 253500,
      updated_at: new Date().toISOString(),
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/accountant/transactions") {
    return buildOkResponse(config, accountantTransactionsState);
  }

  if (method === "POST" && path === "/accountant/transactions") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const amountNum = Number(body.amountTmt) || 0;
    const category = (body.category || (amountNum >= 0 ? "income" : "expense")) as AccountantTransaction["category"];
    const accountKey = (body.accountKey || "nagt") as AccountantTransaction["accountKey"];
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const nextNum = 2402 + accountantTransactionsState.length;
    const created: AccountantTransaction = {
      id: `am-${Date.now()}`,
      code: `#AM-${nextNum}`,
      dateTime: `19.12 • ${hh}:${mm}`,
      description: String(body.description || "Maliýe amaly"),
      counterparty: String(body.counterparty || "Içerki hasap"),
      accountLabel: String(body.accountLabel || "Esasy Kassa (Nagt)"),
      accountKey,
      amountTmt: amountNum,
      category,
      status: category === "pending" ? "Garaşylýan" : "Tassyklanan",
    };
    accountantTransactionsState = [created, ...accountantTransactionsState];
    accountantBalanceAdjustments[accountKey] =
      (accountantBalanceAdjustments[accountKey] || 0) + amountNum;
    if (amountNum > 0) {
      accountantRevenueDelta += amountNum;
    } else {
      accountantExpenseDelta += Math.abs(amountNum);
    }
    return buildOkResponse(config, { success: true, transaction: created }, 201);
  }

  if (method === "POST" && path === "/accountant/tiger-sync/export") {
    return buildOkResponse(config, {
      success: true,
      fileName: "Saylan_LogoTiger_Swerka_Dekabr2026.pdf",
      message: "Logo Tiger Swerka Atçot (PDF) üstünlikli taýýarlandy",
    });
  }

  if (method === "POST" && path === "/accountant/report/send") {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return buildOkResponse(config, {
      success: true,
      sentAt: `${hh}:${mm}`,
      message: "Dekabr aýynyň maliýe hasabaty Başlyga (Döwran S.) üstünlikli ugradyldy",
    });
  }

  if (method === "GET" && path === "/accountant/accounts") {
    return buildOkResponse(config, buildAccountantAccountsPayload());
  }

  if (method === "POST" && path === "/accountant/accounts") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const cat = body.category === "bank" ? "bank" : "cash";
    const initialBal = Number(body.initialBalanceTmt) || 0;
    const created: AccountantAccountItem = {
      id: `acc-${Date.now()}`,
      name: String(body.name || "Täze hasap"),
      code: String(body.code || (cat === "bank" ? "№ ...000003" : "KS-03")),
      accountTypeLabel: cat === "bank" ? "Bank hasaby" : "Nagt kassa",
      category: cat,
      branchName: String(body.branchName || "Saýlan Baş Salon"),
      balanceTmt: initialBal,
      lastActivityDate: "19.12",
      lastActivityAmountTmt: initialBal,
      lastActivityNote: "(Başlangyç balans)",
      status: "Aktiw",
      statusNote: cat === "bank" ? "(Online)" : "(Deňeşdirilen)",
    };
    accountantAccountsState = [...accountantAccountsState, created];
    return buildOkResponse(config, { success: true, account: created }, 201);
  }

  if (method === "POST" && path === "/accountant/transfers") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const fromId = String(body.fromAccountId || "");
    const toId = String(body.toAccountId || "");
    const amount = Number(body.amountTmt) || 0;
    const note = String(body.note || "Içki transfer");
    const datePart = String(body.dateTime || "19.12.2026 • 13:00").slice(0, 5);

    accountantAccountsState = accountantAccountsState.map((acc) => {
      if (acc.id === fromId) {
        return {
          ...acc,
          balanceTmt: Math.max(0, acc.balanceTmt - amount),
          lastActivityDate: datePart,
          lastActivityAmountTmt: -amount,
          lastActivityNote: `(Transfer)`,
        };
      }
      if (acc.id === toId) {
        return {
          ...acc,
          balanceTmt: acc.balanceTmt + amount,
          lastActivityDate: datePart,
          lastActivityAmountTmt: amount,
          lastActivityNote: `(Inkassasiýa)`,
        };
      }
      return acc;
    });

    const fromAcc = accountantAccountsState.find((a) => a.id === fromId);
    const toAcc = accountantAccountsState.find((a) => a.id === toId);
    const transferId = `TR-${Math.floor(1000 + Math.random() * 9000)}`;

    return buildOkResponse(
      config,
      {
        success: true,
        transferId,
        message: `${transferId} (${note}): ${fromAcc?.name ?? "Hasap"} → ${
          toAcc?.name ?? "Hasap"
        } transferi tassyklamaga iberildi`,
      },
      201
    );
  }

  if (method === "GET" && path === "/accountant/sales-revenue") {
    return buildOkResponse(config, buildAccountantSalesRevenuePayload());
  }

  if (method === "POST" && path === "/accountant/revenue") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const amount = Number(body.amountTmt) || 0;
    const paymentType = (body.paymentType || "Nagt") as AccountantSaleRevenueItem["paymentType"];
    const sellerName = String(body.sellerName || "Merdan K.");
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const nextOrderNum = 1027 + Math.max(0, accountantSalesRevenueState.length - 7);

    const created: AccountantSaleRevenueItem = {
      id: `rev-${Date.now()}`,
      orderCode: `#${nextOrderNum}`,
      dateTime: `19.12 • ${hh}:${mm}`,
      isToday: true,
      productName: String(body.productName || "Mebel sargydy"),
      sellerName,
      customerName: String(body.customerName || "Müşderi"),
      customerPhone: String(body.customerPhone || "+993 65 00-00-00"),
      paymentType,
      paymentLabel: String(
        body.paymentLabel ||
          (paymentType === "Nagt"
            ? "Nagt (Kassa)"
            : paymentType === "Karta"
            ? "Karta (POS)"
            : "Garaşaryna")
      ),
      amountTmt: amount,
      status: paymentType === "Garaşaryna" ? "Garaşylýar" : "Tassyklanan",
    };

    accountantSalesRevenueState = [created, ...accountantSalesRevenueState];
    if (paymentType === "Nagt") {
      accountantSalesExtraCash += amount;
    } else {
      accountantSalesExtraBank += amount;
    }
    const prevSel = accountantSellerExtras[sellerName] || { amount: 0, count: 0 };
    accountantSellerExtras[sellerName] = {
      amount: prevSel.amount + amount,
      count: prevSel.count + 1,
    };

    return buildOkResponse(config, { success: true, item: created }, 201);
  }

  if (method === "GET" && path === "/accountant/expenses") {
    return buildOkResponse(config, buildAccountantExpensesPayload());
  }

  if (method === "POST" && path === "/accountant/expenses") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const amount = Number(body.amountTmt) || 0;
    const category = (body.category ||
      "Materiallar") as AccountantExpenseItem["category"];
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const nextCode = 2401 + Math.max(0, accountantExpensesState.length - 8);

    const created: AccountantExpenseItem = {
      id: `ck-${Date.now()}`,
      code: `#CK-${nextCode}`,
      dateTime: `19.12 • ${hh}:${mm}`,
      isToday: true,
      description: String(body.description || "Operasion çykdajy"),
      supplier: String(body.supplier || "MDF-Turkmen (Sklad)"),
      accountLabel: String(body.accountLabel || "Halkbank (Bank)"),
      category,
      amountTmt: amount,
      status: "Garaşylýar",
      attachmentName: body.attachmentName
        ? String(body.attachmentName)
        : undefined,
    };

    accountantExpensesState = [created, ...accountantExpensesState];
    if (category === "Materiallar") {
      accountantExpensesExtraMaterials += amount;
    } else if (category === "Işgär tölegleri") {
      accountantExpensesExtraPayroll += amount;
    } else {
      accountantExpensesExtraOpex += amount;
    }

    return buildOkResponse(config, { success: true, item: created }, 201);
  }

  if (method === "GET" && path === "/accountant/payroll") {
    return buildOkResponse(config, buildAccountantPayrollPayload());
  }

  if (method === "POST" && path === "/accountant/payroll/approve") {
    accountantPayrollApproved = true;
    accountantPayrollEmployeesState = accountantPayrollEmployeesState.map(
      (emp) => ({
        ...emp,
        status: "Tölenen",
      })
    );
    return buildOkResponse(config, {
      success: true,
      approvedCount: accountantPayrollEmployeesState.length,
      message:
        "Dekabr aýynyň aýlyk we bonus tölegleri (10 işgär) üstünlikli tassyklandy",
    });
  }

  if (method === "POST" && path === "/accountant/payroll/advance") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const employeeId = String(body.employeeId || "");
    const amount = Number(body.amountTmt) || 0;

    let updatedEmployee: AccountantPayrollEmployee | undefined;
    accountantPayrollEmployeesState = accountantPayrollEmployeesState.map(
      (emp) => {
        if (emp.id !== employeeId) return emp;
        const nextAdvance = emp.advanceTmt + amount;
        const nextNet = Math.max(0, emp.baseSalaryTmt + emp.bonusTmt - nextAdvance);
        updatedEmployee = {
          ...emp,
          advanceTmt: nextAdvance,
          netPayTmt: nextNet,
        };
        return updatedEmployee;
      }
    );
    accountantPayrollExtraAdvance += amount;

    return buildOkResponse(
      config,
      {
        success: true,
        employee: updatedEmployee || accountantPayrollEmployeesState[0],
        message: `${
          updatedEmployee?.fullName ?? "Işgär"
        } üçin ${amount.toLocaleString("ru-RU")} TMT awans hasaba alyndy`,
      },
      201
    );
  }

  if (method === "GET" && path === "/accountant/reports-tax") {
    return buildOkResponse(config, buildAccountantReportsTaxPayload());
  }

  if (method === "POST" && path === "/accountant/tax/submit") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    if (body.title) {
      const created: AccountantReportItem = {
        id: `rep-${Date.now()}`,
        title: String(body.title),
        period: String(body.period || "Dekabr 2026"),
        preparedDate: "19.12.2026",
        responsible: "Aýjemal G. (Buhgalter)",
        statusLabel: "Tassyklanan & Tölendi",
        statusVariant: "success",
        actionsLabel: "PDF gör • Çek",
        category: "tax",
        tags: ["4-nji çärýek", "Salgyt"],
      };
      accountantReportsState = [created, ...accountantReportsState];
      return buildOkResponse(
        config,
        {
          success: true,
          report: created,
          message: `"${created.title}" salgyt deklarasiýasy hasaba alyndy`,
        },
        201
      );
    }
    accountantTaxSubmitted = true;
    return buildOkResponse(config, {
      success: true,
      message:
        "Dekabr / 4-nji çärýek salgyt deklarasiýasy (14 200 TMT) tassyklamaga ugradyldy",
    });
  }

  if (method === "GET" && path === "/accountant/settings") {
    return buildOkResponse(config, accountantSettingsState);
  }

  if (method === "PATCH" && path === "/accountant/settings") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    const finance = (body.finance ||
      accountantSettingsState.finance) as AccountantSettingsResponse["finance"];
    const tigerPatch = (body.tiger || {}) as Partial<
      AccountantSettingsResponse["tiger"]
    >;
    const notifications = (body.notifications ||
      accountantSettingsState.notifications) as AccountantSettingsResponse["notifications"];
    const twoFactorEnabled =
      typeof body.twoFactorEnabled === "boolean"
        ? body.twoFactorEnabled
        : accountantSettingsState.security.twoFactorEnabled;

    accountantSettingsState = {
      ...accountantSettingsState,
      kpi: {
        ...accountantSettingsState.kpi,
        security_label: twoFactorEnabled
          ? "Iki basgançakly (2FA)"
          : "Standart (1FA)",
        security_sub: twoFactorEnabled
          ? "WhatsApp tassyklama aktiw"
          : "2FA öçürilen",
      },
      finance,
      tiger: {
        ...accountantSettingsState.tiger,
        ...tigerPatch,
      },
      security: {
        ...accountantSettingsState.security,
        twoFactorEnabled,
      },
      notifications,
    };

    return buildOkResponse(config, {
      success: true,
      settings: accountantSettingsState,
      message: "Buhgalter we Logo Tiger ERP sazlamalary üstünlikli ýatda saklandy",
    });
  }

  if (method === "POST" && path === "/accountant/tiger-test") {
    return buildOkResponse(config, {
      success: true,
      latencyMs: 38,
      message:
        "Logo Tiger REST API baglanyşygy üstünlikli barlandy (Online • 38ms)",
    });
  }

  if (method === "POST" && path === "/accountant/backup") {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const stamp = `Şu gün, ${hh}:${mm}`;
    accountantSettingsState = {
      ...accountantSettingsState,
      backup: {
        lastBackupAt: stamp,
      },
    };
    return buildOkResponse(config, {
      success: true,
      lastBackupAt: stamp,
      fileName: `saylan_crm_backup_2026_12_${hh}${mm}.sql.gz`,
      message: `Ätiýaçlyk nusga (Backup) üstünlikli döredildi (${stamp})`,
    });
  }

  if (method === "GET" && path === "/accountant/profile") {
    return buildOkResponse(config, accountantProfileState);
  }

  if (method === "PATCH" && path === "/accountant/profile") {
    const body = (parseBody(config.data) || {}) as Record<string, unknown>;
    accountantProfileState = {
      ...accountantProfileState,
      fullName: String(body.fullName || accountantProfileState.fullName),
      phone: String(body.phone || accountantProfileState.phone),
      telegram: String(body.telegram || accountantProfileState.telegram),
      email: String(body.email || accountantProfileState.email),
      language:
        body.language === "Rusça (RU)" ? "Rusça (RU)" : "Türkmençe (TM)",
      notifications:
        (body.notifications as AccountantProfileResponse["notifications"]) ||
        accountantProfileState.notifications,
    };
    return buildOkResponse(config, {
      success: true,
      profile: accountantProfileState,
    });
  }

  if (method === "GET" && path === "/accountant/tiger-sync") {
    return buildOkResponse(config, buildAccountantTigerSyncPayload());
  }

  if (method === "POST" && path === "/accountant/tiger-sync/force") {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    accountantTigerLastSyncShort = `Şu gün, ${hh}:${mm}`;
    accountantTigerLastSyncExact = `Şu gün, ${hh}:${mm}:${ss}`;
    return buildOkResponse(config, {
      success: true,
      syncedAt: accountantTigerLastSyncExact,
      message: `Logo Tiger ERP Force Sync tamamlandy (${accountantTigerLastSyncExact}) — 148/148 amal 100% gabat geldi`,
    });
  }

  // 5. Auxiliary endpoints used across panels
  if (method === "GET" && path === "/attendance") {
    return buildOkResponse(config, MOCK_ATTENDANCE);
  }
  if (method === "GET" && path === "/employees") {
    return buildOkResponse(config, MOCK_EMPLOYEES);
  }
  if (method === "GET" && path === "/sales/weekly") {
    return buildOkResponse(config, MOCK_WEEKLY_SALES);
  }
  if (method === "GET" && path === "/delivery/vehicles") {
    return buildOkResponse(config, MOCK_VEHICLES);
  }
  if (method === "GET" && path === "/inventory") {
    const params = (config.params || {}) as {
      category?: string;
      search?: string;
      status?: string;
    };
    const filtered = mockInventory.filter((item) => {
      if (params.category && params.category !== "all" && item.category !== params.category) {
        return false;
      }
      if (params.status === "in_stock" && item.stock < 2) return false;
      if (params.status === "low_stock" && !item.lowStock && item.stock >= 2) return false;
      if (params.status === "on_sale" && !item.onSale) return false;
      const q = (params.search || "").trim().toLowerCase();
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          (item.code || "").toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return buildOkResponse(config, filtered);
  }

  if (method === "POST" && path === "/inventory/reserve") {
    const body = parseBody<{ item_code: string; quantity?: number }>(config.data);
    const found = mockInventory.find(
      (i) => i.code === body.item_code || i.sku === body.item_code || i.id === body.item_code
    );
    const qty = Math.max(1, Number(body.quantity) || 1);
    if (found) {
      const reserved = (found.reservedStock ?? 0) + qty;
      found.reservedStock = Math.min(found.stock, reserved);
      found.activeReservationId = `res-${found.id}-${Date.now()}`;
      return buildOkResponse(config, {
        success: true,
        reservation_id: found.activeReservationId,
        item_code: body.item_code,
        quantity: qty,
        free_stock: Math.max(0, found.stock - found.reservedStock),
        message: `${found.name} (${qty} sany) rezerv edildi`,
      });
    }
    return buildOkResponse(config, {
      success: false,
      reservation_id: "",
      item_code: body.item_code,
      quantity: qty,
      free_stock: 0,
      message: "Haryt tapylmady",
    });
  }

  const releaseReserveMatch = path.match(/^\/inventory\/reserve\/([^/]+)$/);
  if (method === "DELETE" && releaseReserveMatch) {
    const resId = decodeURIComponent(releaseReserveMatch[1]);
    const found = mockInventory.find((i) => i.activeReservationId === resId);
    if (found) {
      found.reservedStock = Math.max(0, (found.reservedStock ?? 1) - 1);
      found.activeReservationId = undefined;
    }
    return buildOkResponse(config, { success: true, message: "Rezerv boşadyldy" });
  }

  const inventoryCodeMatch = path.match(/^\/inventory\/([^/]+)$/);
  if (method === "GET" && inventoryCodeMatch) {
    const code = decodeURIComponent(inventoryCodeMatch[1]);
    const found =
      mockInventory.find(
        (i) => i.code === code || i.id === code || i.sku === code
      ) || mockInventory[0];
    return buildOkResponse(config, found);
  }
  if (method === "GET" && path === "/reclamations") {
    const store = globalThis as unknown as { __mockReclamations?: unknown[] };
    const items = store.__mockReclamations ?? [
      {
        id: "rek-1",
        code: "REK-2026-001",
        orderCode: "#1024",
        branchCode: "MAG-1",
        customerName: "Amanmyrat G.",
        productName: "4 gapyly Şkaf-Kupe",
        kind: "missing_part",
        faultStage: "warehouse",
        status: "open",
        description: "5/5 korobkadaky çep gapy petlýasy ýetmeýär.",
        createdAt: "Şu gün",
      },
    ];
    store.__mockReclamations = items;
    return buildOkResponse(config, { items });
  }

  if (method === "POST" && path === "/reclamations") {
    const body = parseBody<Record<string, string>>(config.data);
    const store = globalThis as unknown as { __mockReclamations?: Record<string, unknown>[] };
    const list = store.__mockReclamations ?? [];
    const created = {
      id: `rek-${Date.now()}`,
      code: `REK-2026-00${list.length + 1}`,
      orderCode: body.order_code || "#1030",
      branchCode: body.branch_code || "MAG-1",
      customerName: body.customer_name || "Müşderi",
      productName: body.product_name || "Mebel",
      kind: body.kind || "damage",
      faultStage: body.fault_stage || "transit",
      status: "open",
      description: body.description || "",
      createdAt: "Häzir",
    };
    store.__mockReclamations = [created, ...list];
    return buildOkResponse(config, { success: true, reclamation: created });
  }

  const resolveRekMatch = path.match(/^\/reclamations\/([^/]+)\/resolve$/);
  if (method === "PATCH" && resolveRekMatch) {
    const id = decodeURIComponent(resolveRekMatch[1]);
    const body = parseBody<{ resolution_note?: string }>(config.data);
    const store = globalThis as unknown as { __mockReclamations?: Record<string, unknown>[] };
    const found = (store.__mockReclamations ?? []).find((r) => r.id === id);
    if (found) {
      found.status = "resolved";
      found.resolutionNote = body.resolution_note || "Çözüldi";
    }
    return buildOkResponse(config, { success: true, message: "Reklamasiýa ýapyldy" });
  }

  if (method === "GET" && path === "/accountant/reconciliation") {
    return buildOkResponse(config, {
      crmVsCashierDiffTmt: 0,
      crmVsTigerDiffTmt: 4500,
      warehouseVsTigerDiffItems: 1,
      overdueTigerQueueCount: 2,
      summaryNote: "1 Kassa doly gabat gelýär; Logo Tiger nobatynda 2 sany 24 sagatdan geçen dokument bar.",
      items: [
        {
          id: "rec-1",
          source: "CRM ↔ Kassa",
          reference: "1 Umumy Kassa",
          detail: "Şu günki ähli nagt we terminal tölegleri gabat gelýär",
          diffLabel: "0 TMT (Gabat)",
          severity: "ok",
        },
        {
          id: "rec-2",
          source: "CRM ↔ Logo Tiger",
          reference: "Sargyt #1028",
          detail: "Kassada tölendi, ýöne heniz Tiger operatory geçirmändir",
          diffLabel: "+4 500 TMT",
          severity: "warning",
        },
        {
          id: "rec-3",
          source: "Sklad ↔ Logo Tiger",
          reference: "SKU-402 (Şkaf-Kupe)",
          detail: "1 Merkezi Skladda 1 sany tapawut bar (inwentarizasiýa barlagy)",
          diffLabel: "-1 sany",
          severity: "danger",
        },
      ],
    });
  }

  if (method === "GET" && path === "/dispatch/orders") {
    return buildOkResponse(config, {
      items: [
        {
          id: "del-1024",
          orderCode: "#1024",
          branchCode: "MAG-1",
          customerName: "Amanmyrat G.",
          customerPhone: "+993 65 44-11-22",
          address: "30-njy mkr, 12-nji jaý",
          floorInfo: "4-nji gat",
          hasElevator: true,
          productName: "4 gapyly Şkaf-Kupe",
          boxesCount: 5,
          needsAssembly: true,
          bucket: "unscheduled",
          statusLabel: "Brigada garaşýar",
          statusVariant: "warning",
        },
        {
          id: "del-1025",
          orderCode: "#1025",
          branchCode: "MAG-2",
          customerName: "Läle N.",
          customerPhone: "+993 62 77-33-10",
          address: "Mir-4, 18-nji jaý",
          floorInfo: "2-nji gat",
          hasElevator: false,
          productName: "Ýumşak Diwan (Loft)",
          boxesCount: 2,
          needsAssembly: false,
          bucket: "today",
          scheduledDate: "2026-12-26",
          timeSlot: "14:00–17:00",
          driverName: "Serdar N.",
          vehiclePlate: "10-AG-345",
          loaderNames: ["Maksat B.", "Eziz O."],
          statusLabel: "Reýsde",
          statusVariant: "info",
        },
      ],
      crew: {
        drivers: [
          { id: "drv-1", name: "Serdar N.", vehiclePlate: "10-AG-345" },
          { id: "drv-2", name: "Döwlet G.", vehiclePlate: "12-AG-118" },
        ],
        loaders: [
          { id: "ldr-1", name: "Maksat B." },
          { id: "ldr-2", name: "Eziz O." },
          { id: "ldr-3", name: "Kemal R." },
        ],
        assemblers: [
          { id: "asm-1", name: "Myrat U." },
          { id: "asm-2", name: "Söhbet A." },
        ],
      },
    });
  }

  if (method === "POST" && path === "/dispatch/trips") {
    return buildOkResponse(config, {
      success: true,
      tripId: `trp-${Date.now()}`,
      message: "Reýs we brigada (Woditel / Ýükçi / Gurnaýjy) tassyklandy",
    });
  }

  if (method === "PATCH" && /^\/dispatch\/orders\/[^/]+\/reschedule$/.test(path)) {
    return buildOkResponse(config, {
      success: true,
      message: "Dostawka täze senä geçirildi",
    });
  }

  if (method === "POST" && /^\/delivery\/trips\/[^/]+\/load-confirm$/.test(path)) {
    return buildOkResponse(config, {
      success: true,
      message: "Ýükçi tarapyndan ýükleme tassyklandy",
    });
  }

  if (method === "POST" && /^\/delivery\/trips\/[^/]+\/fuel-log$/.test(path)) {
    return buildOkResponse(config, {
      success: true,
      message: "Benzin we kilometr hasabaty ýatda saklandy",
    });
  }

  if (method === "POST" && /^\/delivery\/orders\/[^/]+\/assembly-complete$/.test(path)) {
    return buildOkResponse(config, {
      success: true,
      message: "Gurnaýjy tarapyndan gurnama tamamlandy",
    });
  }

  if (method === "GET" && path === "/production/orders") {
    const items = (globalThis as unknown as { __mockProductionOrders?: unknown[] }).__mockProductionOrders ?? [
      {
        id: "prd-101",
        code: "PRD-101",
        orderCode: "#1031",
        branchCode: "MAG-1",
        orderKind: "custom",
        customerName: "Amanmyrat G.",
        customerPhone: "+993 65 44-11-22",
        productName: "Aşhana garnitury (Burçly 3.4m)",
        stage: "measuring",
        dimensionsSpec: "Ini 340 sm × Boýy 245 sm × Çuňlugy 60 sm",
        materialNotes: "MDF 18mm ak mat, Blum petlýa",
        dueDate: "2027-01-08",
        createdAt: "Şu gün",
      },
      {
        id: "prd-102",
        code: "PRD-102",
        orderCode: "#1029",
        branchCode: "MAG-2",
        orderKind: "production",
        customerName: "Läle N.",
        customerPhone: "+993 62 77-33-10",
        productName: "4 gapyly Şkaf-Kupe (Aýnaly)",
        stage: "cutting",
        dimensionsSpec: "260 × 240 × 62 sm",
        materialNotes: "LDSP dub sonoma, alýumin profil",
        drawingName: "skaf-kupe-102.pdf",
        dueDate: "2027-01-04",
        createdAt: "Düýn",
      },
    ];
    (globalThis as unknown as { __mockProductionOrders?: unknown[] }).__mockProductionOrders = items;
    return buildOkResponse(config, { items });
  }

  if (method === "POST" && path === "/production/orders") {
    const body = parseBody<Record<string, string>>(config.data);
    const store = globalThis as unknown as { __mockProductionOrders?: Record<string, unknown>[] };
    const list = store.__mockProductionOrders ?? [];
    const nextNum = 103 + list.length;
    const created = {
      id: `prd-${nextNum}`,
      code: `PRD-${nextNum}`,
      orderCode: body.order_code || `#${1030 + list.length}`,
      branchCode: body.branch_code || "MAG-1",
      orderKind: body.order_kind || "custom",
      customerName: body.customer_name || "Müşderi",
      customerPhone: body.customer_phone || "",
      productName: body.product_name || "Individual mebel",
      stage: body.order_kind === "production" ? "cutting" : "measuring",
      dimensionsSpec: body.dimensions_spec || "",
      materialNotes: body.material_notes || "",
      dueDate: body.due_date || "—",
      createdAt: "Häzir",
    };
    store.__mockProductionOrders = [created, ...list];
    return buildOkResponse(config, { success: true, order: created });
  }

  const prodStageMatch = path.match(/^\/production\/orders\/([^/]+)\/stage$/);
  if (method === "PATCH" && prodStageMatch) {
    const id = decodeURIComponent(prodStageMatch[1]);
    const body = parseBody<Record<string, string>>(config.data);
    const store = globalThis as unknown as { __mockProductionOrders?: Record<string, unknown>[] };
    const list = store.__mockProductionOrders ?? [];
    const found = list.find((i) => i.id === id);
    if (found) {
      if (body.stage) found.stage = body.stage;
      if (body.dimensions_spec !== undefined) found.dimensionsSpec = body.dimensions_spec;
      if (body.material_notes !== undefined) found.materialNotes = body.material_notes;
    }
    return buildOkResponse(config, { success: true, order: found });
  }

  const prodDrawingMatch = path.match(/^\/production\/orders\/([^/]+)\/drawing$/);
  if (method === "POST" && prodDrawingMatch) {
    const id = decodeURIComponent(prodDrawingMatch[1]);
    const store = globalThis as unknown as { __mockProductionOrders?: Record<string, unknown>[] };
    const found = (store.__mockProductionOrders ?? []).find((i) => i.id === id);
    const name = "cyzgy.pdf";
    if (found) found.drawingName = name;
    return buildOkResponse(config, { success: true, drawingName: name });
  }

  if (method === "GET" && path === "/checklists/kassir") {
    return buildOkResponse(config, MOCK_CASHIER_CHECKLIST);
  }
  if (method === "GET" && path === "/checklists/eltip_beriji") {
    return buildOkResponse(config, MOCK_DELIVERY_CHECKLIST);
  }
  if (method === "GET" && path === "/cashier/dashboard") {
    const payload: CashierDashboardResponse = {
      kpi: {
        total_register_tmt: mockCashierCashTmt + mockCashierCardTmt,
        cash_tmt: mockCashierCashTmt,
        card_tmt: mockCashierCardTmt,
        pending_count: mockPendingPayments.length,
        pending_total_tmt: mockCashierPendingTotalTmt,
        confirmed_receipts_count: mockCashierReceiptsCount,
        tiger_sync_percent: 100,
        reconciled_status: "Gabat gelýär",
        reconciled_subtitle: "Logo Tiger bilen 100% deň",
      },
      tiger_sync: {
        synced: true,
        status_title: "Logo Tiger bilen deňeşdirme (Swerka) tamam",
        last_sync_time: mockCashierLastSyncTime,
      },
      pending_payments: mockPendingPayments,
      recent_transactions: mockCashierTransactions,
    };
    return buildOkResponse(config, payload);
  }

  const cashierAcceptMatch = path.match(/^\/cashier\/payments\/([^/]+)\/accept$/);
  if (method === "POST" && cashierAcceptMatch) {
    const orderId = decodeURIComponent(cashierAcceptMatch[1]);
    const target = mockPendingPayments.find(
      (item) => item.id === orderId || item.code === orderId
    );
    if (!target) {
      return buildOkResponse(config, { success: false }, 404);
    }
    mockPendingPayments = mockPendingPayments.filter((item) => item.id !== target.id);
    mockCashierPendingTotalTmt = Math.max(0, mockCashierPendingTotalTmt - target.amountTmt);
    if (target.paymentMethod === "Nagt") {
      mockCashierCashTmt += target.amountTmt;
    } else {
      mockCashierCardTmt += target.amountTmt;
    }
    mockCashierReceiptsCount += 1;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const receipt: SaleOrder = {
      ...target,
      id: `chk-${Date.now()}`,
      code: `#${String(990 + mockCashierTransactions.length).padStart(4, "0")}`,
      sellerName: target.sellerName.replace(" (Satyjy)", ""),
      status: "Tassyklandy",
      createdAt: `${hh}:${mm}`,
      logoTigerSynced: true,
    };
    mockCashierTransactions = [receipt, ...mockCashierTransactions];
    const response: AcceptCashierPaymentResponse = {
      success: true,
      receipt,
      tiger_synced: true,
    };
    return buildOkResponse(config, response, 201);
  }

  if (method === "POST" && path === "/cashier/payments/manual") {
    const body = parseBody<CreateManualCashierPaymentPayload>(config.data);
    const amountNum = Number(body.amountTmt) || 0;
    const methodLabel = body.paymentMethod === "Karta terminal" ? "Karta terminal" : "Nagt";
    if (methodLabel === "Nagt") {
      mockCashierCashTmt += amountNum;
    } else {
      mockCashierCardTmt += amountNum;
    }
    mockCashierReceiptsCount += 1;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const receipt: SaleOrder = {
      id: `manual-${Date.now()}`,
      code: `#${String(990 + mockCashierTransactions.length).padStart(4, "0")}`,
      productName: (body.productName || "Mebel söwdasy").trim(),
      customerName: (body.customerName || "Dükandaky müşderi").trim(),
      customerPhone: "+993 65 00-00-00",
      sellerName: "Aýna M.",
      source: "Satyjydan",
      amountTmt: amountNum,
      paymentMethod: methodLabel,
      status: "Tassyklandy",
      createdAt: `${hh}:${mm}`,
      logoTigerSynced: true,
    };
    mockCashierTransactions = [receipt, ...mockCashierTransactions];
    const response: AcceptCashierPaymentResponse = {
      success: true,
      receipt,
      tiger_synced: true,
    };
    return buildOkResponse(config, response, 201);
  }

  if (method === "GET" && path === "/cashier/tiger-sync") {
    const payload: CashierTigerSyncDetailResponse = {
      summary: {
        status_label: "Gabat gelýär",
        status_subtitle: "100% deňeşdirildi • 0 tapawut",
        crm_receipts_count: mockCashierReceiptsCount,
        crm_total_tmt: mockCashierCashTmt + mockCashierCardTmt,
        tiger_synced_count: mockCashierReceiptsCount,
        tiger_synced_pct: 100,
        last_sync_label: `${mockCashierTigerLastRunTime} (Şu gün)`,
        next_sync_label: "Indiki awtomatiki: 20:00-da",
        counts: {
          all: mockCashierReceiptsCount,
          matched: mockCashierReceiptsCount,
          mismatch: 0,
          pending: 0,
        },
      },
      integration: {
        erp_status: "Logo Tiger ERP: Birikdirildi (Online)",
        api_status: "MSSQL Server / API: Gabat gelýär (100%)",
        last_sync_full: `Soňky sinhr.: Şu gün, ${mockCashierTigerLastRunTime}`,
        online: true,
      },
      records: SEEDED_TIGER_SYNC_RECORDS,
      stock_comparison: [
        { id: "stk-1", category: "Diwanlar", crmCount: 12, tigerCount: 12 },
        { id: "stk-2", category: "Krowatlar", crmCount: 8, tigerCount: 8 },
        { id: "stk-3", category: "Stollar", crmCount: 15, tigerCount: 15 },
        { id: "stk-4", category: "Şkaflar", crmCount: 6, tigerCount: 6 },
      ],
    };
    return buildOkResponse(config, payload);
  }

  if (method === "POST" && (path === "/cashier/tiger-sync" || path === "/cashier/tiger-sync/run")) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    mockCashierLastSyncTime = `${hh}:${mm}`;
    mockCashierTigerLastRunTime = `${hh}:${mm}`;
    const response: CashierTigerSyncResponse = {
      success: true,
      last_sync_time: mockCashierLastSyncTime,
      synced_percent: 100,
      message: "Logo Tiger swerka 100% gabat geldi (0 tapawut)",
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/cashier/tiger-sync/export") {
    const response: CashierTigerSyncExportResponse = {
      success: true,
      filename: `saylan-logo-tiger-swerka-${new Date().toISOString().slice(0, 10)}.xlsx`,
      generated_at: new Date().toISOString(),
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/cashier/profile") {
    return buildOkResponse(config, mockCashierProfile);
  }

  if (method === "PATCH" && path === "/cashier/profile") {
    const body = parseBody<UpdateCashierProfilePayload>(config.data);
    mockCashierProfile = {
      ...mockCashierProfile,
      ...body,
      notifications: {
        ...mockCashierProfile.notifications,
        ...(body.notifications || {}),
      },
    };
    return buildOkResponse(config, {
      success: true,
      profile: mockCashierProfile,
    });
  }

  if (method === "GET" && path === "/cashier/settings") {
    return buildOkResponse(config, mockCashierSettings);
  }

  if (method === "PATCH" && path === "/cashier/settings") {
    const body = parseBody<UpdateCashierSettingsPayload>(config.data);
    mockCashierSettings = {
      ...mockCashierSettings,
      ...body,
    };
    return buildOkResponse(config, {
      success: true,
      settings: mockCashierSettings,
    });
  }

  if (method === "POST" && path === "/cashier/printer/test") {
    const response: CashierPrinterTestResponse = {
      success: true,
      printer: mockCashierSettings.receiptPrinter,
      printed_at: new Date().toISOString(),
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/cashier/bonuses") {
    const payload: CashierBonusesResponse = {
      summary: {
        monthly_total_tmt: 950,
        today_delta_tmt: 100,
        today_delta_label: "şu günki swerkadan",
        today_earned_tmt: 100,
        today_subtitle: "14 çek • 0 tapawut (Logo Tiger)",
        accuracy_pct: 100,
        accuracy_subtitle: "Tapawutsyz kassa • 17 gün yzygiderli",
        payout_date_label: "01 Ýanwar",
        payout_subtitle: "Aýlyk bilen bilelikde berilýär",
        plan_current_tmt: 950,
        plan_target_tmt: 1500,
        plan_pct: 63,
        motivation_note:
          "Ýene 11 gün tapawutsyz Z-Atçot ýapsaňyz +250 TMT goşmaça sylag!",
        counts: {
          all: 14,
          cashier_sync: 11,
          boss_award: 3,
        },
      },
      items: [
        {
          id: "cb-1",
          dateAction: "17 Dek • Swerka",
          reason: "Logo Tiger 100% gabat gelýän swerka (0 tapawut)",
          amountTmt: 50,
          category: "cashier_sync",
          status: "Tassyklanan",
        },
        {
          id: "cb-2",
          dateAction: "17 Dek • Check-list",
          reason: "Gündelik kassa check-listini doly ýerine ýetirmek",
          amountTmt: 50,
          category: "cashier_sync",
          status: "Tassyklanan",
        },
        {
          id: "cb-3",
          dateAction: "16 Dek • Z-Atçot",
          reason: "Z-Atçoty wagtynda we ýalňyşsyz ýapmak",
          amountTmt: 50,
          category: "cashier_sync",
          status: "Tassyklanan",
        },
        {
          id: "cb-4",
          dateAction: "15 Dek • Sylag",
          reason: "Başlygyň ýörite sylagy (Gijikmesiz we takyk hepde)",
          amountTmt: 200,
          category: "boss_award",
          status: "Tassyklanan",
        },
        {
          id: "cb-5",
          dateAction: "12 Dek • Swerka",
          reason: "Uly söwda güni (25+ çek, 0 tapawut)",
          amountTmt: 100,
          category: "cashier_sync",
          status: "Tassyklanan",
        },
      ],
      rules: [
        { label: "Logo Tiger 100% takyk swerka:", value: "+50 TMT" },
        { label: "Gündelik kassa check-list (100%):", value: "+50 TMT" },
        { label: "Z-Atçoty wagtynda ýapmak:", value: "+50 TMT" },
        { label: "Tapawutsyz hepde sylagy:", value: "+200 TMT" },
      ],
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/cashier/bonuses/export-pdf") {
    const response: ExportBonusPdfResponse = {
      success: true,
      filename: `saylan-kassir-bonus-dekabr-2026.pdf`,
      generated_at: new Date().toISOString(),
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/cashier/checklist") {
    const total = mockCashierChecklistTasks.length;
    const completed = mockCashierChecklistTasks.filter(
      (t) => t.status === "Tamamlandy"
    ).length;
    const pending = total - completed;
    const pct = Math.round((completed / Math.max(total, 1)) * 100);
    const closingAllDone = mockCashierChecklistTasks
      .filter((t) => t.phase === "closing")
      .every((t) => t.status === "Tamamlandy");

    const payload: CashierChecklistResponse = {
      summary: {
        completed,
        total,
        completion_pct: pct,
        pending,
        opening_status: "Tamamlandy",
        opening_subtitle: "Sagat 08:55-de tassyklanyldy",
        sync_status: "100% tassyklanan",
        sync_subtitle: "Ähli tölegler we Logo Tiger deň",
        closing_status: closingAllDone ? "Tamamlandy" : "Garaşylýar",
        closing_subtitle: closingAllDone
          ? "Gün ahyry barlagy tassyklanyldy"
          : "Z-Atçotdan öň ýerine ýetirilmeli",
        counts: {
          all: total,
          morning: mockCashierChecklistTasks.filter((t) => t.phase === "morning").length,
          midday: mockCashierChecklistTasks.filter((t) => t.phase === "midday").length,
          closing: mockCashierChecklistTasks.filter((t) => t.phase === "closing").length,
        },
      },
      items: mockCashierChecklistTasks,
    };
    return buildOkResponse(config, payload);
  }

  const cashierChecklistCompleteMatch = path.match(
    /^\/cashier\/checklist\/([^/]+)\/complete$/
  );
  if (method === "POST" && cashierChecklistCompleteMatch) {
    const taskId = decodeURIComponent(cashierChecklistCompleteMatch[1]);
    const body = parseBody<CompleteCashierChecklistPayload>(config.data);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    let updated: CashierChecklistTask | undefined;

    mockCashierChecklistTasks = mockCashierChecklistTasks.map((task) => {
      if (task.id !== taskId) return task;
      updated = {
        ...task,
        status: "Tamamlandy",
        subtitle: `Sagat ${hh}:${mm} • Tassyklanyldy`,
        note: body.note || task.note,
        photoName: body.photo_name || task.photoName,
        subSteps: (body.sub_steps || task.subSteps).map((s) => ({
          ...s,
          completed: true,
        })),
      };
      return updated;
    });

    return buildOkResponse(config, { success: true, task: updated }, 201);
  }

  if (method === "GET" && path === "/cashier/z-report") {
    const openingBalance = 2000;
    const onlineSales = 1600;
    const posSales = Math.max(0, mockCashierCardTmt - onlineSales);
    const totalSales = mockCashierCashTmt + mockCashierCardTmt;
    const payload: CashierZReportResponse = {
      kpi: {
        total_today_tmt: totalSales,
        cash_tmt: mockCashierCashTmt,
        card_tmt: mockCashierCardTmt,
        receipts_count: mockCashierReceiptsCount,
        register_status: mockCashierZReportClosed ? "Ýapyk (Arhiw)" : "Açyk (08:55-den)",
        register_subtitle: mockCashierZReportClosed
          ? "Gün ahyry Z-Atçot ýapyldy"
          : "Gündelik amallar dowam edýär",
        z_report_status: mockCashierZReportClosed ? "Ýapyldy" : "Garaşylýar",
        z_report_subtitle: mockCashierZReportClosed
          ? "Logo Tiger-a we arhiwe geçirildi"
          : "Gün ahyrynda ýapylmaly",
        is_closed: mockCashierZReportClosed,
      },
      breakdown: {
        opening_balance_tmt: openingBalance,
        opening_time_label: "Sagat 08:55",
        cash_sales_tmt: mockCashierCashTmt,
        cash_orders_count: 9,
        pos_sales_tmt: posSales,
        pos_orders_count: 4,
        online_sales_tmt: onlineSales,
        online_orders_count: 1,
        total_sales_tmt: totalSales,
        total_orders_count: mockCashierReceiptsCount,
        expected_cash_drawer_tmt: openingBalance + mockCashierCashTmt,
      },
      recent_operations: [
        {
          id: "zop-1024",
          orderCode: "#1024",
          productName: "Ugolok Diwan Loft",
          paymentMethod: "Nagt",
          amountTmt: 8500,
          timeLabel: "18:20",
        },
        {
          id: "zop-1025",
          orderCode: "#1025",
          productName: "Ýatylýan mebel MDF",
          paymentMethod: "Karta (Onlaýn)",
          amountTmt: 5700,
          timeLabel: "16:45",
        },
        {
          id: "zop-1026",
          orderCode: "#1026",
          productName: "Aşhana stoly (6 oturgyç)",
          paymentMethod: "Karta terminal",
          amountTmt: 4200,
          timeLabel: "15:12",
        },
        {
          id: "zop-1027",
          orderCode: "#1027",
          productName: "Tumboçka MDF (2 sany)",
          paymentMethod: "Nagt",
          amountTmt: 1600,
          timeLabel: "14:30",
        },
      ],
      pre_close_checks: [
        {
          id: "pcc-1",
          label: "Ähli garaşylýan tölegler tassyklanyldy (4/4)",
          done: true,
        },
        {
          id: "pcc-2",
          label: "Logo Tiger bilen swerka edildi (100% gabat gelýär)",
          done: true,
        },
        {
          id: "pcc-3",
          label: `Kassadaky nagt pul barlanyldy (${mockCashierCashTmt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT)`,
          done: true,
        },
        {
          id: "pcc-4",
          label: "Kassa check-listi tamamlandy (4/4)",
          done: true,
        },
      ],
      archive: mockCashierZReportArchive,
    };
    return buildOkResponse(config, payload);
  }

  if (method === "GET" && path === "/cashier/x-report") {
    const openingBalance = 2000;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const payload: CashierXReportResponse = {
      report_id: `X-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${hh}${mm}`,
      generated_at: `17 Dekabr 2026 • ${hh}:${mm}`,
      opening_balance_tmt: openingBalance,
      cash_sales_tmt: mockCashierCashTmt,
      card_sales_tmt: mockCashierCardTmt,
      total_sales_tmt: mockCashierCashTmt + mockCashierCardTmt,
      receipts_count: mockCashierReceiptsCount,
      expected_drawer_tmt: openingBalance + mockCashierCashTmt,
    };
    return buildOkResponse(config, payload);
  }

  if (method === "POST" && path === "/cashier/z-report/close") {
    mockCashierZReportClosed = true;
    const reportId = `Z-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    if (!mockCashierZReportArchive.some((a) => a.id === reportId)) {
      mockCashierZReportArchive = [
        {
          id: reportId,
          dateLabel: `${dayLabel()} (Şu gün)`,
          closedAt: `${hh}:${mm}`,
          cashierName: "Aýna M.",
          receiptsCount: mockCashierReceiptsCount,
          totalTmt: mockCashierCashTmt + mockCashierCardTmt,
          cashTmt: mockCashierCashTmt,
          cardTmt: mockCashierCardTmt,
          status: "Arhiwde • Logo Tiger",
        },
        ...mockCashierZReportArchive,
      ];
    }
    const response: CloseCashierZReportResponse = {
      success: true,
      report_id: reportId,
      total_tmt: mockCashierCashTmt + mockCashierCardTmt,
      receipts_count: mockCashierReceiptsCount,
      archived_at: new Date().toISOString(),
    };
    return buildOkResponse(config, response, 201);
  }

  if (method === "GET" && path === "/cashier/pending-payments") {
    const productDetailsMap: Record<string, string> = {
      "ord-1024": "Ugolok Diwan Loft (Çal reňk)",
      "ord-1025": "Ýatylýan mebel MDF (Ak / Hoz)",
      "ord-1026": "Aşhana stoly (6 oturgyç, Tebigy agaç)",
      "ord-1027": "Tumboçka MDF (2 sany, Çal)",
    };

    const items: CashierPendingPaymentItem[] = mockPendingPayments.map((order, idx) => ({
      ...order,
      productDetail: productDetailsMap[order.id] || order.productName,
      stockStatus: "Rezerw edildi (Bron)",
      deliveryFeeLabel: "Mugt",
      sourceLabel:
        order.source === "Web-saýtdan"
          ? "Çeşme: Web-saýt (AI)"
          : `Satyjy: ${order.sellerName.replace(" (Satyjy)", "")}`,
      isCurrent: idx === 0,
    }));

    const sellerItems = items.filter((i) => i.source === "Satyjydan");
    const webItems = items.filter((i) => i.source === "Web-saýtdan");
    const webTotal = webItems.reduce((sum, i) => sum + i.amountTmt, 0);
    const sellerTotal = Math.max(0, mockCashierPendingTotalTmt - webTotal);

    const payload: CashierPendingPaymentsResponse = {
      summary: {
        pending_count: items.length,
        pending_total_tmt: mockCashierPendingTotalTmt,
        seller_count: sellerItems.length,
        seller_total_tmt: sellerTotal,
        seller_names_label: "Merdan, Jemal",
        web_count: webItems.length,
        web_total_tmt: webTotal,
        avg_wait_minutes: items.length > 0 ? 6 : 0,
      },
      items,
    };
    return buildOkResponse(config, payload);
  }

  const cashierConfirmMatch = path.match(/^\/cashier\/payments\/([^/]+)\/confirm$/);
  if (method === "POST" && cashierConfirmMatch) {
    const orderId = decodeURIComponent(cashierConfirmMatch[1]);
    const body = parseBody<ConfirmCashierPaymentPayload>(config.data);
    const target = mockPendingPayments.find(
      (item) => item.id === orderId || item.code === orderId
    );
    if (!target) {
      return buildOkResponse(config, { success: false }, 404);
    }
    mockPendingPayments = mockPendingPayments.filter((item) => item.id !== target.id);
    mockCashierPendingTotalTmt = Math.max(0, mockCashierPendingTotalTmt - target.amountTmt);

    const chosenMethod = body.payment_method || "Nagt";
    if (chosenMethod === "Nagt") {
      mockCashierCashTmt += target.amountTmt;
    } else {
      mockCashierCardTmt += target.amountTmt;
    }
    mockCashierReceiptsCount += 1;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const normalizedMethod: SaleOrder["paymentMethod"] =
      chosenMethod === "Nagt"
        ? "Nagt"
        : chosenMethod === "Bank geçirim"
        ? "Karta (Onlaýn)"
        : "Karta terminal";

    const receipt: SaleOrder = {
      ...target,
      id: `chk-${Date.now()}`,
      code: `#${String(990 + mockCashierTransactions.length).padStart(4, "0")}`,
      sellerName: target.sellerName.replace(" (Satyjy)", ""),
      paymentMethod: normalizedMethod,
      status: "Tassyklandy",
      createdAt: `${hh}:${mm}`,
      logoTigerSynced: Boolean(body.sync_logo_tiger ?? true),
    };
    mockCashierTransactions = [receipt, ...mockCashierTransactions];
    const response: AcceptCashierPaymentResponse = {
      success: true,
      receipt,
      tiger_synced: Boolean(body.sync_logo_tiger ?? true),
    };
    return buildOkResponse(config, response, 201);
  }

  const cashierRejectMatch = path.match(/^\/cashier\/payments\/([^/]+)\/reject$/);
  if (method === "POST" && cashierRejectMatch) {
    const orderId = decodeURIComponent(cashierRejectMatch[1]);
    parseBody<RejectCashierPaymentPayload>(config.data);
    const target = mockPendingPayments.find(
      (item) => item.id === orderId || item.code === orderId
    );
    if (!target) {
      return buildOkResponse(config, { success: false, order_id: orderId }, 404);
    }
    mockPendingPayments = mockPendingPayments.filter((item) => item.id !== target.id);
    mockCashierPendingTotalTmt = Math.max(0, mockCashierPendingTotalTmt - target.amountTmt);
    const response: RejectCashierPaymentResponse = {
      success: true,
      order_id: target.id,
    };
    return buildOkResponse(config, response, 200);
  }
  if (method === "GET" && path === "/cashier/transactions") {
    return buildOkResponse(config, mockCashierTransactions);
  }
  if (method === "GET" && path === "/delivery/dashboard") {
    const completedOrders = mockDeliveryOrders.filter(
      (o) => o.status === "Gurnaldy"
    ).length;
    const inTransitOrders = mockDeliveryOrders.filter(
      (o) => o.status === "Ýolda"
    ).length;
    const pendingOrders = mockDeliveryOrders.filter(
      (o) => o.status === "Ýüklenen"
    ).length;
    const installedPhotoCount = mockDeliveryOrders.filter(
      (o) => o.hasPhotoProof
    ).length;
    const dailyDistanceKm = mockDeliveryOrders.reduce(
      (sum, o) => sum + o.distanceKm,
      0
    );

    const response: DeliveryDashboardResponse = {
      kpi: {
        todayTotalOrders: mockDeliveryOrders.length,
        completedOrders,
        inTransitOrders,
        pendingOrders,
        loadedFurnitureSets: 4,
        loadedFurnitureSummary: "Ugolok diwan, krowat, şkaf, stol",
        installedPhotoCount,
        dailyDistanceKm,
        vehicleRouteSummary: "Aşgabat şäheri • Toyota HiAce",
        satisfactionPct: 100,
        todayBonusTmt: 150,
        ordersBadgeCount: inTransitOrders + pendingOrders,
        photosBadgeCount: installedPhotoCount,
      },
      orders: mockDeliveryOrders.map((o) => ({ ...o })),
      checklist: mockDeliveryChecklist.map((c) => ({ ...c })),
    };
    return buildOkResponse(config, response);
  }

  const deliveryStepMatch = path.match(/^\/delivery\/orders\/([^/]+)\/step$/);
  if (method === "PATCH" && deliveryStepMatch) {
    const orderId = decodeURIComponent(deliveryStepMatch[1]);
    const body = parseBody<DeliveryOrderStepPayload>(config.data);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;

    let updatedOrder: DeliveryOrder | null = null;
    const applyStep = (order: DeliveryOrder): DeliveryOrder => {
      if (order.id !== orderId && order.code !== orderId) {
        return order;
      }
      let next: DeliveryOrder;
      if (body.step === "loaded") {
        next = {
          ...order,
          status: order.status === "Ammarda" ? "Ýüklenen" : order.status,
          loadedAt: order.loadedAt || timeStr,
        };
      } else if (body.step === "departed") {
        next = {
          ...order,
          status: order.status === "Gurnaldy" ? "Gurnaldy" : "Ýolda",
          loadedAt: order.loadedAt || timeStr,
          departedAt: timeStr,
        };
      } else if (body.step === "photo_uploaded") {
        next = {
          ...order,
          hasPhotoProof: true,
          photoCount: order.photoCount + 1,
          photoUploadedAt: timeStr,
        };
      } else {
        next = {
          ...order,
          status: "Gurnaldy",
          loadedAt: order.loadedAt || timeStr,
          departedAt: order.departedAt || timeStr,
          installedAt: timeStr,
          hasPhotoProof: true,
          photoCount: Math.max(1, order.photoCount),
          photoUploadedAt: order.photoUploadedAt || timeStr,
        };
      }
      updatedOrder = next;
      return next;
    };

    mockDeliveryOrders = mockDeliveryOrders.map(applyStep);
    mockDeliveryOrdersList = mockDeliveryOrdersList.map(applyStep);

    if (!updatedOrder) {
      return buildOkResponse(
        config,
        { success: false, message: "Sargyt tapylmady" },
        404
      );
    }

    const messageMap: Record<DeliveryOrderStepPayload["step"], string> = {
      loaded: "Ammardan mebel ýüklenendigi bellendi",
      departed: "Ýola çykyldy! Müşderä habar ugradyldy.",
      installed: "Sargyt gurnaldy we üstünlikli tamamlandy!",
      photo_uploaded: "Gurnalan mebeliň foto subutnamasy ýüklendi",
    };

    const response: DeliveryOrderStepResponse = {
      success: true,
      order: updatedOrder,
      message: messageMap[body.step] || "Sargyt täzelendi",
    };
    return buildOkResponse(config, response);
  }

  const deliveryChecklistMatch = path.match(/^\/delivery\/checklist\/([^/]+)$/);
  if (method === "PATCH" && deliveryChecklistMatch) {
    const itemId = decodeURIComponent(deliveryChecklistMatch[1]);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;

    let updatedItem: ChecklistItem | null = null;
    mockDeliveryChecklist = mockDeliveryChecklist.map((item) => {
      if (item.id !== itemId) return item;
      const nextCompleted = !item.completed;
      updatedItem = {
        ...item,
        completed: nextCompleted,
        completedAt: nextCompleted ? timeStr : undefined,
      };
      return updatedItem;
    });

    if (!updatedItem) {
      return buildOkResponse(config, { success: false }, 404);
    }

    const response: ToggleDeliveryChecklistResponse = {
      success: true,
      item: updatedItem,
    };
    return buildOkResponse(config, response);
  }

  const deliveryCompleteMatch = path.match(
    /^\/delivery\/orders\/([^/]+)\/complete$/
  );
  if (method === "POST" && deliveryCompleteMatch) {
    const orderId = decodeURIComponent(deliveryCompleteMatch[1]);
    const body = parseBody<CompleteDeliveryOrderPayload>(config.data);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    let completedOrder: DeliveryOrder | null = null;
    const markComplete = (order: DeliveryOrder): DeliveryOrder => {
      if (order.id !== orderId && order.code !== orderId) return order;
      const next: DeliveryOrder = {
        ...order,
        status: "Gurnaldy",
        loadedAt: order.loadedAt || timeStr,
        departedAt: order.departedAt || timeStr,
        installedAt: order.installedAt || timeStr,
        photoUploadedAt: order.photoUploadedAt || timeStr,
        signatureCaptured: true,
        signatureAt: order.signatureAt || timeStr,
        hasPhotoProof: true,
        photoCount: Math.max(1, order.photoCount),
        issueNote: body?.note || order.issueNote,
      };
      completedOrder = next;
      return next;
    };

    mockDeliveryOrdersList = mockDeliveryOrdersList.map(markComplete);
    mockDeliveryOrders = mockDeliveryOrders.map(markComplete);

    if (!completedOrder) {
      return buildOkResponse(
        config,
        { success: false, message: "Sargyt tapylmady" },
        404
      );
    }

    const response: CompleteDeliveryOrderResponse = {
      success: true,
      order: completedOrder,
      message: "Sargyt gurnaldy we üstünlikli tamamlandy!",
    };
    return buildOkResponse(config, response, 200);
  }

  const deliverySignatureMatch = path.match(
    /^\/delivery\/orders\/([^/]+)\/signature$/
  );
  if (method === "POST" && deliverySignatureMatch) {
    const orderId = decodeURIComponent(deliverySignatureMatch[1]);
    const body = parseBody<CaptureDeliverySignaturePayload>(config.data);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    let signedOrder: DeliveryOrder | null = null;
    const markSigned = (order: DeliveryOrder): DeliveryOrder => {
      if (order.id !== orderId && order.code !== orderId) return order;
      const next: DeliveryOrder = {
        ...order,
        signatureCaptured: true,
        signatureAt: timeStr,
      };
      signedOrder = next;
      return next;
    };

    mockDeliveryOrdersList = mockDeliveryOrdersList.map(markSigned);
    mockDeliveryOrders = mockDeliveryOrders.map(markSigned);

    if (!signedOrder) {
      return buildOkResponse(
        config,
        { success: false, message: "Sargyt tapylmady" },
        404
      );
    }

    const response: CaptureDeliverySignatureResponse = {
      success: true,
      order: signedOrder,
      message: `${body?.signerName || "Müşderi"} kabul ediş goly (${
        body?.method || "Gol çekdir"
      }) saklandy`,
    };
    return buildOkResponse(config, response, 200);
  }

function buildDeliveryBonusesPayload(): DeliveryBonusesResponse {
  return {
    kpi: {
      monthTotalTmt: 1850,
      monthSubHighlight: "+150 TMT",
      monthSubRest: "şu günki sargytlardan",
      todayEarnedTmt: 150,
      todaySub: "3 gurnama tamamlandy • 50 TMT/sargyt",
      satisfactionPct: 100,
      satisfactionHighlight: "5/5 baha",
      satisfactionRest: "• Jerimesiz iş",
      payoutDateLabel: "01 Ýanwar",
      payoutSub: "Aýlyk bilen bilelikde berilýär",
    },
    goal: {
      title: "Dekabr meýilnamasy: 1 850 / 2 500 TMT (74%)",
      currentTmt: 1850,
      targetTmt: 2500,
      progressPct: 74,
      motivationText:
        "Ýene 13 sargyt tamamlasaňyz +300 TMT goşmaça sylag!",
    },
    rules: [
      "Her wagtynda gurnalan mebel: +50 TMT",
      "Çylşyrymly şkaf / uly toplum: +100 TMT",
      "Foto subutnama & gol (100%): +20 TMT",
      "Gijikmesiz hepde sylagy: +200 TMT",
    ],
    counts: {
      all: 18,
      installation: 15,
      bossAward: 3,
    },
    history: [
      {
        id: "db-1",
        dateCode: "17 Dek • #1025",
        reason: "Ýatylýan mebel MDF gurnamak",
        category: "installation",
        amountTmt: 50,
        status: "Tassyklanan",
      },
      {
        id: "db-2",
        dateCode: "17 Dek • #1026",
        reason: "Aşhana stoly (6 oturgyç) eltip bermek",
        category: "installation",
        amountTmt: 50,
        status: "Tassyklanan",
      },
      {
        id: "db-3",
        dateCode: "17 Dek • #1023",
        reason: "Krowat MDF Premium gurnamak",
        category: "installation",
        amountTmt: 50,
        status: "Tassyklanan",
      },
      {
        id: "db-4",
        dateCode: "15 Dek • Sylag",
        reason: "Başlygyň ýörite sylagy (Gijikmesiz hepde)",
        category: "boss_award",
        amountTmt: 200,
        status: "Tassyklanan",
      },
      {
        id: "db-5",
        dateCode: "14 Dek • #1019",
        reason: "Şkaf-kupe 3 gapy çylşyrymly gurnama",
        category: "installation",
        amountTmt: 100,
        status: "Tassyklanan",
      },
      {
        id: "db-6",
        dateCode: "13 Dek • #1016",
        reason: "Ugolok Diwan Loft gurnamak",
        category: "installation",
        amountTmt: 50,
        status: "Tassyklanan",
      },
      {
        id: "db-7",
        dateCode: "12 Dek • #1014",
        reason: "Ýatylýan otag toplumy (4 bölek)",
        category: "installation",
        amountTmt: 100,
        status: "Tassyklanan",
      },
      {
        id: "db-8",
        dateCode: "11 Dek • Sylag",
        reason: "Müşderi 5/5 bahasy üçin sylag",
        category: "boss_award",
        amountTmt: 150,
        status: "Tassyklanan",
      },
      {
        id: "db-9",
        dateCode: "10 Dek • #1011",
        reason: "Aşhana mebeli toplumy gurnamak",
        category: "installation",
        amountTmt: 100,
        status: "Tassyklanan",
      },
      {
        id: "db-10",
        dateCode: "08 Dek • #1008",
        reason: "Krowat MDF + Tumboçka gurnamak",
        category: "installation",
        amountTmt: 50,
        status: "Tassyklanan",
      },
      {
        id: "db-11",
        dateCode: "06 Dek • Sylag",
        reason: "Başlygyň ýörite sylagy (Foto subutnama 100%)",
        category: "boss_award",
        amountTmt: 200,
        status: "Tassyklanan",
      },
      {
        id: "db-12",
        dateCode: "05 Dek • #1004",
        reason: "Şkaf-kupe 2 gapy gurnamak",
        category: "installation",
        amountTmt: 100,
        status: "Tassyklanan",
      },
    ],
  };
}

  if (method === "GET" && path === "/delivery/settings") {
    return buildOkResponse(config, {
      ...mockDeliverySettings,
      navigation: { ...mockDeliverySettings.navigation },
      photos: { ...mockDeliverySettings.photos },
      notifications: { ...mockDeliverySettings.notifications },
      security: { ...mockDeliverySettings.security },
    });
  }

  if (method === "PUT" && path === "/delivery/settings") {
    const body = parseBody<UpdateDeliverySettingsPayload>(config.data);
    mockDeliverySettings = {
      ...mockDeliverySettings,
      navigation: { ...mockDeliverySettings.navigation, ...body.navigation },
      photos: { ...mockDeliverySettings.photos, ...body.photos },
      notifications: {
        ...mockDeliverySettings.notifications,
        ...body.notifications,
      },
      security: {
        ...mockDeliverySettings.security,
        twoFactorEnabled: Boolean(body.twoFactorEnabled),
      },
    };
    return buildOkResponse(config, {
      success: true,
      settings: mockDeliverySettings,
      message: "Eltip beriji sazlamalary üstünlikli ýatda saklandy",
    });
  }

  if (method === "GET" && path === "/delivery/profile") {
    return buildOkResponse(config, {
      ...mockDeliveryProfile,
      notifications: { ...mockDeliveryProfile.notifications },
    });
  }

  if (method === "PUT" && path === "/delivery/profile") {
    const body = parseBody<UpdateDeliveryProfilePayload>(config.data);
    mockDeliveryProfile = {
      ...mockDeliveryProfile,
      fullName: body.fullName || mockDeliveryProfile.fullName,
      phone: body.phone || mockDeliveryProfile.phone,
      telegram: body.telegram || mockDeliveryProfile.telegram,
      email: body.email || mockDeliveryProfile.email,
      driverLicense: body.driverLicense || mockDeliveryProfile.driverLicense,
      language: body.language || mockDeliveryProfile.language,
      notifications: {
        ...mockDeliveryProfile.notifications,
        ...body.notifications,
      },
    };
    return buildOkResponse(config, {
      success: true,
      profile: mockDeliveryProfile,
      message: "Şahsy profil maglumatlary üstünlikli täzelendi",
    });
  }

  if (method === "GET" && path === "/delivery/bonuses") {
    return buildOkResponse(config, buildDeliveryBonusesPayload());
  }

  if (method === "GET" && path === "/delivery/bonuses/export-pdf") {
    const response: ExportDeliveryBonusPdfResponse = {
      success: true,
      fileName: "saylan-eltip-beriji-bonus-dekabr-2026.pdf",
      message: "Dekabr 2026 aýlyk bonus hasabaty (PDF) taýýarlandy we ýüklendi",
    };
    return buildOkResponse(config, response);
  }

  if (method === "GET" && path === "/delivery/vehicle-tools") {
    return buildOkResponse(config, buildDeliveryVehicleToolsPayload());
  }

  if (method === "POST" && path === "/delivery/vehicle/report-issue") {
    const body = parseBody<ReportVehicleIssuePayload>(config.data);
    const response: ReportVehicleIssueResponse = {
      success: true,
      message:
        body?.category === "tools"
          ? `Gural sargydy / kemçilik hasabaty ("${body.title}") Başlyga ugradyldy`
          : `Ulag boýunça hasabat ("${body?.title || "Tehniki bellik"}") Başlyga ugradyldy`,
    };
    return buildOkResponse(config, response, 201);
  }

  if (method === "POST" && path === "/delivery/tools/confirm") {
    const now = new Date();
    mockDeliveryToolsConfirmedAt = `${String(now.getHours()).padStart(
      2,
      "0"
    )}:${String(now.getMinutes()).padStart(2, "0")}`;
    const response: ConfirmDeliveryToolsResponse = {
      success: true,
      confirmedAt: mockDeliveryToolsConfirmedAt,
      message: `Ähli gurallar (12 / 12) ${mockDeliveryToolsConfirmedAt}-de üstünlikli tassyklandy`,
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/delivery/photos") {
    return buildOkResponse(config, buildDeliveryPhotosPayload());
  }

  const deliveryPhotoUploadMatch = path.match(
    /^\/delivery\/orders\/([^/]+)\/photos$/
  );
  if (method === "POST" && deliveryPhotoUploadMatch) {
    const orderId = decodeURIComponent(deliveryPhotoUploadMatch[1]);
    const body = parseBody<UploadDeliveryPhotoPayload>(config.data);
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    let updated: DeliveryPhotoOrderItem | null = null;
    mockDeliveryPhotoOrders = mockDeliveryPhotoOrders.map((order) => {
      if (order.id !== orderId && order.code !== orderId) return order;
      const photoNum =
        order.assets.filter((a) => a.kind === "photo").length + 1;
      const newAsset = {
        id: `ph-${Date.now()}`,
        label:
          body?.label?.trim() ||
          (body?.kind === "signature"
            ? "Kabul ediş goly & Sanly gol"
            : `Gurnalan mebel • Foto ${photoNum}`),
        timestamp: timeStr,
        kind: body?.kind || "photo",
        previewTheme:
          body?.kind === "signature"
            ? ("signature" as const)
            : order.productName.toLowerCase().includes("diwan")
            ? ("sofa" as const)
            : ("bedroom" as const),
        signerName:
          body?.kind === "signature" ? order.customerName : undefined,
      };
      const nextAssets = [...order.assets, newAsset];
      const photosCount = nextAssets.filter((a) => a.kind === "photo").length;
      const sigCount = nextAssets.filter((a) => a.kind === "signature").length;
      const nextOrder: DeliveryPhotoOrderItem = {
        ...order,
        status: "approved",
        statusBadge: "✓ Tassyklanan",
        approvedAt: timeStr,
        metaSummary: `${timeStr} ýüklenildi • ${photosCount} foto${
          sigCount > 0 ? ` + ${sigCount} gol` : ""
        }`,
        reportSentToBoss: true,
        assets: nextAssets,
      };
      updated = nextOrder;
      return nextOrder;
    });

    if (!updated) {
      return buildOkResponse(
        config,
        { success: false, message: "Sargyt tapylmady" },
        404
      );
    }

    const response: UploadDeliveryPhotoResponse = {
      success: true,
      order: updated,
      message: "Foto subutnama üstünlikli ýüklendi we arhiwe geçirildi",
    };
    return buildOkResponse(config, response, 201);
  }

  if (method === "GET" && path === "/delivery/route") {
    return buildOkResponse(config, buildDeliveryRoutePayload());
  }

  if (method === "POST" && path === "/delivery/route/optimize") {
    mockDeliveryRouteOptimizedToggle = !mockDeliveryRouteOptimizedToggle;
    const fixedHead = mockDeliveryRouteStops.slice(0, 2);
    const pendingTail = mockDeliveryRouteStops.slice(2);
    const reorderedTail = mockDeliveryRouteOptimizedToggle
      ? [pendingTail[1], pendingTail[0], pendingTail[2]].filter(Boolean)
      : [pendingTail[1], pendingTail[0], pendingTail[2]].filter(Boolean);

    mockDeliveryRouteStops = [...fixedHead, ...reorderedTail].map((stop, idx) => {
      const nextNum = idx + 1;
      const cleanTitle = stop.title.replace(/^\d+\.\s*/, "");
      const cleanPin = stop.mapPinLabel.replace(/^\d+\.\s*/, "");
      return {
        ...stop,
        orderIndex: nextNum,
        title: `${nextNum}. ${cleanTitle}`,
        mapPinLabel: `${nextNum}. ${cleanPin}`,
      };
    });

    const route = buildDeliveryRoutePayload();
    const response: OptimizeDeliveryRouteResponse = {
      success: true,
      route,
      message: mockDeliveryRouteOptimizedToggle
        ? "Marşrut optimizirlenip 2.6 km tygşytlandy (29.8 km)"
        : "Başlangyç marşrut tertibi dikeldildi (32.4 km)",
    };
    return buildOkResponse(config, response, 200);
  }

  if (method === "GET" && path === "/delivery/orders") {
    return buildOkResponse(
      config,
      mockDeliveryOrdersList.map((item) => ({ ...item }))
    );
  }
  if (method === "GET" && path === "/bonuses") {
    return buildOkResponse(config, MOCK_BONUSES);
  }

  // HR / Otdel Kadr endpoints (Kernels 39-46)
  if (path.startsWith("/hr/")) {
    return resolveHrMockResponse(method, path, config);
  }

  // Warehouse / Skladcy endpoints (Kernels 47-54)
  if (path.startsWith("/warehouse/")) {
    return resolveWarehouseMockResponse(method, path, config);
  }

  // Commercial Director endpoints (Kernels 55-62)
  if (path.startsWith("/commercial/")) {
    return resolveCommercialMockResponse(method, path, config);
  }

  // Logistics / Import Manager endpoints (Kernels 63-70)
  if (path.startsWith("/logistics/") || path === "/auth/sessions/revoke-others") {
    return resolveLogisticsMockResponse(method, path, config);
  }

  // Procurement / Supply Manager endpoints (Kernels 71-78)
  if (path.startsWith("/procurement/")) {
    return resolveProcurementMockResponse(method, path, config);
  }

  // Global Team Chat endpoints (/api/v1/chat/*)
  if (path.startsWith("/chat/")) {
    return resolveChatMockResponse(method, path, config);
  }

  return null;
}
