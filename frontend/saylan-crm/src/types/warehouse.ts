export type WarehouseOrderStatus =
  | "Taýýarlanýar"
  | "Bron edildi"
  | "Ýüklendi ✓";

export type WarehouseFurnitureIconType = "sofa" | "bed" | "table" | "cabinet";

export interface WarehouseOrderItem {
  id: string;
  orderCode: string;
  sku: string;
  productName: string;
  variant: string;
  zone: string;
  quantityText: string;
  status: WarehouseOrderStatus;
  iconType: WarehouseFurnitureIconType;
  driverName: string;
  customerName: string;
  waybillNo: string;
}

export interface WarehouseMovementItem {
  id: string;
  docCode: string;
  sku: string;
  productName: string;
  variant: string;
  zone: string;
  quantityText: string;
  type: "in" | "out";
  status: string;
  time: string;
  iconType: WarehouseFurnitureIconType;
}

export interface WarehouseLowStockItem {
  id: string;
  sku: string;
  productName: string;
  zone: string;
  remaining: number;
  remainingText: string;
  minLimit: number;
  severity: "critical" | "warning";
  ordered?: boolean;
}

export interface WarehouseDashboardKpi {
  totalStockCount: number;
  totalStockTypes: number;
  logoTigerSynced: boolean;
  pendingLoadingCount: number;
  lowStockTypesCount: number;
  todayInCount: number;
  todayOutCount: number;
}

export interface WarehouseDashboardResponse {
  kpi: WarehouseDashboardKpi;
  orders: WarehouseOrderItem[];
  inboundMovements: WarehouseMovementItem[];
  outboundMovements: WarehouseMovementItem[];
  lowStockItems: WarehouseLowStockItem[];
  logoTigerStatus: {
    syncedPercent: number;
    statusText: string;
    lastSyncTime: string;
  };
}

export interface PrepareWarehouseOrderPayload {
  action?: "prepare" | "load";
}

export interface CreateWarehouseInboundPayload {
  productName: string;
  sku: string;
  variant?: string;
  zone: string;
  quantity: number;
  supplier?: string;
}

export interface CreateSupplierOrderPayload {
  itemIds?: string[];
  note?: string;
}

export type WarehouseInventoryTabKey =
  | "all"
  | "sofas"
  | "bedroom"
  | "kitchen"
  | "low-stock";

export type WarehouseInventoryStatus =
  | "Az galdy"
  | "Ýeterlik"
  | "Pes galyndy";

export interface WarehouseInventoryItem {
  sku: string;
  productName: string;
  categoryLabel: string;
  categoryKey: "sofas" | "bedroom" | "kitchen" | "cabinets";
  zone: string;
  zoneGroup: "A-Zolagy" | "B-Zolagy" | "C-Zolagy";
  stockCount: number;
  reservedCount: number;
  minLimit: number;
  status: WarehouseInventoryStatus;
  logoTigerCode: string;
  lastInboundDate: string;
  barcode: string;
  iconType: WarehouseFurnitureIconType;
}

export interface WarehouseInventoryResponse {
  kpi: {
    totalStock: number;
    totalTypes: number;
    availableStock: number;
    reservedStock: number;
    lowStockTypes: number;
  };
  tabCounts: {
    all: number;
    sofas: number;
    bedroom: number;
    kitchen: number;
    lowStock: number;
  };
  items: WarehouseInventoryItem[];
}

export interface CreateWarehouseInventoryPayload {
  productName: string;
  sku: string;
  categoryLabel: string;
  categoryKey: "sofas" | "bedroom" | "kitchen" | "cabinets";
  zone: string;
  stockCount: number;
  minLimit: number;
  logoTigerCode?: string;
}

export interface UpdateWarehouseLocationPayload {
  zone?: string;
  stockDelta?: number;
}

export type WarehouseMovementsTabKey = "all" | "in" | "out" | "pending";

export interface WarehouseMovementRecord {
  id: string;
  dateTime: string;
  code: string;
  type: "in" | "out";
  productName: string;
  sku: string;
  sourceOrOrder: string;
  quantityText: string;
  quantityNum: number;
  zone: string;
  waybillNo: string;
  status: "Kabul edildi" | "Ýüklendi" | "Garaşylýar";
  dateKey: string;
  syncedLogoTiger: boolean;
}

export interface WarehouseMovementsResponse {
  kpi: {
    todayIn: number;
    todayInWaybills: number;
    todayOut: number;
    todayOutOrders: number;
    monthlyTotal: number;
    monthlyIn: number;
    monthlyOut: number;
    logoTigerPercent: number;
  };
  tabCounts: {
    all: number;
    inCount: number;
    outCount: number;
    pendingCount: number;
  };
  items: WarehouseMovementRecord[];
}

export interface CreateWarehouseMovementPayload {
  type: "in" | "out";
  productName: string;
  sku: string;
  sourceOrOrder: string;
  quantityText: string;
  zone: string;
  waybillNo: string;
  syncLogoTiger: boolean;
}

export type WarehouseLoadingStatus =
  | "Taýýarlanýar"
  | "Bron edildi"
  | "Garaşylýar"
  | "Ýüklendi ✓";

export type WarehouseLoadingTabKey = "all" | "preparing" | "reserved" | "loaded";

export interface WarehouseLoadingChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface WarehousePackageBox {
  boxIndex: number;
  boxTotal: number;
  barcode?: string;
  status: "missing" | "packed" | "loaded" | "damaged";
}

export interface ScanPackagePayload {
  box_index: number;
  barcode?: string;
  status?: "packed" | "missing";
}

export interface WarehouseOrderMultiStatus {
  payment?: string;
  production?: string;
  warehouse?: string;
  delivery?: string;
  tiger?: string;
}

export interface WarehouseLoadingOrder {
  id: string;
  orderCode: string;
  title: string;
  sku: string;
  piecesText: string;
  zone: string;
  shelfDetail: string;
  driverName: string;
  driverPhone: string;
  vehicleLabel: string;
  vehiclePlate: string;
  customerLabel: string;
  address: string;
  paymentStatusText: string;
  status: WarehouseLoadingStatus;
  checklist: WarehouseLoadingChecklistItem[];
  packages?: WarehousePackageBox[];
  statuses?: WarehouseOrderMultiStatus;
  driverConfirmText: string;
}

export interface WarehouseLoadingResponse {
  kpi: {
    pendingOrders: number;
    packedOrders: number;
    loadedToday: number;
    assignedVehicles: number;
  };
  tabCounts: {
    all: number;
    preparing: number;
    reserved: number;
    loaded: number;
  };
  orders: WarehouseLoadingOrder[];
}

export interface UpdateLoadingChecklistPayload {
  itemId: string;
  checked: boolean;
}

export type WarehouseTigerTabKey =
  | "discrepancies"
  | "matched"
  | "inbound"
  | "outbound";

export interface WarehouseTigerComparisonRow {
  sku: string;
  productName: string;
  logoTigerCode: string;
  warehouseQty: number;
  tigerQty: number;
  diff: number;
  lastSync: string;
  status: "Gabat gelýär" | "Tapawut bar";
  iconType: WarehouseFurnitureIconType;
}

export interface WarehouseTigerSyncLog {
  id: string;
  time: string;
  message: string;
  status: "success" | "info";
}

export interface WarehouseTigerStatusResponse {
  kpi: {
    tigerStockCount: number;
    totalTypes: number;
    matchPercent: number;
    discrepancyCount: number;
    syncedWaybills: number;
    lastSyncLabel: string;
  };
  tabCounts: {
    discrepancies: number;
    matched: number;
    inboundWaybills: number;
    outboundWaybills: number;
  };
  autoSyncEnabled: boolean;
  integration: {
    apiStatusText: string;
    server: string;
    warehouseCode: string;
    syncedSummary: string;
    errorSummary: string;
    autoSyncText: string;
  };
  rows: WarehouseTigerComparisonRow[];
  inboundWaybills: WarehouseMovementRecord[];
  outboundWaybills: WarehouseMovementRecord[];
  logs: WarehouseTigerSyncLog[];
}

export type WarehouseAuditTabKey =
  | "all"
  | "zone-a"
  | "zone-b"
  | "zone-c"
  | "discrepancies";

export interface WarehouseAuditRow {
  sku: string;
  productName: string;
  zone: string;
  zoneGroup: "A-Zolagy" | "B-Zolagy" | "C-Zolagy";
  systemQty: number;
  physicalQty: number;
  diff: number;
  status: "Gabat geldi" | "Tapawut bar";
  iconType: WarehouseFurnitureIconType;
}

export interface WarehouseAuditResponse {
  auditId: string;
  actNumber: string;
  auditorName: string;
  startedAt: string;
  finishedAt: string;
  auditDateLabel: string;
  kpi: {
    checkedCount: number;
    totalCount: number;
    discrepancyCount: number;
    statusLabel: string;
    lastAuditDate: string;
  };
  tabCounts: {
    all: number;
    zoneA: number;
    zoneB: number;
    zoneC: number;
    discrepancies: number;
  };
  rows: WarehouseAuditRow[];
}

export interface AuditScanPayload {
  skuOrBarcode: string;
  physicalQty: number;
}

export interface AuditFinalizePayload {
  syncLogoTiger: boolean;
  startNew?: boolean;
}

export interface WarehouseSettingsResponse {
  selectedWarehouse: string;
  minStockWarning: string;
  zoneLayout: string;
  scannerMode: string;
  labelPrinter: string;
  autoPrintBarcodeOnInbound: boolean;
  autoPrepareWaybillOnLoad: boolean;
  notifyTigerOnLowStock: boolean;
  twoFactorWhatsapp: boolean;
  autoSyncWaybills: boolean;
  syncEvery15Min: boolean;
  lastLoginText: string;
  apiServer: string;
  warehouseCode: string;
}

export type UpdateWarehouseSettingsPayload = Partial<WarehouseSettingsResponse>;

export interface WarehouseProfileDocument {
  id: string;
  title: string;
  fileName: string;
}

export interface WarehouseProfileActivityItem {
  id: string;
  text: string;
}

export interface WarehouseProfileResponse {
  fullName: string;
  roleBadge: string;
  statusBadge: string;
  employeeId: string;
  location: string;
  kpi: {
    positionTitle: string;
    positionSub: string;
    tenureText: string;
    tenureSub: string;
    monthlyKpi: string;
    monthlyKpiSub: string;
    leaveDaysText: string;
    leaveDaysSub: string;
  };
  details: {
    fullName: string;
    position: string;
    phone: string;
    email: string;
    birthDate: string;
    passport: string;
    contract: string;
    schedule: string;
    salary: string;
    warehouse: string;
  };
  documents: WarehouseProfileDocument[];
  session: {
    currentSession: string;
    device: string;
    ipAddress: string;
    twoFactorStatus: string;
  };
  recentActivities: WarehouseProfileActivityItem[];
}

export interface UpdateWarehouseProfilePayload {
  fullName?: string;
  phone?: string;
  email?: string;
}
