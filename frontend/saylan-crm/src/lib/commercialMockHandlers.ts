import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CommercialApprovalActionPayload,
  CommercialApprovalItem,
  CommercialDashboardResponse,
  CommercialOrderItem,
  CommercialSellerDirectiveItem,
  CommercialSellerPlanItem,
  CommercialSellersResponse,
  CommercialStaffItem,
  CreateCommercialDirectivePayload,
  SendSellerDirectivePayload,
  UpdateSellerTargetPayload,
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

let commercialSellerPlansState: CommercialSellerPlanItem[] = [
  {
    id: "seller-merdan",
    code: "#SK-042",
    levelLabel: "Senior",
    name: "Merdan Kakajanow",
    shortName: "Merdan K.",
    roleTitle: "Satyjy Senior",
    isActiveShift: true,
    planTmt: 120000,
    achievedTmt: 114200,
    progressPercent: 95.2,
    progressColor: "burgundy",
    ordersCount: 11,
    averageCheckTmt: 10380,
    kpiPercent: 96,
    bonusTmt: 1200,
    status: "Öňdebaryjy",
  },
  {
    id: "seller-jemal",
    code: "#SK-029",
    levelLabel: "Orta",
    name: "Jemal S.",
    shortName: "Jemal S.",
    roleTitle: "Satyjy",
    isActiveShift: true,
    planTmt: 100000,
    achievedTmt: 94000,
    progressPercent: 94.0,
    progressColor: "green",
    ordersCount: 8,
    averageCheckTmt: 11750,
    kpiPercent: 94,
    bonusTmt: 900,
    status: "Ýokary",
  },
  {
    id: "seller-batyr",
    code: "#SK-018",
    levelLabel: "Satyjy",
    name: "Batyr Kakajanow",
    shortName: "Batyr K.",
    roleTitle: "Satyjy",
    isActiveShift: true,
    planTmt: 100000,
    achievedTmt: 84500,
    progressPercent: 84.5,
    progressColor: "yellow",
    ordersCount: 5,
    averageCheckTmt: 16900,
    kpiPercent: 84,
    bonusTmt: 980,
    status: "Pes KPI",
  },
];

let commercialSellerDirectivesState: CommercialSellerDirectiveItem[] = [
  {
    id: "cdir-1",
    sellerId: "seller-batyr",
    sellerName: "Batyr Kakajanow",
    sellerCode: "#SK-018",
    title: "VIP müşderiler bilen gaýtadan habarlaşmak",
    note: "Hepdäniň ahyryna çenli azyndan 3 korporatiw teklibi ýapmaly.",
    createdAt: "Şu gün, 10:15",
    status: "Aktiw",
  },
  {
    id: "cdir-2",
    sellerId: "seller-merdan",
    sellerName: "Merdan Kakajanow",
    sellerCode: "#SK-042",
    title: "Täze ýyl mebel aksiýasyny VIP sanawa ugratmak",
    note: "5% VIP arzanladyş şertleri bilen 10 esasy müşderä jaň etmek.",
    createdAt: "Şu gün, 09:30",
    status: "Aktiw",
  },
  {
    id: "cdir-3",
    sellerId: "seller-jemal",
    sellerName: "Jemal S.",
    sellerCode: "#SK-029",
    title: "Sergi zalyndaky täze diwan kolleksiýasyny tanyşdyrmak",
    note: "Logo Tiger katalog bahalary bilen laýyklygyny barlamak.",
    createdAt: "Düýn, 16:40",
    status: "Ýerine ýetirildi",
  },
  {
    id: "cdir-4",
    sellerId: "seller-batyr",
    sellerName: "Batyr Kakajanow",
    sellerCode: "#SK-018",
    title: "Garaşýan sargyt #1030 tölegini tassyklatmak",
    note: "Kassa bilen habarlaşyp müşderi tölegini şu gün tamamlamaly.",
    createdAt: "Düýn, 14:20",
    status: "Aktiw",
  },
];

const AVAILABLE_SELLER_MONTHS = [
  { value: "2026-12", label: "Dekabr 2026" },
  { value: "2026-11", label: "Noýabr 2026" },
  { value: "2026-10", label: "Oktýabr 2026" },
];

function recalculateSellerMetrics(seller: CommercialSellerPlanItem) {
  const pct =
    seller.planTmt > 0
      ? Math.round((seller.achievedTmt / seller.planTmt) * 1000) / 10
      : 0;
  seller.progressPercent = pct;
  if (pct >= 95) {
    seller.progressColor = "burgundy";
    seller.status = "Öňdebaryjy";
  } else if (pct >= 90) {
    seller.progressColor = "green";
    seller.status = "Ýokary";
  } else {
    seller.progressColor = "yellow";
    seller.status = "Pes KPI";
  }
}

function buildSellersPayload(monthParam?: string): CommercialSellersResponse {
  const month =
    AVAILABLE_SELLER_MONTHS.find((m) => m.value === monthParam)?.value ??
    "2026-12";
  const monthLabel =
    AVAILABLE_SELLER_MONTHS.find((m) => m.value === month)?.label ??
    "Dekabr 2026";
  const factor = month === "2026-11" ? 0.94 : month === "2026-10" ? 0.89 : 1;

  const sellers = commercialSellerPlansState.map((s) => {
    if (factor === 1) return { ...s };
    const achievedTmt = Math.round((s.achievedTmt * factor) / 100) * 100;
    const progressPercent =
      s.planTmt > 0 ? Math.round((achievedTmt / s.planTmt) * 1000) / 10 : 0;
    return {
      ...s,
      achievedTmt,
      progressPercent,
      bonusTmt: Math.round(s.bonusTmt * factor),
    };
  });

  const topSeller = [...sellers].sort(
    (a, b) => b.achievedTmt - a.achievedTmt
  )[0];
  const totalBonusTmt = sellers.reduce((acc, s) => acc + s.bonusTmt, 0);
  const totalOrdersCount = sellers.reduce((acc, s) => acc + s.ordersCount, 0);
  const totalAchievedTmt = Math.round(486500 * factor);
  const totalPlanTmt = 550000;
  const completionPercent =
    Math.round((totalAchievedTmt / totalPlanTmt) * 1000) / 10;

  return {
    month,
    monthLabel,
    availableMonths: AVAILABLE_SELLER_MONTHS,
    kpi: {
      totalPlanTmt,
      totalAchievedTmt,
      completionPercent,
      activeSellersCount: sellers.filter((s) => s.isActiveShift).length,
      totalSellersCount: sellers.length,
      avgConversionPercent: 34.2,
      totalOrdersCount,
      topSellerShortName: topSeller?.shortName ?? "Merdan K.",
      topSellerAmountTmt: topSeller?.achievedTmt ?? 114200,
      topSellerPercent: topSeller?.progressPercent ?? 95.2,
      totalBonusTmt,
    },
    sellers,
    directives: commercialSellerDirectivesState.map((d) => ({ ...d })),
    channelSummary: {
      showroomTmt: Math.round(320000 * factor),
      showroomPercent: Math.round(89 * factor),
      corporateVipTmt: Math.round(166500 * factor),
      corporateVipPercent: Math.round(87 * factor),
    },
  };
}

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

  // GET /api/v1/commercial/sellers?month=...
  if (method === "get" && path === "/commercial/sellers") {
    const rawUrl = config.url ?? "";
    const monthMatch = rawUrl.match(/[?&]month=([^&]+)/);
    const monthParam =
      (config.params as { month?: string } | undefined)?.month ||
      (monthMatch ? decodeURIComponent(monthMatch[1]) : undefined);
    return buildOkResponse(config, buildSellersPayload(monthParam));
  }

  // PATCH /api/v1/commercial/sellers/:id/target
  const targetMatch = path.match(/^\/commercial\/sellers\/([^/]+)\/target$/);
  if (method === "patch" && targetMatch) {
    const id = decodeURIComponent(targetMatch[1]);
    const body = parseBody<UpdateSellerTargetPayload>(config.data);
    const seller = commercialSellerPlansState.find((s) => s.id === id);
    if (seller && body.planTmt > 0) {
      seller.planTmt = Math.round(body.planTmt);
      recalculateSellerMetrics(seller);
    }
    return buildOkResponse(config, {
      success: true,
      message: seller
        ? `${seller.name} üçin aýlyk meýilnama täzelendi`
        : "Meýilnama täzelendi",
    });
  }

  // POST /api/v1/commercial/sellers/:id/directive
  const directiveMatch = path.match(
    /^\/commercial\/sellers\/([^/]+)\/directive$/
  );
  if (method === "post" && directiveMatch) {
    const id = decodeURIComponent(directiveMatch[1]);
    const body = parseBody<SendSellerDirectivePayload>(config.data);
    const seller = commercialSellerPlansState.find((s) => s.id === id);
    if (seller) {
      if (body.planTmt && body.planTmt > 0) {
        seller.planTmt = Math.round(body.planTmt);
        recalculateSellerMetrics(seller);
      }
      commercialSellerDirectivesState = [
        {
          id: `cdir-${Date.now()}`,
          sellerId: seller.id,
          sellerName: seller.name,
          sellerCode: seller.code,
          title: body.title || "Täze görkezme",
          note: body.note || "",
          createdAt: "Şu wagt",
          status: "Aktiw",
        },
        ...commercialSellerDirectivesState,
      ];
    }
    return buildOkResponse(
      config,
      {
        success: true,
        message: seller
          ? `${seller.name} üçin meýilnama we görkezme üstünlikli ugradyldy`
          : "Görkezme ugradyldy",
      },
      201
    );
  }

  return null;
}
