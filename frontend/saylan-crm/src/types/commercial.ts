export type CommercialStaffCategory = "seller" | "logo-tiger";

export type CommercialStaffStatus = "Işde" | "Pes KPI" | "ERP Aktiw";

export interface CommercialStaffItem {
  id: string;
  code: string;
  name: string;
  roleTitle: string;
  category: CommercialStaffCategory;
  todayWorkText: string;
  monthlyProgressText: string;
  kpiPercent: number;
  status: CommercialStaffStatus;
}

export interface CommercialOrderItem {
  id: string;
  orderCode: string;
  customerName: string;
  sellerName: string;
  amountText: string;
  logoTigerStatus: "Geçirildi" | "Garaşýar";
  status: "Tassyklandy" | "Töleg garaşýar" | "Ýüklenýär";
  time: string;
}

export interface CommercialApprovalItem {
  id: string;
  requesterName: string;
  requesterRole: string;
  title: string;
  summary: string;
  detailNote: string;
  secondaryAction: "reject" | "view";
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface CommercialDashboardKpi {
  monthlySalesTmt: number;
  monthlyPlanTmt: number;
  planCompletionPercent: number;
  activeSellersCount: number;
  totalSellersCount: number;
  averageKpiPercent: number;
  todayOrdersCount: number;
  logoTigerActivePercent: number;
  logoTigerInvoicesCount: number;
  logoTigerErrorsCount: number;
  pendingApprovalsCount: number;
}

export interface CommercialDashboardResponse {
  kpi: CommercialDashboardKpi;
  staff: CommercialStaffItem[];
  orders: CommercialOrderItem[];
  approvals: CommercialApprovalItem[];
  logoTigerSyncBanner: {
    synced: boolean;
    text: string;
    lastUpdated: string;
  };
}

export interface CommercialApprovalActionPayload {
  note?: string;
}

export interface CreateCommercialDirectivePayload {
  recipientId: string;
  recipientName: string;
  title: string;
  planTargetTmt?: number;
  dueDate?: string;
  note?: string;
}
