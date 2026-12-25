import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CommercialApprovalActionPayload,
  CommercialApprovalItem,
  CommercialCrmLogItem,
  CommercialCustomerItem,
  CommercialCustomersResponse,
  CommercialDashboardResponse,
  CommercialDiscountDecisionPayload,
  CommercialDiscountRequest,
  CommercialLogoTigerLogItem,
  CommercialLogoTigerOperation,
  CommercialLogoTigerResponse,
  CommercialOrderItem,
  CommercialPricingProduct,
  CommercialPricingResponse,
  CommercialProfileResponse,
  CommercialPromoItem,
  CommercialReportsResponse,
  CommercialSellerDirectiveItem,
  CommercialSellerPlanItem,
  CommercialSellersResponse,
  CommercialSettingsData,
  CommercialSettingsResponse,
  CommercialStaffItem,
  CreateCommercialContractPayload,
  CreateCommercialCustomerPayload,
  CreateCommercialDirectivePayload,
  SendSellerDirectivePayload,
  UpdateCommercialPricePayload,
  UpdateCommercialProfilePayload,
  UpdateCommercialSettingsPayload,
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
let logoTigerLastCheck = "Şu gün 09:15";

let commercialLogoTigerOpsState: CommercialLogoTigerOperation[] = [
  {
    id: "lt-2026-418",
    docCode: "#LT-2026-418",
    operatorName: "Röwşen A.",
    operatorCode: "#LT-007",
    operatorRole: "Logo Tiger Operatory",
    typeLabel: "Bahalar listi",
    category: "pricing",
    summary: "Dekabr täze bahalar (12 SKU)",
    time: "Şu gün 09:10",
    status: "Garaşylýar",
    detailTypeLabel: "Täze bahalar listi (Dekabr)",
    detailScopeLabel: "12 sany SKU (Ortaça +3.5%)",
    databaseLabel: "01 — Baş Söwda (v3)",
    detailStatusLabel: "Kommersiýa Dir. tassyklamasy",
    isPendingApproval: true,
  },
  {
    id: "lt-2026-417",
    docCode: "#LT-2026-417",
    operatorName: "Röwşen A.",
    operatorCode: "#LT-007",
    operatorRole: "Logo Tiger Operatory",
    typeLabel: "Satuw faktura",
    category: "invoice",
    summary: "Sargyt #1024 • 18 400 TMT",
    time: "Şu gün 08:55",
    status: "✓ Geçirildi",
    detailTypeLabel: "Satuw faktura (#1024)",
    detailScopeLabel: "18 400 TMT • Kassa bilen deň",
    databaseLabel: "01 — Baş Söwda (v3)",
    detailStatusLabel: "Logo Tiger ERP geçirildi",
    isPendingApproval: false,
  },
  {
    id: "lt-2026-416",
    docCode: "#LT-2026-416",
    operatorName: "Selbi O.",
    operatorCode: "#LT-009",
    operatorRole: "Operator (Bahalar)",
    typeLabel: "Katalog / SKU",
    category: "pricing",
    summary: "Ugolok Diwan Loft • Baha täze",
    time: "Şu gün 08:40",
    status: "✓ Aktiw",
    detailTypeLabel: "Katalog SKU baha täzelenmesi",
    detailScopeLabel: "Ugolok Diwan Loft • 14 200 TMT",
    databaseLabel: "01 — Baş Söwda (v3)",
    detailStatusLabel: "Katalogda aktiw",
    isPendingApproval: false,
  },
  {
    id: "lt-2026-415",
    docCode: "#LT-2026-415",
    operatorName: "Röwşen A.",
    operatorCode: "#LT-007",
    operatorRole: "Logo Tiger Operatory",
    typeLabel: "Nakladnoý",
    category: "invoice",
    summary: "Sargyt #1025 • Sklad çykyşy",
    time: "Düýn 17:45",
    status: "✓ Geçirildi",
    detailTypeLabel: "Sklad çykyş nakladnoýy",
    detailScopeLabel: "Sargyt #1025 • Ammar bilen 100% deň",
    databaseLabel: "01 — Baş Söwda (v3)",
    detailStatusLabel: "ERP geçirildi",
    isPendingApproval: false,
  },
  {
    id: "lt-2026-414",
    docCode: "#LT-2026-414",
    operatorName: "Selbi O.",
    operatorCode: "#LT-009",
    operatorRole: "Operator (Bahalar)",
    typeLabel: "Arzanladyş",
    category: "pricing",
    summary: "VIP Aksiýa (-5%) • Şkaflar",
    time: "Düýn 16:20",
    status: "✓ Tassyklanan",
    detailTypeLabel: "Aksiýa / VIP arzanladyş düzgüni",
    detailScopeLabel: "Şkaflar kategoriýasy • -5%",
    databaseLabel: "01 — Baş Söwda (v3)",
    detailStatusLabel: "Tassyklanan we aktiw",
    isPendingApproval: false,
  },
];

let commercialLogoTigerLogsState: CommercialLogoTigerLogItem[] = [
  {
    id: "lt-log-1",
    time: "Şu gün 09:15",
    actor: "Logo Tiger v3 API",
    action: "Awto-barlag tamamlandy: 42 faktura, 0 tapawut",
    result: "OK",
  },
  {
    id: "lt-log-2",
    time: "Şu gün 09:10",
    actor: "Röwşen A. (#LT-007)",
    action: "#LT-2026-418 Dekabr bahalar listi (12 SKU) tassyklama iberildi",
    result: "INFO",
  },
  {
    id: "lt-log-3",
    time: "Şu gün 08:55",
    actor: "Röwşen A. (#LT-007)",
    action: "#LT-2026-417 Sargyt #1024 fakturasy ERP-e geçirildi",
    result: "OK",
  },
  {
    id: "lt-log-4",
    time: "Şu gün 08:40",
    actor: "Selbi O. (#LT-009)",
    action: "Ugolok Diwan Loft SKU bahasy katalogda täzelendi",
    result: "OK",
  },
];

function buildLogoTigerPayload(): CommercialLogoTigerResponse {
  const pendingCount = commercialLogoTigerOpsState.filter(
    (o) => o.isPendingApproval
  ).length;
  return {
    kpi: {
      activeOperatorsCount: 2,
      totalOperatorsCount: 2,
      operatorsSubtext: "Röwşen A., Selbi O. • KPI 99%",
      invoicesCount: 42,
      updatedSkuCount: 12,
      pendingListsCount: pendingCount,
      erpErrorsCount: 0,
      lastCheckTime: logoTigerLastCheck,
    },
    counts: {
      all: 42,
      invoices: 24,
      pricing: 12,
      pending: pendingCount,
    },
    apiBannerText: "Logo Tiger v3 API: Aktiw (192.168.1.50)",
    operators: [
      {
        id: "op-rowsen",
        name: "Röwşen A.",
        code: "#LT-007",
        specialty: "Faktura & Nakladnoý",
        metricsText: "18 faktura • KPI 100%",
      },
      {
        id: "op-selbi",
        name: "Selbi O.",
        code: "#LT-009",
        specialty: "Bahalar & Katalog SKU",
        metricsText: "12 täze SKU • KPI 98%",
      },
    ],
    operations: commercialLogoTigerOpsState.map((o) => ({ ...o })),
    logs: commercialLogoTigerLogsState.map((l) => ({ ...l })),
  };
}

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

let commercialPricingProductsState: CommercialPricingProduct[] = [
  {
    sku: "SKU-402",
    name: "Ugolok Diwan Loft (Çal)",
    category: "Diwanlar",
    iconType: "sofa",
    costTmt: 12400,
    salePriceTmt: 18400,
    marginPercent: 32.6,
    maxDiscountPercent: 5,
    status: "5% Sorag",
  },
  {
    sku: "SKU-118",
    name: "Ýatylýan mebel MDF",
    category: "Ýatylýan otag",
    iconType: "bed",
    costTmt: 16200,
    salePriceTmt: 24500,
    marginPercent: 33.8,
    maxDiscountPercent: 5,
    status: "Aktiw",
  },
  {
    sku: "SKU-205",
    name: "Aşhana stoly (6 oturgyç)",
    category: "Aşhana",
    iconType: "table",
    costTmt: 6800,
    salePriceTmt: 9800,
    marginPercent: 30.6,
    maxDiscountPercent: 3,
    status: "Aktiw",
  },
  {
    sku: "SKU-501",
    name: "Şkaf-kupe 3 gapy Ak",
    category: "Şkaflar",
    iconType: "cabinet",
    costTmt: 9500,
    salePriceTmt: 14200,
    marginPercent: 33.1,
    maxDiscountPercent: 7,
    status: "Aksiýa -5%",
  },
  {
    sku: "SKU-112",
    name: "Krowat MDF Premium",
    category: "Ýatylýan otag",
    iconType: "bed",
    costTmt: 7900,
    salePriceTmt: 11900,
    marginPercent: 33.6,
    maxDiscountPercent: 5,
    status: "Aktiw",
  },
];

let commercialDiscountRequestsState: CommercialDiscountRequest[] = [
  {
    id: "disc-1032",
    orderCode: "#1032",
    sellerName: "Merdan K.",
    sellerRole: "Satyjy Senior",
    badgeText: "5% VIP Arzanladyş",
    productName: "Ugolok Diwan Loft",
    sku: "SKU-402",
    basePriceTmt: 18400,
    discountPercent: 5,
    discountAmountTmt: 920,
    finalPriceTmt: 17480,
    remainingMarginPercent: 29.1,
    marginStatusText: "29.1% (Kabul ederlikli)",
    status: "pending",
  },
  {
    id: "disc-1035",
    orderCode: "#1035",
    sellerName: "Jemal S.",
    sellerRole: "Satyjy",
    badgeText: "4% Korporatiw",
    productName: "Ýatylýan mebel MDF",
    sku: "SKU-118",
    basePriceTmt: 24500,
    discountPercent: 4,
    discountAmountTmt: 980,
    finalPriceTmt: 23520,
    remainingMarginPercent: 31.1,
    marginStatusText: "31.1% (Kabul ederlikli)",
    status: "pending",
  },
  {
    id: "disc-1038",
    orderCode: "#1038",
    sellerName: "Batyr K.",
    sellerRole: "Satyjy",
    badgeText: "3% Nakit töleg",
    productName: "Aşhana stoly (6 oturgyç)",
    sku: "SKU-205",
    basePriceTmt: 9800,
    discountPercent: 3,
    discountAmountTmt: 294,
    finalPriceTmt: 9506,
    remainingMarginPercent: 28.5,
    marginStatusText: "28.5% (Kabul ederlikli)",
    status: "pending",
  },
];

let commercialPromosState: CommercialPromoItem[] = [
  {
    id: "promo-1",
    title: "Ýyl soňy mebel aksiýasy",
    discountLabel: "-5%",
    scope: "Şkaflar we sergi zaly kolleksiýasy",
    validUntil: "31.12.2026",
    active: true,
  },
  {
    id: "promo-2",
    title: "VIP toplum ýeňilligi",
    discountLabel: "-7%",
    scope: "2+ otag mebel toplumy sargytlary üçin",
    validUntil: "15.01.2027",
    active: true,
  },
];

function buildPricingPayload(): CommercialPricingResponse {
  const pendingDiscounts = commercialDiscountRequestsState.filter(
    (d) => d.status === "pending"
  );
  const avgMargin =
    commercialPricingProductsState.length > 0
      ? Math.round(
          (commercialPricingProductsState.reduce(
            (acc, p) => acc + p.marginPercent,
            0
          ) /
            commercialPricingProductsState.length) *
            10
        ) / 10
      : 32.8;

  return {
    kpi: {
      monthlySalesTmt: 486500,
      ordersCount: 24,
      avgCheckTmt: 20270,
      avgMarginPercent: avgMargin,
      marginTrendText: "Baha syýasaty durnukly • +1.4%",
      pendingDiscountsCount: pendingDiscounts.length,
      activePromosCount: commercialPromosState.filter((p) => p.active).length,
      activePromosSummary: "Ýyl soňy (-5%) • VIP toplum (-7%)",
    },
    counts: {
      allProducts: 48,
      orders: 24,
      discounts: pendingDiscounts.length,
      promos: commercialPromosState.length,
    },
    products: commercialPricingProductsState.map((p) => ({ ...p })),
    orders: commercialOrdersState.map((o) => ({ ...o })),
    discountRequests: pendingDiscounts.map((d) => ({ ...d })),
    promos: commercialPromosState.map((p) => ({ ...p })),
  };
}

let commercialCustomersState: CommercialCustomerItem[] = [
  {
    id: "cust-4021",
    code: "#M-4021",
    name: "Gurban Berdiýew",
    isCompany: false,
    city: "Aşgabat",
    type: "VIP Müşderi",
    phone: "+993 65 12-34-56",
    companyName: "Gurluşyk Önümleri HJ",
    totalSalesTmt: 142500,
    ordersCount: 12,
    personalDiscountLabel: "5% VIP (Tassyklanan)",
    assignedSeller: "Merdan Kakajanow (Senior)",
    lastOrderDate: "17 Dekabr 2026",
    status: "Aktiw",
  },
  {
    id: "cust-1182",
    code: "#M-1182",
    name: "Aşgabat Gurluşyk HJ",
    isCompany: true,
    city: "Aşgabat",
    type: "Korporatiw",
    phone: "+993 12 44-55-66",
    companyName: "Aşgabat Gurluşyk HJ",
    totalSalesTmt: 286000,
    ordersCount: 19,
    personalDiscountLabel: "7% Korporatiw (Şertnamaly)",
    assignedSeller: "Merdan Kakajanow (Senior)",
    lastOrderDate: "14 Dekabr 2026",
    status: "Şertnamaly",
  },
  {
    id: "cust-2053",
    code: "#M-2053",
    name: "Selbi Ataýewa",
    isCompany: false,
    city: "Aşgabat",
    type: "Bölekleýin",
    phone: "+993 64 33-77-11",
    companyName: "Şahsy müşderi",
    totalSalesTmt: 18400,
    ordersCount: 2,
    personalDiscountLabel: "Standart (0%)",
    assignedSeller: "Jemal S.",
    lastOrderDate: "11 Dekabr 2026",
    status: "Aktiw",
    isNewThisMonth: true,
  },
  {
    id: "cust-5014",
    code: "#M-5014",
    name: "Mekan Orazow",
    isCompany: false,
    city: "Änew",
    type: "Bölekleýin",
    phone: "+993 61 22-88-99",
    companyName: "Şahsy müşderi",
    totalSalesTmt: 32200,
    ordersCount: 3,
    personalDiscountLabel: "3% Gaýtadan satyn alyjy",
    assignedSeller: "Batyr Kakajanow",
    lastOrderDate: "08 Dekabr 2026",
    status: "Aktiw",
    isNewThisMonth: true,
  },
  {
    id: "cust-1125",
    code: "#M-1125",
    name: "Öwez Geldiýew",
    isCompany: false,
    city: "Aşgabat",
    type: "VIP Müşderi",
    phone: "+993 63 45-67-89",
    companyName: "Altyn Şöhle HK",
    totalSalesTmt: 98000,
    ordersCount: 8,
    personalDiscountLabel: "5% VIP (Tassyklanan)",
    assignedSeller: "Jemal S.",
    lastOrderDate: "05 Dekabr 2026",
    status: "Aktiw",
  },
];

let commercialCrmLogsState: CommercialCrmLogItem[] = [
  {
    id: "crm-1",
    customerId: "cust-4021",
    customerName: "Gurban Berdiýew",
    author: "Merdan Kakajanow",
    channel: "Jaň",
    note: "Täze ýyl VIP 5% arzanladyş teklibi boýunça habarlaşyldy, diwan toplumy saýlandy.",
    time: "Şu gün, 11:20",
  },
  {
    id: "crm-2",
    customerId: "cust-1182",
    customerName: "Aşgabat Gurluşyk HJ",
    author: "Aman G. (Kommersiýa Dir.)",
    channel: "Duşuşyk",
    note: "2027-nji ýyl üçin ofis mebeli üpjünçilik şertnamasyny uzaltmak ylalaşyldy.",
    time: "Düýn, 15:40",
  },
  {
    id: "crm-3",
    customerId: "cust-2053",
    customerName: "Selbi Ataýewa",
    author: "Jemal S.",
    channel: "WhatsApp",
    note: "Eltip beriş wagty we gurnama hyzmaty tassyklandy.",
    time: "11 Dekabr, 14:10",
  },
];

let totalCustomersCounter = 1248;
let newCustomersCounter = 42;
let pendingContractsCounter = 2;

function buildCustomersPayload(
  segment?: string,
  status?: string
): CommercialCustomersResponse {
  let list = commercialCustomersState.map((c) => ({ ...c }));
  if (segment === "vip") {
    list = list.filter((c) => c.type === "VIP Müşderi" || c.type === "Korporatiw");
  } else if (segment === "new") {
    list = list.filter((c) => c.isNewThisMonth);
  }
  if (status && status !== "all") {
    list = list.filter((c) => c.status === status);
  }

  return {
    kpi: {
      totalCustomersCount: totalCustomersCounter,
      newThisMonthCount: newCustomersCounter,
      vipCorporateCount: 84,
      vipSalesSharePercent: 34,
      activeBuyersCount: 186,
      pendingContractRequestsCount: pendingContractsCounter,
    },
    counts: {
      all: totalCustomersCounter,
      vipCorporate: 84,
      newCustomers: newCustomersCounter,
      crmLogs: 12,
    },
    customers: list,
    crmLogs: commercialCrmLogsState.map((l) => ({ ...l })),
  };
}

const AVAILABLE_REPORT_PERIODS = [
  { value: "2026-12", label: "Dekabr 2026" },
  { value: "2026-11", label: "Noýabr 2026" },
  { value: "2026-10", label: "Oktýabr 2026" },
];

function buildReportsPayload(periodParam?: string): CommercialReportsResponse {
  const period =
    AVAILABLE_REPORT_PERIODS.find((p) => p.value === periodParam)?.value ??
    "2026-12";
  const periodLabel =
    AVAILABLE_REPORT_PERIODS.find((p) => p.value === period)?.label ??
    "Dekabr 2026";
  const factor = period === "2026-11" ? 0.88 : period === "2026-10" ? 0.82 : 1;

  const baseCategories = [
    {
      id: "cat-sofas",
      shortLabel: "Diwanlar",
      categoryName: "Ýumşak mebel (Diwanlar)",
      ordersCount: 9,
      salesTmt: 178400,
      marginPercent: 33.4,
      netProfitTmt: 59585,
    },
    {
      id: "cat-bedroom",
      shortLabel: "Ýatylýan",
      categoryName: "Ýatylýan otag mebeli",
      ordersCount: 6,
      salesTmt: 147000,
      marginPercent: 33.8,
      netProfitTmt: 49686,
    },
    {
      id: "cat-kitchen",
      shortLabel: "Aşhana",
      categoryName: "Aşhana stoly & oturgyç",
      ordersCount: 5,
      salesTmt: 78500,
      marginPercent: 30.6,
      netProfitTmt: 24021,
    },
    {
      id: "cat-cabinets",
      shortLabel: "Şkaflar & VIP",
      categoryName: "Şkaflar & Korporatiw",
      ordersCount: 4,
      salesTmt: 82600,
      marginPercent: 31.8,
      netProfitTmt: 26278,
    },
  ];

  const categories = baseCategories.map((c) => {
    if (factor === 1) return c;
    const salesTmt = Math.round((c.salesTmt * factor) / 100) * 100;
    const netProfitTmt = Math.round((salesTmt * c.marginPercent) / 100);
    return {
      ...c,
      ordersCount: Math.max(1, Math.round(c.ordersCount * factor)),
      salesTmt,
      netProfitTmt,
    };
  });

  const totalSalesTmt = Math.round(486500 * factor);
  const netProfitTmt = Math.round(159570 * factor);
  const showroomTmt = Math.round(320000 * factor);
  const vipTmt = Math.round(166500 * factor);

  return {
    period,
    periodLabel,
    availablePeriods: AVAILABLE_REPORT_PERIODS,
    kpi: {
      totalSalesTmt,
      salesDeltaText: "+14.2% öňki aýdan",
      planCompletionPercent: Math.round(88.5 * factor * 10) / 10,
      netProfitTmt,
      avgMarginPercent: 32.8,
      marginDeltaText: "+1.4%",
      avgCheckTmt: 20270,
      ordersCount: Math.round(24 * factor),
      vipSharePercent: 34.2,
      vipSalesTmt: vipTmt,
      vipActiveCount: 84,
    },
    categories,
    channels: [
      {
        id: "ch-showroom",
        label: "Sergi zaly (Bölekleýin)",
        valueText: `${showroomTmt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`,
        subValueText: "(65.8%)",
        percent: 65.8,
        color: "#991B1B",
      },
      {
        id: "ch-vip",
        label: "Korporatiw & VIP",
        valueText: `${vipTmt.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`,
        subValueText: "(34.2%)",
        percent: 34.2,
        color: "#22C55E",
      },
      {
        id: "ch-kpi",
        label: "Satyjylar KPI (Ortaça)",
        valueText: "92.4%",
        percent: 92.4,
        color: "#3B82F6",
      },
      {
        id: "ch-erp",
        label: "Logo Tiger ERP deňeşdirmesi",
        valueText: "100%",
        percent: 100,
        color: "#10B981",
      },
    ],
    bossChecklist: [
      { id: "chk-1", label: "Satuw we marža hasaby:", statusText: "Taýýar ✓" },
      {
        id: "chk-2",
        label: "Satyjylar KPI we bonus:",
        statusText: "Tassyklanan ✓",
      },
      {
        id: "chk-3",
        label: "Logo Tiger ERP deňeşdirmesi:",
        statusText: "0 tapawut ✓",
      },
    ],
    sellerBreakdown: commercialSellerPlansState.map((s) => ({
      id: s.id,
      name: s.name,
      ordersCount: s.ordersCount,
      salesTmt: Math.round(s.achievedTmt * factor),
      kpiPercent: s.kpiPercent,
      bonusTmt: Math.round(s.bonusTmt * factor),
    })),
    logoTigerReconciliation: {
      crmTotalTmt: totalSalesTmt,
      erpTotalTmt: totalSalesTmt,
      invoicesCount: Math.round(42 * factor),
      discrepanciesCount: 0,
      lastVerified: "Şu gün, 09:15",
    },
  };
}

let commercialSettingsState: CommercialSettingsData = {
  mainPriceList: "01 — Baş Mebel Katalogy (TMT)",
  maxSellerDiscount: "3% (Senior satyjylar: 5%)",
  vipDiscountRule: "5% – 10% aralygy (Kommersiýa Dir. tassyklamaly)",
  monthlyPlanSplit: "Satyjy Senior: 120 000 TMT • Satyjy: 100 000 TMT",
  bonusRule: "Meýilnama ≥ 90% ýerine ýetende: +1% bonus",
  autoApprovalOnLimitExceed: true,
  alertBelow85Plan: true,
  autoSyncPriceListToErp: true,
  twoFactorWhatsApp: true,
  erpSyncEvery15Min: true,
  erpAutoUpdatePriceList: true,
};

function buildSettingsPayload(): CommercialSettingsResponse {
  return {
    kpi: {
      pricePolicyValue: "01 — Baş katalog (TMT)",
      pricePolicySub: "Baş bahalar listi aktiw",
      discountLimitValue: "Maks. 5% (VIP: 10%)",
      discountLimitSub: "Kommersiýa Dir. rugsady gerek",
      sellersKpiValue: "3 satyjy • 1 meýilnama",
      sellersKpiSub: "Dekabr: 550 000 TMT",
      logoTigerApiValue: "Baglanyşyk aktiw",
      logoTigerApiSub: "192.168.1.50 (Tiger v3)",
    },
    account: {
      fullName: "Aman Geldiýew",
      roleTitle: "Kommersiýa Direktory",
      lastLoginText: "Soňky giriş: Şu gün 08:40 • Ofis Wi-Fi",
    },
    erpInfo: {
      apiServer: "192.168.1.50 (Logo Tiger v3)",
      cashWarehouse: "01 — Baş Ammar / Baş Kassa",
    },
    settings: { ...commercialSettingsState },
  };
}

let commercialProfileContact = {
  phone: "+993 61 22-33-44",
  email: "aman.g@saylanmebel.com",
};

function buildProfilePayload(): CommercialProfileResponse {
  return {
    kpi: {
      positionValue: "Kommersiýa Direktory",
      positionSub: "Başlykdan soňky esasy dolandyryjy",
      tenureValue: "4 ýyl 6 aý",
      tenureSub: "Işe başlan senesi: 15.06.2022",
      kpiValue: "96.8%",
      kpiSub: "Dekabr meýilnamasy ýerine ýetirildi",
      leaveValue: "14 gün galdy",
      leaveSub: "Ýyllyk rugsat galyndysy",
    },
    identity: {
      fullName: "Aman Geldiýew",
      roleTitle: "Kommersiýa Direktory",
      statusText: "Işde (Aktiw)",
      employeeCode: "#KD-002",
      location: "Aşgabat, Türkmenistan",
    },
    fields: [
      { key: "fullName", label: "Doly ady", value: "Aman Geldiýew" },
      { key: "position", label: "Wezipesi", value: "Kommersiýa Direktory (Baş Ofis)" },
      { key: "phone", label: "Telefon belgisi", value: commercialProfileContact.phone, editable: true },
      { key: "email", label: "E-poçta salgysy", value: commercialProfileContact.email, editable: true },
      { key: "birthDate", label: "Doglan senesi", value: "28.03.1982" },
      { key: "passport", label: "Pasport maglumaty", value: "I-AŞ № 284910" },
      { key: "contract", label: "Zähmet şertnamasy", value: "№ KD-002/2022 (Möhletsiz)" },
      { key: "schedule", label: "Iş tertibi", value: "08:30 – 19:00 (Duşenbe – Şenbe)" },
      { key: "responsibility", label: "Jogapkärçilik", value: "Umumy kommersiýa dolandyryşy" },
      { key: "reports", label: "Tabynlykda", value: "3 satyjy, 2 Logo Tiger operatory" },
    ],
    documents: [
      { id: "doc-passport", title: "Pasport nusgasy (Skan, PDF)" },
      { id: "doc-contract", title: "Zähmet şertnamasy (PDF)" },
      { id: "doc-liability", title: "Kommersiýa direktorynyň maddy jogapkärçilik şertnamasy (PDF)" },
    ],
    session: {
      currentSession: "Şu gün, 08:40 • Ofis Wi-Fi (Aşgabat)",
      device: "MacBook Pro / macOS & Chrome (Aktiw)",
      ipAddress: "95.85.114.12",
      twoFactorStatus: "Tassyklanan • WhatsApp",
    },
    activity: [
      { id: "act-1", time: "Şu gün 14:20", text: "Merdan K. üçin 5% VIP arzanladyşy tassyklady" },
      { id: "act-2", time: "Şu gün 09:10", text: "#LT-2026-418 täze bahalar listini tassyklady" },
      { id: "act-3", time: "Şu gün 08:45", text: "Satyjylaryň Dekabr meýilnamalaryny barlandy" },
      { id: "act-4", time: "Düýn 18:00", text: "Başlyga (Döwran S.) hepdelik hasabat ugratdy" },
    ],
  };
}

export function resolveCommercialMockResponse(
  rawMethod: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  const method = rawMethod.toLowerCase();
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

  // GET /api/v1/commercial/logo-tiger/operations
  if (method === "get" && path === "/commercial/logo-tiger/operations") {
    return buildOkResponse(config, buildLogoTigerPayload());
  }

  // POST /api/v1/commercial/logo-tiger/sync
  if (method === "post" && path === "/commercial/logo-tiger/sync") {
    logoTigerLastCheck = "Şu wagt";
    logoTigerLastSync = "Şu wagt täzelendi";
    commercialLogoTigerLogsState = [
      {
        id: `lt-log-${Date.now()}`,
        time: "Şu wagt",
        actor: "Aman G. (Kommersiýa Dir.)",
        action: "Logo Tiger v3 ERP sinkronizasiýa geçirildi (0 säwlik)",
        result: "OK",
      },
      ...commercialLogoTigerLogsState,
    ];
    return buildOkResponse(config, {
      success: true,
      message: "Logo Tiger v3 ERP üstünlikli sinkronizasiýa edildi (0 säwlik)",
      lastCheckTime: logoTigerLastCheck,
    });
  }

  // POST /api/v1/commercial/logo-tiger/price-lists/:id/approve
  const ltApproveMatch = path.match(
    /^\/commercial\/logo-tiger\/price-lists\/([^/]+)\/approve$/
  );
  if (method === "post" && ltApproveMatch) {
    const id = decodeURIComponent(ltApproveMatch[1]);
    const op = commercialLogoTigerOpsState.find((o) => o.id === id);
    if (op) {
      op.isPendingApproval = false;
      op.status = "✓ Aktiw";
      op.detailStatusLabel = "Kommersiýa Dir. tarapyndan aktiwleşdirildi";
      const dashApproval = commercialApprovalsState.find(
        (a) => a.id === "appr-price-list"
      );
      if (dashApproval) dashApproval.status = "approved";
      commercialLogoTigerLogsState = [
        {
          id: `lt-log-${Date.now()}`,
          time: "Şu wagt",
          actor: "Aman G. (Kommersiýa Dir.)",
          action: `${op.docCode} tassyklandy we Logo Tiger katalogunda aktiwleşdirildi`,
          result: "OK",
        },
        ...commercialLogoTigerLogsState,
      ];
    }
    return buildOkResponse(config, {
      success: true,
      message: op
        ? `${op.docCode} üstünlikli tassyklandy we aktiwleşdirildi`
        : "Bahalar listi aktiwleşdirildi",
    });
  }

  // POST /api/v1/commercial/logo-tiger/price-lists/:id/reject
  const ltRejectMatch = path.match(
    /^\/commercial\/logo-tiger\/price-lists\/([^/]+)\/reject$/
  );
  if (method === "post" && ltRejectMatch) {
    const id = decodeURIComponent(ltRejectMatch[1]);
    const op = commercialLogoTigerOpsState.find((o) => o.id === id);
    if (op) {
      op.isPendingApproval = false;
      op.status = "Ret edildi";
      op.detailStatusLabel = "Kommersiýa Dir. tarapyndan ret edildi";
      const dashApproval = commercialApprovalsState.find(
        (a) => a.id === "appr-price-list"
      );
      if (dashApproval) dashApproval.status = "rejected";
      commercialLogoTigerLogsState = [
        {
          id: `lt-log-${Date.now()}`,
          time: "Şu wagt",
          actor: "Aman G. (Kommersiýa Dir.)",
          action: `${op.docCode} ret edildi we operatora gaýtaryldy`,
          result: "INFO",
        },
        ...commercialLogoTigerLogsState,
      ];
    }
    return buildOkResponse(config, {
      success: true,
      message: op
        ? `${op.docCode} ret edildi`
        : "Bahalar listi ret edildi",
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

  // GET /api/v1/commercial/pricing
  if (method === "get" && path === "/commercial/pricing") {
    return buildOkResponse(config, buildPricingPayload());
  }

  // POST /api/v1/commercial/discounts/:id/decision
  const discountMatch = path.match(
    /^\/commercial\/discounts\/([^/]+)\/decision$/
  );
  if (method === "post" && discountMatch) {
    const id = decodeURIComponent(discountMatch[1]);
    const body = parseBody<CommercialDiscountDecisionPayload>(config.data);
    const req = commercialDiscountRequestsState.find((d) => d.id === id);
    if (req) {
      req.status = body.decision === "approve" ? "approved" : "rejected";
      const product = commercialPricingProductsState.find(
        (p) => p.sku === req.sku
      );
      if (product && product.status === "5% Sorag") {
        product.status = "Aktiw";
      }
      if (req.orderCode === "#1032") {
        const dashAppr = commercialApprovalsState.find(
          (a) => a.id === "appr-1032"
        );
        if (dashAppr) {
          dashAppr.status =
            body.decision === "approve" ? "approved" : "rejected";
        }
      }
    }
    return buildOkResponse(config, {
      success: true,
      message:
        body.decision === "approve"
          ? `Sargyt ${req?.orderCode ?? ""} üçin arzanladyş rugsady tassyklandy`
          : `Sargyt ${req?.orderCode ?? ""} arzanladyş soragy ret edildi`,
    });
  }

  // PATCH /api/v1/commercial/pricing/:sku
  const priceMatch = path.match(/^\/commercial\/pricing\/([^/]+)$/);
  if (method === "patch" && priceMatch) {
    const sku = decodeURIComponent(priceMatch[1]);
    const body = parseBody<UpdateCommercialPricePayload>(config.data);
    const product = commercialPricingProductsState.find((p) => p.sku === sku);
    if (product && body.salePriceTmt > 0) {
      product.salePriceTmt = Math.round(body.salePriceTmt);
      product.maxDiscountPercent = Math.max(
        0,
        Math.min(30, Math.round(body.maxDiscountPercent))
      );
      product.marginPercent =
        Math.round(
          ((product.salePriceTmt - product.costTmt) / product.salePriceTmt) *
            1000
        ) / 10;
    }
    return buildOkResponse(config, {
      success: true,
      message: body.syncLogoTiger
        ? `${sku} bahasy ýatda saklandy we Logo Tiger ERP-e geçirildi`
        : `${sku} bahasy ýatda saklandy`,
    });
  }

  // GET /api/v1/commercial/customers?segment=&status=
  if (method === "get" && path === "/commercial/customers") {
    const params = (config.params as { segment?: string; status?: string } | undefined) ?? {};
    return buildOkResponse(
      config,
      buildCustomersPayload(params.segment, params.status)
    );
  }

  // POST /api/v1/commercial/customers
  if (method === "post" && path === "/commercial/customers") {
    const body = parseBody<CreateCommercialCustomerPayload>(config.data);
    const codeNum = 6000 + commercialCustomersState.length;
    const newCustomer: CommercialCustomerItem = {
      id: `cust-${Date.now()}`,
      code: `#M-${codeNum}`,
      name: body.name || "Täze Müşderi",
      isCompany: body.type === "Korporatiw",
      city: body.city || "Aşgabat",
      type: body.type || "Bölekleýin",
      phone: body.phone || "+993 65 00-00-00",
      companyName: body.companyName || "Şahsy müşderi",
      totalSalesTmt: 0,
      ordersCount: 0,
      personalDiscountLabel:
        body.type === "VIP Müşderi"
          ? "5% VIP"
          : body.type === "Korporatiw"
          ? "7% Korporatiw"
          : "Standart (0%)",
      assignedSeller: "Merdan Kakajanow (Senior)",
      lastOrderDate: "Şu gün",
      status: body.type === "Korporatiw" ? "Şertnamaly" : "Aktiw",
      isNewThisMonth: true,
    };
    commercialCustomersState = [newCustomer, ...commercialCustomersState];
    totalCustomersCounter += 1;
    newCustomersCounter += 1;
    return buildOkResponse(
      config,
      {
        success: true,
        message: `"${newCustomer.name}" (${newCustomer.code}) müşderi bazasyna goşuldy`,
        customer: newCustomer,
      },
      201
    );
  }

  // POST /api/v1/commercial/contracts
  if (method === "post" && path === "/commercial/contracts") {
    const body = parseBody<CreateCommercialContractPayload>(config.data);
    pendingContractsCounter = Math.max(0, pendingContractsCounter + 1);
    commercialCrmLogsState = [
      {
        id: `crm-${Date.now()}`,
        customerId: "cust-contract",
        customerName: body.customerName,
        author: "Aman G. (Kommersiýa Dir.)",
        channel: "Bellik",
        note: `Täze şertnama döredildi: ${body.contractType} • ${body.plannedAmountTmt} TMT (${body.discountPercent}% arzanladyş)`,
        time: "Şu wagt",
      },
      ...commercialCrmLogsState,
    ];
    return buildOkResponse(
      config,
      {
        success: true,
        message: `"${body.customerName}" üçin täze şertnama üstünlikli döredildi`,
      },
      201
    );
  }

  // GET /api/v1/commercial/reports?period=
  if (method === "get" && path === "/commercial/reports") {
    const params = (config.params as { period?: string } | undefined) ?? {};
    return buildOkResponse(config, buildReportsPayload(params.period));
  }

  // POST /api/v1/commercial/reports/send-to-boss
  if (method === "post" && path === "/commercial/reports/send-to-boss") {
    return buildOkResponse(config, {
      success: true,
      message:
        "Kommersiýa hasabaty Başlyk (Döwran S.) üçin üstünlikli ugradyldy",
    });
  }

  // GET /api/v1/commercial/reports/export
  if (method === "get" && path === "/commercial/reports/export") {
    const params = (config.params as { format?: string } | undefined) ?? {};
    const fmt = params.format === "xlsx" ? "Excel (.xlsx)" : "PDF";
    return buildOkResponse(config, {
      success: true,
      message: `Kommersiýa hasabaty ${fmt} formatynda taýýarlanyp ýüklendi`,
    });
  }

  // GET /api/v1/commercial/settings
  if (method === "get" && path === "/commercial/settings") {
    return buildOkResponse(config, buildSettingsPayload());
  }

  // PATCH /api/v1/commercial/settings
  if (method === "patch" && path === "/commercial/settings") {
    const body = parseBody<UpdateCommercialSettingsPayload>(config.data);
    commercialSettingsState = {
      ...commercialSettingsState,
      ...body,
    };
    return buildOkResponse(config, {
      success: true,
      message: "Kommersiýa sazlamalary üstünlikli ýatda saklandy",
      settings: { ...commercialSettingsState },
    });
  }

  // POST /api/v1/commercial/logo-tiger/test-connection
  if (method === "post" && path === "/commercial/logo-tiger/test-connection") {
    return buildOkResponse(config, {
      success: true,
      latencyMs: 38,
      message:
        "Logo Tiger v3 API (192.168.1.50) baglanyşygy üstünlikli barlandy — 38 ms",
    });
  }

  // GET /api/v1/commercial/profile
  if (method === "get" && path === "/commercial/profile") {
    return buildOkResponse(config, buildProfilePayload());
  }

  // PATCH /api/v1/commercial/profile
  if (method === "patch" && path === "/commercial/profile") {
    const body = parseBody<UpdateCommercialProfilePayload>(config.data);
    commercialProfileContact = {
      phone: body.phone?.trim() || commercialProfileContact.phone,
      email: body.email?.trim() || commercialProfileContact.email,
    };
    return buildOkResponse(config, {
      success: true,
      message: "Profil maglumatlary üstünlikli täzelendi",
    });
  }

  return null;
}
