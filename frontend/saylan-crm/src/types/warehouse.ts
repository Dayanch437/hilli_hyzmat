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
