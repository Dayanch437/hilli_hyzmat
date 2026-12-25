export type ProcurementOrderStatus =
  | "Başlyk tassyk."
  | "Ýolda (Şu gün)"
  | "✓ Sklada geldi"
  | "Baha barlagda";

export type ProcurementStatusTone = "yellow" | "blue" | "green";

export type ProcurementDashboardTab = "all" | "requests" | "quotes" | "payments";

export interface ProcurementQuoteItem {
  id: string;
  supplierName: string;
  unitPriceTmt: number;
  totalPriceTmt: number;
  deliveryDays: string;
  rating: number;
  isRecommended?: boolean;
  note?: string;
}

export interface ProcurementOrderItem {
  id: string;
  poCode: string;
  requestCode: string;
  materialName: string;
  supplierName: string;
  quantityText: string;
  totalPriceTmt: number;
  status: ProcurementOrderStatus;
  statusTone: ProcurementStatusTone;
  requestedBy: string;
  selectedSupplierNote: string;
  priceComparisonText: string;
  paymentMethodLabel: string;
  approvalStatusLabel: string;
  approvalSubmitted?: boolean;
  tabCategories: ProcurementDashboardTab[];
  quotes: ProcurementQuoteItem[];
}

export interface UrgentWarehouseRequest {
  id: string;
  requestCode: string;
  productName: string;
  remainingText: string;
  badgeText: string;
  rfqSent?: boolean;
}

export interface ProcurementDashboardKpi {
  requestsCount: number;
  requestsSub: string;
  activeOrdersCount: number;
  activeOrdersSub: string;
  monthlySpendTmt: number;
  monthlyBudgetTmt: number;
  budgetPct: number;
  activeSuppliersCount: number;
  activeSuppliersSub: string;
}

export interface ProcurementDashboardResponse {
  kpi: ProcurementDashboardKpi;
  tabCounts: Record<ProcurementDashboardTab, number>;
  orders: ProcurementOrderItem[];
  urgentRequests: UrgentWarehouseRequest[];
}

export interface SubmitProcurementApprovalResponse {
  success: boolean;
  message: string;
  orderId: string;
  status: ProcurementOrderStatus;
  approvalStatusLabel: string;
}

export interface BroadcastRfqPayload {
  requestIds?: string[];
  supplierCategory?: string;
  note?: string;
}

export interface BroadcastRfqResponse {
  success: boolean;
  message: string;
  sentCount: number;
}

export interface CreateProcurementOrderPayload {
  requestCode: string;
  materialName: string;
  supplierName: string;
  quantityText: string;
  totalPriceTmt: number;
  paymentMethodLabel: string;
}

export interface CreateProcurementOrderResponse {
  success: boolean;
  message: string;
  order: ProcurementOrderItem;
}

export interface ProcurementSettingsData {
  maxOrderLimitTmt: number;
  minQuotesRequired: number;
  priceCheckIntervalDays: number;
  mergeRequestsWindow: "12h" | "24h" | "48h" | "manual";
  urgentAlertRule: "below_limit" | "zero_only" | "daily_digest";
  notifyWhatsappOnRequest: boolean;
  autoGeneratePoPdf: boolean;
  autoRouteInvoiceToFinanceBoss: boolean;
  twoFactorWhatsapp: boolean;
  lastLoginText: string;
  erpSystemLabel: string;
  mainWarehouseLabel: string;
  autoSyncStockHourly: boolean;
  notifyOnSupplierQuote: boolean;
}

export interface ProcurementSettingsResponse {
  settings: ProcurementSettingsData;
  updatedAt: string;
}

export interface UpdateProcurementSettingsResponse {
  success: boolean;
  message: string;
  settings: ProcurementSettingsData;
  updatedAt: string;
}

export interface TestProcurementIntegrationsResponse {
  success: boolean;
  message: string;
  erpStatus: string;
  warehouseStatus: string;
  latencyMs: number;
  checkedAt: string;
}

