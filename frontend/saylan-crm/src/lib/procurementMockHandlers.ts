import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  ConfirmHandoverResponse,
  ConvertRequestToPoResponse,
  CreateDiscrepancyActPayload,
  CreateDiscrepancyActResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  CreateReceivingActPayload,
  CreateReceivingActResponse,
  CreateSupplierPayload,
  CreateSupplierResponse,
  CreateWarehouseRequestPayload,
  CreateWarehouseRequestResponse,
  MergeUrgentRequestsPayload,
  MergeUrgentRequestsResponse,
  ProcurementDashboardResponse,
  ProcurementOrderItem,
  ProcurementOrdersListResponse,
  ProcurementPaymentItem,
  ProcurementPaymentsResponse,
  ProcurementProfileData,
  ProcurementProfileResponse,
  ProcurementReceivingItem,
  ProcurementReceivingResponse,
  ProcurementRequestsResponse,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  ProcurementSupplierItem,
  ProcurementSuppliersResponse,
  RemindApproversResponse,
  SendOrderWhatsappResponse,
  SendProcurementChatPayload,
  SendProcurementChatResponse,
  SendRfqPayload,
  SendRfqResponse,
  SubmitProcurementApprovalResponse,
  SupplierPriceCompareResponse,
  TestProcurementIntegrationsResponse,
  UpdateOrderQuotesPayload,
  UpdateOrderQuotesResponse,
  UpdateProcurementPasswordPayload,
  UpdateProcurementPasswordResponse,
  UpdateProcurementProfileResponse,
  UpdateProcurementSettingsResponse,
  UploadPaymentInvoicePayload,
  UploadPaymentInvoiceResponse,
  UrgentWarehouseRequest,
  WarehouseRequisitionItem,
} from "@/types/procurement";
import { dayLabel } from "@/lib/dates";
import { ApprovalStage, PurchaseApprovalItem } from "@/types/boss";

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
  if (typeof FormData !== "undefined" && raw instanceof FormData) {
    const out: Record<string, unknown> = {};
    raw.forEach((value, key) => {
      out[key] =
        typeof value === "string" && /^\d+(\.\d+)?$/.test(value)
          ? Number(value)
          : value;
    });
    return out as T;
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return (raw || {}) as T;
}

const stamp = () =>
  `${dayLabel()}, ${new Date().toTimeString().slice(0, 5)}`;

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
    approvalStatusLabel: "Başlygyň jogabyna garaşýar",
    approvalSubmitted: true,
    approvalStage: "boss_pending",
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
    whatsappStatus: "sent",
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
    whatsappStatus: "sent",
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
    whatsappStatus: "sent",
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

let mockProcurementSuppliers: ProcurementSupplierItem[] = [
  {
    id: "sup-1",
    name: "MDF-Turkmen HJ",
    categorySub: "MDF & Agac • Aşgabat",
    categoryTab: "mdf",
    categoryFull: "MDF Plita, DSP we Furnitura",
    primarySku: "MDF-18MM",
    primaryProductName: "MDF 18mm",
    primaryPriceText: "MDF 18mm — 403 TMT / list",
    unitPriceTmt: 403,
    unitLabel: "list",
    deliverySla: "1-2 gün",
    rating: 4.9,
    ratingBadgeLabel: "★ 4.9 Ygtybarly",
    paymentTerms: "Pul geçirim",
    statusLabel: "Aktiw",
    statusTone: "green",
    contactPerson: "Serdar Geldiýew",
    contactPhone: "+993 65 44-11-22",
    yearlyOrdersSummary: "28 sargyt • 412 000 TMT",
    onTimeDeliveryText: "98.5% (Ortaça 1.4 gün)",
    contractNote: "№ UP-014/2026 • VIP -6.5% arzanladyş",
  },
  {
    id: "sup-2",
    name: "Aşgabat Tekstil",
    categorySub: "Mata & Deri • Aşgabat",
    categoryTab: "fabric_pack",
    categoryFull: "Mebel matalary, Loft we Deri",
    primarySku: "LOFT-MATA",
    primaryProductName: "Loft Mata",
    primaryPriceText: "Loft Mata — 174 TMT / metr",
    unitPriceTmt: 174,
    unitLabel: "metr",
    deliverySla: "Şu gün",
    rating: 4.8,
    ratingBadgeLabel: "★ 4.8 Ygtybarly",
    paymentTerms: "Nagt / Geçirim",
    statusLabel: "Aktiw",
    statusTone: "green",
    contactPerson: "Aýgül Berdiýewa",
    contactPhone: "+993 65 31-88-10",
    yearlyOrdersSummary: "19 sargyt • 186 400 TMT",
    onTimeDeliveryText: "96.2% (Ortaça 0.8 gün)",
    contractNote: "№ UP-019/2026 • -4.2% hemişelik arzanladyş",
  },
  {
    id: "sup-3",
    name: "Furnitura-Mebel",
    categorySub: "Furnitura & Aýna",
    categoryTab: "hardware",
    categoryFull: "Şkaf-kupe profil, aýna we petleler",
    primarySku: "SKAF-PROFIL",
    primaryProductName: "Şkaf profil",
    primaryPriceText: "Şkaf profil — 588 TMT / top.",
    unitPriceTmt: 588,
    unitLabel: "top.",
    deliverySla: "2-3 gün",
    rating: 4.6,
    ratingBadgeLabel: "★ 4.6 Ygtybarly",
    paymentTerms: "50% öňünden",
    statusLabel: "Aktiw",
    statusTone: "green",
    contactPerson: "Maksat Orazow",
    contactPhone: "+993 64 70-22-91",
    yearlyOrdersSummary: "15 sargyt • 214 500 TMT",
    onTimeDeliveryText: "93.0% (Ortaça 2.3 gün)",
    contractNote: "№ UP-022/2026 • Standart şertnama",
  },
  {
    id: "sup-4",
    name: "Gaplama-Serwis",
    categorySub: "Gaplama & Karton",
    categoryTab: "fabric_pack",
    categoryFull: "Gorag plýonkasy, karton we skotç",
    primarySku: "GORAG-PLYONKA",
    primaryProductName: "Gorag plýonka",
    primaryPriceText: "Gorag plýonka — 41 TMT / rul.",
    unitPriceTmt: 41,
    unitLabel: "rul.",
    deliverySla: "1 gün",
    rating: 4.9,
    ratingBadgeLabel: "★ 4.9 Ygtybarly",
    paymentTerms: "Pul geçirim",
    statusLabel: "Aktiw",
    statusTone: "green",
    contactPerson: "Dowlet Hojamyradow",
    contactPhone: "+993 65 28-14-50",
    yearlyOrdersSummary: "32 sargyt • 96 800 TMT",
    onTimeDeliveryText: "99.1% (Ortaça 1.0 gün)",
    contractNote: "№ UP-008/2026 • -5.1% ýyllyk arzanladyş",
  },
  {
    id: "sup-5",
    name: "Aşgabat Agac-MDF",
    categorySub: "MDF & Agac • Änew",
    categoryTab: "mdf",
    categoryFull: "MDF Plita, Laminat we Agaç",
    primarySku: "MDF-18MM",
    primaryProductName: "MDF 18mm",
    primaryPriceText: "MDF 18mm — 431 TMT / list",
    unitPriceTmt: 431,
    unitLabel: "list",
    deliverySla: "2-3 gün",
    rating: 4.3,
    ratingBadgeLabel: "★ 4.3 Orta",
    paymentTerms: "100% öňünden",
    statusLabel: "Baha ýokary",
    statusTone: "yellow",
    contactPerson: "Rustam Ataýew",
    contactPhone: "+993 62 41-09-77",
    yearlyOrdersSummary: "7 sargyt • 84 200 TMT",
    onTimeDeliveryText: "88.4% (Ortaça 2.7 gün)",
    contractNote: "№ UP-031/2026 • Baha gaýtadan seredilmeli",
  },
];

const MOCK_PRICE_COMPARE_MAP: Record<string, SupplierPriceCompareResponse> = {
  "MDF-18MM": {
    sku: "MDF-18MM",
    productLabel: "MDF 18mm",
    rows: [
      {
        supplierName: "MDF-Turkmen HJ",
        priceText: "403 TMT / list",
        diffText: "Iň arzan",
        isCheapest: true,
      },
      {
        supplierName: "Aşgabat Agac-MDF",
        priceText: "431 TMT / list",
        diffText: "+28 TMT",
        isCheapest: false,
      },
      {
        supplierName: "Balkan Mebel Üpjün",
        priceText: "440 TMT / list",
        diffText: "+37 TMT",
        isCheapest: false,
      },
    ],
  },
  "LOFT-MATA": {
    sku: "LOFT-MATA",
    productLabel: "Loft Mata",
    rows: [
      {
        supplierName: "Aşgabat Tekstil",
        priceText: "174 TMT / metr",
        diffText: "Iň arzan",
        isCheapest: true,
      },
      {
        supplierName: "Türkmen Mata Merkezi",
        priceText: "182 TMT / metr",
        diffText: "+8 TMT",
        isCheapest: false,
      },
      {
        supplierName: "Bursa Tekstil Import",
        priceText: "188 TMT / metr",
        diffText: "+14 TMT",
        isCheapest: false,
      },
    ],
  },
  "SKAF-PROFIL": {
    sku: "SKAF-PROFIL",
    productLabel: "Şkaf profil",
    rows: [
      {
        supplierName: "Furnitura-Mebel",
        priceText: "588 TMT / top.",
        diffText: "Iň arzan",
        isCheapest: true,
      },
      {
        supplierName: "Stambul Furnitura",
        priceText: "610 TMT / top.",
        diffText: "+22 TMT",
        isCheapest: false,
      },
      {
        supplierName: "Aşgabat Aýna-Profil",
        priceText: "620 TMT / top.",
        diffText: "+32 TMT",
        isCheapest: false,
      },
    ],
  },
  "GORAG-PLYONKA": {
    sku: "GORAG-PLYONKA",
    productLabel: "Gorag plýonka",
    rows: [
      {
        supplierName: "Gaplama-Serwis",
        priceText: "41 TMT / rul.",
        diffText: "Iň arzan",
        isCheapest: true,
      },
      {
        supplierName: "Ahal Karton HJ",
        priceText: "43 TMT / rul.",
        diffText: "+2 TMT",
        isCheapest: false,
      },
      {
        supplierName: "Polimer Gaplama",
        priceText: "44 TMT / rul.",
        diffText: "+3 TMT",
        isCheapest: false,
      },
    ],
  },
};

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

let mockProcurementPayments: ProcurementPaymentItem[] = [
  {
    id: "HF-2026-312",
    invoiceCode: "#HF-2026-312",
    poShortLabel: "Sargyt #PO-108",
    poFullCode: "#PO-2026-108",
    requestCode: "Sklad #TL-42",
    supplierName: "MDF-Turkmen HJ",
    supplierBankVerified: true,
    paymentMethod: "Pul geçirim",
    paymentMethodDetail: "Bank arkaly pul geçirim",
    amountTmt: 48400,
    amountSubLabel: "QQS bilen",
    dueDate: "27.12.2026",
    statusLabel: "Başlyk tassyk.",
    statusTone: "yellow",
    paymentTab: "approval",
    approvalStage: "boss",
    attachmentFileName: "HF-2026-312_MDF-Turkmen.pdf",
    attachmentSizeText: "620 KB",
  },
  {
    id: "HF-2026-311",
    invoiceCode: "#HF-2026-311",
    poShortLabel: "Sargyt #PO-107",
    poFullCode: "#PO-2026-107",
    requestCode: "Sklad #TL-41",
    supplierName: "Aşgabat Tekstil",
    supplierBankVerified: true,
    paymentMethod: "Nagt / Kassa",
    paymentMethodDetail: "Esasy Kassa #1 • Nagt töleg",
    amountTmt: 14800,
    amountSubLabel: "QQS bilen",
    dueDate: "25.12.2026",
    statusLabel: "✓ Tölendi",
    statusTone: "green",
    paymentTab: "paid",
    approvalStage: "paid",
    attachmentFileName: "HF-2026-311_Asgabat-Tekstil.pdf",
    attachmentSizeText: "410 KB",
  },
  {
    id: "HF-2026-310",
    invoiceCode: "#HF-2026-310",
    poShortLabel: "Sargyt #PO-105",
    poFullCode: "#PO-2026-105",
    requestCode: "Sklad #TL-38",
    supplierName: "Furnitura-Mebel",
    supplierBankVerified: true,
    paymentMethod: "50% Awans",
    paymentMethodDetail: "50% öňünden töleg (13 250 TMT)",
    amountTmt: 26500,
    amountSubLabel: "QQS bilen",
    dueDate: "28.12.2026",
    statusLabel: "Buhgalterde",
    statusTone: "yellow",
    paymentTab: "pending",
    approvalStage: "accountant",
    attachmentFileName: "HF-2026-310_Furnitura-Mebel.pdf",
    attachmentSizeText: "540 KB",
  },
  {
    id: "HF-2026-309",
    invoiceCode: "#HF-2026-309",
    poShortLabel: "Sargyt #PO-106",
    poFullCode: "#PO-2026-106",
    requestCode: "Sklad #TL-39",
    supplierName: "Gaplama-Serwis",
    supplierBankVerified: true,
    paymentMethod: "Pul geçirim",
    paymentMethodDetail: "Bank arkaly pul geçirim",
    amountTmt: 8200,
    amountSubLabel: "QQS bilen",
    dueDate: "22.12.2026",
    statusLabel: "✓ Tölendi",
    statusTone: "green",
    paymentTab: "paid",
    approvalStage: "paid",
    attachmentFileName: "HF-2026-309_Gaplama-Serwis.pdf",
    attachmentSizeText: "380 KB",
  },
  {
    id: "HF-2026-308",
    invoiceCode: "#HF-2026-308",
    poShortLabel: "Sargyt #PO-104",
    poFullCode: "#PO-2026-104",
    requestCode: "Sklad #TL-35",
    supplierName: "Türkmen-Himiýa",
    supplierBankVerified: true,
    paymentMethod: "Pul geçirim",
    paymentMethodDetail: "Bank arkaly pul geçirim",
    amountTmt: 12600,
    amountSubLabel: "QQS bilen",
    dueDate: "19.12.2026",
    statusLabel: "✓ Tölendi",
    statusTone: "green",
    paymentTab: "paid",
    approvalStage: "paid",
    attachmentFileName: "HF-2026-308_Turkmen-Himiya.pdf",
    attachmentSizeText: "495 KB",
  },
];

let mockProcurementReceiving: ProcurementReceivingItem[] = [
  {
    id: "ACT-2026-084",
    actCode: "#ACT-2026-084",
    poCode: "#PO-2026-108",
    supplierName: "MDF-Turkmen HJ",
    productShort: "MDF 18mm & Furnitura",
    productFull: "MDF Plita 18mm & Aksessuarlar",
    receivedQtyText: "120 list",
    verifiedQtyDetail: "120 list (Sargytda: 120 list)",
    warehouseKeeperName: "Myrat B.",
    warehouseShortLabel: "Baş Sklad",
    warehouseFullLabel: "01 — Baş Mebel Sklady (Myrat B.)",
    receivedAtLabel: "Şu gün 09:40",
    statusLabel: "Kabul edilýär",
    statusTone: "yellow",
    receivingTab: "receiving",
    conditionText: "✓ 100% gabat geldi (Deň)",
    conditionOk: true,
    documentStatusText: "Kabul ediş akty taýýar (PDF)",
    attachmentFileName: "Akt_Kabul_ACT-084_MDF.pdf",
    attachmentSizeText: "420 KB",
    qtyCheckSummary: "Haryt mukdary: 120/120 list deň",
    qualityCheckSummary: "Hil barlagy: Şikes ýok, gowy",
    handoverConfirmed: false,
  },
  {
    id: "ACT-2026-083",
    actCode: "#ACT-2026-083",
    poCode: "#PO-2026-107",
    supplierName: "Aşgabat Tekstil",
    productShort: "Ugolok matasy (Çal)",
    productFull: "Ugolok Diwan matasy (Çal • Loft)",
    receivedQtyText: "85 metr",
    verifiedQtyDetail: "85 metr (Sargytda: 85 metr)",
    warehouseKeeperName: "Myrat B.",
    warehouseShortLabel: "Baş Sklad",
    warehouseFullLabel: "01 — Baş Mebel Sklady (Myrat B.)",
    receivedAtLabel: "Şu gün 08:50",
    statusLabel: "Barlagda",
    statusTone: "yellow",
    receivingTab: "receiving",
    conditionText: "✓ Reňk we ölçeg deň (Barlagda)",
    conditionOk: true,
    documentStatusText: "Kabul ediş akty taýýar (PDF)",
    attachmentFileName: "Akt_Kabul_ACT-083_Tekstil.pdf",
    attachmentSizeText: "365 KB",
    qtyCheckSummary: "Haryt mukdary: 85/85 metr deň",
    qualityCheckSummary: "Hil barlagy: Reňk kodlary gabat gelýär",
    handoverConfirmed: false,
  },
  {
    id: "ACT-2026-082",
    actCode: "#ACT-2026-082",
    poCode: "#PO-2026-106",
    supplierName: "Gaplama-Serwis",
    productShort: "Gorag plýonkasy",
    productFull: "Gorag plýonkasy we karton rulon",
    receivedQtyText: "200 rulon",
    verifiedQtyDetail: "200 rulon (Sargytda: 200 rulon)",
    warehouseKeeperName: "Myrat B.",
    warehouseShortLabel: "Baş Sklad",
    warehouseFullLabel: "01 — Baş Mebel Sklady (Myrat B.)",
    receivedAtLabel: "24.12 • 14:10",
    statusLabel: "✓ Sklada alndy",
    statusTone: "green",
    receivingTab: "received",
    conditionText: "✓ 100% gabat geldi • Logo Tiger deň",
    conditionOk: true,
    documentStatusText: "Gol çekilen kabul akty (PDF)",
    attachmentFileName: "Akt_Kabul_ACT-082_Gaplama.pdf",
    attachmentSizeText: "390 KB",
    qtyCheckSummary: "Haryt mukdary: 200/200 rulon deň",
    qualityCheckSummary: "Hil barlagy: Şikes ýok, sklada ýerleşdirildi",
    handoverConfirmed: true,
  },
  {
    id: "ACT-2026-081",
    actCode: "#ACT-2026-081",
    poCode: "#PO-2026-105",
    supplierName: "Furnitura-Mebel",
    productShort: "Şkaf profil",
    productFull: "Şkaf-kupe alýumin profil we aýna",
    receivedQtyText: "45 toplum",
    verifiedQtyDetail: "45 toplum (Sargytda: 45 toplum)",
    warehouseKeeperName: "Myrat B.",
    warehouseShortLabel: "Baş Sklad",
    warehouseFullLabel: "01 — Baş Mebel Sklady (Myrat B.)",
    receivedAtLabel: "23.12 • 11:30",
    statusLabel: "✓ Sklada alndy",
    statusTone: "green",
    receivingTab: "received",
    conditionText: "✓ 100% gabat geldi • Logo Tiger deň",
    conditionOk: true,
    documentStatusText: "Gol çekilen kabul akty (PDF)",
    attachmentFileName: "Akt_Kabul_ACT-081_Furnitura.pdf",
    attachmentSizeText: "445 KB",
    qtyCheckSummary: "Haryt mukdary: 45/45 toplum deň",
    qualityCheckSummary: "Hil barlagy: Aýnalar bütewi, şikes ýok",
    handoverConfirmed: true,
  },
  {
    id: "ACT-2026-080",
    actCode: "#ACT-2026-080",
    poCode: "#PO-2026-104",
    supplierName: "Türkmen-Himiýa",
    productShort: "Mebel ýelimi",
    productFull: "Mebel ýelim we wintlary",
    receivedQtyText: "58 guty (2 kem)",
    verifiedQtyDetail: "58 guty (Sargytda: 60 guty • -2 kem)",
    warehouseKeeperName: "Serdar A.",
    warehouseShortLabel: "Sklad #02",
    warehouseFullLabel: "02 — Önümçilik Sklady (Serdar A.)",
    receivedAtLabel: "20.12 • 15:45",
    statusLabel: "⚠ Tapawut bar",
    statusTone: "red",
    receivingTab: "discrepancy",
    conditionText: "⚠ 2 guty kem geldi (Tapawut akty)",
    conditionOk: false,
    documentStatusText: "Tapawut akty #TAP-080 döredildi (PDF)",
    attachmentFileName: "Akt_Tapawut_ACT-080_Himiya.pdf",
    attachmentSizeText: "510 KB",
    qtyCheckSummary: "Haryt mukdary: 58/60 guty (-2 kem)",
    qualityCheckSummary: "Hil barlagy: 2 guty gaplamasy zaýalanan",
    handoverConfirmed: false,
  },
];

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

    const newOrder: ProcurementOrderItem = {
      id: `PO-2026-${nextNum}`,
      poCode: `#PO-2026-${nextNum}`,
      orderDate: new Date().toLocaleDateString("ru-RU"),
      requestCode: reqCode,
      shortRequestCode: shortReq,
      materialName: material,
      detailItemSummary: `${qty} ${material}`,
      supplierName: supplier,
      supplierPhone: "+993 65 44-11-22",
      quantityText: qty,
      totalPriceTmt: totalTmt,
      expectedDeliveryText: "29 Dekabr 2026 (Baş Sklad)",
      pipelineStep: 2,
      status: "Baha barlagda",
      statusTone: "yellow",
      requestedBy: "Myrat B. (Skladçy • Täze)",
      selectedSupplierNote: `${supplier} (Teklip alyndy)`,
      priceComparisonText: `${mockProcurementSettings.minQuotesRequired} teklipden -5.0% tygşytlandy`,
      paymentMethodLabel: body.paymentMethodLabel || "Pul geçirim",
      approvalStatusLabel: "Başlyga ugradylmady",
      approvalSubmitted: false,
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
      target.whatsappStatus = "sent";
      target.whatsappStatusLabel = `Şu gün ${hh}:${mm}`;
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
      target.approvalStage = "boss_pending";
      target.approvalNote = undefined;
      target.approvalChangedLabel = stamp();
      target.approvalSubmitted = true;
      target.status = "Başlyk tassyk.";
      target.statusTone = "yellow";
      target.approvalStatusLabel = "Başlygyň jogabyna garaşýar";
      if (!target.tabCategories.includes("payments")) {
        target.tabCategories.push("payments");
      }
    }

    return buildOkResponse<SubmitProcurementApprovalResponse>(config, {
      success: true,
      message: `${target?.poCode || orderId} Başlygyň tassyklamasyna ugradyldy`,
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

    const newOrder: ProcurementOrderItem = {
      id: poId,
      poCode,
      orderDate: new Date().toLocaleDateString("ru-RU"),
      requestCode: `Sklad ${req?.requestCode.replace("#TL-2026-", "#TL-") || "#TL-44"}`,
      shortRequestCode: `Talap ${req?.requestCode.replace("#TL-2026-", "#TL-") || "#TL-44"}`,
      materialName: req?.productName || "Sklad talaby boýunça sargyt",
      detailItemSummary: `${req?.requestedQtyText || "8 toplum"} ${req?.productName || ""}`,
      supplierName: "MDF-Turkmen HJ",
      supplierPhone: "+993 65 44-11-22",
      quantityText: req?.requestedQtyText || "8 toplum",
      totalPriceTmt: totalTmt,
      expectedDeliveryText: "28 Dekabr 2026 (Baş Sklad)",
      pipelineStep: 2,
      status: "Baha barlagda",
      statusTone: "yellow",
      requestedBy: req?.requestedBy || "Myrat B. (Skladçy • Gyssagly)",
      selectedSupplierNote: "MDF-Turkmen HJ (Iň amatly)",
      priceComparisonText: `${mockProcurementSettings.minQuotesRequired} teklipden -5.5% tygşytlandy`,
      paymentMethodLabel: "Pul geçirim",
      approvalStatusLabel: "Başlyga ugradylmady",
      approvalSubmitted: false,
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
        orderDate: new Date().toLocaleDateString("ru-RU"),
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

  // GET /api/v1/procurement/suppliers/price-compare
  if (method === "GET" && path === "/procurement/suppliers/price-compare") {
    const params = (config.params || {}) as { sku?: string };
    const skuKey = (params.sku || "MDF-18MM").toUpperCase();
    const matched =
      MOCK_PRICE_COMPARE_MAP[skuKey] || MOCK_PRICE_COMPARE_MAP["MDF-18MM"];
    return buildOkResponse<SupplierPriceCompareResponse>(config, {
      ...matched,
      rows: matched.rows.map((r) => ({ ...r })),
    });
  }

  // GET /api/v1/procurement/suppliers
  if (method === "GET" && path === "/procurement/suppliers") {
    const params = (config.params || {}) as {
      category?: string;
      search?: string;
    };
    let filtered = mockProcurementSuppliers;
    if (params.category && params.category !== "all") {
      filtered = filtered.filter((s) => s.categoryTab === params.category);
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.categorySub.toLowerCase().includes(q) ||
          s.primaryPriceText.toLowerCase().includes(q) ||
          s.contactPhone.toLowerCase().includes(q)
      );
    }

    const extraSup = Math.max(0, mockProcurementSuppliers.length - 5);

    return buildOkResponse<ProcurementSuppliersResponse>(config, {
      kpi: {
        activeSuppliersCount: 18 + extraSup,
        activeSuppliersSub: `${14 + extraSup} ýerli • 4 daşary (TR / CN)`,
        activeCatalogsCount: 24 + extraSup,
        activeCatalogsSub: "Şu hepde 5 baha täzelendi",
        topSupplierName: "MDF-Turkmen HJ",
        topSupplierSub: "98.5% wagtynda • 4.9★ baha",
        avgSavingsHeadline: "-6.2% arzan",
        avgSavingsSub: "Baha deňeşdirmesi • 9 450 TMT",
      },
      tabCounts: {
        all: 18 + extraSup,
        mdf: 5 + mockProcurementSuppliers.filter((s) => s.categoryTab === "mdf").length - 2,
        hardware: 6 + mockProcurementSuppliers.filter((s) => s.categoryTab === "hardware").length - 1,
        fabric_pack:
          7 + mockProcurementSuppliers.filter((s) => s.categoryTab === "fabric_pack").length - 2,
      },
      categories: [
        "Ähli kategoriýalar",
        "MDF & Agac",
        "Furnitura & Aýna",
        "Mata & Gaplama",
      ],
      suppliers: filtered.map((s) => ({ ...s })),
    });
  }

  // POST /api/v1/procurement/suppliers
  if (method === "POST" && path === "/procurement/suppliers") {
    const body = parseBody<CreateSupplierPayload>(config.data);
    const catLabel =
      body.categoryTab === "mdf"
        ? "MDF & Agac"
        : body.categoryTab === "hardware"
        ? "Furnitura & Aýna"
        : "Mata & Gaplama";
    const unitPrice = Number(body.unitPriceTmt) || 250;
    const unitLabel = body.unitLabel?.trim() || "sany";
    const product = body.primaryProductName?.trim() || "Mebel materialy";

    const created: ProcurementSupplierItem = {
      id: `sup-${Date.now()}`,
      name: body.name?.trim() || "Täze Üpjünçi HJ",
      categorySub: `${catLabel} • ${body.city?.trim() || "Aşgabat"}`,
      categoryTab: body.categoryTab || "mdf",
      categoryFull: `${catLabel} (${product})`,
      primarySku: "MDF-18MM",
      primaryProductName: product,
      primaryPriceText: `${product} — ${unitPrice} TMT / ${unitLabel}`,
      unitPriceTmt: unitPrice,
      unitLabel,
      deliverySla: body.deliverySla?.trim() || "1-2 gün",
      rating: 4.7,
      ratingBadgeLabel: "★ 4.7 Täze",
      paymentTerms: body.paymentTerms?.trim() || "Pul geçirim",
      statusLabel: "Aktiw",
      statusTone: "green",
      contactPerson: body.contactPerson?.trim() || "Jogapkär menejer",
      contactPhone: body.contactPhone?.trim() || "+993 65 00-00-00",
      yearlyOrdersSummary: "0 sargyt • Täze üpjünçi",
      onTimeDeliveryText: "100% (Täze şertnama)",
      contractNote: "№ UP-2026/NEW • Başlangyç baha listi",
    };

    mockProcurementSuppliers = [created, ...mockProcurementSuppliers];

    return buildOkResponse<CreateSupplierResponse>(
      config,
      {
        success: true,
        message: `${created.name} üpjünçiler bazasyna üstünlikli goşuldy`,
        supplier: { ...created },
      },
      201
    );
  }

  // POST /api/v1/procurement/rfq
  if (method === "POST" && path === "/procurement/rfq") {
    const body = parseBody<SendRfqPayload>(config.data);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");

    return buildOkResponse<SendRfqResponse>(
      config,
      {
        success: true,
        message: `${body.productLabel || "Material"} boýunça täze baha soragy (RFQ) üpjünçilere ugradyldy`,
        sentAt: `${hh}:${mm}`,
      },
      201
    );
  }

  // GET /api/v1/procurement/payments
  if (method === "GET" && path === "/procurement/payments") {
    const params = (config.params || {}) as {
      status?: string;
      method?: string;
    };
    let filtered = mockProcurementPayments;
    if (params.status && params.status !== "all") {
      filtered = filtered.filter((p) => p.paymentTab === params.status);
    }
    if (params.method && params.method !== "all") {
      filtered = filtered.filter((p) => p.paymentMethod === params.method);
    }

    const extraPay = Math.max(0, mockProcurementPayments.length - 5);
    const pendingSum =
      74900 +
      mockProcurementPayments
        .slice(0, extraPay)
        .reduce((acc, p) => acc + p.amountTmt, 0);

    return buildOkResponse<ProcurementPaymentsResponse>(config, {
      kpi: {
        totalPaidTmt: 142600,
        totalPaidSub: "11 hasap-faktura • Býudžet 79.2%",
        pendingApprovalTmt: pendingSum,
        pendingApprovalSub: `${3 + extraPay} faktura • Başlyk / Buhgalter`,
        advancePaymentTmt: 13250,
        advancePaymentSub: "1 sargyt • Furnitura-Mebel 50%",
        dueSoonCount: 2 + extraPay,
        dueSoonSub: "3 gün içinde tölenmeli",
      },
      tabCounts: {
        all: 14 + extraPay,
        approval: 3 + extraPay,
        paid: 9,
        pending: 2,
      },
      maxOrderLimitTmt: mockProcurementSettings.maxOrderLimitTmt,
      quickUploadPoOptions: [
        {
          poCode: "#PO-2026-105",
          supplierName: "Furnitura-Mebel",
          amountTmt: 26500,
          label: "#PO-2026-105 — Furnitura-Mebel (26 500 TMT)",
        },
        {
          poCode: "#PO-2026-108",
          supplierName: "MDF-Turkmen HJ",
          amountTmt: 48400,
          label: "#PO-2026-108 — MDF-Turkmen HJ (48 400 TMT)",
        },
        {
          poCode: "#PO-2026-107",
          supplierName: "Aşgabat Tekstil",
          amountTmt: 14800,
          label: "#PO-2026-107 — Aşgabat Tekstil (14 800 TMT)",
        },
      ],
      payments: filtered.map((p) => ({ ...p })),
    });
  }

  // POST /api/v1/procurement/payments/upload
  if (method === "POST" && path === "/procurement/payments/upload") {
    const body = parseBody<UploadPaymentInvoicePayload>(config.data);
    const nextNum = 313 + Math.max(0, mockProcurementPayments.length - 5);
    const amount = Number(body.amountTmt) || 26500;
    const needsBoss = mockProcurementSettings.autoRouteInvoiceToFinanceBoss;
    const poFull = body.poCode?.trim() || "#PO-2026-105";
    const poShort = `Sargyt ${poFull.replace("#PO-2026-", "#PO-")}`;

    const created: ProcurementPaymentItem = {
      id: `HF-2026-${nextNum}`,
      invoiceCode: `#HF-2026-${nextNum}`,
      poShortLabel: poShort,
      poFullCode: poFull,
      requestCode: "Sklad #TL-38",
      supplierName: body.supplierName?.trim() || "Furnitura-Mebel",
      supplierBankVerified: true,
      paymentMethod: body.paymentMethod || "Pul geçirim",
      paymentMethodDetail:
        body.paymentMethod === "Nagt / Kassa"
          ? "Esasy Kassa #1 • Nagt töleg"
          : body.paymentMethod === "50% Awans"
          ? "50% öňünden töleg (Awans)"
          : "Bank arkaly pul geçirim",
      amountTmt: amount,
      amountSubLabel: "QQS bilen",
      dueDate: "28.12.2026",
      statusLabel: needsBoss ? "Başlyk tassyk." : "Buhgalterde",
      statusTone: "yellow",
      paymentTab: "approval",
      approvalStage: needsBoss ? "boss" : "accountant",
      attachmentFileName:
        body.fileName?.trim() || `HF-2026-${nextNum}_Faktura.pdf`,
      attachmentSizeText: "512 KB",
    };

    mockProcurementPayments = [created, ...mockProcurementPayments];

    return buildOkResponse<UploadPaymentInvoiceResponse>(
      config,
      {
        success: true,
        message: `${created.invoiceCode} ýüklendi we ${
          needsBoss
            ? "Başlyk (Döwran S.) & Buhgalter tassyklamasyna"
            : "Buhgalteriýa töleg nobatyna"
        } ugradyldy`,
        payment: { ...created },
      },
      201
    );
  }

  // POST /api/v1/procurement/payments/:id/remind-approvers
  const remindMatch = path.match(
    /^\/procurement\/payments\/([^/]+)\/remind-approvers$/
  );
  if (method === "POST" && remindMatch) {
    const payId = decodeURIComponent(remindMatch[1]);
    const target = mockProcurementPayments.find(
      (p) => p.id === payId || p.invoiceCode === payId
    );
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    if (target) {
      target.reminderSentAt = `${hh}:${mm}`;
    }

    return buildOkResponse<RemindApproversResponse>(config, {
      success: true,
      message: `${target?.invoiceCode || payId} boýunça Başlyga (Döwran S.) we Buhgaltere (Maral O.) ýatlatma ugradyldy`,
      paymentId: target?.id || payId,
      sentAt: `${hh}:${mm}`,
    });
  }

  // GET /api/v1/procurement/receiving
  if (method === "GET" && path === "/procurement/receiving") {
    const params = (config.params || {}) as {
      status?: string;
      warehouse?: string;
    };
    let filtered = mockProcurementReceiving;
    if (params.status && params.status !== "all") {
      filtered = filtered.filter((i) => i.receivingTab === params.status);
    }
    if (params.warehouse && params.warehouse !== "all") {
      filtered = filtered.filter(
        (i) => i.warehouseShortLabel === params.warehouse
      );
    }

    const extraRec = Math.max(0, mockProcurementReceiving.length - 5);
    const receivingCount = mockProcurementReceiving.filter(
      (i) => i.receivingTab === "receiving"
    ).length;
    const discrepancyCount = mockProcurementReceiving.filter(
      (i) => i.receivingTab === "discrepancy"
    ).length;
    const receivedExtra = Math.max(
      0,
      mockProcurementReceiving.filter((i) => i.receivingTab === "received")
        .length - 2
    );

    return buildOkResponse<ProcurementReceivingResponse>(config, {
      kpi: {
        receivedBatchesCount: 12 + extraRec,
        receivedBatchesSub: "Dekabr • 418 toplum / list",
        receivingTodayCount: receivingCount,
        receivingTodaySub: "MDF-Turkmen HJ, Aşgabat Tekstil",
        accuracyHeadline: discrepancyCount > 1 ? "98.2% gabat geldi" : "99.5% gabat geldi",
        accuracySub: `${discrepancyCount} tapawut akty (Gaplama)`,
        warehouseTitle: "01 — Baş Sklad",
        warehouseSub: "Myrat B. bilen göni kabul ediş",
      },
      tabCounts: {
        all: 12 + extraRec,
        receiving: receivingCount,
        received: 8 + receivedExtra,
        discrepancy: discrepancyCount,
      },
      warehouses: ["Baş Sklad", "Sklad #02"],
      items: filtered.map((i) => ({ ...i })),
    });
  }

  // POST /api/v1/procurement/receiving
  if (method === "POST" && path === "/procurement/receiving") {
    const body = parseBody<CreateReceivingActPayload>(config.data);
    const nextNum = 85 + Math.max(0, mockProcurementReceiving.length - 5);
    const actCode = `#ACT-2026-0${nextNum}`;
    const isMain = (body.warehouseShortLabel || "Baş Sklad") === "Baş Sklad";
    const qtyText = body.receivedQtyText?.trim() || "50 sany";

    const created: ProcurementReceivingItem = {
      id: `ACT-2026-0${nextNum}`,
      actCode,
      poCode: body.poCode?.trim() || "#PO-2026-109",
      supplierName: body.supplierName?.trim() || "MDF-Turkmen HJ",
      productShort: body.productShort?.trim() || "Mebel materialy",
      productFull: body.productShort?.trim() || "Mebel materialy (Täze partiýa)",
      receivedQtyText: qtyText,
      verifiedQtyDetail: `${qtyText} (Sargytda: ${qtyText})`,
      warehouseKeeperName: isMain ? "Myrat B." : "Serdar A.",
      warehouseShortLabel: isMain ? "Baş Sklad" : "Sklad #02",
      warehouseFullLabel: isMain
        ? "01 — Baş Mebel Sklady (Myrat B.)"
        : "02 — Önümçilik Sklady (Serdar A.)",
      receivedAtLabel: "Şu gün • Häzir",
      statusLabel: "Kabul edilýär",
      statusTone: "yellow",
      receivingTab: "receiving",
      conditionText: "✓ 100% gabat geldi (Deň)",
      conditionOk: true,
      documentStatusText: "Kabul ediş akty taýýar (PDF)",
      attachmentFileName: `Akt_Kabul_ACT-0${nextNum}.pdf`,
      attachmentSizeText: "385 KB",
      qtyCheckSummary: `Haryt mukdary: ${qtyText} deň`,
      qualityCheckSummary:
        body.qualityNote?.trim() || "Hil barlagy: Şikes ýok, gowy",
      handoverConfirmed: false,
    };

    mockProcurementReceiving = [created, ...mockProcurementReceiving];

    return buildOkResponse<CreateReceivingActResponse>(
      config,
      {
        success: true,
        message: `${created.actCode} täze kabul ediş akty döredildi`,
        item: { ...created },
      },
      201
    );
  }

  // POST /api/v1/procurement/receiving/:id/confirm-handover
  const handoverMatch = path.match(
    /^\/procurement\/receiving\/([^/]+)\/confirm-handover$/
  );
  if (method === "POST" && handoverMatch) {
    const actId = decodeURIComponent(handoverMatch[1]);
    const target = mockProcurementReceiving.find(
      (i) => i.id === actId || i.actCode === actId
    );
    if (target) {
      target.handoverConfirmed = true;
      target.statusLabel = "✓ Sklada alndy";
      target.statusTone = "green";
      target.receivingTab = "received";
      target.conditionText = "✓ 100% gabat geldi • Logo Tiger deň";
      target.conditionOk = true;
      target.documentStatusText = "Gol çekilen kabul akty (PDF)";

      // Sync linked PO in orders list
      const linkedPo = mockProcurementOrders.find(
        (o) => o.poCode === target.poCode
      );
      if (linkedPo) {
        linkedPo.status = "✓ Sklada geldi";
        linkedPo.statusTone = "green";
        linkedPo.pipelineStep = 4;
        linkedPo.orderListTab = "arrived";
      }
    }

    return buildOkResponse<ConfirmHandoverResponse>(config, {
      success: true,
      message: `${target?.actCode || actId} sklada (Myrat B.) kabul edildi we Logo Tiger ERP bilen sinhronlandy`,
      actId: target?.id || actId,
    });
  }

  // POST /api/v1/procurement/receiving/:id/discrepancy-act
  const discMatch = path.match(
    /^\/procurement\/receiving\/([^/]+)\/discrepancy-act$/
  );
  if (method === "POST" && discMatch) {
    const actId = decodeURIComponent(discMatch[1]);
    const body = parseBody<CreateDiscrepancyActPayload>(config.data);
    const target = mockProcurementReceiving.find(
      (i) => i.id === actId || i.actCode === actId
    );
    if (target) {
      target.statusLabel = "⚠ Tapawut bar";
      target.statusTone = "red";
      target.receivingTab = "discrepancy";
      target.conditionOk = false;
      target.conditionText = `⚠ ${body.reasonType || "Tapawut"} (${body.shortageQtyText || "kem"})`;
      target.documentStatusText = `Tapawut akty döredildi (PDF)`;
      target.qualityCheckSummary = `Tapawut belligi: ${body.notes?.trim() || body.reasonType}`;
      target.handoverConfirmed = false;
    }

    return buildOkResponse<CreateDiscrepancyActResponse>(
      config,
      {
        success: true,
        message: `${target?.actCode || actId} üçin tapawut akty döredildi we üpjünçä ugradyldy`,
        item: target ? { ...target } : mockProcurementReceiving[0],
      },
      201
    );
  }

  if (method === "POST" && path === "/procurement/profile/password") {
    const body = parseBody<UpdateProcurementPasswordPayload>(config.data);
    if (!body.currentPassword?.trim() || (body.newPassword?.trim().length ?? 0) < 6) {
      return buildOkResponse<UpdateProcurementPasswordResponse>(
        config,
        {
          success: false,
          message: "Täze parol azyndan 6 simwoldan ybarat bolmaly",
        },
        400
      );
    }
    return buildOkResponse<UpdateProcurementPasswordResponse>(config, {
      success: true,
      message: "Guwanç M. üçin giriş paroly üstünlikli täzelendi",
    });
  }

  if (method === "POST" && path === "/procurement/chat/send") {
    const body = parseBody<SendProcurementChatPayload>(config.data);
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return buildOkResponse<SendProcurementChatResponse>(
      config,
      {
        success: true,
        message: `${body.recipientName} üçin habar ugradyldy (${hh}:${mm})`,
        sentAt: `${hh}:${mm}`,
      },
      201
    );
  }

  return null;
}

// Boss -> Commercial director approval of purchase orders
export function resolvePurchaseApprovalMock(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  const match = path.match(
    /^\/(boss|commercial)\/purchase-orders(?:\/([^/]+)\/decision)?$/
  );
  if (!match) return null;
  const owner = match[1] as "boss" | "commercial";
  const waiting: ApprovalStage =
    owner === "boss" ? "boss_pending" : "commercial_pending";

  if (method === "GET" && !match[2]) {
    const seen = mockProcurementOrders.filter(
      (o) =>
        o.approvalStage &&
        (owner === "boss" ||
          !["boss_pending", "boss_rejected"].includes(o.approvalStage))
    );
    const items = seen.map(
      (o): PurchaseApprovalItem => ({
        id: o.id,
        poCode: o.poCode,
        orderDate: o.orderDate,
        requestCode: o.requestCode,
        materialName: o.materialName,
        quantityText: o.quantityText,
        supplierName: o.supplierName,
        supplierPhone: o.supplierPhone,
        totalPriceTmt: o.totalPriceTmt,
        paymentMethodLabel: o.paymentMethodLabel,
        requestedBy: o.requestedBy,
        expectedDeliveryText: o.expectedDeliveryText,
        quotes: o.quotes,
        stage: o.approvalStage as ApprovalStage,
        note: o.approvalNote,
        changedLabel: o.approvalChangedLabel,
      })
    );
    return buildOkResponse(config, {
      pendingCount: items.filter((i) => i.stage === waiting).length,
      items,
    });
  }

  if (method === "POST" && match[2]) {
    const id = decodeURIComponent(match[2]);
    const body = parseBody<{ decision: string; reason?: string }>(config.data);
    const order = mockProcurementOrders.find((o) => o.id === id);
    if (!order || order.approvalStage !== waiting) {
      return buildOkResponse(config, {
        success: false,
        message: "Bu sargyt boýunça karar eýýäm berlen",
      });
    }
    const results: Record<string, [ApprovalStage, string, string]> = {
      approve: ["commercial_pending", "Kommersiýa direktorynda", "tassyklandy we Kommersiýa direktoryna geçdi"],
      reject: ["boss_rejected", "Başlyk ret etdi", "ret edildi"],
      accept: ["accepted", "Ýerine ýetirmäge kabul edildi", "ýerine ýetirmäge kabul edildi"],
      return: ["commercial_returned", "Direktor yzyna gaýtardy", "yzyna gaýtaryldy"],
    };
    const [stage, label, text] = results[body.decision] ?? results.return;
    order.approvalStage = stage;
    if (stage === "accepted") {
      order.whatsappStatus = "sent";
      order.whatsappStatusLabel = `Şu gün ${new Date().toTimeString().slice(0, 5)}`;
    }
    order.approvalStatusLabel = label;
    order.approvalNote = body.reason;
    order.approvalChangedLabel = stamp();
    if (body.decision === "reject" || body.decision === "return") {
      order.approvalSubmitted = false;
      order.status = "Baha barlagda";
      order.statusTone = "yellow";
    } else {
      order.status = "Tassyklandy";
      order.statusTone = "blue";
    }
    return buildOkResponse(config, {
      success: true,
      message: `${order.poCode} ${text}`,
    });
  }
  return null;
}
