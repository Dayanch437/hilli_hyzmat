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
