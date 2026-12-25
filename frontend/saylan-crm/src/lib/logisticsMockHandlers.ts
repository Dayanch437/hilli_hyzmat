import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CreateImportBatchPayload,
  LogisticsActionResponse,
  LogisticsBatchItem,
  LogisticsDashboardResponse,
  LogisticsInvoiceDocItem,
  LogisticsInvoicesResponse,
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
