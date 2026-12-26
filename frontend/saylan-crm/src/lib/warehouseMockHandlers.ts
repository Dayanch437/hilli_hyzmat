import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { dayLabel, labelToIso } from "@/lib/dates";
import {
  AuditFinalizePayload,
  AuditScanPayload,
  CreateSupplierOrderPayload,
  CreateWarehouseInboundPayload,
  CreateWarehouseInventoryPayload,
  CreateWarehouseMovementPayload,
  PrepareWarehouseOrderPayload,
  UpdateLoadingChecklistPayload,
  UpdateWarehouseLocationPayload,
  UpdateWarehouseProfilePayload,
  UpdateWarehouseSettingsPayload,
  WarehouseAuditResponse,
  WarehouseDashboardResponse,
  WarehouseInventoryItem,
  WarehouseInventoryResponse,
  WarehouseInventoryStatus,
  WarehouseLoadingOrder,
  WarehouseLoadingResponse,
  WarehouseLowStockItem,
  WarehouseMovementItem,
  WarehouseMovementRecord,
  WarehouseMovementsResponse,
  WarehouseOrderItem,
  WarehouseProfileResponse,
  WarehouseSettingsResponse,
  WarehouseTigerStatusResponse,
  WarehouseTigerSyncLog,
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
let totalStockTypesState = 48;
let reservedStockCountState = 24;
let todayInCountState = 12;
let todayOutCountState = 5;
let monthlyMovementsTotalState = 184;
let monthlyInCountState = 112;
let monthlyOutCountState = 72;
let loadedTodayCountState = 3;
let tigerAutoSyncEnabledState = true;
let tigerLastSyncTimeState = "08:45";
let auditPhysicalOverrides: Record<string, number> = {};
let auditStatusLabelState = "Tamamlandy";
let auditActNumberState = "#INV-2026-12";
let auditIdState = "INV-2026-12";

let warehouseSettingsState: WarehouseSettingsResponse = {
  selectedWarehouse: "01 — Baş Mebel Sklady (Aşgabat)",
  minStockWarning: "Her harytdan azyndan 5 sany (Duýduryş)",
  zoneLayout: "3 Zolak (A, B, C) • 48 Polka ýeri",
  scannerMode: "Simsiz Bluetooth / Mobil kamera",
  labelPrinter: "Zebra TLP 2824 Plus (Ammar 1)",
  autoPrintBarcodeOnInbound: true,
  autoPrepareWaybillOnLoad: true,
  notifyTigerOnLowStock: true,
  twoFactorWhatsapp: true,
  autoSyncWaybills: true,
  syncEvery15Min: true,
  lastLoginText: "Soňky giriş: Şu gün 08:30 • Sklad Wi-Fi",
  apiServer: "192.168.1.50 (Tiger ERP)",
  warehouseCode: "01 — Baş Ammar",
};

let warehouseProfileState: WarehouseProfileResponse = {
  fullName: "Myrat Berdiýew",
  roleBadge: "Skladçy (Ammar müdiri)",
  statusBadge: "• Işde (Aktiw)",
  employeeId: "#SK-031",
  location: "Aşgabat, Türkmenistan",
  kpi: {
    positionTitle: "Ammar müdiri (Skladçy)",
    positionSub: "Baş Mebel Sklady • 2023-den bäri",
    tenureText: "3 ýyl 11 aý",
    tenureSub: "Işe başlan senesi: 20.01.2023",
    monthlyKpi: "97.4%",
    monthlyKpiSub: "Ýokary görkeziji • Dekabr",
    leaveDaysText: "12 gün galdy",
    leaveDaysSub: "Ýyllyk rugsat galyndysy",
  },
  details: {
    fullName: "Myrat Berdiýew",
    position: "Ammar müdiri (Skladçy)",
    phone: "+993 62 55-44-33",
    email: "myrat.b@saylanmebel.com",
    birthDate: "05.08.1991",
    passport: "I-AŞ № 342819",
    contract: "№ SK-031/2023 (Möhletsiz)",
    schedule: "08:30 – 19:00 (Duşenbe – Şenbe)",
    salary: "4 800 TMT + Sklad Bonus",
    warehouse: "01 — Baş Mebel Sklady",
  },
  documents: [
    {
      id: "doc-1",
      title: "Pasport nusgasy (Skan, PDF)",
      fileName: "myrat-pasport-sk-031.pdf",
    },
    {
      id: "doc-2",
      title: "Zähmet şertnamasy (PDF)",
      fileName: "zahmet-sertnamasy-sk-031.pdf",
    },
    {
      id: "doc-3",
      title: "Maddy jogapkärçilik şertnamasy (PDF)",
      fileName: "maddy-jogapkarcilik-sk-031.pdf",
    },
  ],
  session: {
    currentSession: "Şu gün, 08:30 • Sklad Wi-Fi (Aşgabat)",
    device: "Lenovo ThinkPad / Chrome (Aktiw)",
    ipAddress: "95.85.114.28",
    twoFactorStatus: "Tassyklanan • WhatsApp",
  },
  recentActivities: [
    {
      id: "act-1",
      text: "Şu gün 14:20 — #SK-842 giriş nakladnoýyny tassyklady",
    },
    {
      id: "act-2",
      text: "Şu gün 13:10 — Sargyt #1026 ulaga ýükledi (Serdar N.)",
    },
    {
      id: "act-3",
      text: "Şu gün 08:45 — Logo Tiger ERP galyndysyny deňeşdirdi",
    },
    {
      id: "act-4",
      text: "15 Dek 17:30 — Dekabr inwentarizasiýasyny tamamlady",
    },
  ],
};
let tigerSyncLogsState: WarehouseTigerSyncLog[] = [
  {
    id: "log-1",
    time: "Şu gün 08:45",
    message: "48 görnüş haryt we 184 nakladnoý 100% gabat geldi (0 tapawut)",
    status: "success",
  },
  {
    id: "log-2",
    time: "Şu gün 08:30",
    message: "Awtomatiki 15 minutlyk Logo Tiger v3 API barlagy tamamlandy",
    status: "info",
  },
  {
    id: "log-3",
    time: "Düýn 18:00",
    message: "Günlük sklad ýapylgyşy Logo Tiger ERP-a geçirildi",
    status: "success",
  },
];

let warehouseLoadingOrdersState: WarehouseLoadingOrder[] = [
  {
    id: "1024",
    orderCode: "#1024",
    title: "Sargyt #1024 • Ugolok Diwan Loft (Çal)",
    sku: "SKU-402",
    piecesText: "3 bölek",
    zone: "A-Zolagy • P-04",
    shelfDetail: "A-Zolagy • Polka P-04",
    driverName: "Serdar N.",
    driverPhone: "+993 65 44-66-88",
    vehicleLabel: "Toyota HiAce (10-AG-345)",
    vehiclePlate: "10-AG-345",
    customerLabel: "Gurban B. (+993 65 12-34-56)",
    address: "30-njy mkr, jaý 12, kw. 44",
    paymentStatusText: "✓ Kassada tassyklanan (#0989)",
    status: "Taýýarlanýar",
    checklist: [
      { id: "c1", label: "Polkadan çykaryldy (A-Zolagy • P-04)", checked: true },
      { id: "c2", label: "3 bölek we furnitura toplumy barlandy", checked: true },
      { id: "c3", label: "Gorag plýonkasy bilen gaplandy", checked: true },
      {
        id: "c4",
        label: "Ulaga ýüklemek (Barcode / QR tassyklama)",
        checked: false,
      },
    ],
    driverConfirmText: "Eltip beriji kabul ediş tassyklamasy: Serdar N. — Garaşylýar",
  },
  {
    id: "1025",
    orderCode: "#1025",
    title: "Sargyt #1025 • Ýatylýan mebel MDF",
    sku: "SKU-118",
    piecesText: "1 toplum",
    zone: "B-Zolagy • P-12",
    shelfDetail: "B-Zolagy • Polka P-12",
    driverName: "Serdar N.",
    driverPhone: "+993 65 44-66-88",
    vehicleLabel: "Toyota HiAce (10-AG-345)",
    vehiclePlate: "10-AG-345",
    customerLabel: "Berdiýewa G. (+993 65 55-21-90)",
    address: "Mir 7/2, jaý 18, kw. 11",
    paymentStatusText: "✓ Kassada tassyklanan (#0991)",
    status: "Bron edildi",
    checklist: [
      { id: "c1", label: "Polkadan çykaryldy (B-Zolagy • P-12)", checked: true },
      { id: "c2", label: "MDF paneller we furnitura barlandy", checked: false },
      { id: "c3", label: "Gorag plýonkasy bilen gaplandy", checked: false },
      {
        id: "c4",
        label: "Ulaga ýüklemek (Barcode / QR tassyklama)",
        checked: false,
      },
    ],
    driverConfirmText: "Eltip beriji kabul ediş tassyklamasy: Serdar N. — Garaşylýar",
  },
  {
    id: "1027",
    orderCode: "#1027",
    title: "Sargyt #1027 • Tumboçka MDF (2 sany)",
    sku: "SKU-310",
    piecesText: "2 sany",
    zone: "B-Zolagy • P-08",
    shelfDetail: "B-Zolagy • Polka P-08",
    driverName: "Döwlet G.",
    driverPhone: "+993 65 31-90-14",
    vehicleLabel: "Toyota HiAce (12-AG-118)",
    vehiclePlate: "12-AG-118",
    customerLabel: "Ataýew R. (+993 65 81-20-33)",
    address: "Parahat 4/1, jaý 5, kw. 28",
    paymentStatusText: "✓ Kassada tassyklanan (#0994)",
    status: "Garaşylýar",
    checklist: [
      { id: "c1", label: "Polkadan çykaryldy (B-Zolagy • P-08)", checked: false },
      { id: "c2", label: "2 sany tumboçka we tutawaçlar barlandy", checked: false },
      { id: "c3", label: "Gorag plýonkasy bilen gaplandy", checked: false },
      {
        id: "c4",
        label: "Ulaga ýüklemek (Barcode / QR tassyklama)",
        checked: false,
      },
    ],
    driverConfirmText: "Eltip beriji kabul ediş tassyklamasy: Döwlet G. — Garaşylýar",
  },
  {
    id: "1026",
    orderCode: "#1026",
    title: "Sargyt #1026 • Aşhana stoly (6 oturgyç)",
    sku: "SKU-205",
    piecesText: "1 toplum",
    zone: "C-Zolagy • P-02",
    shelfDetail: "C-Zolagy • Polka P-02",
    driverName: "Serdar N.",
    driverPhone: "+993 65 44-66-88",
    vehicleLabel: "Toyota HiAce (10-AG-345)",
    vehiclePlate: "10-AG-345",
    customerLabel: "Orazow D. (+993 65 73-40-18)",
    address: "11-nji mkr, jaý 24, kw. 7",
    paymentStatusText: "✓ Kassada tassyklanan (#0986)",
    status: "Ýüklendi ✓",
    checklist: [
      { id: "c1", label: "Polkadan çykaryldy (C-Zolagy • P-02)", checked: true },
      { id: "c2", label: "Stol we 6 oturgyç barlandy", checked: true },
      { id: "c3", label: "Gorag plýonkasy bilen gaplandy", checked: true },
      {
        id: "c4",
        label: "Ulaga ýüklemek (Barcode / QR tassyklama)",
        checked: true,
      },
    ],
    driverConfirmText:
      "Eltip beriji kabul ediş tassyklamasy: Serdar N. — Tassyklanyldy ✓",
  },
];

let warehouseMovementsLedgerState: WarehouseMovementRecord[] = [
  {
    id: "SK-842",
    dateTime: "17.12 • 14:20",
    code: "#SK-842",
    type: "in",
    productName: "Ugolok Diwan Loft (Çal)",
    sku: "SKU-402",
    sourceOrOrder: "MDF-Turkmen (Üpjünçi)",
    quantityText: "+4 sany",
    quantityNum: 4,
    zone: "A-Zolagy • P-04",
    waybillNo: "#NK-2026-842",
    status: "Kabul edildi",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: true,
  },
  {
    id: "SK-841",
    dateTime: "17.12 • 13:10",
    code: "#SK-841",
    type: "out",
    productName: "Aşhana stoly (6 oturgyç)",
    sku: "SKU-205",
    sourceOrOrder: "Sargyt #1026 (Serdar N.)",
    quantityText: "-1 toplum",
    quantityNum: 1,
    zone: "C-Zolagy • P-02",
    waybillNo: "#NK-2026-841",
    status: "Ýüklendi",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: true,
  },
  {
    id: "SK-840",
    dateTime: "17.12 • 11:45",
    code: "#SK-840",
    type: "in",
    productName: "Tumboçka MDF",
    sku: "SKU-310",
    sourceOrOrder: "Furnitura-Mebel",
    quantityText: "+8 sany",
    quantityNum: 8,
    zone: "B-Zolagy • P-08",
    waybillNo: "#NK-2026-840",
    status: "Kabul edildi",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: true,
  },
  {
    id: "SK-839",
    dateTime: "17.12 • 10:30",
    code: "#SK-839",
    type: "out",
    productName: "Ýatylýan mebel MDF",
    sku: "SKU-118",
    sourceOrOrder: "Sargyt #1025 (Serdar N.)",
    quantityText: "-1 toplum",
    quantityNum: 1,
    zone: "B-Zolagy • P-12",
    waybillNo: "#NK-2026-839",
    status: "Ýüklendi",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: true,
  },
  {
    id: "SK-838",
    dateTime: "17.12 • 09:15",
    code: "#SK-838",
    type: "out",
    productName: "Krowat MDF Premium",
    sku: "SKU-112",
    sourceOrOrder: "Sargyt #1023 (Döwlet G.)",
    quantityText: "-1 toplum",
    quantityNum: 1,
    zone: "A-Zolagy • P-09",
    waybillNo: "#NK-2026-838",
    status: "Ýüklendi",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: true,
  },
  {
    id: "SK-843",
    dateTime: "17.12 • 15:00",
    code: "#SK-843",
    type: "in",
    productName: "Şkaf-kupe 3 gapy Ak",
    sku: "SKU-501",
    sourceOrOrder: "MDF-Turkmen (Üpjünçi)",
    quantityText: "+3 sany",
    quantityNum: 3,
    zone: "B-Zolagy • P-01",
    waybillNo: "#NK-2026-843",
    status: "Garaşylýar",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: false,
  },
  {
    id: "SK-844",
    dateTime: "17.12 • 15:30",
    code: "#SK-844",
    type: "out",
    productName: "Ugolok Diwan Loft (Çal)",
    sku: "SKU-402",
    sourceOrOrder: "Sargyt #1024 (Serdar N.)",
    quantityText: "-1 toplum",
    quantityNum: 1,
    zone: "A-Zolagy • P-04",
    waybillNo: "#NK-2026-844",
    status: "Garaşylýar",
    dateKey: labelToIso(dayLabel()),
    syncedLogoTiger: false,
  },
];

let warehouseInventoryState: WarehouseInventoryItem[] = [
  {
    sku: "SKU-402",
    productName: "Ugolok Diwan Loft (Çal)",
    categoryLabel: "Ýumşak mebel",
    categoryKey: "sofas",
    zone: "A-Zolagy • P-04",
    zoneGroup: "A-Zolagy",
    stockCount: 2,
    reservedCount: 1,
    minLimit: 5,
    status: "Az galdy",
    logoTigerCode: "LT-DWN-402",
    lastInboundDate: "12 Dekabr 2026",
    barcode: "4830001004028",
    iconType: "sofa",
  },
  {
    sku: "SKU-118",
    productName: "Ýatylýan mebel MDF",
    categoryLabel: "Ýatylýan otag",
    categoryKey: "bedroom",
    zone: "B-Zolagy • P-12",
    zoneGroup: "B-Zolagy",
    stockCount: 8,
    reservedCount: 1,
    minLimit: 4,
    status: "Ýeterlik",
    logoTigerCode: "LT-YAT-118",
    lastInboundDate: "18 Dekabr 2026",
    barcode: "4830001001188",
    iconType: "bed",
  },
  {
    sku: "SKU-205",
    productName: "Aşhana stoly (6 oturgyç)",
    categoryLabel: "Aşhana",
    categoryKey: "kitchen",
    zone: "C-Zolagy • P-02",
    zoneGroup: "C-Zolagy",
    stockCount: 15,
    reservedCount: 2,
    minLimit: 5,
    status: "Ýeterlik",
    logoTigerCode: "LT-ASH-205",
    lastInboundDate: "20 Dekabr 2026",
    barcode: "4830001002055",
    iconType: "table",
  },
  {
    sku: "SKU-501",
    productName: "Şkaf-kupe 3 gapy Ak",
    categoryLabel: "Şkaflar",
    categoryKey: "cabinets",
    zone: "B-Zolagy • P-01",
    zoneGroup: "B-Zolagy",
    stockCount: 1,
    reservedCount: 0,
    minLimit: 4,
    status: "Az galdy",
    logoTigerCode: "LT-SKF-501",
    lastInboundDate: "10 Dekabr 2026",
    barcode: "4830001005018",
    iconType: "cabinet",
  },
  {
    sku: "SKU-310",
    productName: "Tumboçka MDF",
    categoryLabel: "Ýatylýan otag",
    categoryKey: "bedroom",
    zone: "B-Zolagy • P-08",
    zoneGroup: "B-Zolagy",
    stockCount: 18,
    reservedCount: 2,
    minLimit: 6,
    status: "Ýeterlik",
    logoTigerCode: "LT-TMB-310",
    lastInboundDate: "21 Dekabr 2026",
    barcode: "4830001003106",
    iconType: "cabinet",
  },
  {
    sku: "SKU-112",
    productName: "Krowat MDF Premium",
    categoryLabel: "Ýatylýan otag",
    categoryKey: "bedroom",
    zone: "A-Zolagy • P-09",
    zoneGroup: "A-Zolagy",
    stockCount: 3,
    reservedCount: 1,
    minLimit: 5,
    status: "Pes galyndy",
    logoTigerCode: "LT-KRW-112",
    lastInboundDate: "15 Dekabr 2026",
    barcode: "4830001001126",
    iconType: "bed",
  },
];

function computeInventoryStatus(
  stock: number,
  minLimit: number
): WarehouseInventoryStatus {
  if (stock <= 2) return "Az galdy";
  if (stock < minLimit) return "Pes galyndy";
  return "Ýeterlik";
}

function inferZoneGroup(zone: string): "A-Zolagy" | "B-Zolagy" | "C-Zolagy" {
  if (zone.startsWith("B-")) return "B-Zolagy";
  if (zone.startsWith("C-")) return "C-Zolagy";
  return "A-Zolagy";
}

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
        warehouseLoadingOrdersState = warehouseLoadingOrdersState.map((lo) =>
          lo.id === orderId
            ? {
                ...lo,
                status: "Ýüklendi ✓",
                checklist: lo.checklist.map((c) => ({ ...c, checked: true })),
                driverConfirmText: `Eltip beriji kabul ediş tassyklamasy: ${lo.driverName} — Tassyklanyldy ✓`,
              }
            : lo
        );
        return updatedOrder;
      }

      updatedOrder = { ...item, status: "Taýýarlanýar" };
      actionMessage = `${item.orderCode} ýüklemek üçin taýýarlanyp başlandy`;
      warehouseLoadingOrdersState = warehouseLoadingOrdersState.map((lo) =>
        lo.id === orderId && lo.status !== "Ýüklendi ✓"
          ? { ...lo, status: "Taýýarlanýar" }
          : lo
      );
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
    monthlyMovementsTotalState += 1;
    monthlyInCountState += 1;

    warehouseMovementsLedgerState = [
      {
        id: nextDocCode,
        dateTime: "17.12 • Häzir",
        code: `#${nextDocCode}`,
        type: "in",
        productName: newEntry.productName,
        sku: newEntry.sku,
        sourceOrOrder: body.supplier?.trim() || "Üpjünçi",
        quantityText: `+${qty} sany`,
        quantityNum: qty,
        zone: newEntry.zone,
        waybillNo: `#NK-2026-${nextDocCode.replace(/[^0-9]/g, "")}`,
        status: "Kabul edildi",
        dateKey: labelToIso(dayLabel()),
        syncedLogoTiger: true,
      },
      ...warehouseMovementsLedgerState,
    ];

    warehouseInventoryState = warehouseInventoryState.map((inv) => {
      if (inv.sku !== newEntry.sku) return inv;
      const nextStock = inv.stockCount + qty;
      return {
        ...inv,
        stockCount: nextStock,
        status: computeInventoryStatus(nextStock, inv.minLimit),
      };
    });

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

  // Kernel 48: Inventory list with query params
  if (method === "GET" && path === "/warehouse/inventory") {
    const params = (config.params ?? {}) as {
      category?: string;
      zone?: string;
      search?: string;
    };
    const category = (params.category ?? "all").trim();
    const zone = (params.zone ?? "all").trim();
    const search = (params.search ?? "").trim().toLowerCase();

    const filtered = warehouseInventoryState.filter((item) => {
      if (category === "low-stock" && item.status === "Ýeterlik") return false;
      if (
        category !== "all" &&
        category !== "low-stock" &&
        item.categoryKey !== category
      ) {
        return false;
      }
      if (zone !== "all" && item.zoneGroup !== zone) return false;
      if (search) {
        const hay =
          `${item.productName} ${item.sku} ${item.zone} ${item.categoryLabel} ${item.logoTigerCode}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const lowCount = warehouseInventoryState.filter(
      (i) => i.status !== "Ýeterlik"
    ).length;

    const payload: WarehouseInventoryResponse = {
      kpi: {
        totalStock: totalStockCountState,
        totalTypes: totalStockTypesState,
        availableStock: Math.max(
          0,
          totalStockCountState - reservedStockCountState
        ),
        reservedStock: reservedStockCountState,
        lowStockTypes: lowCount,
      },
      tabCounts: {
        all: totalStockTypesState,
        sofas: 14,
        bedroom: 12,
        kitchen: 10,
        lowStock: lowCount,
      },
      items: filtered,
    };

    return buildOk(config, payload);
  }

  // Kernel 48: Create new inventory product
  if (method === "POST" && path === "/warehouse/inventory") {
    const body = parseBody<CreateWarehouseInventoryPayload>(config.data);
    const stockCount = Math.max(0, Number(body.stockCount) || 1);
    const minLimit = Math.max(1, Number(body.minLimit) || 5);
    const sku =
      body.sku.trim() || `SKU-${600 + warehouseInventoryState.length}`;
    const zone = body.zone.trim() || "A-Zolagy • P-01";
    const iconType =
      body.categoryKey === "sofas"
        ? "sofa"
        : body.categoryKey === "bedroom"
          ? "bed"
          : body.categoryKey === "kitchen"
            ? "table"
            : "cabinet";

    const newItem: WarehouseInventoryItem = {
      sku,
      productName: body.productName.trim() || "Täze mebel harydy",
      categoryLabel: body.categoryLabel || "Ýumşak mebel",
      categoryKey: body.categoryKey || "sofas",
      zone,
      zoneGroup: inferZoneGroup(zone),
      stockCount,
      reservedCount: 0,
      minLimit,
      status: computeInventoryStatus(stockCount, minLimit),
      logoTigerCode:
        body.logoTigerCode?.trim() || `LT-MBL-${sku.replace(/[^0-9]/g, "") || "600"}`,
      lastInboundDate: "24 Dekabr 2026",
      barcode: `48300010${Math.floor(10000 + Math.random() * 89999)}`,
      iconType,
    };

    warehouseInventoryState = [newItem, ...warehouseInventoryState];
    totalStockCountState += stockCount;
    totalStockTypesState += 1;

    return buildOk(config, {
      success: true,
      message: `${newItem.productName} (${newItem.sku}) sklad sanawyna goşuldy`,
      item: newItem,
    });
  }

  // Kernel 48: Update inventory location or stock delta
  const locMatch = path.match(/^\/warehouse\/inventory\/([^/]+)\/location$/);
  if (method === "PATCH" && locMatch) {
    const sku = decodeURIComponent(locMatch[1]);
    const body = parseBody<UpdateWarehouseLocationPayload>(config.data);
    let updatedItem: WarehouseInventoryItem | null = null;
    let message = `${sku} täzelendi`;

    warehouseInventoryState = warehouseInventoryState.map((item) => {
      if (item.sku !== sku) return item;
      const nextZone = body.zone?.trim() ? body.zone.trim() : item.zone;
      const delta = Number(body.stockDelta) || 0;
      const nextStock = Math.max(0, item.stockCount + delta);

      if (delta !== 0) {
        totalStockCountState = Math.max(0, totalStockCountState + delta);
        if (delta > 0) todayInCountState += delta;
        message = `${item.productName} galyndysy täzelendi (${nextStock} sany)`;
      } else if (body.zone?.trim()) {
        message = `${item.productName} täze polka geçirildi: ${nextZone}`;
      }

      updatedItem = {
        ...item,
        zone: nextZone,
        zoneGroup: inferZoneGroup(nextZone),
        stockCount: nextStock,
        status: computeInventoryStatus(nextStock, item.minLimit),
        lastInboundDate: delta > 0 ? "24 Dekabr 2026" : item.lastInboundDate,
      };
      return updatedItem;
    });

    return buildOk(config, {
      success: true,
      message,
      item: updatedItem,
    });
  }

  // Kernel 49: Movements list
  if (method === "GET" && path === "/warehouse/movements") {
    const params = (config.params ?? {}) as {
      type?: string;
      date?: string;
      search?: string;
    };
    const type = (params.type ?? "all").trim();
    const date = (params.date ?? "all").trim();
    const search = (params.search ?? "").trim().toLowerCase();

    const filtered = warehouseMovementsLedgerState.filter((item) => {
      if (type === "pending") {
        if (item.status !== "Garaşylýar") return false;
      } else if (type === "in") {
        if (item.type !== "in" || item.status === "Garaşylýar") return false;
      } else if (type === "out") {
        if (item.type !== "out" || item.status === "Garaşylýar") return false;
      } else {
        // "all" shows completed movements first matching screenshot
        if (item.status === "Garaşylýar") return false;
      }

      if (date && date !== "all" && date !== "Ähli seneler" && item.dateKey !== date) {
        return false;
      }
      if (search) {
        const hay =
          `${item.code} ${item.waybillNo} ${item.productName} ${item.sku} ${item.sourceOrOrder}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const pendingCount = warehouseMovementsLedgerState.filter(
      (i) => i.status === "Garaşylýar"
    ).length;

    const payload: WarehouseMovementsResponse = {
      kpi: {
        todayIn: todayInCountState,
        todayInWaybills: 2,
        todayOut: todayOutCountState,
        todayOutOrders: todayOutCountState,
        monthlyTotal: monthlyMovementsTotalState,
        monthlyIn: monthlyInCountState,
        monthlyOut: monthlyOutCountState,
        logoTigerPercent: 100,
      },
      tabCounts: {
        all: todayInCountState + todayOutCountState,
        inCount: todayInCountState,
        outCount: todayOutCountState,
        pendingCount,
      },
      items: filtered,
    };

    return buildOk(config, payload);
  }

  // Kernel 49: Create movement
  if (method === "POST" && path === "/warehouse/movements") {
    const body = parseBody<CreateWarehouseMovementPayload>(config.data);
    const parsedQty = Math.max(
      1,
      Number(String(body.quantityText).replace(/[^0-9]/g, "")) || 1
    );
    const nextNum = 845 + warehouseMovementsLedgerState.length;
    const isIn = body.type === "in";
    const unit = body.quantityText.toLowerCase().includes("toplum")
      ? "toplum"
      : "sany";

    const newRecord: WarehouseMovementRecord = {
      id: `SK-${nextNum}`,
      dateTime: "17.12 • Häzir",
      code: `#SK-${nextNum}`,
      type: body.type,
      productName: body.productName,
      sku: body.sku,
      sourceOrOrder: body.sourceOrOrder,
      quantityText: `${isIn ? "+" : "-"}${parsedQty} ${unit}`,
      quantityNum: parsedQty,
      zone: body.zone || "A-Zolagy • P-04",
      waybillNo: body.waybillNo || `#NK-2026-${nextNum}`,
      status: isIn ? "Kabul edildi" : "Ýüklendi",
      dateKey: labelToIso(dayLabel()),
      syncedLogoTiger: Boolean(body.syncLogoTiger),
    };

    warehouseMovementsLedgerState = [
      newRecord,
      ...warehouseMovementsLedgerState,
    ];
    monthlyMovementsTotalState += 1;

    if (isIn) {
      todayInCountState += parsedQty;
      monthlyInCountState += 1;
      totalStockCountState += parsedQty;
    } else {
      todayOutCountState += parsedQty;
      monthlyOutCountState += 1;
      totalStockCountState = Math.max(0, totalStockCountState - parsedQty);
    }

    // Also update matching inventory item stock if present
    warehouseInventoryState = warehouseInventoryState.map((inv) => {
      if (inv.sku !== body.sku) return inv;
      const nextStock = isIn
        ? inv.stockCount + parsedQty
        : Math.max(0, inv.stockCount - parsedQty);
      return {
        ...inv,
        stockCount: nextStock,
        status: computeInventoryStatus(nextStock, inv.minLimit),
      };
    });

    return buildOk(config, {
      success: true,
      message: `${newRecord.code} (${isIn ? "Giriş" : "Çykyş"} ${newRecord.quantityText}) tassyklandy we galyndy täzelendi`,
      record: newRecord,
    });
  }

  // Kernel 49: Waybill PDF
  const waybillMatch = path.match(/^\/warehouse\/movements\/([^/]+)\/waybill-pdf$/);
  if (method === "GET" && waybillMatch) {
    const id = decodeURIComponent(waybillMatch[1]);
    return buildOk(config, {
      success: true,
      fileName: `nakladnoy-${id}.pdf`,
      message: `${id} nakladnoýy PDF görnüşinde taýýarlandy`,
    });
  }

  // Kernel 50: Loading orders list
  if (method === "GET" && path === "/warehouse/loading") {
    const preparing = warehouseLoadingOrdersState.filter(
      (o) => o.status === "Taýýarlanýar"
    ).length;
    const reserved = warehouseLoadingOrdersState.filter(
      (o) => o.status === "Bron edildi" || o.status === "Garaşylýar"
    ).length;
    const loaded = warehouseLoadingOrdersState.filter(
      (o) => o.status === "Ýüklendi ✓"
    ).length;

    const payload: WarehouseLoadingResponse = {
      kpi: {
        pendingOrders: warehouseLoadingOrdersState.length,
        packedOrders: Math.max(2, preparing + loaded),
        loadedToday: loadedTodayCountState,
        assignedVehicles: 2,
      },
      tabCounts: {
        all: warehouseLoadingOrdersState.length,
        preparing,
        reserved,
        loaded,
      },
      orders: warehouseLoadingOrdersState,
    };

    return buildOk(config, payload);
  }

  // Kernel 50: Scan/toggle box package (1/N..N/N)
  const scanPkgMatch = path.match(/^\/warehouse\/orders\/([^/]+)\/scan-package$/);
  if (method === "POST" && scanPkgMatch) {
    const orderId = decodeURIComponent(scanPkgMatch[1]);
    const body = parseBody<{ box_index: number; status?: "packed" | "missing" }>(config.data);
    warehouseLoadingOrdersState = warehouseLoadingOrdersState.map((order) => {
      if (order.id !== orderId || !order.packages) return order;
      return {
        ...order,
        packages: order.packages.map((p) =>
          p.boxIndex === body.box_index
            ? { ...p, status: body.status ?? "packed" }
            : p
        ),
      };
    });
    return buildOk(config, {
      success: true,
      message: `Korobka #${body.box_index} täzelendi`,
    });
  }

  // Kernel 50: Toggle checklist item
  const checklistMatch = path.match(/^\/warehouse\/loading\/([^/]+)\/checklist$/);
  if (method === "PATCH" && checklistMatch) {
    const orderId = decodeURIComponent(checklistMatch[1]);
    const body = parseBody<UpdateLoadingChecklistPayload>(config.data);

    warehouseLoadingOrdersState = warehouseLoadingOrdersState.map((order) => {
      if (order.id !== orderId) return order;
      const nextChecklist = order.checklist.map((item) =>
        item.id === body.itemId ? { ...item, checked: body.checked } : item
      );
      const checkedCount = nextChecklist.filter((i) => i.checked).length;
      const nextStatus =
        order.status === "Ýüklendi ✓"
          ? "Ýüklendi ✓"
          : checkedCount > 0
            ? "Taýýarlanýar"
            : order.status;

      return {
        ...order,
        checklist: nextChecklist,
        status: nextStatus,
      };
    });

    return buildOk(config, {
      success: true,
      message: "Ýükleme barlag sanawy täzelendi",
    });
  }

  // Kernel 50: Dispatch loading order
  const dispatchMatch = path.match(/^\/warehouse\/loading\/([^/]+)\/dispatch$/);
  if (method === "POST" && dispatchMatch) {
    const orderId = decodeURIComponent(dispatchMatch[1]);
    let dispatchedCode = `#${orderId}`;

    warehouseLoadingOrdersState = warehouseLoadingOrdersState.map((order) => {
      if (order.id !== orderId) return order;
      dispatchedCode = order.orderCode;
      if (order.status !== "Ýüklendi ✓") {
        loadedTodayCountState += 1;
      }
      return {
        ...order,
        status: "Ýüklendi ✓",
        checklist: order.checklist.map((c) => ({ ...c, checked: true })),
        driverConfirmText: `Eltip beriji kabul ediş tassyklamasy: ${order.driverName} — Tassyklanyldy ✓`,
      };
    });

    // Keep dashboard orders in sync
    warehouseOrdersState = warehouseOrdersState.map((o) =>
      o.id === orderId ? { ...o, status: "Ýüklendi ✓" } : o
    );

    return buildOk(config, {
      success: true,
      message: `Sargyt ${dispatchedCode} ulaga ýüklendi diýip bellenildi`,
    });
  }

  // Kernel 51: Logo Tiger status
  if (method === "GET" && path === "/warehouse/logo-tiger/status") {
    const rows = warehouseInventoryState.map((item) => ({
      sku: item.sku,
      productName: item.productName,
      logoTigerCode: item.logoTigerCode,
      warehouseQty: item.stockCount,
      tigerQty: item.stockCount,
      diff: 0,
      lastSync: `Şu gün ${tigerLastSyncTimeState}`,
      status: "Gabat gelýär" as const,
      iconType: item.iconType,
    }));

    const payload: WarehouseTigerStatusResponse = {
      kpi: {
        tigerStockCount: totalStockCountState,
        totalTypes: totalStockTypesState,
        matchPercent: 100,
        discrepancyCount: 0,
        syncedWaybills: monthlyMovementsTotalState,
        lastSyncLabel: `${tigerLastSyncTimeState} (Şu gün)`,
      },
      tabCounts: {
        discrepancies: 0,
        matched: totalStockTypesState,
        inboundWaybills: todayInCountState,
        outboundWaybills: todayOutCountState,
      },
      autoSyncEnabled: tigerAutoSyncEnabledState,
      integration: {
        apiStatusText: "Logo Tiger API: Baglanyşyk bar (Aktiw)",
        server: "192.168.1.50 (Logo Tiger v3)",
        warehouseCode: "01 — Baş Mebel Sklady",
        syncedSummary: `${totalStockTypesState} haryt, ${monthlyMovementsTotalState} nakladnoý`,
        errorSummary: "0 säwlik (Gabat gelýär)",
        autoSyncText: tigerAutoSyncEnabledState
          ? "Aktiw (Her 15 minutdan)"
          : "Öçürilen (El bilen)",
      },
      rows,
      inboundWaybills: warehouseMovementsLedgerState.filter(
        (m) => m.type === "in"
      ),
      outboundWaybills: warehouseMovementsLedgerState.filter(
        (m) => m.type === "out"
      ),
      logs: tigerSyncLogsState,
    };

    return buildOk(config, payload);
  }

  // Kernel 51: Logo Tiger manual sync / toggle auto-sync
  if (method === "POST" && path === "/warehouse/logo-tiger/sync") {
    const body = parseBody<{ toggleAutoSync?: boolean; verifyOnly?: boolean }>(
      config.data
    );
    if (body.toggleAutoSync) {
      tigerAutoSyncEnabledState = !tigerAutoSyncEnabledState;
      warehouseSettingsState = {
        ...warehouseSettingsState,
        syncEvery15Min: tigerAutoSyncEnabledState,
      };
      return buildOk(config, {
        success: true,
        autoSyncEnabled: tigerAutoSyncEnabledState,
        message: tigerAutoSyncEnabledState
          ? "Awtomatiki sinkronizasiýa açyldy (her 15 minutdan)"
          : "Awtomatiki sinkronizasiýa wagtlaýyn öçürildi",
      });
    }

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    tigerLastSyncTimeState = `${hh}:${mm}`;
    tigerSyncLogsState = [
      {
        id: `log-${Date.now()}`,
        time: `Şu gün ${tigerLastSyncTimeState}`,
        message: body.verifyOnly
          ? "Logo Tiger galyndylary barlandy we tassyklanyldy (100% deň)"
          : "El bilen sinkronizasiýa üstünlikli tamamlandy (0 tapawut)",
        status: "success",
      },
      ...tigerSyncLogsState,
    ];

    return buildOk(config, {
      success: true,
      message: body.verifyOnly
        ? "Logo Tiger galyndylary barlandy we 100% tassyklanyldy"
        : `Logo Tiger ERP bilen sinkronizasiýa tamamlandy (${tigerLastSyncTimeState})`,
    });
  }

  // Kernel 51: Logo Tiger Excel export
  if (method === "GET" && path === "/warehouse/logo-tiger/export") {
    return buildOk(config, {
      success: true,
      fileName: "logo-tiger-sklad-nakladnoy.xlsx",
      message: "Logo Tiger nakladnoý hasabaty Excel (.xlsx) görnüşinde ýüklendi",
    });
  }

  // Kernel 52: Warehouse audit overview
  if (method === "GET" && path === "/warehouse/audit") {
    const rows = warehouseInventoryState.map((item) => {
      const physicalQty =
        auditPhysicalOverrides[item.sku] !== undefined
          ? auditPhysicalOverrides[item.sku]
          : item.stockCount;
      const diff = physicalQty - item.stockCount;
      return {
        sku: item.sku,
        productName: item.productName,
        zone: item.zone,
        zoneGroup: item.zoneGroup,
        systemQty: item.stockCount,
        physicalQty,
        diff,
        status:
          diff === 0 ? ("Gabat geldi" as const) : ("Tapawut bar" as const),
        iconType: item.iconType,
      };
    });

    const discrepancyCount = rows.filter((r) => r.diff !== 0).length;

    const payload: WarehouseAuditResponse = {
      auditId: auditIdState,
      actNumber: auditActNumberState,
      auditorName: "Myrat B. (Skladçy)",
      startedAt: "15.12.2026, 09:00",
      finishedAt: "15.12.2026, 17:30",
      auditDateLabel: "15 Dekabr 2026",
      kpi: {
        checkedCount: totalStockCountState,
        totalCount: totalStockCountState,
        discrepancyCount,
        statusLabel: auditStatusLabelState,
        lastAuditDate: "15.12.2026",
      },
      tabCounts: {
        all: totalStockTypesState,
        zoneA: 16,
        zoneB: 18,
        zoneC: 14,
        discrepancies: discrepancyCount,
      },
      rows,
    };

    return buildOk(config, payload);
  }

  // Kernel 52: Physical scan count update
  if (method === "POST" && path === "/warehouse/audit/scan") {
    const body = parseBody<AuditScanPayload>(config.data);
    const query = body.skuOrBarcode.trim().toLowerCase();
    const matched = warehouseInventoryState.find(
      (i) =>
        i.sku.toLowerCase() === query ||
        i.barcode.toLowerCase() === query ||
        i.productName.toLowerCase().includes(query)
    );

    if (!matched) {
      return buildOk(config, {
        success: false,
        message: `"${body.skuOrBarcode}" boýunça haryt tapylmady (Mysal: SKU-402)`,
      });
    }

    const qty = Math.max(0, Number(body.physicalQty) || 0);
    auditPhysicalOverrides[matched.sku] = qty;
    const diff = qty - matched.stockCount;

    return buildOk(config, {
      success: true,
      message:
        diff === 0
          ? `${matched.productName} (${matched.sku}): ${qty} sany — Gabat geldi ✓`
          : `${matched.productName} (${matched.sku}): ${qty} sany hasaba alyndy (Tapawut: ${diff > 0 ? `+${diff}` : diff})`,
    });
  }

  // Kernel 52: Finalize or start new audit
  const auditFinalizeMatch = path.match(/^\/warehouse\/audit\/([^/]+)\/finalize$/);
  if (method === "POST" && auditFinalizeMatch) {
    const body = parseBody<AuditFinalizePayload>(config.data);
    if (body.startNew) {
      auditStatusLabelState = "Dowam edýär";
      auditActNumberState = "#INV-2026-13";
      auditIdState = "INV-2026-13";
      return buildOk(config, {
        success: true,
        message: "Täze inwentarizasiýa (#INV-2026-13) başlandy",
      });
    }

    auditStatusLabelState = "Tamamlandy";
    return buildOk(config, {
      success: true,
      message: body.syncLogoTiger
        ? `Inwentarizasiýa (${auditActNumberState}) tassyklandy we Logo Tiger ERP-a geçirildi`
        : `Inwentarizasiýa (${auditActNumberState}) üstünlikli tamamlandy`,
    });
  }

  // Kernel 53: Warehouse settings
  if (method === "GET" && path === "/warehouse/settings") {
    return buildOk(config, warehouseSettingsState);
  }

  if (method === "PATCH" && path === "/warehouse/settings") {
    const body = parseBody<UpdateWarehouseSettingsPayload>(config.data);
    warehouseSettingsState = {
      ...warehouseSettingsState,
      ...body,
    };
    if (typeof body.syncEvery15Min === "boolean") {
      tigerAutoSyncEnabledState = body.syncEvery15Min;
    }
    return buildOk(config, {
      success: true,
      settings: warehouseSettingsState,
      message: "Sklad we ammar sazlamalary üstünlikli ýatda saklandy",
    });
  }

  if (method === "POST" && path === "/warehouse/logo-tiger/test-connection") {
    return buildOk(config, {
      success: true,
      latencyMs: 24,
      message:
        "Logo Tiger ERP (192.168.1.50) baglanyşygy üstünlikli barlandy (24 ms)",
    });
  }

  // Kernel 54: Warehouse profile
  if (method === "GET" && path === "/warehouse/profile") {
    return buildOk(config, warehouseProfileState);
  }

  if (method === "PATCH" && path === "/warehouse/profile") {
    const body = parseBody<UpdateWarehouseProfilePayload>(config.data);
    const nextFullName = body.fullName?.trim() || warehouseProfileState.fullName;
    const nextPhone = body.phone?.trim() || warehouseProfileState.details.phone;
    const nextEmail = body.email?.trim() || warehouseProfileState.details.email;

    warehouseProfileState = {
      ...warehouseProfileState,
      fullName: nextFullName,
      details: {
        ...warehouseProfileState.details,
        fullName: nextFullName,
        phone: nextPhone,
        email: nextEmail,
      },
    };

    return buildOk(config, {
      success: true,
      profile: warehouseProfileState,
      message: "Şahsy profil maglumatlary üstünlikli täzelendi",
    });
  }

  return null;
}
