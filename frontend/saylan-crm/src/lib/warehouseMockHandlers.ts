import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  CreateSupplierOrderPayload,
  CreateWarehouseInboundPayload,
  PrepareWarehouseOrderPayload,
  WarehouseDashboardResponse,
  WarehouseLowStockItem,
  WarehouseMovementItem,
  WarehouseOrderItem,
} from "@/types/warehouse";

function buildOk<T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: "OK",
    headers: {},
    config,
  };
}

function parseBody<T>(raw: unknown): T {
  if (!raw) return {} as T;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return raw as T;
}

let warehouseOrdersState: WarehouseOrderItem[] = [
  {
    id: "1024",
    orderCode: "#1024",
    sku: "SKU-402",
    productName: "Ugolok Diwan Loft",
    variant: "Çal",
    zone: "A-Zolagy • P-04",
    quantityText: "1 toplum",
    status: "Taýýarlanýar",
    iconType: "sofa",
    driverName: "Serdar N.",
    customerName: "Amanow B.",
    waybillNo: "NK-2026-1024",
  },
  {
    id: "1025",
    orderCode: "#1025",
    sku: "SKU-118",
    productName: "Ýatylýan mebel",
    variant: "MDF",
    zone: "B-Zolagy • P-12",
    quantityText: "1 toplum",
    status: "Bron edildi",
    iconType: "bed",
    driverName: "Merdan H.",
    customerName: "Berdiýewa G.",
    waybillNo: "NK-2026-1025",
  },
  {
    id: "1026",
    orderCode: "#1026",
    sku: "SKU-205",
    productName: "Aşhana stoly",
    variant: "6 oturgyç",
    zone: "C-Zolagy • P-02",
    quantityText: "1 toplum",
    status: "Ýüklendi ✓",
    iconType: "table",
    driverName: "Serdar N.",
    customerName: "Orazow D.",
    waybillNo: "NK-2026-1026",
  },
  {
    id: "1027",
    orderCode: "#1027",
    sku: "SKU-310",
    productName: "Tumboçka",
    variant: "MDF",
    zone: "B-Zolagy • P-08",
    quantityText: "2 sany",
    status: "Bron edildi",
    iconType: "cabinet",
    driverName: "Batyr A.",
    customerName: "Ataýew R.",
    waybillNo: "NK-2026-1027",
  },
];

let warehouseInboundState: WarehouseMovementItem[] = [
  {
    id: "in-01",
    docCode: "GR-412",
    sku: "SKU-402",
    productName: "Ugolok Diwan Loft",
    variant: "Çal",
    zone: "A-Zolagy • P-04",
    quantityText: "+4 toplum",
    type: "in",
    status: "Kabul edildi",
    time: "09:15",
    iconType: "sofa",
  },
  {
    id: "in-02",
    docCode: "GR-411",
    sku: "SKU-118",
    productName: "Ýatylýan mebel",
    variant: "MDF",
    zone: "B-Zolagy • P-12",
    quantityText: "+3 toplum",
    type: "in",
    status: "Kabul edildi",
    time: "09:40",
    iconType: "bed",
  },
  {
    id: "in-03",
    docCode: "GR-410",
    sku: "SKU-205",
    productName: "Aşhana stoly",
    variant: "6 oturgyç",
    zone: "C-Zolagy • P-02",
    quantityText: "+5 toplum",
    type: "in",
    status: "Kabul edildi",
    time: "10:20",
    iconType: "table",
  },
];

let warehouseOutboundState: WarehouseMovementItem[] = [
  {
    id: "out-01",
    docCode: "ÇK-209",
    sku: "SKU-205",
    productName: "Aşhana stoly",
    variant: "6 oturgyç",
    zone: "C-Zolagy • P-02",
    quantityText: "-1 toplum",
    type: "out",
    status: "Ýüklendi ✓",
    time: "11:05",
    iconType: "table",
  },
  {
    id: "out-02",
    docCode: "ÇK-208",
    sku: "SKU-501",
    productName: "Şkaf-kupe 3 gapy",
    variant: "Ak",
    zone: "A-Zolagy • P-09",
    quantityText: "-2 sany",
    type: "out",
    status: "Ýüklendi ✓",
    time: "10:12",
    iconType: "cabinet",
  },
  {
    id: "out-03",
    docCode: "ÇK-207",
    sku: "SKU-310",
    productName: "Tumboçka",
    variant: "MDF",
    zone: "B-Zolagy • P-08",
    quantityText: "-2 sany",
    type: "out",
    status: "Ýüklendi ✓",
    time: "09:30",
    iconType: "cabinet",
  },
];

let warehouseLowStockState: WarehouseLowStockItem[] = [
  {
    id: "low-01",
    sku: "SKU-402",
    productName: "Ugolok Diwan Loft (Çal)",
    zone: "A-Zolagy • P-04",
    remaining: 2,
    remainingText: "2 sany galdy",
    minLimit: 5,
    severity: "critical",
    ordered: false,
  },
  {
    id: "low-02",
    sku: "SKU-501",
    productName: "Şkaf-kupe 3 gapy Ak",
    zone: "A-Zolagy • P-09",
    remaining: 1,
    remainingText: "1 sany galdy",
    minLimit: 4,
    severity: "critical",
    ordered: false,
  },
  {
    id: "low-03",
    sku: "SKU-124",
    productName: "MDF Krowat Premium",
    zone: "B-Zolagy • P-06",
    remaining: 3,
    remainingText: "3 sany galdy",
    minLimit: 5,
    severity: "warning",
    ordered: false,
  },
];

let totalStockCountState = 342;
let todayInCountState = 12;
let todayOutCountState = 5;

function buildDashboardData(): WarehouseDashboardResponse {
  return {
    kpi: {
      totalStockCount: totalStockCountState,
      totalStockTypes: 48,
      logoTigerSynced: true,
      pendingLoadingCount: warehouseOrdersState.length,
      lowStockTypesCount: warehouseLowStockState.length,
      todayInCount: todayInCountState,
      todayOutCount: todayOutCountState,
    },
    orders: warehouseOrdersState,
    inboundMovements: warehouseInboundState,
    outboundMovements: warehouseOutboundState,
    lowStockItems: warehouseLowStockState,
    logoTigerStatus: {
      syncedPercent: 100,
      statusText: "Logo Tiger Sklad: 100% Gabat gelýär",
      lastSyncTime: "Şu gün, 14:25",
    },
  };
}

export function resolveWarehouseMockResponse(
  method: string,
  path: string,
  config: InternalAxiosRequestConfig
): AxiosResponse | null {
  if (method === "GET" && path === "/warehouse/dashboard") {
    return buildOk(config, buildDashboardData());
  }

  const prepareMatch = path.match(/^\/warehouse\/orders\/([^/]+)\/prepare$/);
  if (method === "POST" && prepareMatch) {
    const orderId = decodeURIComponent(prepareMatch[1]);
    const body = parseBody<PrepareWarehouseOrderPayload>(config.data);
    let updatedOrder: WarehouseOrderItem | null = null;
    let actionMessage = "Sargyt ýagdaýy täzelendi";

    warehouseOrdersState = warehouseOrdersState.map((item) => {
      if (item.id !== orderId) return item;
      const shouldLoad =
        body.action === "load" || item.status === "Taýýarlanýar";
      if (shouldLoad) {
        updatedOrder = { ...item, status: "Ýüklendi ✓" };
        todayOutCountState += 1;
        totalStockCountState = Math.max(0, totalStockCountState - 1);
        warehouseOutboundState = [
          {
            id: `out-${Date.now()}`,
            docCode: `ÇK-${210 + warehouseOutboundState.length}`,
            sku: item.sku,
            productName: item.productName,
            variant: item.variant,
            zone: item.zone,
            quantityText: `-${item.quantityText}`,
            type: "out",
            status: "Ýüklendi ✓",
            time: "Häzir",
            iconType: item.iconType,
          },
          ...warehouseOutboundState,
        ];
        actionMessage = `${item.orderCode} (${item.productName}) üstünlikli ýüklendi`;
        return updatedOrder;
      }

      updatedOrder = { ...item, status: "Taýýarlanýar" };
      actionMessage = `${item.orderCode} ýüklemek üçin taýýarlanyp başlandy`;
      return updatedOrder;
    });

    return buildOk(config, {
      success: true,
      message: actionMessage,
      order: updatedOrder,
    });
  }

  if (method === "POST" && path === "/warehouse/inbound") {
    const body = parseBody<CreateWarehouseInboundPayload>(config.data);
    const qty = Math.max(1, Number(body.quantity) || 1);
    const nextDocCode = `GR-${413 + warehouseInboundState.length}`;
    const newEntry: WarehouseMovementItem = {
      id: `in-${Date.now()}`,
      docCode: nextDocCode,
      sku: body.sku.trim() || "SKU-600",
      productName: body.productName.trim() || "Täze mebel harydy",
      variant: body.variant?.trim() || "Standart",
      zone: body.zone.trim() || "A-Zolagy • P-01",
      quantityText: `+${qty} sany`,
      type: "in",
      status: "Kabul edildi",
      time: "Häzir",
      iconType: "sofa",
    };

    warehouseInboundState = [newEntry, ...warehouseInboundState];
    totalStockCountState += qty;
    todayInCountState += qty;

    return buildOk(config, {
      success: true,
      message: `${newEntry.productName} (+${qty} sany) sklada kabul edildi (${nextDocCode})`,
      entry: newEntry,
    });
  }

  if (method === "POST" && path === "/warehouse/supplier-order") {
    const body = parseBody<CreateSupplierOrderPayload>(config.data);
    const targetIds = new Set(
      body.itemIds && body.itemIds.length > 0
        ? body.itemIds
        : warehouseLowStockState.map((i) => i.id)
    );
    warehouseLowStockState = warehouseLowStockState.map((item) =>
      targetIds.has(item.id) ? { ...item, ordered: true } : item
    );

    return buildOk(config, {
      success: true,
      message: `Üpjünçä ${targetIds.size} görnüş az galan haryt boýunça sargyt iberildi`,
    });
  }

  return null;
}
