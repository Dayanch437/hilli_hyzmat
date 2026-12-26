import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  AddCustomsExpensePayload,
  CreateImportBatchPayload,
  CreateLogisticsOrderPayload,
  LogisticsActionResponse,
  LogisticsBatchItem,
  LogisticsCustomsRecord,
  LogisticsCustomsResponse,
  LogisticsDashboardResponse,
  LogisticsInvoiceDocItem,
  LogisticsInvoicesResponse,
  LogisticsOrderActionResponse,
  LogisticsOrderItem,
  LogisticsOrderStage,
  LogisticsOrdersResponse,
  LogisticsProfileData,
  LogisticsProfileResponse,
  LogisticsReconciliationBatchSummary,
  LogisticsReconciliationLineItem,
  LogisticsReconciliationResponse,
  LogisticsSettingsData,
  LogisticsSettingsResponse,
  LogisticsValuationBatchSummary,
  LogisticsValuationItem,
  LogisticsValuationResponse,
  UpdateReconciliationItemPayload,
  UploadInvoiceExcelPayload,
} from "@/types/logistics";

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

let mockLogisticsBatches: LogisticsBatchItem[] = [
  {
    id: "INV-TR-208",
    shipmentCode: "#IMP-2026-08",
    invoiceNo: "#INV-TR-208",
    containerNo: "TIR 34-TR-812",
    country: "Türkiýe",
    factoryName: "Istikbal Mebel",
    transportMode: "TIR",
    invoiceQty: 48,
    actualLoadedQty: 48,
    reconciliationKind: "match",
    reconciliationLabel: "Deň (0)",
    shortageDiffQty: 0,
    shortageDiffUsd: 0,
    status: "Bahalandyrma",
    invoiceTotalUsd: 24800,
    customsLogisticsUsd: 3450,
    landedTotalUsd: 28250,
    valuationStatusLabel: "Başlyk (Döwran S.) tassyklamasy",
    valuationState: "awaiting_boss",
    inTransit: false,
    pendingReconciliation: false,
    inValuation: true,
    warehouseNotified: false,
    shortageActGenerated: false,
  },
  {
    id: "INV-CN-114",
    shipmentCode: "#IMP-2026-07",
    invoiceNo: "#INV-CN-114",
    containerNo: "CONT-MSCU-44",
    country: "Hytaý",
    factoryName: "Foshan Loft",
    transportMode: "Deňiz",
    invoiceQty: 62,
    actualLoadedQty: 60,
    reconciliationKind: "shortage",
    reconciliationLabel: "-2 kem",
    shortageDiffQty: -2,
    shortageDiffUsd: -1066,
    status: "Tapawut bar",
    invoiceTotalUsd: 33046,
    customsLogisticsUsd: 4920,
    landedTotalUsd: 36900,
    valuationStatusLabel: "Tapawut akty (PDF) garaşýar",
    valuationState: "blocked_shortage",
    inTransit: false,
    pendingReconciliation: true,
    inValuation: false,
    warehouseNotified: false,
    shortageActGenerated: false,
  },
  {
    id: "INV-TR-209",
    shipmentCode: "#IMP-2026-09",
    invoiceNo: "#INV-TR-209",
    containerNo: "TIR 06-AN-490",
    country: "Türkiýe",
    factoryName: "Bellona Factory",
    transportMode: "TIR",
    invoiceQty: 35,
    actualLoadedQty: null,
    reconciliationKind: "pending",
    reconciliationLabel: "Ýolda",
    shortageDiffQty: 0,
    shortageDiffUsd: 0,
    status: "Gümrükde",
    invoiceTotalUsd: 19600,
    customsLogisticsUsd: 2850,
    landedTotalUsd: 22450,
    valuationStatusLabel: "Gümrük resmileşdirmesinde",
    valuationState: "in_transit",
    inTransit: true,
    pendingReconciliation: true,
    inValuation: false,
    warehouseNotified: false,
    shortageActGenerated: false,
  },
  {
    id: "INV-TR-204",
    shipmentCode: "#IMP-2026-04",
    invoiceNo: "#INV-TR-204",
    containerNo: "TIR 34-MK-215",
    country: "Türkiýe",
    factoryName: "Mondi Mebel",
    transportMode: "TIR",
    invoiceQty: 41,
    actualLoadedQty: 41,
    reconciliationKind: "match",
    reconciliationLabel: "Deň (0)",
    shortageDiffQty: 0,
    shortageDiffUsd: 0,
    status: "Bahalandyryldy ✓",
    invoiceTotalUsd: 21400,
    customsLogisticsUsd: 3120,
    landedTotalUsd: 24520,
    valuationStatusLabel: "Tassyklanan ✓ (Döwran S.)",
    valuationState: "approved",
    inTransit: false,
    pendingReconciliation: false,
    inValuation: false,
    warehouseNotified: true,
    shortageActGenerated: false,
  },
  {
    id: "INV-TR-211",
    shipmentCode: "#IMP-2026-10",
    invoiceNo: "#INV-TR-211",
    containerNo: "TIR 34-IZ-604",
    country: "Türkiýe",
    factoryName: "Doğtaş Mebel",
    transportMode: "TIR",
    invoiceQty: 28,
    actualLoadedQty: null,
    reconciliationKind: "pending",
    reconciliationLabel: "Ýolda",
    shortageDiffQty: 0,
    shortageDiffUsd: 0,
    status: "Ýolda",
    invoiceTotalUsd: 16200,
    customsLogisticsUsd: 2300,
    landedTotalUsd: 18500,
    valuationStatusLabel: "Ýolda — TIR serhet geçelgesinde",
    valuationState: "in_transit",
    inTransit: true,
    pendingReconciliation: false,
    inValuation: false,
    warehouseNotified: false,
    shortageActGenerated: false,
  },
  {
    id: "INV-CN-118",
    shipmentCode: "#IMP-2026-11",
    invoiceNo: "#INV-CN-118",
    containerNo: "CONT-COSU-71",
    country: "Hytaý",
    factoryName: "Guangzhou Home",
    transportMode: "Deňiz",
    invoiceQty: 54,
    actualLoadedQty: null,
    reconciliationKind: "pending",
    reconciliationLabel: "Ýolda",
    shortageDiffQty: 0,
    shortageDiffUsd: 0,
    status: "Ýolda",
    invoiceTotalUsd: 29800,
    customsLogisticsUsd: 4650,
    landedTotalUsd: 34450,
    valuationStatusLabel: "Deňiz ýolunda — Port garaşylýar",
    valuationState: "in_transit",
    inTransit: true,
    pendingReconciliation: false,
    inValuation: false,
    warehouseNotified: false,
    shortageActGenerated: false,
  },
];

let mockLogisticsInvoiceDocs: LogisticsInvoiceDocItem[] = [
  {
    id: "INV-TR-208",
    invoiceNo: "#INV-TR-208",
    date: "18.12.2026",
    supplierName: "Istikbal Mebel",
    country: "Türkiýe",
    containerNo: "TIR 34-TR-812",
    invoiceQty: 48,
    packingListQty: 48,
    packingListState: "match",
    totalUsd: 24800,
    weightKg: 14200,
    volumeM3: 68.4,
    statusKey: "ready",
    statusLabel: "✓ Taýýar",
    invoicePdfName: "INV-TR-208_Istikbal.pdf",
    invoicePdfSize: "1.4 MB",
    packingListFileName: "PackingList_TR-208.xlsx",
    packingListFileSize: "340 KB",
    parsedLineItems: [
      {
        sku: "IST-SOF-01",
        productName: "Istikbal Bella Divan Toplumy (3+3+1)",
        invoiceQty: 18,
        packingListQty: 18,
        unitPriceUsd: 620,
      },
      {
        sku: "IST-BED-04",
        productName: "Istikbal Palma Ýatylýan Otag",
        invoiceQty: 16,
        packingListQty: 16,
        unitPriceUsd: 540,
      },
      {
        sku: "IST-DIN-09",
        productName: "Istikbal Mira Nahar Stoly + 6 Oturgyç",
        invoiceQty: 14,
        packingListQty: 14,
        unitPriceUsd: 357,
      },
    ],
  },
  {
    id: "INV-CN-114",
    invoiceNo: "#INV-CN-114",
    date: "16.12.2026",
    supplierName: "Foshan Loft",
    country: "Hytaý",
    containerNo: "CONT-MSCU-44",
    invoiceQty: 62,
    packingListQty: 60,
    packingListState: "mismatch",
    totalUsd: 31200,
    weightKg: 17850,
    volumeM3: 74.2,
    statusKey: "mismatch",
    statusLabel: "Tapawut (-2)",
    invoicePdfName: "INV-CN-114_FoshanLoft.pdf",
    invoicePdfSize: "2.1 MB",
    packingListFileName: "PackingList_CN-114.xlsx",
    packingListFileSize: "418 KB",
    parsedLineItems: [
      {
        sku: "FSH-LOF-12",
        productName: "Foshan Loft Künjek Divan (Çal)",
        invoiceQty: 24,
        packingListQty: 22,
        unitPriceUsd: 533,
      },
      {
        sku: "FSH-TV-08",
        productName: "Foshan Minimalist TV Tumba",
        invoiceQty: 20,
        packingListQty: 20,
        unitPriceUsd: 420,
      },
      {
        sku: "FSH-COF-03",
        productName: "Foshan Mermer Žurnal Stoly",
        invoiceQty: 18,
        packingListQty: 18,
        unitPriceUsd: 556,
      },
    ],
  },
  {
    id: "INV-TR-209",
    invoiceNo: "#INV-TR-209",
    date: "15.12.2026",
    supplierName: "Bellona Factory",
    country: "Türkiýe",
    containerNo: "TIR 06-AN-490",
    invoiceQty: 35,
    packingListQty: null,
    packingListState: "pending",
    totalUsd: 19400,
    weightKg: 11400,
    volumeM3: 54.0,
    statusKey: "pending_upload",
    statusLabel: "Ýüklenmeli",
    invoicePdfName: "INV-TR-209_Bellona.pdf",
    invoicePdfSize: "1.1 MB",
    packingListFileName: null,
    packingListFileSize: null,
    parsedLineItems: [
      {
        sku: "BEL-LIV-02",
        productName: "Bellona Mavenna Myhman Otagy",
        invoiceQty: 20,
        packingListQty: 0,
        unitPriceUsd: 580,
      },
      {
        sku: "BEL-BED-07",
        productName: "Bellona Vienza Krowat + Şkaf",
        invoiceQty: 15,
        packingListQty: 0,
        unitPriceUsd: 520,
      },
    ],
  },
  {
    id: "INV-TR-204",
    invoiceNo: "#INV-TR-204",
    date: "10.12.2026",
    supplierName: "Mondi Mebel",
    country: "Türkiýe",
    containerNo: "TIR 34-MK-215",
    invoiceQty: 41,
    packingListQty: 41,
    packingListState: "match",
    totalUsd: 21500,
    weightKg: 12600,
    volumeM3: 61.5,
    statusKey: "approved",
    statusLabel: "✓ Tassyklanan",
    invoicePdfName: "INV-TR-204_Mondi.pdf",
    invoicePdfSize: "1.6 MB",
    packingListFileName: "PackingList_TR-204.xlsx",
    packingListFileSize: "312 KB",
    parsedLineItems: [
      {
        sku: "MND-SOF-05",
        productName: "Mondi Alessa Ýumşak Toplum",
        invoiceQty: 25,
        packingListQty: 25,
        unitPriceUsd: 540,
      },
      {
        sku: "MND-DIN-02",
        productName: "Mondi Vera Nahar Toplumy",
        invoiceQty: 16,
        packingListQty: 16,
        unitPriceUsd: 500,
      },
    ],
  },
  {
    id: "INV-TR-201",
    invoiceNo: "#INV-TR-201",
    date: "05.12.2026",
    supplierName: "Alfemo Furniture",
    country: "Türkiýe",
    containerNo: "TIR 34-AL-109",
    invoiceQty: 37,
    packingListQty: 37,
    packingListState: "match",
    totalUsd: 21500,
    weightKg: 11900,
    volumeM3: 58.2,
    statusKey: "approved",
    statusLabel: "✓ Tassyklanan",
    invoicePdfName: "INV-TR-201_Alfemo.pdf",
    invoicePdfSize: "1.3 MB",
    packingListFileName: "PackingList_TR-201.xlsx",
    packingListFileSize: "295 KB",
    parsedLineItems: [
      {
        sku: "ALF-MOD-11",
        productName: "Alfemo Capri Modully Divan",
        invoiceQty: 22,
        packingListQty: 22,
        unitPriceUsd: 590,
      },
      {
        sku: "ALF-BED-03",
        productName: "Alfemo Siena Ýatylýan Toplum",
        invoiceQty: 15,
        packingListQty: 15,
        unitPriceUsd: 568,
      },
    ],
  },
  {
    id: "INV-TR-211",
    invoiceNo: "#INV-TR-211",
    date: "19.12.2026",
    supplierName: "Doğtaş Mebel",
    country: "Türkiýe",
    containerNo: "TIR 34-IZ-604",
    invoiceQty: 28,
    packingListQty: 28,
    packingListState: "match",
    totalUsd: 16200,
    weightKg: 9450,
    volumeM3: 46.8,
    statusKey: "ready",
    statusLabel: "✓ Taýýar",
    invoicePdfName: "INV-TR-211_Dogtas.pdf",
    invoicePdfSize: "1.2 MB",
    packingListFileName: "PackingList_TR-211.xlsx",
    packingListFileSize: "278 KB",
    parsedLineItems: [
      {
        sku: "DGT-SOF-01",
        productName: "Doğtaş Palermo Divan Toplumy",
        invoiceQty: 16,
        packingListQty: 16,
        unitPriceUsd: 600,
      },
      {
        sku: "DGT-DIN-04",
        productName: "Doğtaş Lucca Nahar Otagy",
        invoiceQty: 12,
        packingListQty: 12,
        unitPriceUsd: 550,
      },
    ],
  },
];

function buildInvoicesPayload(
  statusFilter?: string,
  supplierFilter?: string
): LogisticsInvoicesResponse {
  const allDocs = mockLogisticsInvoiceDocs;
  const suppliers = Array.from(new Set(allDocs.map((d) => d.supplierName)));

  const readyCount = allDocs.filter(
    (d) => d.statusKey === "ready" || d.statusKey === "pending_upload"
  ).length;
  const mismatchCount = allDocs.filter((d) => d.statusKey === "mismatch").length;
  const approvedCount = allDocs.filter((d) => d.statusKey === "approved").length;
  const uploadedCount = allDocs.filter((d) => d.packingListFileName !== null).length;
  const waitingDoc = allDocs.find((d) => d.packingListFileName === null);
  const mismatchDoc = allDocs.find((d) => d.statusKey === "mismatch");
  const matchedCount = allDocs.filter((d) => d.packingListState === "match").length;

  let filtered = allDocs;
  if (statusFilter && statusFilter !== "all") {
    if (statusFilter === "ready") {
      filtered = filtered.filter(
        (d) => d.statusKey === "ready" || d.statusKey === "pending_upload"
      );
    } else if (statusFilter === "mismatch") {
      filtered = filtered.filter((d) => d.statusKey === "mismatch");
    } else if (statusFilter === "approved") {
      filtered = filtered.filter((d) => d.statusKey === "approved");
    }
  }
  if (supplierFilter && supplierFilter !== "all") {
    filtered = filtered.filter((d) => d.supplierName === supplierFilter);
  }

  return {
    kpi: {
      activeInvoicesCount: allDocs.length,
      activeInvoicesSub: `${readyCount} täze • Swerkä taýýar`,
      packingListUploaded: uploadedCount,
      packingListTotal: allDocs.length,
      packingListSub: waitingDoc
        ? `${allDocs.length - uploadedCount} ýüke garaşylýar • ${waitingDoc.supplierName.split(" ")[0]}`
        : "Ähli ýükler ýüklendi",
      totalInvoiceValueUsd: 118400,
      totalInvoiceValueSub: "223 mebel toplumy • Dekabr",
      matchedCount,
      matchedSub: mismatchDoc
        ? `${mismatchCount} tapawut bar • ${mismatchDoc.invoiceNo}`
        : "100% swerka gabat geldi",
    },
    suppliers,
    counts: {
      all: allDocs.length,
      readyForReconciliation: readyCount,
      mismatch: mismatchCount,
      approved: approvedCount,
    },
    items: filtered.map((doc) => ({
      ...doc,
      parsedLineItems: doc.parsedLineItems.map((line) => ({ ...line })),
    })),
  };
}

let mockLogisticsOrders: LogisticsOrderItem[] = [
  {
    id: "IMP-2026-48",
    orderCode: "#IMP-2026-48",
    supplierName: "Istikbal Mebel",
    supplierCityCountry: "Kayseri, Türkiýe",
    country: "Türkiýe",
    transportLabel: "TIR",
    qty: 48,
    totalUsd: 24800,
    paidPercent: 100,
    customsUsd: 3450,
    customsPoint: "Aşgabat gümrügi",
    etaShort: "26 Dekabr",
    etaFull: "26 Dekabr 2026",
    containerDriver: "34-TR-812 (Mehmet K.)",
    invoiceNo: "#INV-TR-208",
    statusKey: "customs",
    statusLabel: "Gümrükde",
    stage: 3,
    supplierPhone: "+90 352 322 14 80",
    supplierContactName: "Hakan Ýylmaz (Export Manager)",
  },
  {
    id: "IMP-2026-47",
    orderCode: "#IMP-2026-47",
    supplierName: "Foshan Loft Factory",
    supplierCityCountry: "Foshan, Hytaý",
    country: "Hytaý",
    transportLabel: "Deňiz/TIR",
    qty: 62,
    totalUsd: 31200,
    paidPercent: 100,
    customsUsd: 4920,
    customsPoint: "Türkmenbaşy porty",
    etaShort: "29 Dekabr",
    etaFull: "29 Dekabr 2026",
    containerDriver: "CONT-MSCU-44 (Lin W.)",
    invoiceNo: "#INV-CN-114",
    statusKey: "in_transit",
    statusLabel: "Ýolda",
    stage: 2,
    supplierPhone: "+86 757 8220 4419",
    supplierContactName: "Chen Wei (Export Desk)",
  },
  {
    id: "IMP-2026-46",
    orderCode: "#IMP-2026-46",
    supplierName: "Bellona Factory",
    supplierCityCountry: "Kayseri, Türkiýe",
    country: "Türkiýe",
    transportLabel: "TIR",
    qty: 35,
    totalUsd: 19400,
    paidPercent: 80,
    customsUsd: 2850,
    customsPoint: "Aşgabat gümrügi",
    etaShort: "04 Ýanwar",
    etaFull: "04 Ýanwar 2027",
    containerDriver: "06-AN-490 (Murat A.)",
    invoiceNo: "#INV-TR-209",
    statusKey: "in_transit",
    statusLabel: "Ýolda",
    stage: 2,
    supplierPhone: "+90 352 322 18 00",
    supplierContactName: "Emre Demir",
  },
  {
    id: "IMP-2026-45",
    orderCode: "#IMP-2026-45",
    supplierName: "Alfemo Furniture",
    supplierCityCountry: "Izmir, Türkiýe",
    country: "Türkiýe",
    transportLabel: "TIR",
    qty: 40,
    totalUsd: 22500,
    paidPercent: 50,
    customsUsd: 3100,
    customsPoint: "Aşgabat gümrügi",
    etaShort: "12 Ýanwar",
    etaFull: "12 Ýanwar 2027",
    containerDriver: "TIR bellenilýär",
    invoiceNo: "#INV-TR-212",
    statusKey: "in_production",
    statusLabel: "Önümçilikde",
    stage: 1,
    supplierPhone: "+90 232 854 61 00",
    supplierContactName: "Selin Kaya",
  },
  {
    id: "IMP-2026-44",
    orderCode: "#IMP-2026-44",
    supplierName: "Guangzhou Modern",
    supplierCityCountry: "Guangzhou, Hytaý",
    country: "Hytaý",
    transportLabel: "Konteýner",
    qty: 38,
    totalUsd: 20500,
    paidPercent: 50,
    customsUsd: 4200,
    customsPoint: "Türkmenbaşy porty",
    etaShort: "18 Ýanwar",
    etaFull: "18 Ýanwar 2027",
    containerDriver: "CONT-COSU-71 (Taýýarlanýar)",
    invoiceNo: "#INV-CN-118",
    statusKey: "in_production",
    statusLabel: "Önümçilikde",
    stage: 1,
    supplierPhone: "+86 20 8456 9012",
    supplierContactName: "Li Ming",
  },
  {
    id: "IMP-2026-43",
    orderCode: "#IMP-2026-43",
    supplierName: "Doğtaş Mebel",
    supplierCityCountry: "Çanakkale, Türkiýe",
    country: "Türkiýe",
    transportLabel: "TIR",
    qty: 28,
    totalUsd: 16200,
    paidPercent: 100,
    customsUsd: 2300,
    customsPoint: "Aşgabat gümrügi",
    etaShort: "02 Ýanwar",
    etaFull: "02 Ýanwar 2027",
    containerDriver: "34-IZ-604 (Kerem T.)",
    invoiceNo: "#INV-TR-211",
    statusKey: "in_transit",
    statusLabel: "Ýolda",
    stage: 2,
    supplierPhone: "+90 286 316 14 20",
    supplierContactName: "Burak Şahin",
  },
];

function buildOrdersPayload(
  statusFilter?: string,
  countryFilter?: string
): LogisticsOrdersResponse {
  const all = mockLogisticsOrders;
  const countries = Array.from(new Set(all.map((o) => o.country)));
  const trCount = all.filter((o) => o.country === "Türkiýe").length;
  const cnCount = all.filter((o) => o.country === "Hytaý").length;
  const inProd = all.filter((o) => o.statusKey === "in_production");
  const inTransit = all.filter((o) => o.statusKey === "in_transit");
  const customs = all.filter((o) => o.statusKey === "customs");
  const inProdQty = inProd.reduce((sum, o) => sum + o.qty, 0);
  const tirTransit = inTransit.filter((o) => o.transportLabel === "TIR").length;
  const seaTransit = inTransit.length - tirTransit;

  let filtered = all;
  if (statusFilter && statusFilter !== "all") {
    filtered = filtered.filter((o) => o.statusKey === statusFilter);
  }
  if (countryFilter && countryFilter !== "all") {
    filtered = filtered.filter((o) => o.country === countryFilter);
  }

  return {
    kpi: {
      activeOrdersCount: all.length,
      activeOrdersSub: `Türkiýe (${trCount}), Hytaý (${cnCount}) • Aktiw`,
      inProductionCount: inProd.length,
      inProductionSub: `Taýýarlanýar • ${inProdQty} mebel toplumy`,
      inTransitContainers: inTransit.length,
      inTransitSub: `TIR (${tirTransit}), Deňiz (${seaTransit}) • Gümrüge barýar`,
      totalOrdersValueUsd: 118400,
      totalOrdersValueSub: "Dekabr import meýilnamasy",
    },
    countries,
    counts: {
      all: all.length,
      inProduction: inProd.length,
      inTransit: inTransit.length,
      customs: customs.length,
    },
    items: filtered.map((o) => ({ ...o })),
  };
}

interface MockReconciliationRecord {
  batch: LogisticsReconciliationBatchSummary;
  items: LogisticsReconciliationLineItem[];
  useActualQtyBase: boolean;
  discrepancyActGenerated: boolean;
  finalized: boolean;
}

const mockReconciliationByBatch: Record<string, MockReconciliationRecord> = {
  "INV-CN-114": {
    batch: {
      id: "INV-CN-114",
      label: "#INV-CN-114 (Foshan Loft)",
      invoiceNo: "#INV-CN-114",
      country: "Hytaý",
      supplierName: "Foshan Loft",
      containerNo: "CONT-MSCU-44",
      invoiceQtyTotal: 62,
      actualLoadedQtyTotal: 60,
      diffQtyTotal: -2,
      diffUsdTotal: -1066,
      invoiceTotalUsd: 31200,
      statusLabel: "Tapawut bar",
    },
    useActualQtyBase: true,
    discrepancyActGenerated: false,
    finalized: false,
    items: [
      {
        sku: "CN-402",
        name: "Ugolok Diwan Loft (Çal)",
        shortTitle: "Ugolok Diwan Loft",
        categoryIcon: "sofa",
        invoiceQty: 18,
        actualLoadedQty: 16,
        diffQty: -2,
        unitPriceUsd: 533,
        totalUsd: 9600,
        diffUsd: -1066,
        actualNote: "2 korobka ýok",
        auditNote: "Foshan Loft zawodyna arza",
        resolution: "Zawod hasabyndan aýyr (-$1 066)",
        actConfirmed: false,
      },
      {
        sku: "CN-118",
        name: "Krowat Modern Premium",
        shortTitle: "Krowat Modern Premium",
        categoryIcon: "bed",
        invoiceQty: 12,
        actualLoadedQty: 12,
        diffQty: 0,
        unitPriceUsd: 533,
        totalUsd: 6400,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — kabul etmäge taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "CN-205",
        name: "Aşhana Stoly Mermer (6 ot.)",
        shortTitle: "Aşhana Stoly Mermer",
        categoryIcon: "table",
        invoiceQty: 10,
        actualLoadedQty: 10,
        diffQty: 0,
        unitPriceUsd: 520,
        totalUsd: 5200,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — kabul etmäge taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "CN-504",
        name: "Şkaf-kupe 4 gapy Loft",
        shortTitle: "Şkaf-kupe 4 gapy Loft",
        categoryIcon: "wardrobe",
        invoiceQty: 12,
        actualLoadedQty: 12,
        diffQty: 0,
        unitPriceUsd: 567,
        totalUsd: 6800,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — kabul etmäge taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "CN-312",
        name: "Žurnal stoly we Tumba",
        shortTitle: "Žurnal stoly we Tumba",
        categoryIcon: "cabinet",
        invoiceQty: 10,
        actualLoadedQty: 10,
        diffQty: 0,
        unitPriceUsd: 320,
        totalUsd: 3200,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — kabul etmäge taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
    ],
  },
  "INV-TR-208": {
    batch: {
      id: "INV-TR-208",
      label: "#INV-TR-208 (Istikbal Mebel)",
      invoiceNo: "#INV-TR-208",
      country: "Türkiýe",
      supplierName: "Istikbal Mebel",
      containerNo: "TIR 34-TR-812",
      invoiceQtyTotal: 48,
      actualLoadedQtyTotal: 48,
      diffQtyTotal: 0,
      diffUsdTotal: 0,
      invoiceTotalUsd: 24800,
      statusLabel: "✓ 100% Deň",
    },
    useActualQtyBase: true,
    discrepancyActGenerated: false,
    finalized: false,
    items: [
      {
        sku: "TR-208-01",
        name: "Istikbal Bella Diwan Toplumy (3+3+1)",
        shortTitle: "Istikbal Bella Diwan",
        categoryIcon: "sofa",
        invoiceQty: 18,
        actualLoadedQty: 18,
        diffQty: 0,
        unitPriceUsd: 620,
        totalUsd: 11160,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — Başlyk bahalandyrmasyna taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "TR-208-02",
        name: "Istikbal Palma Ýatylýan Otag",
        shortTitle: "Istikbal Palma Krowat",
        categoryIcon: "bed",
        invoiceQty: 16,
        actualLoadedQty: 16,
        diffQty: 0,
        unitPriceUsd: 540,
        totalUsd: 8640,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — Başlyk bahalandyrmasyna taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "TR-208-03",
        name: "Istikbal Mira Nahar Stoly + 6 ot.",
        shortTitle: "Istikbal Mira Nahar Stoly",
        categoryIcon: "table",
        invoiceQty: 14,
        actualLoadedQty: 14,
        diffQty: 0,
        unitPriceUsd: 357,
        totalUsd: 5000,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tapawut ýok — Başlyk bahalandyrmasyna taýýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
    ],
  },
  "INV-TR-209": {
    batch: {
      id: "INV-TR-209",
      label: "#INV-TR-209 (Bellona Factory)",
      invoiceNo: "#INV-TR-209",
      country: "Türkiýe",
      supplierName: "Bellona Factory",
      containerNo: "TIR 06-AN-490",
      invoiceQtyTotal: 35,
      actualLoadedQtyTotal: 35,
      diffQtyTotal: 0,
      diffUsdTotal: 0,
      invoiceTotalUsd: 19400,
      statusLabel: "Gümrükde",
    },
    useActualQtyBase: true,
    discrepancyActGenerated: false,
    finalized: false,
    items: [
      {
        sku: "TR-209-01",
        name: "Bellona Mavenna Myhman Otagy",
        shortTitle: "Bellona Mavenna",
        categoryIcon: "sofa",
        invoiceQty: 20,
        actualLoadedQty: 20,
        diffQty: 0,
        unitPriceUsd: 580,
        totalUsd: 11600,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Gümrük barlagy tamamlanýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "TR-209-02",
        name: "Bellona Vienza Krowat + Şkaf",
        shortTitle: "Bellona Vienza",
        categoryIcon: "bed",
        invoiceQty: 15,
        actualLoadedQty: 15,
        diffQty: 0,
        unitPriceUsd: 520,
        totalUsd: 7800,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Gümrük barlagy tamamlanýar",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
    ],
  },
  "INV-TR-204": {
    batch: {
      id: "INV-TR-204",
      label: "#INV-TR-204 (Mondi Mebel)",
      invoiceNo: "#INV-TR-204",
      country: "Türkiýe",
      supplierName: "Mondi Mebel",
      containerNo: "TIR 34-MK-215",
      invoiceQtyTotal: 41,
      actualLoadedQtyTotal: 41,
      diffQtyTotal: 0,
      diffUsdTotal: 0,
      invoiceTotalUsd: 21500,
      statusLabel: "Tassyklanan ✓",
    },
    useActualQtyBase: true,
    discrepancyActGenerated: false,
    finalized: true,
    items: [
      {
        sku: "TR-204-01",
        name: "Mondi Alessa Ýumşak Toplum",
        shortTitle: "Mondi Alessa",
        categoryIcon: "sofa",
        invoiceQty: 25,
        actualLoadedQty: 25,
        diffQty: 0,
        unitPriceUsd: 540,
        totalUsd: 13500,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tassyklanan ✓",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
      {
        sku: "TR-204-02",
        name: "Mondi Vera Nahar Toplumy",
        shortTitle: "Mondi Vera",
        categoryIcon: "table",
        invoiceQty: 16,
        actualLoadedQty: 16,
        diffQty: 0,
        unitPriceUsd: 500,
        totalUsd: 8000,
        diffUsd: 0,
        actualNote: "100% gabat geldi",
        auditNote: "Tassyklanan ✓",
        resolution: "Gabat geldi (Tapawut ýok)",
        actConfirmed: true,
      },
    ],
  },
};

function buildReconciliationPayload(
  batchId: string
): LogisticsReconciliationResponse {
  const cleanId = batchId.replace(/^#/, "");
  const record =
    mockReconciliationByBatch[cleanId] ??
    mockReconciliationByBatch["INV-CN-114"];
  const availableBatches = Object.values(mockReconciliationByBatch).map(
    (r) => ({ ...r.batch })
  );
  return {
    batch: { ...record.batch },
    availableBatches,
    items: record.items.map((item) => ({ ...item })),
    useActualQtyBase: record.useActualQtyBase,
    discrepancyActGenerated: record.discrepancyActGenerated,
    finalized: record.finalized,
  };
}

interface MockValuationRecord {
  batch: LogisticsValuationBatchSummary;
  items: LogisticsValuationItem[];
}

const mockValuationByBatch: Record<string, MockValuationRecord> = {
  "INV-TR-208": {
    batch: {
      id: "INV-TR-208",
      dropdownLabel: "#INV-TR-208 (48 toplum)",
      invoiceNo: "#INV-TR-208",
      supplierName: "Istikbal Mebel",
      reconciliationSummary: "Istikbal Mebel • ✓ 48/48 deň",
      invoiceTotalUsd: 24800,
      customsTotalUsd: 3450,
      customsPercentLabel: "+13.9% goşmaça",
      landedTotalUsd: 28250,
      landedTotalTmt: 550875,
      avgUnitLandedUsd: 588.5,
      avgUnitLandedTmt: 11475,
      exchangeRateTmt: 19.5,
      responsibleName: "Döwran S. (Başlyk / Eýesi)",
      statusLabel: "Bahalandyrma",
      submittedToBoss: false,
      bossNoteDefault:
        "Swerka 100% deň, gümrük tölegi goşuldy. Satuw bahasyny tassyklaň.",
    },
    items: [
      {
        sku: "TR-402",
        name: "Ugolok Diwan Loft (Çal)",
        categoryIcon: "sofa",
        qty: 14,
        invoiceUnitUsd: 520,
        customsUnitUsd: 72,
        landedUnitTmt: 11544,
        bossPriceTmt: null,
        statusKey: "pending_boss",
        statusLabel: "Başlykda",
        syncedToLogoTiger: false,
      },
      {
        sku: "TR-118",
        name: "Ýatylýan mebel MDF",
        categoryIcon: "bed",
        qty: 12,
        invoiceUnitUsd: 680,
        customsUnitUsd: 95,
        landedUnitTmt: 15112,
        bossPriceTmt: 24500,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
      {
        sku: "TR-205",
        name: "Aşhana stoly (6 oturgyç)",
        categoryIcon: "table",
        qty: 12,
        invoiceUnitUsd: 310,
        customsUnitUsd: 43,
        landedUnitTmt: 6883,
        bossPriceTmt: 9800,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
      {
        sku: "TR-501",
        name: "Şkaf-kupe 3 gapy Ak",
        categoryIcon: "wardrobe",
        qty: 10,
        invoiceUnitUsd: 440,
        customsUnitUsd: 61,
        landedUnitTmt: 9769,
        bossPriceTmt: null,
        statusKey: "pending_boss",
        statusLabel: "Başlykda",
        syncedToLogoTiger: false,
      },
    ],
  },
  "INV-CN-114": {
    batch: {
      id: "INV-CN-114",
      dropdownLabel: "#INV-CN-114 (60 toplum)",
      invoiceNo: "#INV-CN-114",
      supplierName: "Foshan Loft",
      reconciliationSummary: "Foshan Loft • 60/62 (Tapawut akty bar)",
      invoiceTotalUsd: 30134,
      customsTotalUsd: 4920,
      customsPercentLabel: "+16.3% goşmaça",
      landedTotalUsd: 35054,
      landedTotalTmt: 683553,
      avgUnitLandedUsd: 584.2,
      avgUnitLandedTmt: 11392,
      exchangeRateTmt: 19.5,
      responsibleName: "Döwran S. (Başlyk / Eýesi)",
      statusLabel: "Bahalandyrma",
      submittedToBoss: false,
      bossNoteDefault:
        "Hakyky kabul edilen 60 toplum boýunça hasaplandy (-$1 066 tapawut akty goşuldy).",
    },
    items: [
      {
        sku: "CN-402",
        name: "Ugolok Diwan Loft (Çal)",
        categoryIcon: "sofa",
        qty: 16,
        invoiceUnitUsd: 533,
        customsUnitUsd: 87,
        landedUnitTmt: 12090,
        bossPriceTmt: null,
        statusKey: "pending_boss",
        statusLabel: "Başlykda",
        syncedToLogoTiger: false,
      },
      {
        sku: "CN-118",
        name: "Krowat Modern Premium",
        categoryIcon: "bed",
        qty: 12,
        invoiceUnitUsd: 533,
        customsUnitUsd: 87,
        landedUnitTmt: 12090,
        bossPriceTmt: null,
        statusKey: "pending_boss",
        statusLabel: "Başlykda",
        syncedToLogoTiger: false,
      },
      {
        sku: "CN-205",
        name: "Aşhana Stoly Mermer (6 ot.)",
        categoryIcon: "table",
        qty: 10,
        invoiceUnitUsd: 520,
        customsUnitUsd: 85,
        landedUnitTmt: 11798,
        bossPriceTmt: 16900,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
      {
        sku: "CN-504",
        name: "Şkaf-kupe 4 gapy Loft",
        categoryIcon: "wardrobe",
        qty: 12,
        invoiceUnitUsd: 567,
        customsUnitUsd: 92,
        landedUnitTmt: 12850,
        bossPriceTmt: 18500,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
    ],
  },
  "INV-TR-204": {
    batch: {
      id: "INV-TR-204",
      dropdownLabel: "#INV-TR-204 (41 toplum)",
      invoiceNo: "#INV-TR-204",
      supplierName: "Mondi Mebel",
      reconciliationSummary: "Mondi Mebel • ✓ 41/41 deň",
      invoiceTotalUsd: 21400,
      customsTotalUsd: 3120,
      customsPercentLabel: "+14.6% goşmaça",
      landedTotalUsd: 24520,
      landedTotalTmt: 478140,
      avgUnitLandedUsd: 598.05,
      avgUnitLandedTmt: 11662,
      exchangeRateTmt: 19.5,
      responsibleName: "Döwran S. (Başlyk / Eýesi)",
      statusLabel: "Tassyklanan ✓",
      submittedToBoss: true,
      bossNoteDefault:
        "Başlyk Döwran S. tarapyndan doly tassyklandy we Logo Tiger kataloga geçirildi.",
    },
    items: [
      {
        sku: "MND-SOF-05",
        name: "Mondi Alessa Ýumşak Toplum",
        categoryIcon: "sofa",
        qty: 25,
        invoiceUnitUsd: 540,
        customsUnitUsd: 79,
        landedUnitTmt: 12070,
        bossPriceTmt: 18900,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
      {
        sku: "MND-DIN-02",
        name: "Mondi Vera Nahar Toplumy",
        categoryIcon: "table",
        qty: 16,
        invoiceUnitUsd: 500,
        customsUnitUsd: 73,
        landedUnitTmt: 11174,
        bossPriceTmt: 15800,
        statusKey: "approved",
        statusLabel: "✓ Tassyklanan",
        syncedToLogoTiger: true,
      },
    ],
  },
};

function buildValuationPayload(batchId: string): LogisticsValuationResponse {
  const cleanId = batchId.replace(/^#/, "");
  const record =
    mockValuationByBatch[cleanId] ?? mockValuationByBatch["INV-TR-208"];
  const availableBatches = Object.values(mockValuationByBatch).map((r) => ({
    id: r.batch.id,
    dropdownLabel: r.batch.dropdownLabel,
  }));

  return {
    kpi: {
      pendingBatchesCount: 2,
      pendingBatchesSub: "#INV-TR-208, #INV-CN-114 • 108 toplum",
      selectedLandedUsd: record.batch.landedTotalUsd,
      selectedLandedSub: `Invoice $${Math.round(record.batch.invoiceTotalUsd)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} + Çykdajy $${Math.round(
        record.batch.customsTotalUsd
      )
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`,
      bossApprovedCount: 4,
      bossApprovedSub: "Dekabr • 186 toplum Logo Tiger-de",
      avgUnitUsd: record.batch.avgUnitLandedUsd,
      avgUnitSub: `${Math.round(record.batch.avgUnitLandedTmt)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT • 1 USD = ${record.batch.exchangeRateTmt.toFixed(
        2
      )} TMT`,
    },
    batch: { ...record.batch },
    availableBatches,
    items: record.items.map((item) => ({ ...item })),
  };
}

const mockCustomsRecords: LogisticsCustomsRecord[] = [
  {
    id: "DEK-2026-042",
    declarationNo: "#DEK-2026-042",
    invoiceNo: "#INV-TR-208",
    batchId: "INV-TR-208",
    supplierShort: "Istikbal",
    supplierFull: "Istikbal Mebel",
    transportLabel: "TIR 34-TR-812",
    driverLabel: "34-TR-812 (Mehmet K.)",
    customsDutyUsd: 1250,
    transportUsd: 2200,
    extraFeesUsd: 340,
    totalUsd: 3790,
    totalTmt: 73905,
    paidUsd: 3450,
    pendingUsd: 340,
    statusKey: "in_customs",
    statusLabel: "Gümrükde",
    isExpenseEntry: true,
    breakdown: [
      { label: "Gümrük paç we salgyt", amountUsd: 1250 },
      { label: "Ulag (TIR reýs)", amountUsd: 2200 },
      { label: "Broker & Terminal", amountUsd: 220 },
      { label: "Gümrük ammar & barlag", amountUsd: 120 },
    ],
  },
  {
    id: "DEK-2026-041",
    declarationNo: "#DEK-2026-041",
    invoiceNo: "#INV-CN-114",
    batchId: "INV-CN-114",
    supplierShort: "Foshan",
    supplierFull: "Foshan Loft",
    transportLabel: "CONT-MSCU-44",
    driverLabel: "CONT-MSCU-44 (Lin W.)",
    customsDutyUsd: 2450,
    transportUsd: 3100,
    extraFeesUsd: 420,
    totalUsd: 5970,
    totalTmt: 116415,
    paidUsd: 5550,
    pendingUsd: 420,
    statusKey: "inspecting",
    statusLabel: "Barlagda",
    isExpenseEntry: true,
    breakdown: [
      { label: "Gümrük paç we salgyt", amountUsd: 2450 },
      { label: "Ulag (Deňiz / Konteýner)", amountUsd: 3100 },
      { label: "Broker & Terminal", amountUsd: 270 },
      { label: "Gümrük ammar & barlag", amountUsd: 150 },
    ],
  },
  {
    id: "DEK-2026-039",
    declarationNo: "#DEK-2026-039",
    invoiceNo: "#INV-TR-204",
    batchId: "INV-TR-204",
    supplierShort: "Mondi",
    supplierFull: "Mondi Mebel",
    transportLabel: "TIR 34-MK-215",
    driverLabel: "34-MK-215 (Hasan B.)",
    customsDutyUsd: 1150,
    transportUsd: 1950,
    extraFeesUsd: 280,
    totalUsd: 3380,
    totalTmt: 65910,
    paidUsd: 3380,
    pendingUsd: 0,
    statusKey: "cleared",
    statusLabel: "Resmileşdirildi",
    isExpenseEntry: false,
    breakdown: [
      { label: "Gümrük paç we salgyt", amountUsd: 1150 },
      { label: "Ulag (TIR reýs)", amountUsd: 1950 },
      { label: "Broker & Terminal", amountUsd: 180 },
      { label: "Gümrük ammar & barlag", amountUsd: 100 },
    ],
  },
  {
    id: "DEK-2026-037",
    declarationNo: "#DEK-2026-037",
    invoiceNo: "#INV-TR-201",
    batchId: "INV-TR-201",
    supplierShort: "Alfemo",
    supplierFull: "Alfemo Furniture",
    transportLabel: "TIR 34-AL-109",
    driverLabel: "34-AL-109 (Yusuf E.)",
    customsDutyUsd: 1050,
    transportUsd: 1900,
    extraFeesUsd: 210,
    totalUsd: 3160,
    totalTmt: 61620,
    paidUsd: 3160,
    pendingUsd: 0,
    statusKey: "received",
    statusLabel: "Kabul edildi",
    isExpenseEntry: false,
    breakdown: [
      { label: "Gümrük paç we salgyt", amountUsd: 1050 },
      { label: "Ulag (TIR reýs)", amountUsd: 1900 },
      { label: "Broker & Terminal", amountUsd: 140 },
      { label: "Gümrük ammar & barlag", amountUsd: 70 },
    ],
  },
  {
    id: "EXP-TERM-01",
    declarationNo: "Ulag & Terminal çykdajylary",
    invoiceNo: "",
    batchId: "TERMINAL",
    supplierShort: "Serhet & Aşgabat terminal",
    supplierFull: "Serhet & Aşgabat terminal",
    transportLabel: "",
    driverLabel: "Serhet & Aşgabat terminal",
    customsDutyUsd: null,
    transportUsd: 650,
    extraFeesUsd: 150,
    totalUsd: 800,
    totalTmt: 15600,
    paidUsd: 800,
    pendingUsd: 0,
    statusKey: "paid",
    statusLabel: "Tölenen",
    isExpenseEntry: true,
    breakdown: [
      { label: "Ulag (Terminal geçiş)", amountUsd: 650 },
      { label: "Broker & Terminal hyzmaty", amountUsd: 150 },
    ],
  },
];

function buildCustomsPayload(): LogisticsCustomsResponse {
  const inCustoms = mockCustomsRecords.filter(
    (r) => r.statusKey === "in_customs" || r.statusKey === "inspecting"
  );
  const paid = mockCustomsRecords.filter(
    (r) => r.statusKey === "cleared" || r.statusKey === "received"
  );
  const expenses = mockCustomsRecords.filter((r) => r.isExpenseEntry);

  const batchOptions = mockCustomsRecords
    .filter((r) => Boolean(r.invoiceNo))
    .map((r) => ({
      id: r.id,
      label: `${r.invoiceNo} (${r.supplierFull})`,
    }));

  return {
    kpi: {
      inCustomsCount: inCustoms.length,
      inCustomsSub: "#INV-TR-208, #INV-CN-114 • Deklarasiýa",
      totalExpensesUsd: 14850,
      totalExpensesSub: "289 575 TMT • Paçlar & ulag",
      paidDutyUsd: 6900,
      paidDutySub: "Aşgabat gümrügi • 100% tölendi",
      transportLogisticsUsd: 7950,
      transportLogisticsSub: "3 TIR ýol harajaty + Terminal",
    },
    counts: {
      all: mockCustomsRecords.length,
      inCustoms: inCustoms.length,
      paid: paid.length,
      expenses: expenses.length,
    },
    batchOptions,
    items: mockCustomsRecords.map((r) => ({
      ...r,
      breakdown: r.breakdown.map((b) => ({ ...b })),
    })),
  };
}

let mockLogisticsSettings: LogisticsSettingsData = {
  currencyOption: "USD ($) — 19.50 TMT (Hasaplaýyş kursy)",
  exchangeRateTmt: 19.5,
  costAllocationRule: "Invoice bahasyna proporsional (%)",
  discrepancyAlertRule: "Islendik tapawutda (±1 sany) akt döret",
  templateFormat: "Standart zawod şablony (Türkiýe / Hytaý)",
  valuationApprover: "Döwran S. (Başlyk / Eýesi) — Esasy",
  autoShortagePdf: true,
  autoNotifyBossOnMatch: true,
  autoPushToWarehouseAndTiger: true,
  twoFactorWhatsApp: true,
  lastLoginText: "Soňky giriş: Şu gün 08:45 • Ofis Wi-Fi",
  logoTigerHost: "192.168.1.50 (Import moduly)",
  mainWarehouseLabel: "01 — Baş Mebel Sklady (Myrat B.)",
  autoUpdateCustomsTir: true,
  notifyBossValuationChat: true,
};

function recalculateValuationBySettings(rate: number) {
  Object.values(mockValuationByBatch).forEach((rec) => {
    rec.batch.exchangeRateTmt = rate;
    rec.batch.landedTotalTmt = Math.round(rec.batch.landedTotalUsd * rate);
    rec.batch.avgUnitLandedTmt = Math.round(rec.batch.avgUnitLandedUsd * rate);
    rec.items = rec.items.map((item) => ({
      ...item,
      landedUnitTmt: Math.round((item.invoiceUnitUsd + item.customsUnitUsd) * rate),
    }));
  });
}

let mockLogisticsProfile: LogisticsProfileData = {
  fullName: "Begenç Amanow",
  email: "begenc.a@saylanmebel.com",
  phone: "+993 65 12-34-56",
  roleTitleReadOnly: "Logistika we Import Müdiri (LOGISTIKACY)",
  startDateText: "01.06.2021 (3.5 ýyl tejribe)",
  workSchedule: "Duşenbe - Şenbe • 09:00 - 18:00",
  avatarRemoved: false,
  kpi: {
    roleTitle: "Logistika müdiri",
    roleSub: "Daşary ýurt import & Swerka",
    monthlyShipments: "6 partiýa / 223 toplum",
    monthlyShipmentsSub: "48 500 TMT çykdajy barlanyldy",
    reconciliationAccuracy: "99.2% takyklyk",
    reconciliationAccuracySub: "1 tapawut akty taýýarlandy",
    workStatus: "Aktiw • Işde",
    workStatusSub: "Soňky giriş: Şu gün 08:45",
  },
  documents: [
    {
      id: "doc-1",
      label: "Pasport we ID kartasy",
      fileName: "Begenç_Amanow.pdf",
      statusSuffix: "Tassyklanan ✓",
    },
    {
      id: "doc-2",
      label: "Gümrük & Broker şahadatnamasy",
      fileName: "Broker_Cert_2024.pdf",
      statusSuffix: "Aktiw ✓",
    },
  ],
  permissionsGranted: [
    "Daşary ýurt sargytlaryny yzarlamak",
    "Invoice we Packing List resmileşdirmek",
    "Ýük swerkasyny we tapawut aktyny barlamak",
    "Öz bahasyny hasaplap Başlyga ibermek",
    "Gümrük töleglerini we çykdajylary hasaba almak",
  ],
  permissionsRestricted: ["Baha kesgitlemek (Diňe Başlyk tassyklamasy)"],
  sessions: [
    {
      id: "sess-1",
      deviceLabel: "Chrome • MacOS • Aşgabat (Şu gün 08:45)",
      isCurrent: true,
    },
    {
      id: "sess-2",
      deviceLabel: "Safari • iPhone 15 • Aşgabat (Düýn 19:20)",
      isCurrent: false,
    },
    {
      id: "sess-3",
      deviceLabel: "Chrome • Windows PC • Ofis (23 Dekabr 09:12)",
      isCurrent: false,
    },
  ],
};

function buildDashboardPayload(): LogisticsDashboardResponse {
  const inTransitList = mockLogisticsBatches.filter((b) => b.inTransit);
  const trCount = inTransitList.filter((b) => b.country === "Türkiýe").length;
  const cnCount = inTransitList.filter((b) => b.country === "Hytaý").length;
  const pendingRec = mockLogisticsBatches.filter((b) => b.pendingReconciliation);
  const inVal = mockLogisticsBatches.filter((b) => b.inValuation);
  const leadVal = inVal[0]?.invoiceNo ?? "#INV-TR-208";

  return {
    kpi: {
      inTransitContainers: inTransitList.length,
      inTransitSub: `Türkiýe (${trCount}), Hytaý (${cnCount}) • TIR / Deňiz`,
      pendingReconciliationCount: pendingRec.length,
      pendingReconciliationSub: "Hakyky ýüklenen sanaw bilen barlag",
      bossValuationCount: inVal.length,
      bossValuationSub: `${leadVal} • Döwran S. garaşýar`,
      receivedThisMonthCount: 4,
      receivedThisMonthSub: "186 mebel toplumy • 100% swerka",
      pendingInvoicesBadgeCount: 3,
    },
    batches: mockLogisticsBatches.map((item) => ({ ...item })),
  };
}

export function resolveLogisticsMockResponse(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  // GET /api/v1/logistics/dashboard
  if (method === "GET" && path === "/logistics/dashboard") {
    return buildOkResponse(config, buildDashboardPayload());
  }

  // GET /api/v1/logistics/invoices?status=&supplier=
  if (method === "GET" && path === "/logistics/invoices") {
    const queryParams = (config.params ?? {}) as {
      status?: string;
      supplier?: string;
    };
    return buildOkResponse(
      config,
      buildInvoicesPayload(queryParams.status, queryParams.supplier)
    );
  }

  // GET /api/v1/logistics/orders?status=&country=
  if (method === "GET" && path === "/logistics/orders") {
    const queryParams = (config.params ?? {}) as {
      status?: string;
      country?: string;
    };
    return buildOkResponse(
      config,
      buildOrdersPayload(queryParams.status, queryParams.country)
    );
  }

  // POST /api/v1/logistics/orders
  if (method === "POST" && path === "/logistics/orders") {
    const body = parseBody<CreateLogisticsOrderPayload>(config.data);
    const nextNum = 49 + (mockLogisticsOrders.length - 6);
    const id = `IMP-2026-${nextNum}`;
    const qty = Math.max(1, Number(body.qty) || 30);
    const totalUsd = Number(body.totalUsd) || qty * 540;
    const isChina = (body.country || "").toLowerCase().includes("hyta");
    const transportLabel = (body.transportType || "TIR").includes("Deňiz")
      ? "Deňiz/TIR"
      : (body.transportType || "TIR").includes("Konteýner")
      ? "Konteýner"
      : "TIR";

    const created: LogisticsOrderItem = {
      id,
      orderCode: `#${id}`,
      supplierName: (body.supplierName || "Istikbal Mebel").trim(),
      supplierCityCountry: isChina
        ? "Foshan, Hytaý"
        : "Kayseri, Türkiýe",
      country: isChina ? "Hytaý" : "Türkiýe",
      transportLabel,
      qty,
      totalUsd,
      paidPercent: 50,
      customsUsd: Math.round(totalUsd * 0.14),
      customsPoint: isChina ? "Türkmenbaşy porty" : "Aşgabat gümrügi",
      etaShort: body.etaShort || "24 Ýanwar",
      etaFull: `${body.etaShort || "24 Ýanwar"} 2027`,
      containerDriver: transportLabel === "TIR" ? "TIR bellenilýär" : "Konteýner bronlandy",
      invoiceNo: `#INV-${isChina ? "CN" : "TR"}-${215 + mockLogisticsOrders.length}`,
      statusKey: "in_production",
      statusLabel: "Önümçilikde",
      stage: 1,
      supplierPhone: isChina ? "+86 757 8220 4419" : "+90 352 322 14 80",
      supplierContactName: isChina ? "Export Desk" : "Export Manager",
    };
    mockLogisticsOrders = [created, ...mockLogisticsOrders];

    const response: LogisticsOrderActionResponse = {
      success: true,
      message: `${created.orderCode} (${created.supplierName} • ${created.qty} toplum) täze daşary ýurt sargydy döredildi`,
      order: { ...created },
    };
    return buildOkResponse(config, response, 201);
  }

  // PATCH /api/v1/logistics/orders/:id/stage
  const stageMatch = path.match(/^\/logistics\/orders\/([^/]+)\/stage$/);
  if (method === "PATCH" && stageMatch) {
    const orderId = decodeURIComponent(stageMatch[1]);
    const target = mockLogisticsOrders.find((o) => o.id === orderId);
    if (!target) {
      return buildOkResponse(
        config,
        { success: false, message: "Sargyt tapylmady" },
        404
      );
    }
    const body = parseBody<{ stage?: LogisticsOrderStage }>(config.data);
    const nextStage = (body.stage ?? 3) as LogisticsOrderStage;
    target.stage = nextStage;
    if (nextStage === 1) {
      target.statusKey = "in_production";
      target.statusLabel = "Önümçilikde";
    } else if (nextStage === 2) {
      target.statusKey = "in_transit";
      target.statusLabel = "Ýolda";
    } else if (nextStage === 3) {
      target.statusKey = "customs";
      target.statusLabel = "Gümrükde";
    } else {
      target.statusKey = "warehouse";
      target.statusLabel = "Skladda ✓";
    }

    const response: LogisticsOrderActionResponse = {
      success: true,
      message: `${target.orderCode} tapgyry "${target.statusLabel}" hökmünde täzelendi`,
      order: { ...target },
    };
    return buildOkResponse(config, response, 200);
  }

  // GET /api/v1/logistics/profile
  if (method === "GET" && path === "/logistics/profile") {
    const res: LogisticsProfileResponse = {
      profile: {
        ...mockLogisticsProfile,
        documents: mockLogisticsProfile.documents.map((d) => ({ ...d })),
        sessions: mockLogisticsProfile.sessions.map((s) => ({ ...s })),
      },
    };
    return buildOkResponse(config, res);
  }

  // PATCH /api/v1/logistics/profile
  if (method === "PATCH" && path === "/logistics/profile") {
    const body = parseBody<Partial<LogisticsProfileData>>(config.data);
    mockLogisticsProfile = {
      ...mockLogisticsProfile,
      fullName: body.fullName ?? mockLogisticsProfile.fullName,
      email: body.email ?? mockLogisticsProfile.email,
      phone: body.phone ?? mockLogisticsProfile.phone,
      workSchedule: body.workSchedule ?? mockLogisticsProfile.workSchedule,
      avatarRemoved:
        typeof body.avatarRemoved === "boolean"
          ? body.avatarRemoved
          : mockLogisticsProfile.avatarRemoved,
    };
    return buildOkResponse(config, {
      success: true,
      message: "Şahsy profil maglumatlary üstünlikli ýatda saklandy",
      profile: {
        ...mockLogisticsProfile,
        documents: mockLogisticsProfile.documents.map((d) => ({ ...d })),
        sessions: mockLogisticsProfile.sessions.map((s) => ({ ...s })),
      },
    });
  }

  // POST /api/v1/auth/sessions/revoke-others
  if (method === "POST" && path === "/auth/sessions/revoke-others") {
    const removedCount = mockLogisticsProfile.sessions.filter(
      (s) => !s.isCurrent
    ).length;
    mockLogisticsProfile.sessions = mockLogisticsProfile.sessions.filter(
      (s) => s.isCurrent
    );
    return buildOkResponse(config, {
      success: true,
      message:
        removedCount > 0
          ? `${removedCount} sany beýleki enjamdaky sessiýa üstünlikli ýapyldy`
          : "Başga aktiw sessiýa ýok — diňe häzirki enjam aktiw",
    });
  }

  // GET /api/v1/logistics/settings
  if (method === "GET" && path === "/logistics/settings") {
    const res: LogisticsSettingsResponse = {
      settings: { ...mockLogisticsSettings },
    };
    return buildOkResponse(config, res);
  }

  // PATCH /api/v1/logistics/settings
  if (method === "PATCH" && path === "/logistics/settings") {
    const body = parseBody<Partial<LogisticsSettingsData>>(config.data);
    mockLogisticsSettings = {
      ...mockLogisticsSettings,
      ...body,
    };

    if (typeof body.exchangeRateTmt === "number" && body.exchangeRateTmt > 0) {
      recalculateValuationBySettings(body.exchangeRateTmt);
    }

    return buildOkResponse(config, {
      success: true,
      message: `Logistika sazlamalary ýatda saklandy (1 USD = ${mockLogisticsSettings.exchangeRateTmt.toFixed(
        2
      )} TMT) we öz bahasy täzelendi`,
      settings: { ...mockLogisticsSettings },
    });
  }

  // POST /api/v1/logistics/integrations/test
  if (method === "POST" && path === "/logistics/integrations/test") {
    return buildOkResponse(config, {
      success: true,
      latencyMs: 38,
      message:
        "Logo Tiger ERP (192.168.1.50) we Baş Mebel Sklady (01) baglanyşygy üstünlikli barlandy (38 ms)",
    });
  }

  // GET /api/v1/logistics/customs
  if (method === "GET" && path === "/logistics/customs") {
    return buildOkResponse(config, buildCustomsPayload());
  }

  // POST /api/v1/logistics/customs/expenses
  if (method === "POST" && path === "/logistics/customs/expenses") {
    const body = parseBody<AddCustomsExpensePayload>(config.data);
    const target =
      mockCustomsRecords.find((r) => r.id === body.recordId) ??
      mockCustomsRecords[0];
    const amount = Math.max(1, Number(body.amountUsd) || 100);

    if (body.category === "Gümrük paç / salgyt") {
      target.customsDutyUsd = (target.customsDutyUsd ?? 0) + amount;
    } else if (body.category === "Ulag (TIR reýs)") {
      target.transportUsd += amount;
    } else {
      target.extraFeesUsd += amount;
    }

    target.totalUsd += amount;
    target.totalTmt = Math.round(target.totalUsd * 19.5);
    target.pendingUsd += amount;

    const existingLine = target.breakdown.find(
      (b) => b.label.toLowerCase().includes(body.category.slice(0, 6).toLowerCase())
    );
    if (existingLine) {
      existingLine.amountUsd += amount;
    } else {
      target.breakdown.push({ label: body.category, amountUsd: amount });
    }

    // Sync landed cost to Valuation store
    const valRec = mockValuationByBatch[target.batchId];
    if (valRec) {
      valRec.batch.customsTotalUsd += amount;
      valRec.batch.landedTotalUsd =
        valRec.batch.invoiceTotalUsd + valRec.batch.customsTotalUsd;
      valRec.batch.landedTotalTmt = Math.round(
        valRec.batch.landedTotalUsd * valRec.batch.exchangeRateTmt
      );
    }

    return buildOkResponse(
      config,
      {
        success: true,
        message: `${target.invoiceNo || target.declarationNo} üçin $${amount} (${body.category}) goşuldy we öz bahasyna geçirildi`,
      },
      201
    );
  }

  // PATCH /api/v1/logistics/customs/:id/confirm-payment
  const customsConfirmMatch = path.match(
    /^\/logistics\/customs\/([^/]+)\/confirm-payment$/
  );
  if (method === "PATCH" && customsConfirmMatch) {
    const recordId = decodeURIComponent(customsConfirmMatch[1]);
    const target = mockCustomsRecords.find((r) => r.id === recordId);
    if (!target) {
      return buildOkResponse(
        config,
        { success: false, message: "Deklarasiýa tapylmady" },
        404
      );
    }
    target.paidUsd = target.totalUsd;
    target.pendingUsd = 0;
    target.statusKey = "cleared";
    target.statusLabel = "Resmileşdirildi";

    // Auto-sync landed cost to Valuation store
    const valRec = mockValuationByBatch[target.batchId];
    if (valRec) {
      valRec.batch.customsTotalUsd = target.totalUsd;
      valRec.batch.landedTotalUsd =
        valRec.batch.invoiceTotalUsd + valRec.batch.customsTotalUsd;
      valRec.batch.landedTotalTmt = Math.round(
        valRec.batch.landedTotalUsd * valRec.batch.exchangeRateTmt
      );
    }

    return buildOkResponse(config, {
      success: true,
      message: `${target.invoiceNo || target.declarationNo} gümrük tölegi ($${target.totalUsd.toLocaleString("en-US").replace(/,/g, " ")}) tassyklandy, Başlyga Bahalandyrma we Buhgalteriýa geçirildi`,
    });
  }

  // GET /api/v1/logistics/valuations/:batchId
  const valGetMatch = path.match(/^\/logistics\/valuations\/([^/]+)$/);
  if (method === "GET" && valGetMatch) {
    const batchId = decodeURIComponent(valGetMatch[1]);
    return buildOkResponse(config, buildValuationPayload(batchId));
  }

  // POST /api/v1/logistics/valuations/:batchId/submit-to-boss
  const valSubmitMatch = path.match(
    /^\/logistics\/valuations\/([^/]+)\/submit-to-boss$/
  );
  if (method === "POST" && valSubmitMatch) {
    const batchId = decodeURIComponent(valSubmitMatch[1]).replace(/^#/, "");
    const record =
      mockValuationByBatch[batchId] ?? mockValuationByBatch["INV-TR-208"];
    const body = parseBody<{ note?: string }>(config.data);
    record.batch.submittedToBoss = true;
    record.batch.statusLabel = "Başlyga ugradyldy ✓";
    if (body.note?.trim()) {
      record.batch.bossNoteDefault = body.note.trim();
    }
    return buildOkResponse(config, {
      success: true,
      message: `${record.batch.invoiceNo} öz bahasy ($${Math.round(
        record.batch.landedTotalUsd
      )
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, " ")}) Başlyk Döwran S. paneline ugradyldy`,
    });
  }

  // POST /api/v1/logistics/valuations/:batchId/remind-boss
  const valRemindMatch = path.match(
    /^\/logistics\/valuations\/([^/]+)\/remind-boss$/
  );
  if (method === "POST" && valRemindMatch) {
    const batchId = decodeURIComponent(valRemindMatch[1]).replace(/^#/, "");
    const record =
      mockValuationByBatch[batchId] ?? mockValuationByBatch["INV-TR-208"];
    return buildOkResponse(config, {
      success: true,
      message: `Başlyk Döwran S. üçin ${record.batch.invoiceNo} bahalandyrma ýatlatmasy (Çat / WhatsApp) iberildi`,
    });
  }

  // GET /api/v1/logistics/reconciliation/:batchId
  const recGetMatch = path.match(/^\/logistics\/reconciliation\/([^/]+)$/);
  if (method === "GET" && recGetMatch) {
    const batchId = decodeURIComponent(recGetMatch[1]);
    return buildOkResponse(config, buildReconciliationPayload(batchId));
  }

  // PATCH /api/v1/logistics/reconciliation/:batchId/items/:sku
  const recItemMatch = path.match(
    /^\/logistics\/reconciliation\/([^/]+)\/items\/([^/]+)$/
  );
  if (method === "PATCH" && recItemMatch) {
    const batchId = decodeURIComponent(recItemMatch[1]).replace(/^#/, "");
    const sku = decodeURIComponent(recItemMatch[2]);
    const record =
      mockReconciliationByBatch[batchId] ??
      mockReconciliationByBatch["INV-CN-114"];
    const item = record.items.find((i) => i.sku === sku);
    if (!item) {
      return buildOkResponse(
        config,
        { success: false, message: "Haryt tapylmady" },
        404
      );
    }
    const body = parseBody<UpdateReconciliationItemPayload>(config.data);
    item.resolution = body.resolution || item.resolution;
    item.actConfirmed = body.actConfirmed ?? true;
    return buildOkResponse(config, {
      success: true,
      message: `${item.shortTitle} (${item.sku}) boýunça tapawut akty tassyklandy: ${item.resolution}`,
    });
  }

  // POST /api/v1/logistics/reconciliation/:batchId/discrepancy-act
  const recActMatch = path.match(
    /^\/logistics\/reconciliation\/([^/]+)\/discrepancy-act$/
  );
  if (method === "POST" && recActMatch) {
    const batchId = decodeURIComponent(recActMatch[1]).replace(/^#/, "");
    const record =
      mockReconciliationByBatch[batchId] ??
      mockReconciliationByBatch["INV-CN-114"];
    record.discrepancyActGenerated = true;
    const actFileName = `Tapawut_Akty_${record.batch.id}.pdf`;
    return buildOkResponse(config, {
      success: true,
      actFileName,
      message: `${record.batch.invoiceNo} üçin zawoda arza (${actFileName}) döredildi`,
    });
  }

  // POST /api/v1/logistics/reconciliation/:batchId/finalize
  const recFinalizeMatch = path.match(
    /^\/logistics\/reconciliation\/([^/]+)\/finalize$/
  );
  if (method === "POST" && recFinalizeMatch) {
    const batchId = decodeURIComponent(recFinalizeMatch[1]).replace(/^#/, "");
    const record =
      mockReconciliationByBatch[batchId] ??
      mockReconciliationByBatch["INV-CN-114"];
    const body = parseBody<{ useActualQtyBase?: boolean }>(config.data);
    record.useActualQtyBase = body.useActualQtyBase ?? true;
    record.finalized = true;
    record.batch.statusLabel = "Bahalandyrma ugradyldy ✓";

    const dashBatch = mockLogisticsBatches.find((b) => b.id === record.batch.id);
    if (dashBatch) {
      dashBatch.status = "Bahalandyrma";
      dashBatch.inValuation = true;
      dashBatch.pendingReconciliation = false;
      dashBatch.valuationState = "awaiting_boss";
      dashBatch.valuationStatusLabel = "Başlyk (Döwran S.) tassyklamasy";
    }

    return buildOkResponse(config, {
      success: true,
      message: `${record.batch.invoiceNo} (${record.batch.actualLoadedQtyTotal} toplum esasynda) swerkasy tassyklandy we Başlyga bahalandyrmaga ugradyldy`,
    });
  }

  // POST /api/v1/logistics/batches/:id/submit-valuation
  const submitValMatch = path.match(/^\/logistics\/batches\/([^/]+)\/submit-valuation$/);
  if (method === "POST" && submitValMatch) {
    const batchId = decodeURIComponent(submitValMatch[1]);
    const target = mockLogisticsBatches.find((b) => b.id === batchId);
    if (!target) {
      return buildOkResponse(
        config,
        { success: false, message: "Partiýa tapylmady" },
        404
      );
    }

    target.status = "Bahalandyrma";
    target.inValuation = true;
    target.valuationState = "submitted_to_boss";
    target.valuationStatusLabel = "Başlyga (Döwran S.) ugradyldy ✓";

    const response: LogisticsActionResponse = {
      success: true,
      message: `${target.invoiceNo} öz bahasy ($${target.landedTotalUsd.toLocaleString("en-US").replace(/,/g, " ")}) Başlyk Döwran S. bahalandyrmasyna ugradyldy`,
      batch: { ...target },
    };
    return buildOkResponse(config, response, 200);
  }

  // POST /api/v1/logistics/batches/:id/notify-warehouse
  const notifyWhMatch = path.match(/^\/logistics\/batches\/([^/]+)\/notify-warehouse$/);
  if (method === "POST" && notifyWhMatch) {
    const batchId = decodeURIComponent(notifyWhMatch[1]);
    const target = mockLogisticsBatches.find((b) => b.id === batchId);
    if (!target) {
      return buildOkResponse(
        config,
        { success: false, message: "Partiýa tapylmady" },
        404
      );
    }

    target.warehouseNotified = true;
    const response: LogisticsActionResponse = {
      success: true,
      message: `Skladçy Myrat B. üçin ${target.invoiceNo} (${target.containerNo}) kabul ediş habary iberildi`,
      batch: { ...target },
    };
    return buildOkResponse(config, response, 200);
  }

  // POST /api/v1/logistics/batches (Add new import shipment)
  if (method === "POST" && path === "/logistics/batches") {
    const body = parseBody<CreateImportBatchPayload>(config.data);
    const cleanNo = (body.invoiceNo || `INV-TR-${212 + mockLogisticsBatches.length}`)
      .replace(/^#/, "")
      .trim();
    const invoiceTotal = Math.max(0, Number(body.invoiceTotalUsd) || 18500);
    const customsTotal = Math.max(0, Number(body.customsLogisticsUsd) || 2650);
    const created: LogisticsBatchItem = {
      id: cleanNo,
      shipmentCode: `#IMP-2026-${String(mockLogisticsBatches.length + 12).padStart(2, "0")}`,
      invoiceNo: `#${cleanNo}`,
      containerNo: (body.containerNo || "TIR 34-TR-905").trim(),
      country: (body.country || "Türkiýe").trim(),
      factoryName: (body.factoryName || "Istikbal Mebel").trim(),
      transportMode: body.transportMode || "TIR",
      invoiceQty: Math.max(1, Number(body.invoiceQty) || 32),
      actualLoadedQty: null,
      reconciliationKind: "pending",
      reconciliationLabel: "Ýolda",
      shortageDiffQty: 0,
      shortageDiffUsd: 0,
      status: "Ýolda",
      invoiceTotalUsd: invoiceTotal,
      customsLogisticsUsd: customsTotal,
      landedTotalUsd: invoiceTotal + customsTotal,
      valuationStatusLabel: "Täze sargyt — Ýolda",
      valuationState: "in_transit",
      inTransit: true,
      pendingReconciliation: false,
      inValuation: false,
      warehouseNotified: false,
      shortageActGenerated: false,
    };
    mockLogisticsBatches = [created, ...mockLogisticsBatches];

    const response: LogisticsActionResponse = {
      success: true,
      message: `${created.invoiceNo} (${created.shipmentCode}) import ýüki üstünlikli goşuldy`,
      batch: { ...created },
    };
    return buildOkResponse(config, response, 201);
  }

  // POST /api/v1/logistics/invoices/upload (Attach Invoice PDF & Packing List Excel)
  if (method === "POST" && path === "/logistics/invoices/upload") {
    const body = parseBody<UploadInvoiceExcelPayload>(config.data);
    const target =
      mockLogisticsBatches.find((b) => b.id === body.batchId) ??
      mockLogisticsBatches[0];

    if (typeof body.actualLoadedQty === "number" && !Number.isNaN(body.actualLoadedQty)) {
      target.actualLoadedQty = body.actualLoadedQty;
      const diff = body.actualLoadedQty - target.invoiceQty;
      target.shortageDiffQty = diff;
      if (diff === 0) {
        target.reconciliationKind = "match";
        target.reconciliationLabel = "Deň (0)";
        target.shortageDiffUsd = 0;
        target.pendingReconciliation = false;
        target.status = "Bahalandyrma";
        target.inValuation = true;
        target.valuationState = "awaiting_boss";
        target.valuationStatusLabel = "Başlyk (Döwran S.) tassyklamasy";
      } else {
        target.reconciliationKind = "shortage";
        target.reconciliationLabel = `${diff} kem`;
        const unitCost = Math.round(target.invoiceTotalUsd / Math.max(1, target.invoiceQty));
        target.shortageDiffUsd = diff * unitCost;
        target.pendingReconciliation = true;
        target.status = "Tapawut bar";
        target.valuationState = "blocked_shortage";
        target.valuationStatusLabel = "Tapawut akty (PDF) garaşýar";
      }
    }

    // Sync into invoice documents & parsed reconciliation line items
    const invDoc = mockLogisticsInvoiceDocs.find((d) => d.id === target.id);
    if (invDoc) {
      invDoc.invoicePdfName = body.invoiceFileName || invDoc.invoicePdfName;
      invDoc.packingListFileName =
        body.packingListFileName || `PackingList_${target.id}.xlsx`;
      invDoc.packingListFileSize = "356 KB";
      if (typeof body.actualLoadedQty === "number" && !Number.isNaN(body.actualLoadedQty)) {
        invDoc.packingListQty = body.actualLoadedQty;
        const diff = body.actualLoadedQty - invDoc.invoiceQty;
        if (diff === 0) {
          invDoc.packingListState = "match";
          invDoc.statusKey = "ready";
          invDoc.statusLabel = "✓ Taýýar";
        } else {
          invDoc.packingListState = "mismatch";
          invDoc.statusKey = "mismatch";
          invDoc.statusLabel = `Tapawut (${diff})`;
        }
        // Automatically update parsed line items into reconciliation store
        if (body.parsedLineItems && body.parsedLineItems.length > 0) {
          invDoc.parsedLineItems = body.parsedLineItems;
        } else if (invDoc.parsedLineItems.length > 0) {
          const remaining = body.actualLoadedQty;
          let allocated = 0;
          invDoc.parsedLineItems = invDoc.parsedLineItems.map((line, i, arr) => {
            if (i === arr.length - 1) {
              return { ...line, packingListQty: Math.max(0, remaining - allocated) };
            }
            const qty = Math.min(line.invoiceQty, Math.max(0, remaining - allocated));
            allocated += qty;
            return { ...line, packingListQty: qty };
          });
        }
      }
    }

    const response: LogisticsActionResponse = {
      success: true,
      message: `${target.invoiceNo} üçin Invoice we Packing List üstünlikli ýüklendi we swerka sanawy okaldy`,
      batch: { ...target },
    };
    return buildOkResponse(config, response, 200);
  }

  return null;
}

// Boss approval of import prices
export function resolveBossValuationMock(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  if (method === "GET" && path === "/boss/valuations") {
    const batches = Object.values(mockValuationByBatch).filter(
      (r) => r.batch.submittedToBoss
    );
    return buildOkResponse(config, {
      pendingCount: batches.filter((r) =>
        r.items.some((i) => i.statusKey !== "approved")
      ).length,
      // Copies: the screen must not share objects with this store.
      batches: JSON.parse(JSON.stringify(batches)),
    });
  }
  const match = path.match(/^\/boss\/valuations\/([^/]+)\/approve$/);
  if (method !== "POST" || !match) return null;
  const record = mockValuationByBatch[decodeURIComponent(match[1])];
  const body = parseBody<{ items?: { sku: string; bossPriceTmt: number }[] }>(
    config.data
  );
  for (const item of record?.items ?? []) {
    const price = body.items?.find((i) => i.sku === item.sku)?.bossPriceTmt;
    if (!price) continue;
    item.bossPriceTmt = price;
    item.statusKey = "approved";
    item.statusLabel = "✓ Tassyklanan";
  }
  if (record) record.batch.statusLabel = "Tassyklanan";
  return buildOkResponse(config, {
    success: true,
    message: `${record?.batch.invoiceNo ?? ""} satuw bahalary tassyklandy`,
  });
}
