import { SalesBonusTier } from "@/lib/bonus";
import { StatusVariant } from "@/types/crm";
import { LogisticsValuationBatchSummary, LogisticsValuationItem } from "@/types/logistics";
import { ProcurementQuoteItem } from "@/types/procurement";

export interface TigerStatus {
  inSync: boolean;
  /** Ready to show, e.g. "26.12.2026, 11:30". */
  lastSyncLabel: string;
}

export interface BossBonusRow {
  id: string;
  name: string;
  role: string;
  kpiText: string;
  attendance: string;
  taskPct: string;
  /** Sales bonus plus extra awards. */
  bonusTmt: number;
  /** Sellers only: sales of the month and the share of their own plan. */
  salesTmt?: number;
  planPercent?: number;
  /** Awards the Boss gave by hand. */
  extraTmt?: number;
  status: "Tassyklanan" | "Garaşylýan";
}

export interface BossBonusesResponse {
  period: string;
  planPercent: number;
  /** Set by the Boss, highest plan percent first. Empty: no sales bonus. */
  salesTiers?: SalesBonusTier[];
  reasons: string[];
  rows: BossBonusRow[];
}

export interface GrantBossBonusPayload {
  period: string;
  rowId: string;
  amountTmt: number;
  reason: string;
}

export interface BossArchiveSaleRow {
  code: string;
  productName: string;
  seller: string;
  branchCode?: "MAG-1" | "MAG-2";
  orderKind?: "stock" | "production" | "custom";
  paymentMethod: string;
  paymentGroup: "cash" | "card" | "credit";
  amountTmt: number;
  dateTime: string;
  logoTigerStatus: string;
}

export interface BossSalesArchiveResponse {
  period: string;
  kpi: {
    monthSalesTmt: number;
    monthDeltaPercent: number;
    itemsSold: number;
    todaySalesTmt: number;
    todayOrders: number;
    netProfitTmt: number;
  };
  tabCounts: { all: number; cash: number; card: number; credit: number };
  rows: BossArchiveSaleRow[];
  categories: { label: string; pct: number; amountTmt: number }[];
  tiger: TigerStatus & { receiptsCount: number };
}

export interface BossMonthlyReportResponse {
  period: string;
  kpi: {
    salesTmt: number;
    salesDeltaPercent: number;
    netProfitTmt: number;
    marginPercent: number;
    customers: number;
    buyers: number;
    expensesTmt: number;
  };
  weeks: { label: string; salesTmt: number; customers: number }[];
  categories: {
    category: string;
    plan: string;
    actual: string;
    pct: string;
    variant: StatusVariant;
  }[];
  nonBuyReasons: { label: string; pct: number; count: number }[];
  tiger: TigerStatus;
}

export interface BossSettings {
  storeName: string;
  addressPhone: string;
  workHours: string;
  graceLimit: string;
  aiLang: string;
  qrAttendance: boolean;
  gpsTracking: boolean;
  lateWhatsapp: boolean;
  autoBackup: boolean;
}

export interface BossIntegration {
  id: string;
  title: string;
  statusLabel: string;
  variant: StatusVariant;
}

export interface BossSettingsResponse {
  settings: BossSettings;
  integrations: BossIntegration[];
}

export interface BossProfile {
  fullName: string;
  roleTitle: string;
  phone: string;
  email: string;
  language: string;
  twoFactorEnabled: boolean;
  notifOrders: boolean;
  notifLate: boolean;
  notifCashier: boolean;
  notifDigest: boolean;
}

export interface BossProfileResponse {
  profile: BossProfile;
  createdLabel: string;
  lastLoginLabel: string;
  devicesLabel: string;
  stats: { directivesThisMonth: number; approvedBonusesTmt: number };
  activity: { time: string; text: string }[];
}

export type ApprovalStage =
  | "boss_pending"
  | "boss_rejected"
  | "commercial_pending"
  | "commercial_returned"
  | "accepted";

export interface PurchaseApprovalItem {
  id: string;
  poCode: string;
  orderDate: string;
  requestCode: string;
  materialName: string;
  quantityText: string;
  supplierName: string;
  supplierPhone: string;
  totalPriceTmt: number;
  paymentMethodLabel: string;
  requestedBy: string;
  expectedDeliveryText: string;
  quotes: ProcurementQuoteItem[];
  stage: ApprovalStage;
  /** Reason given with the last reject or return. */
  note?: string;
  /** When the stage last changed. */
  changedLabel?: string;
}

export interface PurchaseApprovalsResponse {
  pendingCount: number;
  items: PurchaseApprovalItem[];
}

export type PurchaseDecision = "approve" | "reject" | "accept" | "return";

export interface PurchaseDecisionPayload {
  id: string;
  decision: PurchaseDecision;
  /** Required with "reject" and "return". */
  reason?: string;
}

export interface BossActionResponse {
  success: boolean;
  message: string;
}

export interface BossValuationRecord {
  batch: LogisticsValuationBatchSummary;
  items: LogisticsValuationItem[];
}

export interface BossValuationsResponse {
  pendingCount: number;
  batches: BossValuationRecord[];
}

export interface ApproveValuationPayload {
  batchId: string;
  items: { sku: string; bossPriceTmt: number }[];
}
