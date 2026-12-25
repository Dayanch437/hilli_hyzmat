import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  ProcurementDashboardResponse,
  ProcurementOrderItem,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  SubmitProcurementApprovalResponse,
  TestProcurementIntegrationsResponse,
  UpdateProcurementSettingsResponse,
  UrgentWarehouseRequest,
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
    requestCode: "Sklad #TL-42",
    materialName: "MDF Plita 18mm & Furnitura",
    supplierName: "MDF-Turkmen HJ",
    quantityText: "120 list",
    totalPriceTmt: 48400,
    status: "Başlyk tassyk.",
    statusTone: "yellow",
    requestedBy: "Myrat B. (Skladçy • Gyssagly)",
    selectedSupplierNote: "MDF-Turkmen HJ (Iň amatly)",
    priceComparisonText: "3 teklipden -6.5% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Başlyk / Buhgalter garaşýar",
    approvalSubmitted: false,
    tabCategories: ["all", "requests", "payments"],
    quotes: [
      {
        id: "q-108-1",
        supplierName: "MDF-Turkmen HJ",
        unitPriceTmt: 403,
        totalPriceTmt: 48400,
        deliveryDays: "2 gün",
        rating: 4.9,
        isRecommended: true,
        note: "Iň amatly baha (-6.5%), pul geçirim bilen",
      },
      {
        id: "q-108-2",
        supplierName: "Aşgabat Agaç-MDF",
        unitPriceTmt: 425,
        totalPriceTmt: 51000,
        deliveryDays: "3 gün",
        rating: 4.6,
        note: "Standart eltip berme",
      },
      {
        id: "q-108-3",
        supplierName: "Balkan Laminat Plus",
        unitPriceTmt: 432,
        totalPriceTmt: 51840,
        deliveryDays: "4 gün",
        rating: 4.5,
        note: "Gümrük galyndysyndan eltip berýär",
      },
    ],
  },
  {
    id: "PO-2026-107",
    poCode: "#PO-2026-107",
    requestCode: "Sklad #TL-41",
    materialName: "Ugolok Diwan matasy (Çal)",
    supplierName: "Aşgabat Tekstil",
    quantityText: "85 metr",
    totalPriceTmt: 14800,
    status: "Ýolda (Şu gün)",
    statusTone: "blue",
    requestedBy: "Myrat B. (Skladçy • Gyssagly)",
    selectedSupplierNote: "Aşgabat Tekstil (Iň amatly)",
    priceComparisonText: "3 teklipden -4.2% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Tassyklanan • Ýolda",
    approvalSubmitted: true,
    tabCategories: ["all", "requests", "payments"],
    quotes: [
      {
        id: "q-107-1",
        supplierName: "Aşgabat Tekstil",
        unitPriceTmt: 174,
        totalPriceTmt: 14800,
        deliveryDays: "Şu gün",
        rating: 4.8,
        isRecommended: true,
        note: "Skladda taýýar partiýa",
      },
      {
        id: "q-107-2",
        supplierName: "Türkmen Mata Merkezi",
        unitPriceTmt: 182,
        totalPriceTmt: 15470,
        deliveryDays: "2 gün",
        rating: 4.5,
      },
      {
        id: "q-107-3",
        supplierName: "Bursa Tekstil Import",
        unitPriceTmt: 188,
        totalPriceTmt: 15980,
        deliveryDays: "5 gün",
        rating: 4.7,
      },
    ],
  },
  {
    id: "PO-2026-106",
    poCode: "#PO-2026-106",
    requestCode: "Sklad #TL-39",
    materialName: "Gorag plýonkasy we karton",
    supplierName: "Gaplama-Serwis",
    quantityText: "200 rulon",
    totalPriceTmt: 8200,
    status: "✓ Sklada geldi",
    statusTone: "green",
    requestedBy: "Myrat B. (Skladçy • Adaty)",
    selectedSupplierNote: "Gaplama-Serwis (Hemişelik)",
    priceComparisonText: "3 teklipden -5.1% tygşytlandy",
    paymentMethodLabel: "Nagt / Kassa",
    approvalStatusLabel: "Kabul edildi • Logo Tiger deň",
    approvalSubmitted: true,
    tabCategories: ["all", "requests"],
    quotes: [
      {
        id: "q-106-1",
        supplierName: "Gaplama-Serwis",
        unitPriceTmt: 41,
        totalPriceTmt: 8200,
        deliveryDays: "1 gün",
        rating: 4.9,
        isRecommended: true,
      },
      {
        id: "q-106-2",
        supplierName: "Ahal Karton HJ",
        unitPriceTmt: 43,
        totalPriceTmt: 8600,
        deliveryDays: "2 gün",
        rating: 4.4,
      },
      {
        id: "q-106-3",
        supplierName: "Polimer Gaplama",
        unitPriceTmt: 44,
        totalPriceTmt: 8800,
        deliveryDays: "2 gün",
        rating: 4.3,
      },
    ],
  },
  {
    id: "PO-2026-105",
    poCode: "#PO-2026-105",
    requestCode: "Sklad #TL-38",
    materialName: "Şkaf-kupe profil we aýna",
    supplierName: "Furnitura-Mebel",
    quantityText: "45 toplum",
    totalPriceTmt: 26500,
    status: "Baha barlagda",
    statusTone: "yellow",
    requestedBy: "Myrat B. (Skladçy • Adaty)",
    selectedSupplierNote: "Furnitura-Mebel (Deňeşdirilýär)",
    priceComparisonText: "3 teklipden -3.8% tygşytlandy",
    paymentMethodLabel: "Pul geçirim",
    approvalStatusLabel: "Baha deňeşdirmesi barlanýar",
    approvalSubmitted: false,
    tabCategories: ["all", "requests", "quotes", "payments"],
    quotes: [
      {
        id: "q-105-1",
        supplierName: "Furnitura-Mebel",
        unitPriceTmt: 589,
        totalPriceTmt: 26500,
        deliveryDays: "3 gün",
        rating: 4.7,
        isRecommended: true,
        note: "Alýumin profil + 4mm aýna toplumy",
      },
      {
        id: "q-105-2",
        supplierName: "Stambul Furnitura",
        unitPriceTmt: 610,
        totalPriceTmt: 27450,
        deliveryDays: "5 gün",
        rating: 4.8,
      },
      {
        id: "q-105-3",
        supplierName: "Aşgabat Aýna-Profil",
        unitPriceTmt: 620,
        totalPriceTmt: 27900,
        deliveryDays: "2 gün",
        rating: 4.4,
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

export function getLiveProcurementSettings(): ProcurementSettingsData {
  return { ...mockProcurementSettings };
}

function buildDashboardPayload(): ProcurementDashboardResponse {
  const budgetPct = Number(
    ((mockMonthlySpendTmt / MOCK_MONTHLY_BUDGET_TMT) * 100).toFixed(1)
  );
  const extraOrders = Math.max(0, mockProcurementOrders.length - 4);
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
    orders: mockProcurementOrders.map((o) => ({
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

  // POST /api/v1/procurement/orders
  if (method === "POST" && path === "/procurement/orders") {
    const body = parseBody<CreateProcurementOrderPayload>(config.data);
    const nextNum = 109 + Math.max(0, mockProcurementOrders.length - 4);
    const newOrder: ProcurementOrderItem = {
      id: `PO-2026-${nextNum}`,
      poCode: `#PO-2026-${nextNum}`,
      requestCode: body.requestCode?.trim() || `Sklad #TL-${43 + nextNum - 109}`,
      materialName: body.materialName?.trim() || "Täze material sargydy",
      supplierName: body.supplierName?.trim() || "MDF-Turkmen HJ",
      quantityText: body.quantityText?.trim() || "50 sany",
      totalPriceTmt: Number(body.totalPriceTmt) || 12000,
      status: "Baha barlagda",
      statusTone: "yellow",
      requestedBy: "Myrat B. (Skladçy • Täze)",
      selectedSupplierNote: `${body.supplierName?.trim() || "MDF-Turkmen HJ"} (Teklip alyndy)`,
      priceComparisonText: "3 teklipden -5.0% tygşytlandy",
      paymentMethodLabel: body.paymentMethodLabel || "Pul geçirim",
      approvalStatusLabel: "Başlyk / Buhgalter garaşýar",
      approvalSubmitted: false,
      tabCategories: ["all", "requests", "quotes"],
      quotes: [
        {
          id: `q-${nextNum}-1`,
          supplierName: body.supplierName?.trim() || "MDF-Turkmen HJ",
          unitPriceTmt: Math.round((Number(body.totalPriceTmt) || 12000) / 50),
          totalPriceTmt: Number(body.totalPriceTmt) || 12000,
          deliveryDays: "2 gün",
          rating: 4.8,
          isRecommended: true,
        },
        {
          id: `q-${nextNum}-2`,
          supplierName: "Aşgabat Mebel Üpjün",
          unitPriceTmt: Math.round(((Number(body.totalPriceTmt) || 12000) * 1.05) / 50),
          totalPriceTmt: Math.round((Number(body.totalPriceTmt) || 12000) * 1.05),
          deliveryDays: "3 gün",
          rating: 4.5,
        },
        {
          id: `q-${nextNum}-3`,
          supplierName: "Balkan Furnitura",
          unitPriceTmt: Math.round(((Number(body.totalPriceTmt) || 12000) * 1.08) / 50),
          totalPriceTmt: Math.round((Number(body.totalPriceTmt) || 12000) * 1.08),
          deliveryDays: "4 gün",
          rating: 4.4,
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

  return null;
}
