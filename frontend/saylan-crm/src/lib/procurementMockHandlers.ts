import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  ConvertRequestToPoResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  CreateWarehouseRequestPayload,
  CreateWarehouseRequestResponse,
  MergeUrgentRequestsPayload,
  MergeUrgentRequestsResponse,
  ProcurementDashboardResponse,
  ProcurementOrderItem,
  ProcurementOrdersListResponse,
  ProcurementProfileData,
  ProcurementProfileResponse,
  ProcurementRequestsResponse,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  SendOrderWhatsappResponse,
  SubmitProcurementApprovalResponse,
  TestProcurementIntegrationsResponse,
  UpdateOrderQuotesPayload,
  UpdateOrderQuotesResponse,
  UpdateProcurementProfileResponse,
  UpdateProcurementSettingsResponse,
  UrgentWarehouseRequest,
  WarehouseRequisitionItem,
} from "@/types/procurement";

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

let mockProcurementOrders: ProcurementOrderItem[] = [
  {
    id: "PO-2026-108",
    poCode: "#PO-2026-108",
    orderDate: "25.12.2026",
    requestCode: "Sklad #TL-42",
    shortRequestCode: "Talap #TL-42",
    materialName: "MDF Plita 18mm & Furnitura",
    detailItemSummary: "120 list MDF 18mm + Furnitura",
    supplierName: "MDF-Turkmen HJ",
    supplierPhone: "+993 65 44-11-22",
    quantityText: "120 list",
    totalPriceTmt: 48400,
    expectedDeliveryText: "27 Dekabr 2026 (Baş Sklad)",
    pipelineStep: 3,
    status: "Başlyk tassyk.",
    statusTone: "yellow",
    requestedBy: "Myrat B. (Skladçy • Gyssagly)",
    selectedSupplierNote: "MDF-Turkmen HJ (Iň amatly)",
    priceComparisonText: "3 teklipden -6.5% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Başlyk / Buhgalter garaşýar",
    approvalSubmitted: false,
    whatsappSent: false,
    tabCategories: ["all", "requests", "payments"],
    orderListTab: "approval",
    quotes: [
      {
        id: "q-108-1",
        supplierName: "MDF-Turkmen HJ",
        unitPriceTmt: 403,
        totalPriceTmt: 48400,
        deliveryDays: "2 gün",
        rating: 4.9,
        isRecommended: true,
        savingsPctText: "-6.5%",
        diffFromBestTmt: 0,
        note: "Iň amatly baha (-6.5%), pul geçirim bilen",
      },
      {
        id: "q-108-2",
        supplierName: "Aşgabat Agac-MDF",
        unitPriceTmt: 432,
        totalPriceTmt: 51800,
        deliveryDays: "3 gün",
        rating: 4.6,
        diffFromBestTmt: 3400,
        note: "Standart eltip berme",
      },
      {
        id: "q-108-3",
        supplierName: "Balkan Mebel Üpjün",
        unitPriceTmt: 441,
        totalPriceTmt: 52900,
        deliveryDays: "4 gün",
        rating: 4.5,
        diffFromBestTmt: 4500,
        note: "Gümrük galyndysyndan eltip berýär",
      },
    ],
  },
  {
    id: "PO-2026-107",
    poCode: "#PO-2026-107",
    orderDate: "24.12.2026",
    requestCode: "Sklad #TL-41",
    shortRequestCode: "Talap #TL-41",
    materialName: "Ugolok Diwan matasy (Çal)",
    detailItemSummary: "85 metr Ugolok Diwan matasy (Çal)",
    supplierName: "Aşgabat Tekstil",
    supplierPhone: "+993 65 31-88-10",
    quantityText: "85 metr",
    totalPriceTmt: 14800,
    expectedDeliveryText: "25 Dekabr 2026 (Şu gün • Baş Sklad)",
    pipelineStep: 3,
    status: "Ýolda (Şu gün)",
    statusTone: "blue",
    requestedBy: "Myrat B. (Skladçy • Gyssagly)",
    selectedSupplierNote: "Aşgabat Tekstil (Iň amatly)",
    priceComparisonText: "3 teklipden -4.2% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Tassyklanan • Ýolda",
    approvalSubmitted: true,
    whatsappSent: true,
    tabCategories: ["all", "requests", "payments"],
    orderListTab: "in_transit",
    quotes: [
      {
        id: "q-107-1",
        supplierName: "Aşgabat Tekstil",
        unitPriceTmt: 174,
        totalPriceTmt: 14800,
        deliveryDays: "Şu gün",
        rating: 4.8,
        isRecommended: true,
        savingsPctText: "-4.2%",
        diffFromBestTmt: 0,
        note: "Skladda taýýar partiýa",
      },
      {
        id: "q-107-2",
        supplierName: "Türkmen Mata Merkezi",
        unitPriceTmt: 182,
        totalPriceTmt: 15470,
        deliveryDays: "2 gün",
        rating: 4.5,
        diffFromBestTmt: 670,
      },
      {
        id: "q-107-3",
        supplierName: "Bursa Tekstil Import",
        unitPriceTmt: 188,
        totalPriceTmt: 15980,
        deliveryDays: "5 gün",
        rating: 4.7,
        diffFromBestTmt: 1180,
      },
    ],
  },
  {
    id: "PO-2026-105",
    poCode: "#PO-2026-105",
    orderDate: "23.12.2026",
    requestCode: "Sklad #TL-38",
    shortRequestCode: "Talap #TL-38",
    materialName: "Şkaf-kupe profil we aýna",
    detailItemSummary: "45 toplum Şkaf-kupe profil + aýna",
    supplierName: "Furnitura-Mebel",
    supplierPhone: "+993 64 70-22-91",
    quantityText: "45 toplum",
    totalPriceTmt: 26500,
    expectedDeliveryText: "28 Dekabr 2026 (Baş Sklad)",
    pipelineStep: 2,
    status: "Baha barlagda",
    statusTone: "yellow",
    requestedBy: "Myrat B. (Skladçy • Adaty)",
    selectedSupplierNote: "Furnitura-Mebel (Deňeşdirilýär)",
    priceComparisonText: "3 teklipden -3.8% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Baha deňeşdirmesi barlanýar",
    approvalSubmitted: false,
    whatsappSent: false,
    tabCategories: ["all", "requests", "quotes", "payments"],
    orderListTab: "approval",
    quotes: [
      {
        id: "q-105-1",
        supplierName: "Furnitura-Mebel",
        unitPriceTmt: 589,
        totalPriceTmt: 26500,
        deliveryDays: "3 gün",
        rating: 4.7,
        isRecommended: true,
        savingsPctText: "-3.8%",
        diffFromBestTmt: 0,
        note: "Alýumin profil + 4mm aýna toplumy",
      },
      {
        id: "q-105-2",
        supplierName: "Stambul Furnitura",
        unitPriceTmt: 610,
        totalPriceTmt: 27450,
        deliveryDays: "5 gün",
        rating: 4.8,
        diffFromBestTmt: 950,
      },
      {
        id: "q-105-3",
        supplierName: "Aşgabat Aýna-Profil",
        unitPriceTmt: 620,
        totalPriceTmt: 27900,
        deliveryDays: "2 gün",
        rating: 4.4,
        diffFromBestTmt: 1400,
      },
    ],
  },
  {
    id: "PO-2026-106",
    poCode: "#PO-2026-106",
    orderDate: "22.12.2026",
    requestCode: "Sklad #TL-39",
    shortRequestCode: "Talap #TL-39",
    materialName: "Gorag plýonkasy we karton",
    detailItemSummary: "200 rulon Gorag plýonkasy we karton",
    supplierName: "Gaplama-Serwis",
    supplierPhone: "+993 65 28-14-50",
    quantityText: "200 rulon",
    totalPriceTmt: 8200,
    expectedDeliveryText: "22 Dekabr 2026 (Sklada geldi)",
    pipelineStep: 4,
    status: "✓ Sklada geldi",
    statusTone: "green",
    requestedBy: "Myrat B. (Skladçy • Adaty)",
    selectedSupplierNote: "Gaplama-Serwis (Hemişelik)",
    priceComparisonText: "3 teklipden -5.1% tygşytlandy",
    paymentMethodLabel: "Nagt / Kassa",
    approvalStatusLabel: "Kabul edildi • Logo Tiger deň",
    approvalSubmitted: true,
    whatsappSent: true,
    tabCategories: ["all", "requests"],
    orderListTab: "arrived",
    quotes: [
      {
        id: "q-106-1",
        supplierName: "Gaplama-Serwis",
        unitPriceTmt: 41,
        totalPriceTmt: 8200,
        deliveryDays: "1 gün",
        rating: 4.9,
        isRecommended: true,
        savingsPctText: "-5.1%",
        diffFromBestTmt: 0,
      },
      {
        id: "q-106-2",
        supplierName: "Ahal Karton HJ",
        unitPriceTmt: 43,
        totalPriceTmt: 8600,
        deliveryDays: "2 gün",
        rating: 4.4,
        diffFromBestTmt: 400,
      },
      {
        id: "q-106-3",
        supplierName: "Polimer Gaplama",
        unitPriceTmt: 44,
        totalPriceTmt: 8800,
        deliveryDays: "2 gün",
        rating: 4.3,
        diffFromBestTmt: 600,
      },
    ],
  },
  {
    id: "PO-2026-104",
    poCode: "#PO-2026-104",
    orderDate: "19.12.2026",
    requestCode: "Sklad #TL-35",
    shortRequestCode: "Talap #TL-35",
    materialName: "Mebel ýelim we wintlary",
    detailItemSummary: "60 guty Mebel ýelim + wintlary",
    supplierName: "Türkmen-Himiýa",
    supplierPhone: "+993 63 55-90-14",
    quantityText: "60 guty",
    totalPriceTmt: 12600,
    expectedDeliveryText: "19 Dekabr 2026 (Kabul edildi)",
    pipelineStep: 4,
    status: "✓ Kabul edildi",
    statusTone: "green",
    requestedBy: "Myrat B. (Skladçy • Adaty)",
    selectedSupplierNote: "Türkmen-Himiýa (Iň amatly)",
    priceComparisonText: "3 teklipden -5.8% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Sklada kabul edildi • Logo Tiger",
    approvalSubmitted: true,
    whatsappSent: true,
    tabCategories: ["all"],
    orderListTab: "arrived",
    quotes: [
      {
        id: "q-104-1",
        supplierName: "Türkmen-Himiýa",
        unitPriceTmt: 210,
        totalPriceTmt: 12600,
        deliveryDays: "1 gün",
        rating: 4.8,
        isRecommended: true,
        savingsPctText: "-5.8%",
        diffFromBestTmt: 0,
      },
      {
        id: "q-104-2",
        supplierName: "Aşgabat Himiýa Söwda",
        unitPriceTmt: 222,
        totalPriceTmt: 13320,
        deliveryDays: "2 gün",
        rating: 4.5,
        diffFromBestTmt: 720,
      },
      {
        id: "q-104-3",
        supplierName: "Berkarar Furnitura",
        unitPriceTmt: 228,
        totalPriceTmt: 13680,
        deliveryDays: "3 gün",
        rating: 4.4,
        diffFromBestTmt: 1080,
      },
    ],
  },
];

let mockUrgentRequests: UrgentWarehouseRequest[] = [
  {
    id: "urg-1",
    requestCode: "#TL-2026-43",
    productName: "Ugolok Diwan Loft (Çal)",
    remainingText: "2 sany galdy",
    badgeText: "Gyssagly",
    rfqSent: false,
  },
  {
    id: "urg-2",
    requestCode: "#TL-2026-44",
    productName: "Şkaf-kupe 3 gapy Ak",
    remainingText: "1 sany galdy",
    badgeText: "Gyssagly",
    rfqSent: false,
  },
];

let mockWarehouseRequisitions: WarehouseRequisitionItem[] = [
  {
    id: "TL-2026-44",
    requestCode: "#TL-2026-44",
    createdAtLabel: "25.12 • 09:15",
    productName: "Ugolok Diwan Loft (Çal)",
    skuCategoryText: "SKU-402 • Ýumşak mebel",
    skuCode: "SKU-402",
    stockLimitText: "2 / 5 sany",
    stockCritical: true,
    requestedQtyText: "8 toplum",
    urgency: "Gyssagly",
    statusLabel: "Täze",
    statusTone: "yellow",
    isConverted: false,
    requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
    currentStockDetail: "2 sany (1 bron) • Limit: 5",
    estimatedCostTmt: 99200,
    estimatedCostText: "~99 200 TMT (Öz bahasy)",
    warehouseNote: "Müşderi islegi ýokary, 3 gün içinde zerur.",
  },
  {
    id: "TL-2026-43",
    requestCode: "#TL-2026-43",
    createdAtLabel: "25.12 • 08:50",
    productName: "Şkaf-kupe 3 gapy Ak",
    skuCategoryText: "SKU-501 • Şkaflar",
    skuCode: "SKU-501",
    stockLimitText: "1 / 5 sany",
    stockCritical: true,
    requestedQtyText: "6 toplum",
    urgency: "Gyssagly",
    statusLabel: "Täze",
    statusTone: "yellow",
    isConverted: false,
    requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
    currentStockDetail: "1 sany (0 bron) • Limit: 5",
    estimatedCostTmt: 42600,
    estimatedCostText: "~42 600 TMT (Öz bahasy)",
    warehouseNote: "Täze ýyl satuwlary üçin azyndan 6 toplum gerek.",
  },
  {
    id: "TL-2026-42",
    requestCode: "#TL-2026-42",
    createdAtLabel: "24.12 • 16:40",
    productName: "MDF Plita 18mm & Furnitura",
    skuCategoryText: "MAT-108 • Material",
    skuCode: "MAT-108",
    stockLimitText: "18 / 40 list",
    stockCritical: false,
    requestedQtyText: "120 list",
    urgency: "Orta",
    statusLabel: "Sargyt #PO-108",
    statusTone: "blue",
    isConverted: true,
    convertedPoCode: "#PO-2026-108",
    requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
    currentStockDetail: "18 list • Limit: 40",
    estimatedCostTmt: 48400,
    estimatedCostText: "48 400 TMT (PO #108)",
    warehouseNote: "Önümçilik sehiniň dekabr aýy meýilnamasy üçin.",
  },
  {
    id: "TL-2026-41",
    requestCode: "#TL-2026-41",
    createdAtLabel: "24.12 • 14:20",
    productName: "Krowat MDF Premium",
    skuCategoryText: "SKU-112 • Ýatylýan",
    skuCode: "SKU-112",
    stockLimitText: "3 / 5 sany",
    stockCritical: true,
    requestedQtyText: "5 toplum",
    urgency: "Orta",
    statusLabel: "Täze",
    statusTone: "yellow",
    isConverted: false,
    requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
    currentStockDetail: "3 sany (1 bron) • Limit: 5",
    estimatedCostTmt: 28500,
    estimatedCostText: "~28 500 TMT (Öz bahasy)",
    warehouseNote: "Hoz we Ak reňklerinden deň paýlap sargyt etmeli.",
  },
  {
    id: "TL-2026-40",
    requestCode: "#TL-2026-40",
    createdAtLabel: "23.12 • 11:10",
    productName: "Gorag plýonkasy we karton",
    skuCategoryText: "GAP-09 • Gaplama",
    skuCode: "GAP-09",
    stockLimitText: "12 / 30 rulon",
    stockCritical: false,
    requestedQtyText: "200 rulon",
    urgency: "Adaty",
    statusLabel: "✓ Sargyt edildi",
    statusTone: "green",
    isConverted: true,
    convertedPoCode: "#PO-2026-106",
    requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
    currentStockDetail: "12 rulon • Limit: 30",
    estimatedCostTmt: 8200,
    estimatedCostText: "8 200 TMT (PO #106)",
    warehouseNote: "Eltip beriş gaplamalary üçin standart zapas.",
  },
];

const QUICK_SUPPLIER_OPTIONS = [
  "MDF-Turkmen / Ýerli Üpjünçi",
  "Aşgabat Tekstil",
  "Furnitura-Mebel",
  "Gaplama-Serwis",
];

let mockMonthlySpendTmt = 142600;
const MOCK_MONTHLY_BUDGET_TMT = 180000;

let mockProcurementSettings: ProcurementSettingsData = {
  maxOrderLimitTmt: 50000,
  minQuotesRequired: 3,
  priceCheckIntervalDays: 30,
  mergeRequestsWindow: "24h",
  urgentAlertRule: "below_limit",
  notifyWhatsappOnRequest: true,
  autoGeneratePoPdf: true,
  autoRouteInvoiceToFinanceBoss: true,
  twoFactorWhatsapp: true,
  lastLoginText: "Şu gün 08:30 • Ofis Wi-Fi",
  erpSystemLabel: "Logo Tiger (Satyn alyş moduly)",
  mainWarehouseLabel: "01 — Baş Sklad (Myrat B.)",
  autoSyncStockHourly: true,
  notifyOnSupplierQuote: true,
};
let mockSettingsUpdatedAt = "Şu gün 08:30";

let mockProcurementProfile: ProcurementProfileData = {
  fullName: "Guwanç Mämmedow",
  email: "guwanc.m@saylanmebel.com",
  phone: "+993 65 44-11-22",
  roleTitleReadOnly: "Satyn Alyş we Üpjünçilik Müdiri (UPJUNCILIK)",
  startDateReadOnly: "15.03.2022 (4.5 ýyl tejribe)",
  workSchedule: "Duşenbe - Şenbe • 08:30 - 18:00",
  positionShort: "Satyn alyş müdiri",
  departmentLabel: "Üpjünçilik & Satyn alyş",
  monthlyOrdersSummary: "14 sargyt / 418 haryt",
  monthlySpendSummary: "142 600 TMT satyn alyndy",
  savingsHeadline: "6.2% tygşytlandy",
  savingsSub: "9 450 TMT arzan baha",
  statusHeadline: "Aktiw • Işde",
  lastLoginSub: "Soňky giriş: Şu gün 08:30",
  avatarRemoved: false,
  documents: [
    {
      id: "doc-passport",
      title: "Pasport we ID kartasy",
      fileName: "Guwanc_Mammedow.pdf",
      statusLabel: "Tassyklanan ✓",
    },
    {
      id: "doc-cert",
      title: "Üpjünçilik & Satyn alyş sertifikaty",
      fileName: "Procurement_Cert_2024.pdf",
      statusLabel: "Aktiw ✓",
    },
  ],
  rbacAllowed: [
    "Skladdan gelen talaplary barlamak we kabul etmek",
    "Satyn alyş sargytlaryny (PO) döretmek we ugratmak",
    "Üpjünçileriň baha tekliplerini deňeşdirmek",
    "Hasap-fakturalary Buhgalteriýa we Başlyga ugratmak",
    "Gelen ýükleri kabul etmek we Sklada tabşyrmak",
  ],
  rbacRestricted: "Býudžet tassyklamak (Diňe Başlyk / >50 000 TMT)",
  rbacApprovedByNote: "Hukuklar Başlyk (Döwran S.) tarapyndan tassyklanan",
  sessions: [
    {
      id: "sess-1",
      deviceLabel: "Chrome • MacOS • Aşgabat",
      timeLabel: "Şu gün 08:30",
      isCurrent: true,
    },
    {
      id: "sess-2",
      deviceLabel: "Safari • iPhone 15 Pro • Aşgabat",
      timeLabel: "Düýn 18:45",
      isCurrent: false,
    },
    {
      id: "sess-3",
      deviceLabel: "Chrome • Windows PC • Ofis",
      timeLabel: "24 Dekabr 10:15",
      isCurrent: false,
    },
  ],
};

export function getLiveProcurementSettings(): ProcurementSettingsData {
  return { ...mockProcurementSettings };
}

function buildDashboardPayload(): ProcurementDashboardResponse {
  const budgetPct = Number(
    ((mockMonthlySpendTmt / MOCK_MONTHLY_BUDGET_TMT) * 100).toFixed(1)
  );
  const extraOrders = Math.max(0, mockProcurementOrders.length - 5);
  const activeOrdersCount = 7 + extraOrders;

  return {
    kpi: {
      requestsCount: 4,
      requestsSub: "Az galan harytlar • 2 gyssagly",
      activeOrdersCount,
      activeOrdersSub: "Ýolda (4), Tassyklama garaşýar (3)",
      monthlySpendTmt: mockMonthlySpendTmt,
      monthlyBudgetTmt: MOCK_MONTHLY_BUDGET_TMT,
      budgetPct,
      activeSuppliersCount: 18,
      activeSuppliersSub: "MDF, furnitura, mata, mebel",
    },
    tabCounts: {
      all: activeOrdersCount,
      requests: 4,
      quotes: 2,
      payments: 3,
    },
    orders: mockProcurementOrders.slice(0, 4 + extraOrders).map((o) => ({
      ...o,
      tabCategories: [...o.tabCategories],
      quotes: o.quotes.map((q) => ({ ...q })),
    })),
    urgentRequests: mockUrgentRequests.map((r) => ({ ...r })),
  };
}

export function resolveProcurementMockResponse(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  // GET /api/v1/procurement/dashboard
  if (method === "GET" && path === "/procurement/dashboard") {
    return buildOkResponse<ProcurementDashboardResponse>(
      config,
      buildDashboardPayload()
    );
  }

  // GET /api/v1/procurement/orders
  if (method === "GET" && path === "/procurement/orders") {
    const params = (config.params || {}) as {
      status?: string;
      supplier?: string;
    };
    const extraOrders = Math.max(0, mockProcurementOrders.length - 5);
    let filtered = mockProcurementOrders;
    if (params.status && params.status !== "all") {
      filtered = filtered.filter((o) => o.orderListTab === params.status);
    }
    if (params.supplier && params.supplier !== "all") {
      filtered = filtered.filter((o) => o.supplierName === params.supplier);
    }
    const uniqueSuppliers = Array.from(
      new Set(mockProcurementOrders.map((o) => o.supplierName))
    );

    return buildOkResponse<ProcurementOrdersListResponse>(config, {
      kpi: {
        totalOrdersCount: 14 + extraOrders,
        totalOrdersSub: `${7 + extraOrders} aktiw • 7 tamamlandy`,
        pendingApprovalCount: 3 + extraOrders,
        pendingApprovalSub: "Başlyk we Buhgalter • 74 900 TMT",
        inTransitCount: 4,
        inTransitSub: "Şu gün 2 ýük sklada geler",
        savingsTmt: 9450,
        savingsSub: "Baha deňeşdirmesi: -6.2%",
      },
      tabCounts: {
        all: 14 + extraOrders,
        approval: 3 + extraOrders,
        in_transit: 4,
        arrived: 7,
      },
      suppliers: uniqueSuppliers,
      minQuotesRequired: mockProcurementSettings.minQuotesRequired,
      maxOrderLimitTmt: mockProcurementSettings.maxOrderLimitTmt,
      orders: filtered.map((o) => ({
        ...o,
        tabCategories: [...o.tabCategories],
        quotes: o.quotes.map((q) => ({ ...q })),
      })),
    });
  }

  // POST /api/v1/procurement/orders
  if (method === "POST" && path === "/procurement/orders") {
    const body = parseBody<CreateProcurementOrderPayload>(config.data);
    const nextNum = 109 + Math.max(0, mockProcurementOrders.length - 5);
    const totalTmt = Number(body.totalPriceTmt) || 12000;
    const reqCode = body.requestCode?.trim() || `Sklad #TL-${43 + nextNum - 109}`;
    const shortReq = reqCode.replace(/^Sklad\s+/i, "Talap ");
    const material = body.materialName?.trim() || "Täze material sargydy";
    const supplier = body.supplierName?.trim() || "MDF-Turkmen HJ";
    const qty = body.quantityText?.trim() || "50 sany";
    const needsBoss = totalTmt > mockProcurementSettings.maxOrderLimitTmt;

    const newOrder: ProcurementOrderItem = {
      id: `PO-2026-${nextNum}`,
      poCode: `#PO-2026-${nextNum}`,
      orderDate: "25.12.2026",
      requestCode: reqCode,
      shortRequestCode: shortReq,
      materialName: material,
      detailItemSummary: `${qty} ${material}`,
      supplierName: supplier,
      supplierPhone: "+993 65 44-11-22",
      quantityText: qty,
      totalPriceTmt: totalTmt,
      expectedDeliveryText: "29 Dekabr 2026 (Baş Sklad)",
      pipelineStep: needsBoss ? 3 : 2,
      status: needsBoss ? "Başlyk tassyk." : "Baha barlagda",
      statusTone: "yellow",
      requestedBy: "Myrat B. (Skladçy • Täze)",
      selectedSupplierNote: `${supplier} (Teklip alyndy)`,
      priceComparisonText: `${mockProcurementSettings.minQuotesRequired} teklipden -5.0% tygşytlandy`,
      paymentMethodLabel: body.paymentMethodLabel || "Pul geçirim",
      approvalStatusLabel: needsBoss
        ? `>${mockProcurementSettings.maxOrderLimitTmt.toLocaleString("ru-RU")} TMT • Başlyk (Döwran S.) tassyklamaly`
        : "Başlyk / Buhgalter garaşýar",
      approvalSubmitted: false,
      whatsappSent: false,
      tabCategories: ["all", "requests", "quotes"],
      orderListTab: "approval",
      quotes: [
        {
          id: `q-${nextNum}-1`,
          supplierName: supplier,
          unitPriceTmt: Math.round(totalTmt / 50),
          totalPriceTmt: totalTmt,
          deliveryDays: "2 gün",
          rating: 4.8,
          isRecommended: true,
          savingsPctText: "-5.0%",
          diffFromBestTmt: 0,
        },
        {
          id: `q-${nextNum}-2`,
          supplierName: "Aşgabat Agac-MDF",
          unitPriceTmt: Math.round((totalTmt * 1.05) / 50),
          totalPriceTmt: Math.round(totalTmt * 1.05),
          deliveryDays: "3 gün",
          rating: 4.5,
          diffFromBestTmt: Math.round(totalTmt * 0.05),
        },
        {
          id: `q-${nextNum}-3`,
          supplierName: "Balkan Mebel Üpjün",
          unitPriceTmt: Math.round((totalTmt * 1.08) / 50),
          totalPriceTmt: Math.round(totalTmt * 1.08),
          deliveryDays: "4 gün",
          rating: 4.4,
          diffFromBestTmt: Math.round(totalTmt * 0.08),
        },
      ],
    };

    mockProcurementOrders = [newOrder, ...mockProcurementOrders];
    mockMonthlySpendTmt += newOrder.totalPriceTmt;

    return buildOkResponse<CreateProcurementOrderResponse>(
      config,
      {
        success: true,
        message: `${newOrder.poCode} satyn alyş sargydy döredildi`,
        order: newOrder,
      },
      201
    );
  }

  // PATCH /api/v1/procurement/orders/:id/quotes
  const quotesMatch = path.match(/^\/procurement\/orders\/([^/]+)\/quotes$/);
  if (method === "PATCH" && quotesMatch) {
    const orderId = decodeURIComponent(quotesMatch[1]);
    const body = parseBody<UpdateOrderQuotesPayload>(config.data);
    const target = mockProcurementOrders.find(
      (o) => o.id === orderId || o.poCode === orderId
    );
    if (target) {
      const chosen = target.quotes.find((q) => q.id === body.recommendedQuoteId);
      if (chosen) {
        const basePrice = chosen.totalPriceTmt;
        target.supplierName = chosen.supplierName;
        target.totalPriceTmt = basePrice;
        target.selectedSupplierNote = `${chosen.supplierName} (Saýlandy)`;
        target.quotes = target.quotes.map((q) => ({
          ...q,
          isRecommended: q.id === chosen.id,
          diffFromBestTmt: q.totalPriceTmt - basePrice,
        }));
      }
      return buildOkResponse<UpdateOrderQuotesResponse>(config, {
        success: true,
        message: `${target.poCode} üçin saýlanan üpjünçi täzelendi: ${target.supplierName}`,
        order: { ...target, quotes: target.quotes.map((q) => ({ ...q })) },
      });
    }
  }

  // POST /api/v1/procurement/orders/:id/send-whatsapp
  const whatsappMatch = path.match(
    /^\/procurement\/orders\/([^/]+)\/send-whatsapp$/
  );
  if (method === "POST" && whatsappMatch) {
    const orderId = decodeURIComponent(whatsappMatch[1]);
    const target = mockProcurementOrders.find(
      (o) => o.id === orderId || o.poCode === orderId
    );
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    if (target) {
      target.whatsappSent = true;
    }
    return buildOkResponse<SendOrderWhatsappResponse>(config, {
      success: true,
      message: `${target?.poCode || orderId} blanky ${target?.supplierName || "üpjünçä"} WhatsApp arkaly ugradyldy`,
      orderId: target?.id || orderId,
      sentAt: `${hh}:${mm}`,
    });
  }

  // POST /api/v1/procurement/orders/:id/submit-approval
  const submitMatch = path.match(/^\/procurement\/orders\/([^/]+)\/submit-approval$/);
  if (method === "POST" && submitMatch) {
    const orderId = decodeURIComponent(submitMatch[1]);
    const target = mockProcurementOrders.find(
      (o) => o.id === orderId || o.poCode === orderId
    );
    if (target) {
      target.approvalSubmitted = true;
      target.status = "Başlyk tassyk.";
      target.statusTone = "yellow";
      target.approvalStatusLabel =
        target.totalPriceTmt > mockProcurementSettings.maxOrderLimitTmt
          ? "Başlyk (Döwran S.) hökmany tassyklama ugradyldy"
          : "Başlyk & Buhgalter töleg nobatyna ugradyldy";
      if (!target.tabCategories.includes("payments")) {
        target.tabCategories.push("payments");
      }
    }

    return buildOkResponse<SubmitProcurementApprovalResponse>(config, {
      success: true,
      message: `${target?.poCode || orderId} töleg we Başlyk tassyklamasyna ugradyldy`,
      orderId: target?.id || orderId,
      status: target?.status || "Başlyk tassyk.",
      approvalStatusLabel:
        target?.approvalStatusLabel || "Başlyk / Buhgalter garaşýar",
    });
  }

  // POST /api/v1/procurement/rfq/broadcast
  if (method === "POST" && path === "/procurement/rfq/broadcast") {
    const body = parseBody<BroadcastRfqPayload>(config.data);
    mockUrgentRequests = mockUrgentRequests.map((req) =>
      !body.requestIds || body.requestIds.includes(req.id)
        ? { ...req, rfqSent: true }
        : req
    );

    return buildOkResponse<BroadcastRfqResponse>(config, {
      success: true,
      message:
        "18 aktiw üpjünçä gyssagly baha soragy (RFQ) üstünlikli ugradyldy",
      sentCount: 18,
    });
  }

  // GET /api/v1/procurement/settings
  if (method === "GET" && path === "/procurement/settings") {
    return buildOkResponse<ProcurementSettingsResponse>(config, {
      settings: { ...mockProcurementSettings },
      updatedAt: mockSettingsUpdatedAt,
    });
  }

  // PATCH /api/v1/procurement/settings
  if (method === "PATCH" && path === "/procurement/settings") {
    const patch = parseBody<Partial<ProcurementSettingsData>>(config.data);
    mockProcurementSettings = {
      ...mockProcurementSettings,
      ...patch,
    };
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    mockSettingsUpdatedAt = `Şu gün ${hh}:${mm}`;

    return buildOkResponse<UpdateProcurementSettingsResponse>(config, {
      success: true,
      message: "Üpjünçilik we satyn alyş sazlamalary üstünlikli ýatda saklandy",
      settings: { ...mockProcurementSettings },
      updatedAt: mockSettingsUpdatedAt,
    });
  }

  // POST /api/v1/procurement/integrations/test
  if (method === "POST" && path === "/procurement/integrations/test") {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");

    return buildOkResponse<TestProcurementIntegrationsResponse>(config, {
      success: true,
      message:
        "Logo Tiger ERP we 01 — Baş Sklad (Myrat B.) baglanyşygy üstünlikli tassyklanyldy (42 ms)",
      erpStatus: "Baglanan (Logo Tiger v2.86)",
      warehouseStatus: "Sinhronlandy (01 — Baş Sklad)",
      latencyMs: 42,
      checkedAt: `${hh}:${mm}`,
    });
  }

  // GET /api/v1/procurement/profile
  if (method === "GET" && path === "/procurement/profile") {
    const formattedLimit = Math.round(mockProcurementSettings.maxOrderLimitTmt)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return buildOkResponse<ProcurementProfileResponse>(config, {
      profile: {
        ...mockProcurementProfile,
        rbacRestricted: `Býudžet tassyklamak (Diňe Başlyk / >${formattedLimit} TMT)`,
        documents: mockProcurementProfile.documents.map((d) => ({ ...d })),
        rbacAllowed: [...mockProcurementProfile.rbacAllowed],
        sessions: mockProcurementProfile.sessions.map((s) => ({ ...s })),
      },
    });
  }

  // PATCH /api/v1/procurement/profile
  if (method === "PATCH" && path === "/procurement/profile") {
    const patch = parseBody<Partial<ProcurementProfileData>>(config.data);
    mockProcurementProfile = {
      ...mockProcurementProfile,
      fullName: patch.fullName ?? mockProcurementProfile.fullName,
      email: patch.email ?? mockProcurementProfile.email,
      phone: patch.phone ?? mockProcurementProfile.phone,
      workSchedule: patch.workSchedule ?? mockProcurementProfile.workSchedule,
      avatarRemoved:
        patch.avatarRemoved !== undefined
          ? patch.avatarRemoved
          : mockProcurementProfile.avatarRemoved,
      sessions: patch.sessions ?? mockProcurementProfile.sessions,
    };

    return buildOkResponse<UpdateProcurementProfileResponse>(config, {
      success: true,
      message: "Şahsy profil maglumatlary üstünlikli ýatda saklandy",
      profile: {
        ...mockProcurementProfile,
        documents: mockProcurementProfile.documents.map((d) => ({ ...d })),
        rbacAllowed: [...mockProcurementProfile.rbacAllowed],
        sessions: mockProcurementProfile.sessions.map((s) => ({ ...s })),
      },
    });
  }

  // GET /api/v1/procurement/requests
  if (method === "GET" && path === "/procurement/requests") {
    const params = (config.params || {}) as {
      urgency?: string;
      status?: string;
    };
    let filtered = mockWarehouseRequisitions;
    if (params.urgency && params.urgency !== "all") {
      filtered = filtered.filter((r) => r.urgency === params.urgency);
    }
    if (params.status && params.status !== "all") {
      if (params.status === "urgent") {
        filtered = filtered.filter((r) => r.urgency === "Gyssagly");
      } else if (params.status === "new") {
        filtered = filtered.filter((r) => !r.isConverted);
      } else if (params.status === "converted") {
        filtered = filtered.filter((r) => r.isConverted);
      }
    }

    const extraReqs = Math.max(0, mockWarehouseRequisitions.length - 5);
    const unconvertedUrgent = mockWarehouseRequisitions.filter(
      (r) => r.urgency === "Gyssagly" && !r.isConverted
    ).length;
    const convertedExtra = Math.max(
      0,
      mockWarehouseRequisitions.filter((r) => r.isConverted).length - 2
    );
    const newCount = Math.max(0, 4 + extraReqs - convertedExtra);

    return buildOkResponse<ProcurementRequestsResponse>(config, {
      kpi: {
        newRequestsCount: newCount,
        newRequestsSub: `${unconvertedUrgent} gyssagly • Sklad #01`,
        urgentItemsCount: unconvertedUrgent,
        urgentItemsSub: "Diwan Loft, Şkaf-kupe Ak",
        convertedCount: 9 + convertedExtra,
        convertedSub: "Dekabr • 100% işlenildi",
        plannedBudgetTmt: 68500,
        plannedBudgetSub: `${newCount} aktiw talap üçin çaklama`,
      },
      tabCounts: {
        all: 6 + extraReqs,
        urgent: mockWarehouseRequisitions.filter((r) => r.urgency === "Gyssagly")
          .length,
        new: newCount,
        converted: 2 + convertedExtra,
      },
      urgentUnconvertedCount: unconvertedUrgent,
      quickSuppliers: [...QUICK_SUPPLIER_OPTIONS],
      requests: filtered.map((r) => ({ ...r })),
    });
  }

  // POST /api/v1/procurement/requests
  if (method === "POST" && path === "/procurement/requests") {
    const body = parseBody<CreateWarehouseRequestPayload>(config.data);
    const nextNum = 45 + Math.max(0, mockWarehouseRequisitions.length - 5);
    const estCost = Number(body.estimatedCostTmt) || 18000;
    const formattedEst = Math.round(estCost)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, " ");

    const created: WarehouseRequisitionItem = {
      id: `TL-2026-${nextNum}`,
      requestCode: `#TL-2026-${nextNum}`,
      createdAtLabel: "25.12 • Häzir",
      productName: body.productName?.trim() || "Täze sklad talaby",
      skuCategoryText: `${body.skuCode?.trim() || "SKU-900"} • ${body.category?.trim() || "Material"}`,
      skuCode: body.skuCode?.trim() || "SKU-900",
      stockLimitText: "2 / 10 sany",
      stockCritical: body.urgency === "Gyssagly",
      requestedQtyText: body.requestedQtyText?.trim() || "10 sany",
      urgency: body.urgency || "Orta",
      statusLabel: "Täze",
      statusTone: "yellow",
      isConverted: false,
      requestedBy: "Myrat B. (Skladçy • 01 Baş Sklad)",
      currentStockDetail: "2 sany (0 bron) • Limit: 10",
      estimatedCostTmt: estCost,
      estimatedCostText: `~${formattedEst} TMT (Öz bahasy)`,
      warehouseNote:
        body.warehouseNote?.trim() || "Sklad galyndysyny doldurmak üçin.",
    };

    mockWarehouseRequisitions = [created, ...mockWarehouseRequisitions];

    return buildOkResponse<CreateWarehouseRequestResponse>(
      config,
      {
        success: true,
        message: `${created.requestCode} sklad talaby üstünlikli döredildi`,
        request: { ...created },
      },
      201
    );
  }

  // POST /api/v1/procurement/requests/:id/convert-to-po
  const convertMatch = path.match(
    /^\/procurement\/requests\/([^/]+)\/convert-to-po$/
  );
  if (method === "POST" && convertMatch) {
    const reqId = decodeURIComponent(convertMatch[1]);
    const req = mockWarehouseRequisitions.find(
      (r) => r.id === reqId || r.requestCode === reqId
    );
    const nextPoNum = 109 + Math.max(0, mockProcurementOrders.length - 5);
    const poCode = `#PO-2026-${nextPoNum}`;
    const poId = `PO-2026-${nextPoNum}`;
    const totalTmt = req?.estimatedCostTmt ?? 25000;
    const needsBoss = totalTmt > mockProcurementSettings.maxOrderLimitTmt;

    const newOrder: ProcurementOrderItem = {
      id: poId,
      poCode,
      orderDate: "25.12.2026",
      requestCode: `Sklad ${req?.requestCode.replace("#TL-2026-", "#TL-") || "#TL-44"}`,
      shortRequestCode: `Talap ${req?.requestCode.replace("#TL-2026-", "#TL-") || "#TL-44"}`,
      materialName: req?.productName || "Sklad talaby boýunça sargyt",
      detailItemSummary: `${req?.requestedQtyText || "8 toplum"} ${req?.productName || ""}`,
      supplierName: "MDF-Turkmen HJ",
      supplierPhone: "+993 65 44-11-22",
      quantityText: req?.requestedQtyText || "8 toplum",
      totalPriceTmt: totalTmt,
      expectedDeliveryText: "28 Dekabr 2026 (Baş Sklad)",
      pipelineStep: needsBoss ? 3 : 2,
      status: needsBoss ? "Başlyk tassyk." : "Baha barlagda",
      statusTone: "yellow",
      requestedBy: req?.requestedBy || "Myrat B. (Skladçy • Gyssagly)",
      selectedSupplierNote: "MDF-Turkmen HJ (Iň amatly)",
      priceComparisonText: `${mockProcurementSettings.minQuotesRequired} teklipden -5.5% tygşytlandy`,
      paymentMethodLabel: "Pul geçirim",
      approvalStatusLabel: needsBoss
        ? "Başlyk (Döwran S.) hökmany tassyklama"
        : "Baha deňeşdirmesi barlanýar",
      approvalSubmitted: false,
      whatsappSent: false,
      tabCategories: ["all", "requests", "quotes"],
      orderListTab: "approval",
      quotes: [
        {
          id: `q-${nextPoNum}-1`,
          supplierName: "MDF-Turkmen HJ",
          unitPriceTmt: Math.round(totalTmt / 8),
          totalPriceTmt: totalTmt,
          deliveryDays: "2 gün",
          rating: 4.9,
          isRecommended: true,
          savingsPctText: "-5.5%",
          diffFromBestTmt: 0,
        },
        {
          id: `q-${nextPoNum}-2`,
          supplierName: "Aşgabat Agac-MDF",
          unitPriceTmt: Math.round((totalTmt * 1.055) / 8),
          totalPriceTmt: Math.round(totalTmt * 1.055),
          deliveryDays: "3 gün",
          rating: 4.6,
          diffFromBestTmt: Math.round(totalTmt * 0.055),
        },
        {
          id: `q-${nextPoNum}-3`,
          supplierName: "Balkan Mebel Üpjün",
          unitPriceTmt: Math.round((totalTmt * 1.08) / 8),
          totalPriceTmt: Math.round(totalTmt * 1.08),
          deliveryDays: "4 gün",
          rating: 4.5,
          diffFromBestTmt: Math.round(totalTmt * 0.08),
        },
      ],
    };

    mockProcurementOrders = [newOrder, ...mockProcurementOrders];
    if (req) {
      req.isConverted = true;
      req.convertedPoCode = poCode;
      req.statusLabel = `Sargyt #PO-${nextPoNum}`;
      req.statusTone = "blue";
    }

    return buildOkResponse<ConvertRequestToPoResponse>(
      config,
      {
        success: true,
        message: `${req?.requestCode || reqId} → ${poCode} satyn alyş sargydyna öwrüldi`,
        poCode,
        orderId: poId,
      },
      201
    );
  }

  // POST /api/v1/procurement/requests/merge-urgent
  if (method === "POST" && path === "/procurement/requests/merge-urgent") {
    const body = parseBody<MergeUrgentRequestsPayload>(config.data);
    const urgentTargets = mockWarehouseRequisitions.filter(
      (r) => r.urgency === "Gyssagly" && !r.isConverted
    );
    const nextPoNum = 109 + Math.max(0, mockProcurementOrders.length - 5);
    const poCode = `#PO-2026-${nextPoNum}`;
    const poId = `PO-2026-${nextPoNum}`;
    const mergedCount = urgentTargets.length;
    const totalTmt = urgentTargets.reduce(
      (acc, r) => acc + r.estimatedCostTmt,
      0
    );
    const supplier = body.supplierName?.trim() || "MDF-Turkmen HJ";

    if (mergedCount > 0) {
      const mergedOrder: ProcurementOrderItem = {
        id: poId,
        poCode,
        orderDate: "25.12.2026",
        requestCode: `Birleşdirilen (${mergedCount} gyssagly)`,
        shortRequestCode: urgentTargets.map((t) => t.requestCode.replace("#TL-2026-", "#TL-")).join(" + "),
        materialName: urgentTargets.map((t) => t.productName).join(" & "),
        detailItemSummary: `${mergedCount} gyssagly sklad talaby birleşdirildi`,
        supplierName: supplier,
        supplierPhone: "+993 65 44-11-22",
        quantityText: `${mergedCount} toplum`,
        totalPriceTmt: totalTmt,
        expectedDeliveryText: "27 Dekabr 2026 (Gyssagly • Baş Sklad)",
        pipelineStep: 3,
        status: "Başlyk tassyk.",
        statusTone: "yellow",
        requestedBy: "Myrat B. (Skladçy • Gyssagly)",
        selectedSupplierNote: `${supplier} (Çalt sargyt)`,
        priceComparisonText: "3 teklipden -6.0% tygşytlandy",
        paymentMethodLabel: "Pul geçirim",
        approvalStatusLabel: "Başlyk (Döwran S.) hökmany tassyklama",
        approvalSubmitted: false,
        whatsappSent: false,
        tabCategories: ["all", "requests", "payments"],
        orderListTab: "approval",
        quotes: [
          {
            id: `q-${nextPoNum}-1`,
            supplierName: supplier,
            unitPriceTmt: Math.round(totalTmt / mergedCount),
            totalPriceTmt: totalTmt,
            deliveryDays: "2 gün",
            rating: 4.9,
            isRecommended: true,
            savingsPctText: "-6.0%",
            diffFromBestTmt: 0,
          },
          {
            id: `q-${nextPoNum}-2`,
            supplierName: "Aşgabat Agac-MDF",
            unitPriceTmt: Math.round((totalTmt * 1.06) / mergedCount),
            totalPriceTmt: Math.round(totalTmt * 1.06),
            deliveryDays: "3 gün",
            rating: 4.6,
            diffFromBestTmt: Math.round(totalTmt * 0.06),
          },
          {
            id: `q-${nextPoNum}-3`,
            supplierName: "Balkan Mebel Üpjün",
            unitPriceTmt: Math.round((totalTmt * 1.09) / mergedCount),
            totalPriceTmt: Math.round(totalTmt * 1.09),
            deliveryDays: "4 gün",
            rating: 4.5,
            diffFromBestTmt: Math.round(totalTmt * 0.09),
          },
        ],
      };

      mockProcurementOrders = [mergedOrder, ...mockProcurementOrders];
      urgentTargets.forEach((t) => {
        t.isConverted = true;
        t.convertedPoCode = poCode;
        t.statusLabel = `Sargyt #PO-${nextPoNum}`;
        t.statusTone = "blue";
      });
    }

    return buildOkResponse<MergeUrgentRequestsResponse>(
      config,
      {
        success: true,
        message:
          mergedCount > 0
            ? `${mergedCount} gyssagly talap birleşdirilip ${poCode} döredildi`
            : "Birleşdiriljek täze gyssagly talap galmady",
        poCode,
        mergedCount,
      },
      201
    );
  }

  return null;
}
