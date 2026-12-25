import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CreateImportBatchPayload,
  LogisticsActionResponse,
  LogisticsBatchItem,
  LogisticsDashboardResponse,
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

    const response: LogisticsActionResponse = {
      success: true,
      message: `${target.invoiceNo} üçin Invoice we Packing List üstünlikli ýüklendi`,
      batch: { ...target },
    };
    return buildOkResponse(config, response, 200);
  }

  return null;
}
