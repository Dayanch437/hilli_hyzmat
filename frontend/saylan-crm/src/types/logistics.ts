export type LogisticsBatchStatus =
  | "Bahalandyrma"
  | "Tapawut bar"
  | "Gümrükde"
  | "Bahalandyryldy ✓"
  | "Ýolda";

export type LogisticsReconciliationKind = "match" | "shortage" | "pending";

export type LogisticsValuationState =
  | "awaiting_boss"
  | "submitted_to_boss"
  | "approved"
  | "blocked_shortage"
  | "in_transit";

export interface LogisticsBatchItem {
  id: string;
  shipmentCode: string;
  invoiceNo: string;
  containerNo: string;
  country: string;
  factoryName: string;
  transportMode: "TIR" | "Deňiz";
  invoiceQty: number;
  actualLoadedQty: number | null;
  reconciliationKind: LogisticsReconciliationKind;
  reconciliationLabel: string;
  shortageDiffQty: number;
  shortageDiffUsd: number;
  status: LogisticsBatchStatus;
  invoiceTotalUsd: number;
  customsLogisticsUsd: number;
  landedTotalUsd: number;
  valuationStatusLabel: string;
  valuationState: LogisticsValuationState;
  inTransit: boolean;
  pendingReconciliation: boolean;
  inValuation: boolean;
  warehouseNotified?: boolean;
  shortageActGenerated?: boolean;
}

export interface LogisticsDashboardKpi {
  inTransitContainers: number;
  inTransitSub: string;
  pendingReconciliationCount: number;
  pendingReconciliationSub: string;
  bossValuationCount: number;
  bossValuationSub: string;
  receivedThisMonthCount: number;
  receivedThisMonthSub: string;
  pendingInvoicesBadgeCount: number;
}

export interface LogisticsDashboardResponse {
  kpi: LogisticsDashboardKpi;
  batches: LogisticsBatchItem[];
}

export interface LogisticsActionResponse {
  success: boolean;
  message: string;
  batch: LogisticsBatchItem;
}

export interface CreateImportBatchPayload {
  invoiceNo: string;
  containerNo: string;
  country: string;
  factoryName: string;
  transportMode: "TIR" | "Deňiz";
  invoiceQty: number;
  invoiceTotalUsd: number;
  customsLogisticsUsd: number;
}

export interface UploadInvoiceExcelPayload {
  batchId: string;
  invoiceFileName: string;
  packingListFileName: string;
  actualLoadedQty?: number;
}
