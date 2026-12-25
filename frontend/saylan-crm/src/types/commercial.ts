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

// Kernel 56: Sellers & Sales Plan (/commercial/sellers)
export type CommercialSellerStatus = "Öňdebaryjy" | "Ýokary" | "Pes KPI";

export interface CommercialSellerPlanItem {
  id: string;
  code: string;
  levelLabel: string;
  name: string;
  shortName: string;
  roleTitle: string;
  isActiveShift: boolean;
  planTmt: number;
  achievedTmt: number;
  progressPercent: number;
  progressColor: "burgundy" | "green" | "yellow";
  ordersCount: number;
  averageCheckTmt: number;
  kpiPercent: number;
  bonusTmt: number;
  status: CommercialSellerStatus;
}

export interface CommercialSellerDirectiveItem {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerCode: string;
  title: string;
  note: string;
  createdAt: string;
  status: "Aktiw" | "Ýerine ýetirildi";
}

export interface CommercialSellersResponse {
  month: string;
  monthLabel: string;
  availableMonths: { value: string; label: string }[];
  kpi: {
    totalPlanTmt: number;
    totalAchievedTmt: number;
    completionPercent: number;
    activeSellersCount: number;
    totalSellersCount: number;
    avgConversionPercent: number;
    totalOrdersCount: number;
    topSellerShortName: string;
    topSellerAmountTmt: number;
    topSellerPercent: number;
    totalBonusTmt: number;
  };
  sellers: CommercialSellerPlanItem[];
  directives: CommercialSellerDirectiveItem[];
  channelSummary: {
    showroomTmt: number;
    showroomPercent: number;
    corporateVipTmt: number;
    corporateVipPercent: number;
  };
}

export interface UpdateSellerTargetPayload {
  planTmt: number;
}

export interface SendSellerDirectivePayload {
  title: string;
  note?: string;
  planTmt?: number;
}

// Kernel 57: Logo Tiger Operator & ERP Control (/commercial/logo-tiger-operator)
export type CommercialLogoTigerOpCategory = "invoice" | "pricing" | "pending";

export type CommercialLogoTigerOpStatus =
  | "Garaşylýar"
  | "✓ Geçirildi"
  | "✓ Aktiw"
  | "✓ Tassyklanan"
  | "Ret edildi";

export interface CommercialLogoTigerOperation {
  id: string;
  docCode: string;
  operatorName: string;
  operatorCode: string;
  operatorRole: string;
  typeLabel: string;
  category: "invoice" | "pricing";
  summary: string;
  time: string;
  status: CommercialLogoTigerOpStatus;
  detailTypeLabel: string;
  detailScopeLabel: string;
  databaseLabel: string;
  detailStatusLabel: string;
  isPendingApproval: boolean;
}

export interface CommercialLogoTigerOperatorSummary {
  id: string;
  name: string;
  code: string;
  specialty: string;
  metricsText: string;
}

export interface CommercialLogoTigerLogItem {
  id: string;
  time: string;
  actor: string;
  action: string;
  result: "OK" | "INFO";
}

export interface CommercialLogoTigerResponse {
  kpi: {
    activeOperatorsCount: number;
    totalOperatorsCount: number;
    operatorsSubtext: string;
    invoicesCount: number;
    updatedSkuCount: number;
    pendingListsCount: number;
    erpErrorsCount: number;
    lastCheckTime: string;
  };
  counts: {
    all: number;
    invoices: number;
    pricing: number;
    pending: number;
  };
  apiBannerText: string;
  operators: CommercialLogoTigerOperatorSummary[];
  operations: CommercialLogoTigerOperation[];
  logs: CommercialLogoTigerLogItem[];
}

// Kernel 58: Sales, Pricing & Discount Policy (/commercial/sales-pricing)
export type CommercialPricingStatus = "5% Sorag" | "Aktiw" | "Aksiýa -5%";

export interface CommercialPricingProduct {
  sku: string;
  name: string;
  category: "Diwanlar" | "Ýatylýan otag" | "Aşhana" | "Şkaflar";
  iconType: "sofa" | "bed" | "table" | "cabinet";
  costTmt: number;
  salePriceTmt: number;
  marginPercent: number;
  maxDiscountPercent: number;
  status: CommercialPricingStatus;
}

export interface CommercialDiscountRequest {
  id: string;
  orderCode: string;
  sellerName: string;
  sellerRole: string;
  badgeText: string;
  productName: string;
  sku: string;
  basePriceTmt: number;
  discountPercent: number;
  discountAmountTmt: number;
  finalPriceTmt: number;
  remainingMarginPercent: number;
  marginStatusText: string;
  status: "pending" | "approved" | "rejected";
}

export interface CommercialPromoItem {
  id: string;
  title: string;
  discountLabel: string;
  scope: string;
  validUntil: string;
  active: boolean;
}

export interface CommercialPricingResponse {
  kpi: {
    monthlySalesTmt: number;
    ordersCount: number;
    avgCheckTmt: number;
    avgMarginPercent: number;
    marginTrendText: string;
    pendingDiscountsCount: number;
    activePromosCount: number;
    activePromosSummary: string;
  };
  counts: {
    allProducts: number;
    orders: number;
    discounts: number;
    promos: number;
  };
  products: CommercialPricingProduct[];
  orders: CommercialOrderItem[];
  discountRequests: CommercialDiscountRequest[];
  promos: CommercialPromoItem[];
}

export interface CommercialDiscountDecisionPayload {
  decision: "approve" | "reject";
}

export interface UpdateCommercialPricePayload {
  salePriceTmt: number;
  maxDiscountPercent: number;
  syncLogoTiger: boolean;
}

// Kernel 59: Customers & CRM Management (/commercial/customers)
export type CommercialCustomerType = "VIP Müşderi" | "Korporatiw" | "Bölekleýin";
export type CommercialCustomerStatus = "Aktiw" | "Şertnamaly";

export interface CommercialCustomerItem {
  id: string;
  code: string;
  name: string;
  isCompany: boolean;
  city: string;
  type: CommercialCustomerType;
  phone: string;
  companyName: string;
  totalSalesTmt: number;
  ordersCount: number;
  personalDiscountLabel: string;
  assignedSeller: string;
  lastOrderDate: string;
  status: CommercialCustomerStatus;
  isNewThisMonth?: boolean;
}

export interface CommercialCrmLogItem {
  id: string;
  customerId: string;
  customerName: string;
  author: string;
  channel: "Jaň" | "WhatsApp" | "Duşuşyk" | "Bellik";
  note: string;
  time: string;
}

export interface CommercialCustomersResponse {
  kpi: {
    totalCustomersCount: number;
    newThisMonthCount: number;
    vipCorporateCount: number;
    vipSalesSharePercent: number;
    activeBuyersCount: number;
    pendingContractRequestsCount: number;
  };
  counts: {
    all: number;
    vipCorporate: number;
    newCustomers: number;
    crmLogs: number;
  };
  customers: CommercialCustomerItem[];
  crmLogs: CommercialCrmLogItem[];
}

export interface CreateCommercialCustomerPayload {
  name: string;
  phone: string;
  type: CommercialCustomerType;
  companyName?: string;
  city?: string;
}

export interface CreateCommercialContractPayload {
  customerName: string;
  contractType: string;
  plannedAmountTmt: number;
  discountPercent: number;
}

// Kernel 60: Commercial Reports & Analytics (/commercial/reports)
export interface CommercialReportCategoryRow {
  id: string;
  shortLabel: string;
  categoryName: string;
  ordersCount: number;
  salesTmt: number;
  marginPercent: number;
  netProfitTmt: number;
}

export interface CommercialReportChannelBar {
  id: string;
  label: string;
  valueText: string;
  subValueText?: string;
  percent: number;
  color: string;
}

export interface CommercialReportsResponse {
  period: string;
  periodLabel: string;
  availablePeriods: { value: string; label: string }[];
  kpi: {
    totalSalesTmt: number;
    salesDeltaText: string;
    planCompletionPercent: number;
    netProfitTmt: number;
    avgMarginPercent: number;
    marginDeltaText: string;
    avgCheckTmt: number;
    ordersCount: number;
    vipSharePercent: number;
    vipSalesTmt: number;
    vipActiveCount: number;
  };
  categories: CommercialReportCategoryRow[];
  channels: CommercialReportChannelBar[];
  bossChecklist: {
    id: string;
    label: string;
    statusText: string;
  }[];
  sellerBreakdown: {
    id: string;
    name: string;
    ordersCount: number;
    salesTmt: number;
    kpiPercent: number;
    bonusTmt: number;
  }[];
  logoTigerReconciliation: {
    crmTotalTmt: number;
    erpTotalTmt: number;
    invoicesCount: number;
    discrepanciesCount: number;
    lastVerified: string;
  };
}

// Kernel 61: Commercial Settings (/commercial/settings)
export interface CommercialSettingsData {
  mainPriceList: string;
  maxSellerDiscount: string;
  vipDiscountRule: string;
  monthlyPlanSplit: string;
  bonusRule: string;
  autoApprovalOnLimitExceed: boolean;
  alertBelow85Plan: boolean;
  autoSyncPriceListToErp: boolean;
  twoFactorWhatsApp: boolean;
  erpSyncEvery15Min: boolean;
  erpAutoUpdatePriceList: boolean;
}

export interface CommercialSettingsResponse {
  kpi: {
    pricePolicyValue: string;
    pricePolicySub: string;
    discountLimitValue: string;
    discountLimitSub: string;
    sellersKpiValue: string;
    sellersKpiSub: string;
    logoTigerApiValue: string;
    logoTigerApiSub: string;
  };
  account: {
    fullName: string;
    roleTitle: string;
    lastLoginText: string;
  };
  erpInfo: {
    apiServer: string;
    cashWarehouse: string;
  };
  settings: CommercialSettingsData;
}

export type UpdateCommercialSettingsPayload = Partial<CommercialSettingsData>;

// Kernel 62: Commercial Director Profile (/commercial/profile)
export interface CommercialProfileField {
  key: string;
  label: string;
  value: string;
  editable?: boolean;
}

export interface CommercialProfileResponse {
  kpi: {
    positionValue: string;
    positionSub: string;
    tenureValue: string;
    tenureSub: string;
    kpiValue: string;
    kpiSub: string;
    leaveValue: string;
    leaveSub: string;
  };
  identity: {
    fullName: string;
    roleTitle: string;
    statusText: string;
    employeeCode: string;
    location: string;
  };
  fields: CommercialProfileField[];
  documents: { id: string; title: string }[];
  session: {
    currentSession: string;
    device: string;
    ipAddress: string;
    twoFactorStatus: string;
  };
  activity: { id: string; time: string; text: string }[];
}

export interface UpdateCommercialProfilePayload {
  phone?: string;
  email?: string;
}
