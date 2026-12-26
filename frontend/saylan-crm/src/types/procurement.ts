import type { ApprovalStage } from "@/types/boss";

export type ProcurementOrderStatus =
  | "Tassyklandy"
  | "Başlyk tassyk."
  | "Ýolda (Şu gün)"
  | "✓ Sklada geldi"
  | "Baha barlagda"
  | "✓ Kabul edildi";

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
  savingsPctText?: string;
  diffFromBestTmt?: number;
  note?: string;
}

export interface ProcurementOrderItem {
  id: string;
  poCode: string;
  orderDate: string;
  requestCode: string;
  shortRequestCode: string;
  materialName: string;
  detailItemSummary: string;
  supplierName: string;
  supplierPhone: string;
  quantityText: string;
  totalPriceTmt: number;
  expectedDeliveryText: string;
  pipelineStep: 1 | 2 | 3 | 4;
  status: ProcurementOrderStatus;
  statusTone: ProcurementStatusTone;
  requestedBy: string;
  selectedSupplierNote: string;
  priceComparisonText: string;
  paymentMethodLabel: string;
  approvalStatusLabel: string;
  approvalSubmitted?: boolean;
  /** Where the order is on its way Boss -> Commercial director. Unset before it is submitted. */
  approvalStage?: ApprovalStage;
  /** Reason of the last reject or return. */
  approvalNote?: string;
  approvalChangedLabel?: string;
  /** The server sends the order to the supplier by itself once the director accepts it. */
  whatsappStatus?: "queued" | "sent" | "failed";
  /** Time of sending, or the reason why it failed. */
  whatsappStatusLabel?: string;
  tabCategories: ProcurementDashboardTab[];
  orderListTab: "approval" | "in_transit" | "arrived";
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

export type ProcurementOrdersListTab = "all" | "approval" | "in_transit" | "arrived";

export interface ProcurementOrdersKpi {
  totalOrdersCount: number;
  totalOrdersSub: string;
  pendingApprovalCount: number;
  pendingApprovalSub: string;
  inTransitCount: number;
  inTransitSub: string;
  savingsTmt: number;
  savingsSub: string;
}

export interface ProcurementOrdersListResponse {
  kpi: ProcurementOrdersKpi;
  tabCounts: Record<ProcurementOrdersListTab, number>;
  suppliers: string[];
  minQuotesRequired: number;
  maxOrderLimitTmt: number;
  orders: ProcurementOrderItem[];
}

export interface UpdateOrderQuotesPayload {
  recommendedQuoteId: string;
}

export interface UpdateOrderQuotesResponse {
  success: boolean;
  message: string;
  order: ProcurementOrderItem;
}

export interface SendOrderWhatsappResponse {
  success: boolean;
  message: string;
  orderId: string;
  sentAt: string;
}

export interface ProcurementProfileDocument {
  id: string;
  title: string;
  fileName: string;
  statusLabel: string;
}

export interface ProcurementSessionItem {
  id: string;
  deviceLabel: string;
  timeLabel: string;
  isCurrent: boolean;
}

export interface ProcurementProfileData {
  fullName: string;
  email: string;
  phone: string;
  roleTitleReadOnly: string;
  startDateReadOnly: string;
  workSchedule: string;
  positionShort: string;
  departmentLabel: string;
  monthlyOrdersSummary: string;
  monthlySpendSummary: string;
  savingsHeadline: string;
  savingsSub: string;
  statusHeadline: string;
  lastLoginSub: string;
  avatarRemoved: boolean;
  documents: ProcurementProfileDocument[];
  rbacAllowed: string[];
  rbacRestricted: string;
  rbacApprovedByNote: string;
  sessions: ProcurementSessionItem[];
}

export interface ProcurementProfileResponse {
  profile: ProcurementProfileData;
}

export interface UpdateProcurementProfileResponse {
  success: boolean;
  message: string;
  profile: ProcurementProfileData;
}

export interface RevokeOtherSessionsResponse {
  success: boolean;
  message: string;
}

export type ProcurementRequestUrgency = "Gyssagly" | "Orta" | "Adaty";
export type ProcurementRequestsTab = "all" | "urgent" | "new" | "converted";

export interface WarehouseRequisitionItem {
  id: string;
  requestCode: string;
  createdAtLabel: string;
  productName: string;
  skuCategoryText: string;
  skuCode: string;
  stockLimitText: string;
  stockCritical: boolean;
  requestedQtyText: string;
  urgency: ProcurementRequestUrgency;
  statusLabel: string;
  statusTone: "yellow" | "blue" | "green";
  isConverted: boolean;
  convertedPoCode?: string;
  requestedBy: string;
  currentStockDetail: string;
  estimatedCostTmt: number;
  estimatedCostText: string;
  warehouseNote: string;
}

export interface ProcurementRequestsKpi {
  newRequestsCount: number;
  newRequestsSub: string;
  urgentItemsCount: number;
  urgentItemsSub: string;
  convertedCount: number;
  convertedSub: string;
  plannedBudgetTmt: number;
  plannedBudgetSub: string;
}

export interface ProcurementRequestsResponse {
  kpi: ProcurementRequestsKpi;
  tabCounts: Record<ProcurementRequestsTab, number>;
  urgentUnconvertedCount: number;
  quickSuppliers: string[];
  requests: WarehouseRequisitionItem[];
}

export interface CreateWarehouseRequestPayload {
  productName: string;
  skuCode: string;
  category: string;
  requestedQtyText: string;
  urgency: ProcurementRequestUrgency;
  estimatedCostTmt: number;
  warehouseNote: string;
}

export interface CreateWarehouseRequestResponse {
  success: boolean;
  message: string;
  request: WarehouseRequisitionItem;
}

export interface ConvertRequestToPoResponse {
  success: boolean;
  message: string;
  poCode: string;
  orderId: string;
}

export interface MergeUrgentRequestsPayload {
  supplierName: string;
}

export interface MergeUrgentRequestsResponse {
  success: boolean;
  message: string;
  poCode: string;
  mergedCount: number;
}

export type SupplierCategoryTab = "all" | "mdf" | "hardware" | "fabric_pack";

export interface ProcurementSupplierItem {
  id: string;
  name: string;
  categorySub: string;
  categoryTab: Exclude<SupplierCategoryTab, "all">;
  categoryFull: string;
  primarySku: string;
  primaryProductName: string;
  primaryPriceText: string;
  unitPriceTmt: number;
  unitLabel: string;
  deliverySla: string;
  rating: number;
  ratingBadgeLabel: string;
  paymentTerms: string;
  statusLabel: "Aktiw" | "Baha ýokary";
  statusTone: "green" | "yellow";
  contactPerson: string;
  contactPhone: string;
  yearlyOrdersSummary: string;
  onTimeDeliveryText: string;
  contractNote: string;
}

export interface ProcurementSuppliersKpi {
  activeSuppliersCount: number;
  activeSuppliersSub: string;
  activeCatalogsCount: number;
  activeCatalogsSub: string;
  topSupplierName: string;
  topSupplierSub: string;
  avgSavingsHeadline: string;
  avgSavingsSub: string;
}

export interface ProcurementSuppliersResponse {
  kpi: ProcurementSuppliersKpi;
  tabCounts: Record<SupplierCategoryTab, number>;
  categories: string[];
  suppliers: ProcurementSupplierItem[];
}

export interface CreateSupplierPayload {
  name: string;
  categoryTab: Exclude<SupplierCategoryTab, "all">;
  city: string;
  contactPerson: string;
  contactPhone: string;
  primaryProductName: string;
  unitPriceTmt: number;
  unitLabel: string;
  deliverySla: string;
  paymentTerms: string;
}

export interface CreateSupplierResponse {
  success: boolean;
  message: string;
  supplier: ProcurementSupplierItem;
}

export interface SupplierPriceCompareRow {
  supplierName: string;
  priceText: string;
  diffText?: string;
  isCheapest: boolean;
}

export interface SupplierPriceCompareResponse {
  sku: string;
  productLabel: string;
  rows: SupplierPriceCompareRow[];
}

export interface SendRfqPayload {
  sku: string;
  productLabel: string;
  supplierName?: string;
}

export interface SendRfqResponse {
  success: boolean;
  message: string;
  sentAt: string;
}

export type ProcurementPaymentsTab = "all" | "approval" | "paid" | "pending";
export type PaymentMethodType = "Pul geçirim" | "Nagt / Kassa" | "50% Awans";

export interface ProcurementPaymentItem {
  id: string;
  invoiceCode: string;
  poShortLabel: string;
  poFullCode: string;
  requestCode: string;
  supplierName: string;
  supplierBankVerified: boolean;
  paymentMethod: PaymentMethodType;
  paymentMethodDetail: string;
  amountTmt: number;
  amountSubLabel: string;
  dueDate: string;
  statusLabel: "Başlyk tassyk." | "✓ Tölendi" | "Buhgalterde";
  statusTone: "yellow" | "green";
  paymentTab: Exclude<ProcurementPaymentsTab, "all">;
  approvalStage: "boss" | "accountant" | "paid";
  attachmentFileName: string;
  attachmentSizeText: string;
  reminderSentAt?: string;
}

export interface ProcurementPaymentsKpi {
  totalPaidTmt: number;
  totalPaidSub: string;
  pendingApprovalTmt: number;
  pendingApprovalSub: string;
  advancePaymentTmt: number;
  advancePaymentSub: string;
  dueSoonCount: number;
  dueSoonSub: string;
}

export interface QuickUploadPoOption {
  poCode: string;
  supplierName: string;
  amountTmt: number;
  label: string;
}

export interface ProcurementPaymentsResponse {
  kpi: ProcurementPaymentsKpi;
  tabCounts: Record<ProcurementPaymentsTab, number>;
  maxOrderLimitTmt: number;
  quickUploadPoOptions: QuickUploadPoOption[];
  payments: ProcurementPaymentItem[];
}

export interface UploadPaymentInvoicePayload {
  poCode: string;
  supplierName: string;
  amountTmt: number;
  paymentMethod: PaymentMethodType;
  fileName: string;
  file: File;
}

export interface UploadPaymentInvoiceResponse {
  success: boolean;
  message: string;
  payment: ProcurementPaymentItem;
}

export interface RemindApproversResponse {
  success: boolean;
  message: string;
  paymentId: string;
  sentAt: string;
}

export type ProcurementReceivingTab = "all" | "receiving" | "received" | "discrepancy";

export interface ProcurementReceivingItem {
  id: string;
  actCode: string;
  poCode: string;
  supplierName: string;
  productShort: string;
  productFull: string;
  receivedQtyText: string;
  verifiedQtyDetail: string;
  warehouseKeeperName: string;
  warehouseShortLabel: string;
  warehouseFullLabel: string;
  receivedAtLabel: string;
  statusLabel: "Kabul edilýär" | "Barlagda" | "✓ Sklada alndy" | "⚠ Tapawut bar";
  statusTone: "yellow" | "green" | "red";
  receivingTab: Exclude<ProcurementReceivingTab, "all">;
  conditionText: string;
  conditionOk: boolean;
  documentStatusText: string;
  attachmentFileName: string;
  attachmentSizeText: string;
  qtyCheckSummary: string;
  qualityCheckSummary: string;
  handoverConfirmed: boolean;
}

export interface ProcurementReceivingKpi {
  receivedBatchesCount: number;
  receivedBatchesSub: string;
  receivingTodayCount: number;
  receivingTodaySub: string;
  accuracyHeadline: string;
  accuracySub: string;
  warehouseTitle: string;
  warehouseSub: string;
}

export interface ProcurementReceivingResponse {
  kpi: ProcurementReceivingKpi;
  tabCounts: Record<ProcurementReceivingTab, number>;
  warehouses: string[];
  items: ProcurementReceivingItem[];
}

export interface CreateReceivingActPayload {
  poCode: string;
  supplierName: string;
  productShort: string;
  receivedQtyText: string;
  warehouseShortLabel: string;
  qualityNote?: string;
}

export interface CreateReceivingActResponse {
  success: boolean;
  message: string;
  item: ProcurementReceivingItem;
}

export interface ConfirmHandoverResponse {
  success: boolean;
  message: string;
  actId: string;
}

export interface CreateDiscrepancyActPayload {
  shortageQtyText: string;
  reasonType: "Kem geldi" | "Şikesli / Zeperli" | "Nädogry haryt";
  notes: string;
}

export interface CreateDiscrepancyActResponse {
  success: boolean;
  message: string;
  item: ProcurementReceivingItem;
}

export interface UpdateProcurementPasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProcurementPasswordResponse {
  success: boolean;
  message: string;
}

export interface SendProcurementChatPayload {
  recipientName: string;
  contextRef: string;
  message: string;
}

export interface SendProcurementChatResponse {
  success: boolean;
  message: string;
  sentAt: string;
}

