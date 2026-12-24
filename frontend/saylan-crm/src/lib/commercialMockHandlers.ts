import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CommercialApprovalActionPayload,
  CommercialApprovalItem,
  CommercialDashboardResponse,
  CommercialOrderItem,
  CommercialStaffItem,
  CreateCommercialDirectivePayload,
} from "@/types/commercial";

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

let commercialStaffState: CommercialStaffItem[] = [
  {
    id: "comm-staff-1",
    code: "#SK-042",
    name: "Merdan Kakajanow",
    roleTitle: "Satyjy Senior",
    category: "seller",
    todayWorkText: "3 sargyt • 34 200 TMT",
    monthlyProgressText: "114 200 / 120 000 TMT",
    kpiPercent: 96,
    status: "Işde",
  },
  {
    id: "comm-staff-2",
    code: "#SK-018",
    name: "Batyr Kakajanow",
    roleTitle: "Satyjy",
    category: "seller",
    todayWorkText: "2 sargyt • 18 500 TMT",
    monthlyProgressText: "84 500 / 100 000 TMT",
    kpiPercent: 84,
    status: "Pes KPI",
  },
  {
    id: "comm-staff-3",
    code: "#SK-029",
    name: "Jemal S.",
    roleTitle: "Satyjy",
    category: "seller",
    todayWorkText: "2 sargyt • 22 000 TMT",
    monthlyProgressText: "94 000 / 100 000 TMT",
    kpiPercent: 94,
    status: "Işde",
  },
  {
    id: "comm-staff-4",
    code: "#LT-007",
    name: "Röwşen A.",
    roleTitle: "Logo Tiger Operatory",
    category: "logo-tiger",
    todayWorkText: "18 faktura • 100% deň",
    monthlyProgressText: "42 / 42 nakladnoý",
    kpiPercent: 100,
    status: "ERP Aktiw",
  },
  {
    id: "comm-staff-5",
    code: "#LT-009",
    name: "Selbi O.",
    roleTitle: "Operator (Bahalar)",
    category: "logo-tiger",
    todayWorkText: "12 täze baha / SKU",
    monthlyProgressText: "Katalog täzelendi",
    kpiPercent: 98,
    status: "Işde",
  },
];

let commercialOrdersState: CommercialOrderItem[] = [
  {
    id: "comm-ord-1032",
    orderCode: "#1032",
    customerName: "Amanow Serdar (VIP)",
    sellerName: "Merdan Kakajanow",
    amountText: "18 400 TMT",
    logoTigerStatus: "Geçirildi",
    status: "Tassyklandy",
    time: "14:15",
  },
  {
    id: "comm-ord-1031",
    orderCode: "#1031",
    customerName: "Gurbanowa Maral",
    sellerName: "Jemal S.",
    amountText: "12 600 TMT",
    logoTigerStatus: "Geçirildi",
    status: "Ýüklenýär",
    time: "13:40",
  },
  {
    id: "comm-ord-1030",
    orderCode: "#1030",
    customerName: "Nuryýew Begenç",
    sellerName: "Batyr Kakajanow",
    amountText: "9 800 TMT",
    logoTigerStatus: "Garaşýar",
    status: "Töleg garaşýar",
    time: "12:10",
  },
  {
    id: "comm-ord-1029",
    orderCode: "#1029",
    customerName: "Orazowa Aýgül",
    sellerName: "Merdan Kakajanow",
    amountText: "15 800 TMT",
    logoTigerStatus: "Geçirildi",
    status: "Tassyklandy",
    time: "11:05",
  },
];

let commercialApprovalsState: CommercialApprovalItem[] = [
  {
    id: "appr-1032",
    requesterName: "Merdan K.",
    requesterRole: "Satyjy",
    title: "Merdan K. (Satyjy) — Sargyt #1032 (5% VIP arzanladyş)",
    summary: "VIP müşderi Amanow Serdar üçin 18 400 TMT sargyda 5% arzanladyş rugsady.",
    detailNote:
      "Müşderi 2-nji gezek uly möçberli mebel toplumyny satyn alýar. Arzanladyşdan soňky jemi: 17 480 TMT. Marža kadaly derejede saklanýar.",
    secondaryAction: "reject",
    status: "pending",
    createdAt: "14:18",
  },
  {
    id: "appr-price-list",
    requesterName: "Röwşen A.",
    requesterRole: "Logo Tiger",
    title: "Röwşen A. (Logo Tiger) — Täze bahalar listini aktiwleşdirmek",
    summary: "Logo Tiger ERP katalogunda 12 täze SKU we Dekabr bahalar sanawy taýýar.",
    detailNote:
      "Selbi O. tarapyndan taýýarlanan 12 täze mebel SKU-sy we täzelenen bahalar sanawy Logo Tiger bilen 100% deňeşdirildi. Aktiwleşdirmek üçin tassyklama garaşylýar.",
    secondaryAction: "view",
    status: "pending",
    createdAt: "13:50",
  },
  {
    id: "appr-1035",
    requesterName: "Jemal S.",
    requesterRole: "Satyjy",
    title: "Jemal S. (Satyjy) — Sargyt #1035 (Korporatiw 4% ýeňillik)",
    summary: "Ofis mebelleri toplumy (24 000 TMT) üçin 4% korporatiw baha rugsady.",
    detailNote:
      "Korporatiw müşderi 6 sany iş stoly we 2 sany şkaf sargyt etdi. 4% ýeňillik bilen jemi 23 040 TMT, töleg geçirim arkaly.",
    secondaryAction: "reject",
    status: "pending",
    createdAt: "12:35",
  },
];

let logoTigerLastSync = "Şu gün, 14:20";

function buildDashboardPayload(): CommercialDashboardResponse {
  const pendingApprovals = commercialApprovalsState.filter(
    (item) => item.status === "pending"
  );
  return {
    kpi: {
      monthlySalesTmt: 486500,
      monthlyPlanTmt: 550000,
      planCompletionPercent: 88.5,
      activeSellersCount: 3,
      totalSellersCount: 3,
      averageKpiPercent: 92.4,
      todayOrdersCount: 24,
      logoTigerActivePercent: 100,
      logoTigerInvoicesCount: 42,
      logoTigerErrorsCount: 0,
      pendingApprovalsCount: pendingApprovals.length,
    },
    staff: commercialStaffState.map((item) => ({ ...item })),
    orders: commercialOrdersState.map((item) => ({ ...item })),
    approvals: pendingApprovals.map((item) => ({ ...item })),
    logoTigerSyncBanner: {
      synced: true,
      text: "Logo Tiger ERP & Kassa: 100% Gabat gelýär",
      lastUpdated: logoTigerLastSync,
    },
  };
}

export function resolveCommercialMockResponse(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  // GET /api/v1/commercial/dashboard
  if (method === "get" && path === "/commercial/dashboard") {
    return buildOkResponse(config, buildDashboardPayload());
  }

  // POST /api/v1/commercial/approvals/:id/approve
  const approveMatch = path.match(/^\/commercial\/approvals\/([^/]+)\/approve$/);
  if (method === "post" && approveMatch) {
    const id = decodeURIComponent(approveMatch[1]);
    parseBody<CommercialApprovalActionPayload>(config.data);
    const target = commercialApprovalsState.find((item) => item.id === id);
    if (target) {
      target.status = "approved";
    }
    return buildOkResponse(config, {
      success: true,
      message: target
        ? `"${target.requesterName}" soragy üstünlikli tassyklandy`
        : "Sorag tassyklandy",
      pendingCount: commercialApprovalsState.filter((i) => i.status === "pending")
        .length,
    });
  }

  // POST /api/v1/commercial/approvals/:id/reject
  const rejectMatch = path.match(/^\/commercial\/approvals\/([^/]+)\/reject$/);
  if (method === "post" && rejectMatch) {
    const id = decodeURIComponent(rejectMatch[1]);
    parseBody<CommercialApprovalActionPayload>(config.data);
    const target = commercialApprovalsState.find((item) => item.id === id);
    if (target) {
      target.status = "rejected";
    }
    return buildOkResponse(config, {
      success: true,
      message: target
        ? `"${target.requesterName}" soragy ret edildi`
        : "Sorag ret edildi",
      pendingCount: commercialApprovalsState.filter((i) => i.status === "pending")
        .length,
    });
  }

  // POST /api/v1/commercial/directives
  if (method === "post" && path === "/commercial/directives") {
    const body = parseBody<CreateCommercialDirectivePayload>(config.data);
    return buildOkResponse(
      config,
      {
        success: true,
        message: `${body.recipientName || "Satyja"} täze görkezme / meýilnama ugradyldy`,
      },
      201
    );
  }

  // POST /api/v1/commercial/logo-tiger/refresh-prices
  if (method === "post" && path === "/commercial/logo-tiger/refresh-prices") {
    logoTigerLastSync = "Şu wagt täzelendi";
    return buildOkResponse(config, {
      success: true,
      message: "Logo Tiger ERP bahalary we katalog 100% täzelendi",
      lastUpdated: logoTigerLastSync,
    });
  }

  return null;
}
