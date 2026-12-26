export type StatusVariant = "success" | "warning" | "danger" | "info" | "neutral";

export type BranchCode = "MAG-1" | "MAG-2";
export type OrderKind = "stock" | "production" | "custom";

export const BRANCH_OPTIONS: { value: BranchCode; label: string }[] = [
  { value: "MAG-1", label: "Magazin 1" },
  { value: "MAG-2", label: "Magazin 2" },
];

export const ORDER_KIND_OPTIONS: { value: OrderKind; label: string }[] = [
  { value: "stock", label: "Taýýar" },
  { value: "production", label: "Önümçilik" },
  { value: "custom", label: "Individual" },
];

export function branchLabel(code?: BranchCode | string): string {
  if (code === "MAG-1") return "Magazin 1";
  if (code === "MAG-2") return "Magazin 2";
  return code || "—";
}

export function orderKindLabel(kind?: OrderKind | string): string {
  if (kind === "production") return "Önümçilik";
  if (kind === "custom") return "Individual";
  return "Taýýar";
}

export interface Directive {
  id: string;
  assignee: string;
  assigneeRole: string;
  text: string;
  deadline: string;
  createdAt: string;
  author: string;
  urgent: boolean;
  status: "Garaşýar" | "Ýerine ýetirilýär" | "Tamamlandy" | "Gijikdi" | "Gördüm";
  sentViaWhatsApp: boolean;
}

export interface AttendanceRecord {
  id: string;
  employeeName: string;
  role: string;
  checkIn: string;
  checkOut?: string;
  status: "Wagtynda" | "Gijikdi" | "Ýok";
  workHours?: string;
  proof?: string;
}

export interface EmployeeRecord {
  id: string;
  name: string;
  role: string;
  phone: string;
  salaryTmt: number;
  bonusTmt: number;
  active: boolean;
  attendanceRate: number;
}

export interface WeeklySalesPoint {
  day: string;
  amount: number;
  label: string;
  highlight?: boolean;
}

export interface SaleOrder {
  id: string;
  code: string;
  productName: string;
  customerName: string;
  customerPhone: string;
  sellerName: string;
  source: "Satyjydan" | "Web-saýtdan";
  amountTmt: number;
  paymentMethod: "Nagt" | "Karta terminal" | "Karta (Onlaýn)";
  status: "Tassyklandy" | "Garaşylýar" | "Ýolda" | "Gurnaldy";
  createdAt: string;
  logoTigerSynced: boolean;
}

export interface InventoryItem {
  id: string;
  sku: string;
  code?: string;
  name: string;
  category: string;
  categoryDetail?: string;
  color: string;
  stock: number;
  reservedStock?: number;
  activeReservationId?: string;
  showroomStock?: number;
  warehouseStock?: number;
  warehouse2Stock?: number;
  warehouseLabel?: string;
  priceTmt: number;
  promoPriceTmt?: number;
  installmentPlan?: string;
  dimensions?: string;
  material?: string;
  lowStock?: boolean;
  onSale?: boolean;
}

export interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
  note?: string;
}

export interface DeliveryOrder {
  id: string;
  code: string;
  productName: string;
  colorVariant: string;
  productDetails?: string;
  customerName: string;
  customerPhone: string;
  address: string;
  floorInfo: string;
  status: "Ýolda" | "Ýüklenen" | "Gurnaldy" | "Ammarda";
  timeWindow?: string;
  loadedAt?: string;
  departedAt?: string;
  installedAt?: string;
  photoUploadedAt?: string;
  signatureCaptured?: boolean;
  signatureAt?: string;
  issueNote?: string;
  hasPhotoProof: boolean;
  photoCount: number;
  distanceKm: number;
}

export interface CompleteDeliveryOrderPayload {
  note?: string;
}

export interface CompleteDeliveryOrderResponse {
  success: boolean;
  order: DeliveryOrder;
  message: string;
}

export interface CaptureDeliverySignaturePayload {
  signerName: string;
  method: "Gol çekdir" | "Skanirle";
}

export interface CaptureDeliverySignatureResponse {
  success: boolean;
  order: DeliveryOrder;
  message: string;
}

export interface DeliveryRouteStop {
  id: string;
  orderIndex: number;
  title: string;
  warehouseNote?: string;
  customerName?: string;
  customerPhone?: string;
  address: string;
  distanceLabel?: string;
  etaLabel?: string;
  status: "completed" | "active" | "pending";
  statusBadge: string;
  mapX: number;
  mapY: number;
  mapPinLabel: string;
  lat: number;
  lng: number;
}

export interface DeliveryRouteResponse {
  kpi: {
    totalDistanceLabel: string;
    totalStopsSummary: string;
    currentStatusLabel: string;
    currentStatusSub: string;
    etaLabel: string;
    etaSub: string;
    vehicleLabel: string;
    vehicleSub: string;
  };
  optimized: boolean;
  etaOverlay: {
    title: string;
    distanceEta: string;
    traffic: string;
  };
  stops: DeliveryRouteStop[];
}

export interface OptimizeDeliveryRouteResponse {
  success: boolean;
  route: DeliveryRouteResponse;
  message: string;
}

export interface DeliveryPhotoAsset {
  id: string;
  label: string;
  timestamp: string;
  kind: "photo" | "signature";
  previewTheme: "bedroom" | "wardrobe" | "dining" | "sofa" | "signature";
  signerName?: string;
  url?: string;
}

export interface DeliveryPhotoOrderItem {
  id: string;
  code: string;
  productName: string;
  customerName: string;
  customerPhone: string;
  address: string;
  status: "approved" | "awaiting_photo" | "pending";
  statusBadge: string;
  approvedAt?: string;
  metaSummary: string;
  reportSentToBoss: boolean;
  assets: DeliveryPhotoAsset[];
}

export interface DeliveryPhotosResponse {
  kpi: {
    todayRatioLabel: string;
    todaySub: string;
    approvedCountLabel: string;
    approvedSub: string;
    pendingCountLabel: string;
    pendingSub: string;
    signaturesCountLabel: string;
    signaturesSub: string;
  };
  orders: DeliveryPhotoOrderItem[];
}

export interface UploadDeliveryPhotoPayload {
  label: string;
  kind: "photo" | "signature";
  file?: File | Blob | null;
}

export interface UploadDeliveryPhotoResponse {
  success: boolean;
  order: DeliveryPhotoOrderItem;
  message: string;
}

export interface DeliveryVehicleSpec {
  label: string;
  value: string;
}

export interface DeliveryToolItem {
  id: string;
  name: string;
  qty: string;
  status: "Bar" | "Kemçilik";
  note: string;
}

export interface DeliveryVehicleToolsResponse {
  kpi: {
    vehicleName: string;
    vehicleSub: string;
    fuelLevel: string;
    fuelSub: string;
    todayDistance: string;
    odometerSub: string;
    toolsStatus: string;
    toolsSub: string;
  };
  vehicleTitle: string;
  vehiclePlate: string;
  vehicleModelLabel: string;
  specs: DeliveryVehicleSpec[];
  checklist: ChecklistItem[];
  toolBagTitle: string;
  toolKitSub: string;
  confirmedBadge: string;
  confirmedNote: string;
  tools: DeliveryToolItem[];
}

export interface ReportVehicleIssuePayload {
  category: "vehicle" | "tools";
  title: string;
  description: string;
}

export interface ReportVehicleIssueResponse {
  success: boolean;
  message: string;
}

export interface ConfirmDeliveryToolsResponse {
  success: boolean;
  confirmedAt: string;
  message: string;
}

export interface DeliveryBonusRecord {
  id: string;
  dateCode: string;
  reason: string;
  category: "installation" | "boss_award";
  amountTmt: number;
  status: "Tassyklanan";
}

export interface DeliveryBonusesResponse {
  kpi: {
    monthTotalTmt: number;
    monthSubHighlight: string;
    monthSubRest: string;
    todayEarnedTmt: number;
    todaySub: string;
    satisfactionPct: number;
    satisfactionHighlight: string;
    satisfactionRest: string;
    payoutDateLabel: string;
    payoutSub: string;
  };
  goal: {
    title: string;
    currentTmt: number;
    targetTmt: number;
    progressPct: number;
    motivationText: string;
  };
  rules: string[];
  counts: {
    all: number;
    installation: number;
    bossAward: number;
  };
  history: DeliveryBonusRecord[];
}

export interface ExportDeliveryBonusPdfResponse {
  success: boolean;
  fileName: string;
  message: string;
}

export interface DeliverySettingsResponse {
  navigation: {
    defaultNavApp: "Google Maps" | "Ýandeks Nawigasiýa" | "Içerki CRM Kartasy";
    routeMode:
      | "Iň gysga aralyk (Awto.)"
      | "Wagt aralygy boýunça"
      | "El bilen tertiplemek";
    voiceGuidance: boolean;
    autoSmsOnDepart: boolean;
    delayAlertToBoss: boolean;
    liveGpsTracking: boolean;
  };
  photos: {
    imageQuality:
      | "Ýokary (HD • 2-5 MB)"
      | "Ortaça (Trafik tygşytly • 1 MB)";
    autoWatermarkGps: boolean;
    autoSendReportToBoss: boolean;
    requireCustomerSignature: boolean;
    offlineQueueUpload: boolean;
  };
  notifications: {
    soundOnNewOrder: boolean;
    pushOnAddressChange: boolean;
    telegramOnBonus: boolean;
    vehicleMaintenanceAlert: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    activeSession: string;
    lastLogin: string;
  };
}

export interface UpdateDeliverySettingsPayload {
  navigation: DeliverySettingsResponse["navigation"];
  photos: DeliverySettingsResponse["photos"];
  notifications: DeliverySettingsResponse["notifications"];
  twoFactorEnabled: boolean;
}

export interface DeliveryProfileResponse {
  fullName: string;
  employeeCode: string;
  roleBadge: string;
  position: string;
  phone: string;
  telegram: string;
  email: string;
  driverLicense: string;
  assignedVehicle: string;
  schedule: string;
  startDate: string;
  satisfactionPct: number;
  monthlyBonusTmt: number;
  monthlyInstallations: number;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  lastLogin: string;
  notifications: {
    whatsappCustomerUpdates: boolean;
    telegramRouteAlerts: boolean;
    soundOnNewOrder: boolean;
  };
}

export interface UpdateDeliveryProfilePayload {
  fullName: string;
  phone: string;
  telegram: string;
  email: string;
  driverLicense: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  notifications: DeliveryProfileResponse["notifications"];
}

export type DeliveryOrderStepAction =
  | "loaded"
  | "departed"
  | "installed"
  | "photo_uploaded";

export interface DeliveryDashboardKpi {
  todayTotalOrders: number;
  completedOrders: number;
  inTransitOrders: number;
  pendingOrders: number;
  loadedFurnitureSets: number;
  loadedFurnitureSummary: string;
  installedPhotoCount: number;
  dailyDistanceKm: number;
  vehicleRouteSummary: string;
  satisfactionPct: number;
  todayBonusTmt: number;
  ordersBadgeCount: number;
  photosBadgeCount: number;
}

export interface DeliveryDashboardResponse {
  kpi: DeliveryDashboardKpi;
  orders: DeliveryOrder[];
  checklist: ChecklistItem[];
}

export interface DeliveryOrderStepPayload {
  step: DeliveryOrderStepAction;
}

export interface DeliveryOrderStepResponse {
  success: boolean;
  order: DeliveryOrder;
  message: string;
}

export interface ToggleDeliveryChecklistResponse {
  success: boolean;
  item: ChecklistItem;
}

export interface BonusEntry {
  id: string;
  employeeName: string;
  role: string;
  reason: string;
  amountTmt: number;
  date: string;
  status: "Tölenen" | "Hasaplandy";
}

export interface AccountingEntry {
  id: string;
  date: string;
  category: "Satuw" | "Aýlyk" | "Bonus" | "Ammar / Satyn alma" | "Ulag & Çykdajy";
  description: string;
  type: "Girdeji" | "Çykdajy";
  amountTmt: number;
  logoTigerRef: string;
  reconciled: boolean;
}

export interface VehicleTelemetry {
  id: string;
  code: string;
  driver: string;
  vehicle: string;
  zone: string;
  status: "Aktiw" | "Ýolda" | "Gurnamada";
  speedLabel: string;
  xPercent: number;
  yPercent: number;
}

// --- REST API v1 Contract DTOs ---

export interface BossDashboardResponse {
  kpi: {
    sales_today: number;
    staff_online: {
      online: number;
      total: number;
    };
    net_profit: number;
    pending_directives: number;
    /** The fields below are optional: the screen shows "-" until the server sends them. */
    sales_delta_percent?: number;
    customers?: { total: number; bought: number; asked: number };
    tasks?: { done: number; total: number };
    month_net_profit?: number;
    month_margin_percent?: number;
    open_positions?: number;
  };
  category_share?: { label: string; pct: number }[];
  live_staff: AttendanceRecord[];
  recent_sales: SaleOrder[];
}

export interface CreateDirectivePayload {
  employee_id: string;
  text: string;
  priority: "normal" | "urgent";
  deadline: string;
  whatsapp_sync: boolean;
}

export interface CreateDirectiveResponse {
  success: boolean;
  directive: {
    id: string;
    status: "pending" | "in_progress" | "completed";
    employee_id: string;
    text: string;
    priority: "normal" | "urgent";
    deadline: string;
    whatsapp_sync: boolean;
    created_at: string;
  };
}

export interface SellerDashboardResponse {
  sales_today: number;
  customers_served: number;
  pending_tasks: number;
  bonus_earned: number;
  sold_count?: number;
  bought_count?: number;
  inquiry_count?: number;
  plan_tmt?: number;
  bonus_today_tmt?: number;
}

export interface ReserveInventoryPayload {
  item_code: string;
  quantity: number;
  branch_code?: BranchCode;
  bucket?: "order" | "storage" | "showroom";
}

export interface ReserveInventoryResponse {
  success: boolean;
  reservation_id: string;
  item_code: string;
  quantity: number;
  free_stock: number;
  message?: string;
}

export interface CreateSellerSalePayload {
  customer_name: string;
  phone: string;
  item_id: string;
  quantity: number;
  payment_method: "cash" | "card_terminal" | "card_online" | "installment";
  branch_code?: BranchCode;
  order_kind?: OrderKind;
  address?: string;
  note?: string;
  discount_request_id?: string;
}

export interface SellerSaleItem {
  id: string;
  code: string;
  productName: string;
  customerName: string;
  customerPhone: string;
  amountTmt: number;
  paymentMethod: "Nagt" | "Karta" | "Garaşaryna";
  branchCode?: BranchCode;
  orderKind?: OrderKind;
  dateLabel: string;
  statusLabel: string;
  statusVariant: "success" | "warning";
  isToday: boolean;
  bucket: "ongoing" | "confirmed";
}

export interface SellerSalesResponse {
  summary: {
    today_tmt: number;
    today_count: number;
    plan_tmt: number;
    monthly_tmt: number;
    monthly_count: number;
    ongoing_count: number;
    cashier_count: number;
    confirmed_count: number;
  };
  items: SellerSaleItem[];
}

export interface CreateSellerSaleResponse {
  success: boolean;
  sale: {
    id: string;
    code: string;
    customer_name: string;
    phone: string;
    item_id: string;
    quantity: number;
    amount_tmt: number;
    payment_method: "cash" | "card_terminal" | "card_online" | "installment";
    status: string;
    note?: string;
    created_at: string;
  };
}

export interface UpdateSellerTaskPayload {
  completed: boolean;
}

export interface CreateSellerQuickLeadPayload {
  mode: "visit" | "sale" | "inquiry";
  status_label: string;
  item_id: string;
  phone: string;
  customer_name?: string;
}

export interface CreateSellerQuickLeadResponse {
  success: boolean;
  lead: {
    id: string;
    mode: "visit" | "sale" | "inquiry";
    status_label: string;
    item_id: string;
    phone: string;
    amount_tmt?: number;
    created_at: string;
  };
}

export interface DirectiveSubStep {
  id: string;
  label: string;
  completed: boolean;
}

export interface SellerDirectiveItem {
  id: string;
  author: string;
  authorFullName: string;
  authorEmail: string;
  createdAt: string;
  isToday: boolean;
  urgent: boolean;
  deadline: string;
  deadlineNote?: string;
  status: "Garaşylýar" | "Ýerine ýetirilýär" | "Tamamlandy";
  text: string;
  sentViaWhatsApp: boolean;
  subSteps: DirectiveSubStep[];
  reportNote?: string;
  photoProofName?: string;
}

export interface SellerDirectivesResponse {
  summary: {
    total: number;
    urgent: number;
    in_progress: number;
    completed: number;
  };
  items: SellerDirectiveItem[];
}

export interface SubmitDirectiveReportPayload {
  note: string;
  sub_steps: DirectiveSubStep[];
  photo_name?: string;
  send_whatsapp?: boolean;
}

export interface SellerChecklistSubTask {
  id: string;
  label: string;
  metaRight?: string;
  completed: boolean;
}

export interface SellerChecklistTask {
  id: string;
  title: string;
  subtitle: string;
  status: "Tamamlandy" | "Işlenilýär" | "Garaşylýar";
  deadline?: string;
  deadlineLabel?: string;
  category: "Möhletli" | "Düzgün boýunça" | "Sklad";
  department: string;
  supervisor: string;
  subTasks: SellerChecklistSubTask[];
  note?: string;
  photoProofName?: string;
}

export interface SellerChecklistResponse {
  summary: {
    total: number;
    completed: number;
    in_progress: number;
    pending: number;
    completion_pct: number;
    active_task_label: string;
  };
  items: SellerChecklistTask[];
}

export interface CompleteChecklistTaskPayload {
  note?: string;
  sub_tasks: SellerChecklistSubTask[];
  photo_name?: string;
  send_whatsapp?: boolean;
}

export interface SellerBonusItem {
  id: string;
  dateLabel: string;
  orderProduct: string;
  kind: "Satuw" | "Tabşyryk";
  categoryTag: "Satuw bonusy" | "Tabşyryk bonusy" | "Aksiýa bonusy";
  saleTotalLabel: string;
  bonusRateLabel: string;
  earnedTmt: number;
  status: "Tassyklanyldy" | "Garaşylýar";
  isToday: boolean;
  isThisMonth: boolean;
}

export interface SellerBonusesResponse {
  summary: {
    monthly_bonus_tmt: number;
    today_bonus_tmt: number;
    pending_bonus_tmt: number;
    plan_pct: number;
    plan_current_tmt: number;
    plan_target_tmt: number;
    counts: {
      all: number;
      today: number;
      month: number;
      confirmed: number;
      pending: number;
    };
  };
  items: SellerBonusItem[];
  rates: { label: string; rate: string }[];
  pastMonths: { month: string; value: string }[];
}

export interface ExportBonusPdfResponse {
  success: boolean;
  filename: string;
  generated_at: string;
}

export interface SellerActivityItem {
  id: string;
  timestamp: string;
  text: string;
}

export interface SellerNotificationPrefs {
  newDirective: boolean;
  checklistReminders: boolean;
  bonusApproved: boolean;
  lowStockAlert: boolean;
}

export interface SellerProfileResponse {
  fullName: string;
  role: string;
  roleSubtitle: string;
  phone: string;
  email: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  startedAt: string;
  active: boolean;
  avatarUri?: string | null;
  twoFactorEnabled: boolean;
  lastLogin: string;
  activeDevices: string;
  notifications: SellerNotificationPrefs;
  kpi: {
    monthlySalesTmt: number;
    monthlyBonusTmt: number;
    attendanceDays: number;
  };
  recentActivity: SellerActivityItem[];
  fullActivity: SellerActivityItem[];
}

export interface UpdateSellerProfilePayload {
  fullName: string;
  phone: string;
  email: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  avatarUri?: string | null;
  twoFactorEnabled: boolean;
  notifications: SellerNotificationPrefs;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface AccountantBalanceResponse {
  cash_tmt: number;
  bank_tmt: number;
  total_balance_tmt: number;
  updated_at: string;
}

export type AccountantTigerRecordCategory =
  | "sales"
  | "expense"
  | "inventory";

export interface AccountantTigerSyncRecord {
  id: string;
  code: string;
  dateTime: string;
  description: string;
  crmAmountTmt: number;
  tigerAmountTmt: number;
  tigerId: string;
  diffTmt: number;
  status: "Gabat gelýär" | "Tapawut bar";
  category: AccountantTigerRecordCategory;
}

export interface AccountantTigerCategoryStatus {
  id: string;
  label: string;
  valueLabel: string;
  percentLabel: string;
}

export interface AccountantTigerSyncResponse {
  synced_percent: number;
  total_records: number;
  reconciled_records: number;
  pending_records: number;
  last_sync_at: string;
  status: "synced" | "pending" | "error";
  kpi: {
    compared_count: number;
    matched_count: number;
    accuracy_label: string;
    diff_tmt: number;
    last_sync_short: string;
    last_sync_exact: string;
  };
  tab_counts: {
    all: number;
    sales: number;
    expenses: number;
    inventory: number;
    mismatched: number;
  };
  connection: {
    online: boolean;
    status_pill: string;
    api_server: string;
    crm_total_tmt: number;
    tiger_total_tmt: number;
    diff_tmt: number;
  };
  records: AccountantTigerSyncRecord[];
  categories: AccountantTigerCategoryStatus[];
  alerts: string[];
}

// --- Cashier / Kassir Panel DTOs ---

export interface CashierDashboardResponse {
  kpi: {
    total_register_tmt: number;
    cash_tmt: number;
    card_tmt: number;
    pending_count: number;
    pending_total_tmt: number;
    confirmed_receipts_count: number;
    tiger_sync_percent: number;
    reconciled_status: string;
    reconciled_subtitle: string;
  };
  tiger_sync: {
    synced: boolean;
    status_title: string;
    last_sync_time: string;
  };
  pending_payments: SaleOrder[];
  recent_transactions: SaleOrder[];
}

export interface AcceptCashierPaymentResponse {
  success: boolean;
  receipt: SaleOrder;
  tiger_synced: boolean;
}

export interface CreateManualCashierPaymentPayload {
  productName: string;
  amountTmt: number;
  paymentMethod: "Nagt" | "Karta terminal";
  customerName?: string;
}

export interface CashierTigerSyncResponse {
  success: boolean;
  last_sync_time: string;
  synced_percent: number;
  message: string;
}

export interface CloseCashierZReportPayload {
  /** Cash counted by the cashier in the drawer. */
  actual_cash_tmt: number;
  /** Counted cash minus expected cash. */
  difference_tmt: number;
  /** Required when difference_tmt is not 0. */
  difference_reason?: string;
}

export interface CloseCashierZReportResponse {
  success: boolean;
  report_id: string;
  total_tmt: number;
  receipts_count: number;
  archived_at: string;
}

export type CashierPaymentMethodChoice =
  | "Nagt"
  | "Karta terminal"
  | "Bank geçirim";

export interface CashierPendingPaymentItem extends SaleOrder {
  productDetail: string;
  stockStatus: string;
  deliveryFeeLabel: string;
  sourceLabel: string;
  isCurrent?: boolean;
}

export interface CashierPendingPaymentsResponse {
  summary: {
    pending_count: number;
    pending_total_tmt: number;
    seller_count: number;
    seller_total_tmt: number;
    seller_names_label: string;
    web_count: number;
    web_total_tmt: number;
    avg_wait_minutes: number;
  };
  items: CashierPendingPaymentItem[];
}

export interface ConfirmCashierPaymentPayload {
  payment_method: CashierPaymentMethodChoice;
  sync_logo_tiger: boolean;
}

export interface RejectCashierPaymentPayload {
  reason?: string;
}

export interface RejectCashierPaymentResponse {
  success: boolean;
  order_id: string;
}

export interface CashierTigerSyncRecord {
  id: string;
  receiptCode: string;
  timeLabel: string;
  productName: string;
  customerName: string;
  sellerName: string;
  amountTmt: number;
  tigerRef: string;
  status: "matched" | "mismatch" | "pending";
}

export interface CashierTigerStockComparison {
  id: string;
  category: string;
  crmCount: number;
  tigerCount: number;
}

export interface CashierTigerSyncDetailResponse {
  summary: {
    status_label: string;
    status_subtitle: string;
    crm_receipts_count: number;
    crm_total_tmt: number;
    tiger_synced_count: number;
    tiger_synced_pct: number;
    last_sync_label: string;
    next_sync_label: string;
    counts: {
      all: number;
      matched: number;
      mismatch: number;
      pending: number;
    };
  };
  integration: {
    erp_status: string;
    api_status: string;
    last_sync_full: string;
    online: boolean;
  };
  records: CashierTigerSyncRecord[];
  stock_comparison: CashierTigerStockComparison[];
}

export interface CashierTigerSyncExportResponse {
  success: boolean;
  filename: string;
  generated_at: string;
}

export interface CashierZReportOperation {
  id: string;
  orderCode: string;
  productName: string;
  paymentMethod: string;
  amountTmt: number;
  timeLabel: string;
}

export interface CashierZReportArchiveItem {
  id: string;
  dateLabel: string;
  closedAt: string;
  cashierName: string;
  receiptsCount: number;
  totalTmt: number;
  cashTmt: number;
  cardTmt: number;
  status: string;
}

export interface CashierZReportResponse {
  kpi: {
    total_today_tmt: number;
    cash_tmt: number;
    card_tmt: number;
    receipts_count: number;
    register_status: string;
    register_subtitle: string;
    z_report_status: string;
    z_report_subtitle: string;
    is_closed: boolean;
  };
  breakdown: {
    opening_balance_tmt: number;
    opening_time_label: string;
    cash_sales_tmt: number;
    cash_orders_count: number;
    pos_sales_tmt: number;
    pos_orders_count: number;
    online_sales_tmt: number;
    online_orders_count: number;
    total_sales_tmt: number;
    total_orders_count: number;
    expected_cash_drawer_tmt: number;
  };
  recent_operations: CashierZReportOperation[];
  pre_close_checks: { id: string; label: string; done: boolean }[];
  archive: CashierZReportArchiveItem[];
}

export interface CashierXReportResponse {
  report_id: string;
  generated_at: string;
  opening_balance_tmt: number;
  cash_sales_tmt: number;
  card_sales_tmt: number;
  total_sales_tmt: number;
  receipts_count: number;
  expected_drawer_tmt: number;
}

export interface CashierChecklistSubStep {
  id: string;
  label: string;
  completed: boolean;
}

export interface CashierChecklistTask {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  phase: "morning" | "midday" | "closing";
  status: "Tamamlandy" | "Işlenilýär" | "Garaşylýar";
  deadlineLabel: string;
  roleLabel: string;
  goal: string;
  subSteps: CashierChecklistSubStep[];
  note?: string;
  photoName?: string;
}

export interface CashierChecklistResponse {
  summary: {
    completed: number;
    total: number;
    completion_pct: number;
    pending: number;
    opening_status: string;
    opening_subtitle: string;
    sync_status: string;
    sync_subtitle: string;
    closing_status: string;
    closing_subtitle: string;
    counts: {
      all: number;
      morning: number;
      midday: number;
      closing: number;
    };
  };
  items: CashierChecklistTask[];
}

export interface CompleteCashierChecklistPayload {
  note?: string;
  photo_name?: string;
  sub_steps: CashierChecklistSubStep[];
}

export interface CashierBonusItem {
  id: string;
  dateAction: string;
  reason: string;
  amountTmt: number;
  category: "cashier_sync" | "boss_award";
  status: "Tassyklanan" | "Garaşylýar";
}

export interface CashierBonusesResponse {
  summary: {
    monthly_total_tmt: number;
    today_delta_tmt: number;
    today_delta_label: string;
    today_earned_tmt: number;
    today_subtitle: string;
    accuracy_pct: number;
    accuracy_subtitle: string;
    payout_date_label: string;
    payout_subtitle: string;
    plan_current_tmt: number;
    plan_target_tmt: number;
    plan_pct: number;
    motivation_note: string;
    counts: {
      all: number;
      cashier_sync: number;
      boss_award: number;
    };
  };
  items: CashierBonusItem[];
  rules: { label: string; value: string }[];
}

export interface CashierSettingsResponse {
  registerPoint: string;
  receiptPrinter: string;
  posTerminal: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  autoPrintReceipt: boolean;
  autoTigerSync: boolean;
  soundAlertOnPending: boolean;
  whatsappZReportToBoss: boolean;
  twoFactorEnabled: boolean;
  theme: "light" | "dark";
  hotkeysEnabled: boolean;
  activeSessions: string[];
}

export interface UpdateCashierSettingsPayload {
  registerPoint: string;
  receiptPrinter: string;
  posTerminal: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  autoPrintReceipt: boolean;
  autoTigerSync: boolean;
  soundAlertOnPending: boolean;
  whatsappZReportToBoss: boolean;
  twoFactorEnabled: boolean;
  theme: "light" | "dark";
  hotkeysEnabled: boolean;
}

export interface CashierPrinterTestResponse {
  success: boolean;
  printer: string;
  printed_at: string;
}

export interface CashierProfileResponse {
  fullName: string;
  employeeCode: string;
  roleBadge: string;
  position: string;
  phone: string;
  telegram: string;
  email: string;
  schedule: string;
  startDate: string;
  monthlyKpiPct: number;
  monthlyBonusTmt: number;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  lastLogin: string;
  avatarUri?: string | null;
  notifications: {
    whatsappDirectives: boolean;
    telegramUrgent: boolean;
    soundOnNewOrder: boolean;
  };
}

export interface UpdateCashierProfilePayload {
  fullName: string;
  phone: string;
  telegram: string;
  email: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  avatarUri?: string | null;
  notifications: {
    whatsappDirectives: boolean;
    telegramUrgent: boolean;
    soundOnNewOrder: boolean;
  };
}

// --- Accountant / Buhgalter Panel DTOs ---

export type AccountantTransactionCategory =
  | "income"
  | "expense"
  | "payroll"
  | "pending";

export type AccountantAccountKey = "nagt" | "halkbank" | "senagat" | "ulag";

export interface AccountantTransaction {
  id: string;
  code: string;
  dateTime: string;
  description: string;
  counterparty: string;
  accountLabel: string;
  accountKey: AccountantAccountKey;
  amountTmt: number;
  category: AccountantTransactionCategory;
  status: "Tassyklanan" | "Garaşylýan";
}

export interface AccountantBalanceItem {
  id: string;
  label: string;
  amountTmt: number;
  accountKey: AccountantAccountKey;
}

export interface AccountantPendingItem {
  id: string;
  label: string;
  amountTmt: number;
}

export interface AccountantDashboardResponse {
  kpi: {
    monthly_revenue_tmt: number;
    monthly_orders_count: number;
    monthly_growth_pct: string;
    total_expenses_tmt: number;
    expenses_subtitle: string;
    net_profit_tmt: number;
    plan_completion_pct: number;
    tiger_sync_status: string;
    tiger_diff_tmt: number;
    tiger_badge_count: number;
  };
  hidden?: string[];
  tab_counts: {
    all: number;
    income: number;
    expense: number;
    payroll: number;
    pending: number;
  };
  balances: AccountantBalanceItem[];
  total_balance_tmt: number;
  tiger_audit: {
    online: boolean;
    status_label: string;
    crm_total_tmt: number;
    tiger_total_tmt: number;
    match_label: string;
  };
  pending_payments: AccountantPendingItem[];
}

export interface CreateAccountantTransactionPayload {
  description: string;
  counterparty: string;
  accountKey: AccountantAccountKey;
  accountLabel: string;
  amountTmt: number;
  category: AccountantTransactionCategory;
}

export type AccountantAccountCategory = "bank" | "cash" | "archived";

export interface AccountantAccountItem {
  id: string;
  name: string;
  code: string;
  accountTypeLabel: string;
  category: AccountantAccountCategory;
  branchName: string;
  branchSub?: string;
  balanceTmt: number;
  balanceUsd?: number;
  currency?: string;
  lastActivityDate: string;
  lastActivityAmountTmt: number;
  lastActivityNote: string;
  status: "Aktiw" | "Ýapyk";
  statusNote?: string;
  accountNumber?: string;
}

export interface AccountantAccountsResponse {
  kpi: {
    total_balance_tmt: number;
    cash_register_tmt: number;
    halkbank_tmt: number;
    halkbank_number: string;
    senagat_tmt: number;
    senagat_number: string;
  };
  distribution: {
    bank_total_tmt: number;
    bank_percent: number;
    cash_total_tmt: number;
    cash_percent: number;
  };
  accounts: AccountantAccountItem[];
}

export interface CreateAccountantTransferPayload {
  fromAccountId: string;
  toAccountId: string;
  amountTmt: number;
  dateTime: string;
  note: string;
}

export interface CreateAccountantTransferResponse {
  success: boolean;
  transferId: string;
  message: string;
}

export interface CreateAccountantAccountPayload {
  name: string;
  code: string;
  category: "bank" | "cash";
  branchName: string;
  initialBalanceTmt: number;
}

export type AccountantRevenuePaymentType = "Nagt" | "Karta" | "Garaşaryna";

export interface AccountantSaleRevenueItem {
  id: string;
  orderCode: string;
  dateTime: string;
  isToday: boolean;
  productName: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  paymentType: AccountantRevenuePaymentType;
  paymentLabel: string;
  amountTmt: number;
  status: "Tassyklanan" | "Garaşylýar";
}

export interface AccountantSellerBreakdown {
  id: string;
  name: string;
  roleLabel: string;
  totalTmt: number;
  ordersCount: number;
  bonusTmt: number;
}

export interface AccountantCategoryShare {
  id: string;
  label: string;
  amountTmt: number;
  percent: number;
  color: string;
}

export interface AccountantSalesRevenueResponse {
  kpi: {
    monthly_total_tmt: number;
    monthly_orders_count: number;
    monthly_growth_pct: string;
    cash_payments_tmt: number;
    bank_card_payments_tmt: number;
    completed_orders_count: number;
    in_progress_orders_count: number;
  };
  tab_counts: {
    all: number;
    today: number;
    month: number;
    pending: number;
    confirmed: number;
  };
  items: AccountantSaleRevenueItem[];
  sellers: AccountantSellerBreakdown[];
  sellers_total_tmt: number;
  sellers_total_orders: number;
  categories: AccountantCategoryShare[];
  tiger_status_note: string;
}

export interface CreateAccountantRevenuePayload {
  productName: string;
  sellerName: string;
  customerName: string;
  customerPhone: string;
  paymentType: AccountantRevenuePaymentType;
  paymentLabel: string;
  amountTmt: number;
}

export type AccountantExpenseCategoryKey =
  | "Materiallar"
  | "Arenda"
  | "Ulag & Ýangyç"
  | "Kommunal"
  | "Işgär tölegleri"
  | "Marketing";

export interface AccountantExpenseItem {
  id: string;
  code: string;
  dateTime: string;
  isToday: boolean;
  description: string;
  supplier: string;
  accountLabel: string;
  category: AccountantExpenseCategoryKey;
  amountTmt: number;
  status: "Tassyklanan" | "Garaşylýar";
  attachmentName?: string;
}

export interface AccountantExpenseBreakdown {
  id: string;
  label: string;
  amountTmt: number;
  percent: number;
  color: string;
}

export interface AccountantExpensesResponse {
  kpi: {
    monthly_total_tmt: number;
    monthly_count: number;
    plan_note: string;
    materials_tmt: number;
    opex_tmt: number;
    payroll_tmt: number;
  };
  hidden?: string[];
  tab_counts: {
    all: number;
    today: number;
    month: number;
    pending: number;
    confirmed: number;
  };
  items: AccountantExpenseItem[];
  breakdown: AccountantExpenseBreakdown[];
}

export interface CreateAccountantExpensePayload {
  category: AccountantExpenseCategoryKey;
  supplier: string;
  accountLabel: string;
  amountTmt: number;
  description: string;
  attachmentName?: string;
}

export type AccountantPayrollDept =
  | "Satyjylar"
  | "Eltip beriji / Ussa"
  | "Kassa & Ofis";

export interface AccountantPayrollEmployee {
  id: string;
  fullName: string;
  position: string;
  employeeCode: string;
  department: AccountantPayrollDept;
  baseSalaryTmt: number;
  bonusTmt: number;
  advanceTmt: number;
  netPayTmt: number;
  status: "Garaşylýar" | "Tölenen";
}

export interface AccountantPayrollResponse {
  kpi: {
    total_salary_tmt: number;
    employees_count: number;
    total_bonus_tmt: number;
    total_advance_tmt: number;
    net_remaining_tmt: number;
  };
  tab_counts: {
    all: number;
    sellers: number;
    delivery: number;
    office: number;
    pending: number;
  };
  approved: boolean;
  employees: AccountantPayrollEmployee[];
  rules: string[];
}

export interface CreatePayrollAdvancePayload {
  employeeId: string;
  amountTmt: number;
  reason?: string;
}

export type AccountantReportCategory =
  | "tax"
  | "financial"
  | "statistics"
  | "orders";

export interface AccountantReportItem {
  id: string;
  title: string;
  period: string;
  preparedDate: string;
  responsible: string;
  statusLabel: string;
  statusVariant: "success" | "warning";
  actionsLabel: string;
  category: AccountantReportCategory;
  tags: ("4-nji çärýek" | "Salgyt" | "Balans")[];
}

export interface AccountantTaxBreakdownItem {
  id: string;
  label: string;
  sublabel?: string;
  amountTmt: number;
}

export interface AccountantTaxDeadlineItem {
  id: string;
  label: string;
  dueLabel: string;
  paid: boolean;
}

export interface AccountantReportsTaxResponse {
  kpi: {
    period_label: string;
    period_sub: string;
    calculated_tax_tmt: number;
    paid_tax_tmt: number;
    readiness_label: string;
  };
  tab_counts: {
    all: number;
    tax: number;
    financial: number;
    statistics: number;
    orders: number;
  };
  reports: AccountantReportItem[];
  tax_breakdown: AccountantTaxBreakdownItem[];
  tax_total_tmt: number;
  tax_payment_note: string;
  tax_submitted: boolean;
  deadlines: AccountantTaxDeadlineItem[];
  audit_note: string;
}

export interface SubmitAccountantTaxPayload {
  title?: string;
  period?: string;
  amountTmt?: number;
}

export interface AccountantSettingsResponse {
  kpi: {
    fiscal_period: string;
    tiger_api_status: string;
    tiger_api_host: string;
    security_label: string;
    security_sub: string;
    lang_currency: string;
  };
  finance: {
    baseCurrency: string;
    fiscalYearStart: string;
    taxMethod: string;
    payrollDay: string;
    autoPushTiger: boolean;
    autoSendCashier: boolean;
    alertPendingPayments: boolean;
  };
  tiger: {
    apiBaseUrl: string;
    apiUser: string;
    companyNo: string;
    periodNo: string;
    syncInterval: string;
    connectionOnline: boolean;
    connectionLabel: string;
  };
  configuredAccounts: string[];
  security: {
    fullName: string;
    position: string;
    twoFactorEnabled: boolean;
    activeSessions: string;
  };
  notifications: {
    newSalePayment: boolean;
    newExpenseRequest: boolean;
    payrollApproval: boolean;
    tigerDisbalanceAlert: boolean;
  };
  backup: {
    lastBackupAt: string;
  };
}

export interface UpdateAccountantSettingsPayload {
  finance: AccountantSettingsResponse["finance"];
  tiger: Omit<
    AccountantSettingsResponse["tiger"],
    "connectionOnline" | "connectionLabel"
  >;
  twoFactorEnabled: boolean;
  notifications: AccountantSettingsResponse["notifications"];
}

export interface AccountantProfileResponse {
  fullName: string;
  employeeCode: string;
  roleBadge: string;
  position: string;
  phone: string;
  telegram: string;
  email: string;
  schedule: string;
  startDate: string;
  monthlyAccuracyPct: number;
  monthlySalaryTmt: number;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  lastLogin: string;
  notifications: {
    whatsappReports: boolean;
    telegramTigerAlerts: boolean;
    soundOnPayment: boolean;
  };
}

export interface UpdateAccountantProfilePayload {
  fullName: string;
  phone: string;
  telegram: string;
  email: string;
  language: "Türkmençe (TM)" | "Rusça (RU)";
  notifications: AccountantProfileResponse["notifications"];
}

// ============================================================================
// 6. HR / Otdel Kadr Panel DTOs (Kernels 39 - 46)
// ============================================================================

export type HrDepartmentKey = "sales" | "office" | "delivery";
export type HrEmployeeStatus = "Aktiw" | "Synagda" | "Rugsatda";
export type HrAttendanceStatus = "Işde" | "Ýolda" | "Gijikdi" | "Rugsatda";
export type HrTabelStatus = "Wagtynda" | "Ýolda" | "Gijikdi" | "Rugsatda";

export interface HrEmployee {
  id: string;
  code: string;
  fullName: string;
  shortName: string;
  roleTitle: string;
  roleBadge: string;
  department: HrDepartmentKey;
  hiredDate: string;
  hiredDateLong: string;
  contractType: "Möhletsiz" | "Synag 3 aý";
  contractNumber: string;
  docsComplete: boolean;
  status: HrEmployeeStatus;
  phone: string;
  birthDate: string;
  passport: string;
  documents: string[];
  // Daily attendance fields
  checkInTime: string;
  checkOutTime: string;
  workHours: string;
  attendanceMethod: string;
  dailyStatus: HrAttendanceStatus;
  tabelStatus: HrTabelStatus;
  lateMinutes?: number;
  // Payroll & KPI fields
  baseSalaryTmt: number;
  kpiPct: number;
  bonusTmt: number;
  advanceTmt: number;
  leaveRemainingDays: number;
}

export type HrLeaveCategory = "pending" | "approved" | "sick" | "order";
export type HrLeaveStatus = "Garaşýar" | "Tassyklanan" | "Ret edilen" | "Rugsatda";

export interface HrLeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  requestType: string;
  durationLabel: string;
  periodLabel: string;
  reason: string;
  category: HrLeaveCategory;
  status: HrLeaveStatus;
  isDocumentRequest?: boolean;
  quickSummary?: string;
}

export interface HrDashboardResponse {
  kpi: {
    totalEmployees: number;
    permanentCount: number;
    probationCount: number;
    presentToday: number;
    lateCount: number;
    onLeaveCount: number;
    openVacancies: number;
    totalCandidates: number;
    docsCompletionPct: number;
  };
  employees: HrEmployee[];
  pendingRequests: HrLeaveRequest[];
}

export interface HrEmployeesResponse {
  kpi: {
    totalEmployees: number;
    permanentCount: number;
    probationCount: number;
    completeDocsCount: number;
    probationHighlight: string;
    avgTenureYears: string;
    oldestSince: string;
  };
  employees: HrEmployee[];
}

export interface CreateHrEmployeePayload {
  fullName: string;
  roleTitle: string;
  department: HrDepartmentKey;
  phone: string;
  passport: string;
  birthDate?: string;
  contractType: "Möhletsiz" | "Synag 3 aý";
  baseSalaryTmt: number;
}

export interface UpdateHrEmployeePayload {
  fullName: string;
  roleTitle: string;
  phone: string;
  passport: string;
  birthDate: string;
  contractType: "Möhletsiz" | "Synag 3 aý";
  status: HrEmployeeStatus;
}

export interface HrAttendanceResponse {
  dateLabel: string;
  monthLabel: string;
  kpi: {
    presentToday: number;
    totalEmployees: number;
    attendancePct: number;
    onTimeCount: number;
    lateCount: number;
    lateHighlight: string;
    totalMonthlyHours: number;
    plannedMonthlyHours: number;
  };
  summary: {
    attendanceRatePct: number;
    workDays: number;
    totalLateEvents: number;
    leaveOrSickDays: number;
    approvedForAccountant: boolean;
  };
  schedule: {
    workStartRange: string;
    gracePeriod: string;
    trackingMethod: string;
  };
  records: HrEmployee[];
}

export interface AddHrAttendancePayload {
  employeeId: string;
  checkInTime: string;
  checkOutTime: string;
  attendanceMethod: string;
  tabelStatus: HrTabelStatus;
}

export interface HrLeaveDocumentsResponse {
  kpi: {
    pendingCount: number;
    onLeaveCount: number;
    onLeaveDetail: string;
    sickLeaveCount: number;
    monthlyOrdersCount: number;
  };
  tabCounts: {
    pending: number;
    approved: number;
    sick: number;
    orders: number;
  };
  requests: HrLeaveRequest[];
  balances: { employeeId: string; employeeName: string; remainingDays: number }[];
  templates: { id: string; title: string; format: string }[];
}

export interface CreateHrLeaveOrderPayload {
  employeeId: string;
  requestType: string;
  durationLabel: string;
  periodLabel: string;
  reason: string;
  category: HrLeaveCategory;
}

export type HrCandidateStatus = "Täze" | "Söhbetdeşlik" | "Kabul edildi" | "Ret edildi";

export interface HrCandidate {
  id: string;
  fullName: string;
  phone: string;
  vacancyId: string;
  vacancyTitle: string;
  experience: string;
  city: string;
  appliedDate: string;
  status: HrCandidateStatus;
  interviewAt?: string;
  resumeFile: string;
}

export interface HrVacancy {
  id: string;
  title: string;
  salaryLabel: string;
  candidatesCount: number;
  status: "Aktiw" | "Ýapyk";
}

export interface HrRecruitmentResponse {
  kpi: {
    openVacancies: number;
    vacancySummary: string;
    totalCandidates: number;
    newThisWeek: number;
    interviewsThisWeek: number;
    interviewScheduleNote: string;
    hiredThisMonth: number;
    hiredHighlight: string;
  };
  candidates: HrCandidate[];
  vacancies: HrVacancy[];
}

export interface CreateHrVacancyPayload {
  title: string;
  salaryLabel: string;
}

export interface HrPayrollKpiResponse {
  monthLabel: string;
  kpi: {
    totalBaseSalaryTmt: number;
    employeeCount: number;
    totalBonusTmt: number;
    avgKpiPct: number;
    turnoverPct: number;
  };
  departmentKpi: {
    salesPct: number;
    officePct: number;
    deliveryPct: number;
  };
  settlement: {
    attendanceApproved: boolean;
    kpiComplete: boolean;
    advancesRecorded: boolean;
    approvalStatus: "Garaşylýar" | "Buhgaltere ugradyldy" | "Tassyklanan";
  };
  items: HrEmployee[];
}

export interface HrSettingsResponse {
  kpi: {
    workHoursLabel: string;
    workDaysSub: string;
    contractTypesLabel: string;
    contractTypesSub: string;
    notificationsLabel: string;
    notificationsSub: string;
    securityLabel: string;
    securitySub: string;
  };
  workSchedule: {
    dailyHours: string;
    lateGracePeriod: string;
    tabelApprovalDay: string;
  };
  contractsAndLeave: {
    annualLeaveDays: string;
    probationPeriod: string;
    autoGenerateContract: boolean;
    autoNotifyBossOnLeave: boolean;
    autoWhatsappLateAlert: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    lastLogin: string;
  };
  notifications: {
    smsOnNewLeave: boolean;
    emailOnNewResume: boolean;
    soundOnDailyTabel: boolean;
  };
}

export interface HrProfileResponse {
  fullName: string;
  shortName: string;
  employeeCode: string;
  roleBadge: string;
  statusBadge: string;
  location: string;
  position: string;
  positionShort: string;
  tenureLabel: string;
  hiredDate: string;
  monthlyKpiPct: number;
  remainingLeaveDays: number;
  phone: string;
  email: string;
  birthDate: string;
  passport: string;
  contractNumber: string;
  schedule: string;
  salaryLabel: string;
  documents: string[];
  session: {
    currentSession: string;
    device: string;
    ipAddress: string;
    twoFactorLabel: string;
  };
  recentActivities: { id: string; text: string }[];
}

export interface UpdateHrProfilePayload {
  fullName: string;
  phone: string;
  email: string;
  schedule: string;
}
