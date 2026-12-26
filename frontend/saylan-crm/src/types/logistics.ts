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
  invoiceFile: File;
  packingListFile: File;
  actualLoadedQty?: number;
  parsedLineItems?: LogisticsParsedPackingItem[];
}

export type LogisticsInvoiceStatusKey =
  | "ready"
  | "mismatch"
  | "pending_upload"
  | "approved";

export interface LogisticsParsedPackingItem {
  sku: string;
  productName: string;
  invoiceQty: number;
  packingListQty: number;
  unitPriceUsd: number;
}

export interface LogisticsInvoiceDocItem {
  id: string;
  invoiceNo: string;
  date: string;
  supplierName: string;
  country: string;
  containerNo: string;
  invoiceQty: number;
  packingListQty: number | null;
  packingListState: "match" | "mismatch" | "pending";
  totalUsd: number;
  weightKg: number;
  volumeM3: number;
  statusKey: LogisticsInvoiceStatusKey;
  statusLabel: string;
  invoicePdfName: string;
  invoicePdfSize: string;
  packingListFileName: string | null;
  packingListFileSize: string | null;
  parsedLineItems: LogisticsParsedPackingItem[];
}

export interface LogisticsInvoicesKpi {
  activeInvoicesCount: number;
  activeInvoicesSub: string;
  packingListUploaded: number;
  packingListTotal: number;
  packingListSub: string;
  totalInvoiceValueUsd: number;
  totalInvoiceValueSub: string;
  matchedCount: number;
  matchedSub: string;
}

export interface LogisticsInvoicesResponse {
  kpi: LogisticsInvoicesKpi;
  suppliers: string[];
  counts: {
    all: number;
    readyForReconciliation: number;
    mismatch: number;
    approved: number;
  };
  items: LogisticsInvoiceDocItem[];
}

export type LogisticsOrderStatusKey =
  | "in_production"
  | "in_transit"
  | "customs"
  | "warehouse";

export type LogisticsOrderStage = 1 | 2 | 3 | 4;

export interface LogisticsOrderItem {
  id: string;
  orderCode: string;
  supplierName: string;
  supplierCityCountry: string;
  country: string;
  transportLabel: string;
  qty: number;
  totalUsd: number;
  paidPercent: number;
  customsUsd: number;
  customsPoint: string;
  etaShort: string;
  etaFull: string;
  containerDriver: string;
  invoiceNo: string;
  statusKey: LogisticsOrderStatusKey;
  statusLabel: string;
  stage: LogisticsOrderStage;
  supplierPhone: string;
  supplierContactName: string;
}

export interface LogisticsOrdersKpi {
  activeOrdersCount: number;
  activeOrdersSub: string;
  inProductionCount: number;
  inProductionSub: string;
  inTransitContainers: number;
  inTransitSub: string;
  totalOrdersValueUsd: number;
  totalOrdersValueSub: string;
}

export interface LogisticsOrdersResponse {
  kpi: LogisticsOrdersKpi;
  countries: string[];
  counts: {
    all: number;
    inProduction: number;
    inTransit: number;
    customs: number;
  };
  items: LogisticsOrderItem[];
}

export interface CreateLogisticsOrderPayload {
  supplierName: string;
  country: string;
  qty: number;
  transportType: string;
  totalUsd?: number;
  etaShort?: string;
}

export interface LogisticsOrderActionResponse {
  success: boolean;
  message: string;
  order: LogisticsOrderItem;
}

export interface LogisticsReconciliationLineItem {
  sku: string;
  name: string;
  shortTitle: string;
  categoryIcon: "sofa" | "bed" | "table" | "wardrobe" | "cabinet";
  invoiceQty: number;
  actualLoadedQty: number;
  diffQty: number;
  unitPriceUsd: number;
  totalUsd: number;
  diffUsd: number;
  actualNote: string;
  auditNote: string;
  resolution: string;
  actConfirmed: boolean;
}

export interface LogisticsReconciliationBatchSummary {
  id: string;
  label: string;
  invoiceNo: string;
  country: string;
  supplierName: string;
  containerNo: string;
  invoiceQtyTotal: number;
  actualLoadedQtyTotal: number;
  diffQtyTotal: number;
  diffUsdTotal: number;
  invoiceTotalUsd: number;
  statusLabel: string;
}

export interface LogisticsReconciliationResponse {
  batch: LogisticsReconciliationBatchSummary;
  availableBatches: LogisticsReconciliationBatchSummary[];
  items: LogisticsReconciliationLineItem[];
  useActualQtyBase: boolean;
  discrepancyActGenerated: boolean;
  finalized: boolean;
}

export interface UpdateReconciliationItemPayload {
  resolution: string;
  actualLoadedQty?: number;
  actConfirmed?: boolean;
}

export interface LogisticsValuationItem {
  sku: string;
  name: string;
  categoryIcon: "sofa" | "bed" | "table" | "wardrobe" | "cabinet";
  qty: number;
  invoiceUnitUsd: number;
  customsUnitUsd: number;
  landedUnitTmt: number;
  bossPriceTmt: number | null;
  statusKey: "pending_boss" | "approved";
  statusLabel: string;
  syncedToLogoTiger: boolean;
}

export interface LogisticsValuationBatchSummary {
  id: string;
  dropdownLabel: string;
  invoiceNo: string;
  supplierName: string;
  reconciliationSummary: string;
  invoiceTotalUsd: number;
  customsTotalUsd: number;
  customsPercentLabel: string;
  landedTotalUsd: number;
  landedTotalTmt: number;
  avgUnitLandedUsd: number;
  avgUnitLandedTmt: number;
  exchangeRateTmt: number;
  responsibleName: string;
  statusLabel: string;
  submittedToBoss: boolean;
  bossNoteDefault: string;
}

export interface LogisticsValuationKpi {
  pendingBatchesCount: number;
  pendingBatchesSub: string;
  selectedLandedUsd: number;
  selectedLandedSub: string;
  bossApprovedCount: number;
  bossApprovedSub: string;
  avgUnitUsd: number;
  avgUnitSub: string;
}

export interface LogisticsValuationResponse {
  kpi: LogisticsValuationKpi;
  batch: LogisticsValuationBatchSummary;
  availableBatches: { id: string; dropdownLabel: string }[];
  items: LogisticsValuationItem[];
}

export type LogisticsCustomsExpenseCategory =
  | "Gümrük paç / salgyt"
  | "Ulag (TIR reýs)"
  | "Broker & Terminal"
  | "Gümrük ammar & barlag";

export interface LogisticsCustomsBreakdownItem {
  label: string;
  amountUsd: number;
}

export interface LogisticsCustomsRecord {
  id: string;
  declarationNo: string;
  invoiceNo: string;
  batchId: string;
  supplierShort: string;
  supplierFull: string;
  transportLabel: string;
  driverLabel: string;
  customsDutyUsd: number | null;
  transportUsd: number;
  extraFeesUsd: number;
  totalUsd: number;
  totalTmt: number;
  paidUsd: number;
  pendingUsd: number;
  statusKey: "in_customs" | "inspecting" | "cleared" | "received" | "paid";
  statusLabel: string;
  isExpenseEntry: boolean;
  breakdown: LogisticsCustomsBreakdownItem[];
}

export interface LogisticsCustomsKpi {
  inCustomsCount: number;
  inCustomsSub: string;
  totalExpensesUsd: number;
  totalExpensesSub: string;
  paidDutyUsd: number;
  paidDutySub: string;
  transportLogisticsUsd: number;
  transportLogisticsSub: string;
}

export interface LogisticsCustomsResponse {
  kpi: LogisticsCustomsKpi;
  counts: {
    all: number;
    inCustoms: number;
    paid: number;
    expenses: number;
  };
  batchOptions: { id: string; label: string }[];
  items: LogisticsCustomsRecord[];
}

export interface AddCustomsExpensePayload {
  recordId: string;
  category: LogisticsCustomsExpenseCategory;
  amountUsd: number;
}

export interface LogisticsSettingsData {
  currencyOption: string;
  exchangeRateTmt: number;
  costAllocationRule: string;
  discrepancyAlertRule: string;
  templateFormat: string;
  valuationApprover: string;
  autoShortagePdf: boolean;
  autoNotifyBossOnMatch: boolean;
  autoPushToWarehouseAndTiger: boolean;
  twoFactorWhatsApp: boolean;
  lastLoginText: string;
  logoTigerHost: string;
  mainWarehouseLabel: string;
  autoUpdateCustomsTir: boolean;
  notifyBossValuationChat: boolean;
}

export interface LogisticsSettingsResponse {
  settings: LogisticsSettingsData;
}

export interface LogisticsProfileDocument {
  id: string;
  label: string;
  fileName: string;
  statusSuffix: string;
}

export interface LogisticsProfileSession {
  id: string;
  deviceLabel: string;
  isCurrent: boolean;
}

export interface LogisticsProfileData {
  fullName: string;
  email: string;
  phone: string;
  roleTitleReadOnly: string;
  startDateText: string;
  workSchedule: string;
  avatarRemoved?: boolean;
  kpi: {
    roleTitle: string;
    roleSub: string;
    monthlyShipments: string;
    monthlyShipmentsSub: string;
    reconciliationAccuracy: string;
    reconciliationAccuracySub: string;
    workStatus: string;
    workStatusSub: string;
  };
  documents: LogisticsProfileDocument[];
  permissionsGranted: string[];
  permissionsRestricted: string[];
  sessions: LogisticsProfileSession[];
}

export interface LogisticsProfileResponse {
  profile: LogisticsProfileData;
}







