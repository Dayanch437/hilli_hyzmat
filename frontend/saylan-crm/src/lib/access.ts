import { AuthUser, ROLE_ROUTES, UserRole } from "@/types/auth";

export type AccessAction = "view" | "edit" | "approve" | "export" | "delete";

/** Section id -> granted actions. A section without "view" is closed. */
export type AccessMap = Record<string, AccessAction[]>;

/** "cashier.z-report:approve" */
export type Permission = `${string}:${AccessAction}`;

export const ACCESS_ACTIONS: { key: AccessAction; label: string }[] = [
  { key: "view", label: "Görmek" },
  { key: "edit", label: "Üýtgetmek" },
  { key: "approve", label: "Tassyklamak" },
  { key: "export", label: "Ýüklemek / Çap" },
  { key: "delete", label: "Pozmak" },
];

export interface AccessSection {
  id: string;
  panel: UserRole;
  label: string;
  route: string;
  /** Only actions that exist on the screen. The Boss cannot switch what is not there. */
  actions: AccessAction[];
}

const V: AccessAction[] = ["view"];
const VE: AccessAction[] = ["view", "edit"];
const VA: AccessAction[] = ["view", "approve"];
const VX: AccessAction[] = ["view", "export"];
const VEA: AccessAction[] = ["view", "edit", "approve"];
const VEX: AccessAction[] = ["view", "edit", "export"];
const VAX: AccessAction[] = ["view", "approve", "export"];
const VEAX: AccessAction[] = ["view", "edit", "approve", "export"];

const PANELS: [UserRole, string, [string, string, AccessAction[]][]][] = [
  ["KOMMERSIYA_DIR", "commercial", [
    ["dashboard", "Esasy", VA],
    ["sellers", "Satyjylar", VEX],
    ["logo-tiger-operator", "Logo Tiger", VEAX],
    ["sales-pricing", "Bahalar", VEAX],
    ["customers", "Müşderiler", VEX],
    ["purchase-orders", "Buýruklar", VA],
    ["reports", "Hasabatlar", VEX],
  ]],
  ["SATYJY", "seller", [
    ["dashboard", "Esasy", VE],
    ["directives", "Görkezmeler", VE],
    ["checklist", "Gündelik iş", VE],
    ["sales", "Satuwlar & Zakazlar", VE],
    ["inventory", "Sklad & Bahalar", VX],
    ["bonuses", "Bonuslarym", VX],
  ]],
  ["KASSIR", "cashier", [
    ["dashboard", "Esasy", VEX],
    ["pending-payments", "Tölegler", VA],
    ["tiger-sync", "Logo Tiger", VEX],
    ["z-report", "Z-Atçot", VAX],
    ["checklist", "Check-list", VE],
    ["bonuses", "Bonuslarym", VX],
  ]],
  ["BUHGALTER", "accountant", [
    ["dashboard", "Esasy", VEX],
    ["accounts", "Hasaplar", VEX],
    ["sales-revenue", "Satuwlar", VEX],
    ["expenses", "Çykdajylar", VEX],
    ["payroll", "Aýlyklar", VEAX],
    ["tiger-sync", "Logo Tiger", VEX],
    ["reports-tax", "Hasabatlar", VEX],
  ]],
  ["SKLADCY", "warehouse", [
    ["dashboard", "Esasy", VEX],
    ["inventory", "Harytlar", VEX],
    ["movements", "Giriş & Çykyş", VEX],
    ["loading", "Ýüklemek", VEAX],
    ["logo-tiger", "Logo Tiger", VEX],
    ["audit", "Inwentarizasiýa", VEAX],
  ]],
  ["ELTIP_BERIJI", "delivery", [
    ["dashboard", "Esasy", VE],
    ["orders", "Sargytlar", VE],
    ["route", "Marşrut", VE],
    ["photos", "Fotolar", VEX],
    ["vehicle-tools", "Ulag & Gurallar", VE],
    ["bonuses", "Bonuslarym", VX],
  ]],
  ["HR", "hr", [
    ["dashboard", "Esasy", V],
    ["employees", "Işgärler", VEX],
    ["attendance", "Tabel", VEAX],
    ["leave-documents", "Rugsatlar", VEAX],
    ["recruitment", "Wakansiýalar", VEAX],
    ["payroll-kpi", "Aýlyk & KPI", VEX],
  ]],
  ["LOGISTIKACY", "logistics", [
    ["dashboard", "Esasy", VE],
    ["dispatch", "Şäheriçi Dostawka", VEAX],
    ["orders", "Sargytlar", VEX],
    ["invoices", "Inwoýslar", VEX],
    ["reconciliation", "Swerka", VEA],
    ["valuation", "Bahalandyrma", VEX],
    ["customs", "Gümrük", VEAX],
  ]],
  ["UPJUNCILIK", "procurement", [
    ["dashboard", "Esasy (Üpjünçilik)", VX],
    ["requests", "Sklad talaplary", VEX],
    ["orders", "Satyn alyş sargytlary", VEX],
    ["suppliers", "Üpjünçiler & Bahalar", VEX],
    ["payments", "Töleg & Hasap-faktura", VEX],
    ["receiving", "Kabul ediş & Sklad", VEAX],
  ]],
  ["TIGER_OPERATOR", "tiger-operator", [
    ["dashboard", "Tiger Nobaty", VE],
  ]],
  ["ONUMCILIK", "production", [
    ["dashboard", "Önümçilik & Ölçeg", VEAX],
  ]],
];

export const ACCESS_SECTIONS: AccessSection[] = PANELS.flatMap(([panel, path, list]) =>
  list.map(([key, label, actions]) => ({
    id: `${path}.${key}`,
    panel,
    label,
    route: `/${path}/${key}`,
    actions,
  }))
);

const SECTION_BY_ID = new Map(ACCESS_SECTIONS.map((s) => [s.id, s]));

export const ACCESS_PANELS = PANELS.map(([panel, path]) => ({
  panel,
  path,
  sections: ACCESS_SECTIONS.filter((s) => s.panel === panel),
}));

/**
 * Every request that needs a right of its own. ":x" is one path part.
 * What is missing here is either reading a screen, one's own account, or the Boss panel.
 * BACKEND_API_CONTRACT.md 2.4 holds the same table for the server.
 */
export const ACCESS_RULES: [string, Permission][] = [
  ["POST /accountant/transactions", "accountant.dashboard:edit"],
  ["POST /accountant/report/send", "accountant.dashboard:edit"],
  ["POST /accountant/accounts", "accountant.accounts:edit"],
  ["POST /accountant/transfers", "accountant.accounts:edit"],
  ["POST /accountant/revenue", "accountant.sales-revenue:edit"],
  ["POST /accountant/expenses", "accountant.expenses:edit"],
  ["POST /accountant/purchase-payments/:x/pay", "accountant.expenses:edit"],
  ["POST /accountant/payroll/advance", "accountant.payroll:edit"],
  ["POST /accountant/payroll/approve", "accountant.payroll:approve"],
  ["POST /accountant/tiger-sync/force", "accountant.tiger-sync:edit"],
  ["POST /accountant/tiger-sync/export", "accountant.tiger-sync:export"],
  ["POST /accountant/tax/submit", "accountant.reports-tax:edit"],

  ["POST /cashier/payments/manual", "cashier.dashboard:edit"],
  ["POST /cashier/payments/:x/accept", "cashier.pending-payments:approve"],
  ["POST /cashier/payments/:x/confirm", "cashier.pending-payments:approve"],
  ["POST /cashier/payments/:x/reject", "cashier.pending-payments:approve"],
  ["POST /cashier/tiger-sync", "cashier.tiger-sync:edit"],
  ["POST /cashier/tiger-sync/run", "cashier.tiger-sync:edit"],
  ["GET /cashier/tiger-sync/export", "cashier.tiger-sync:export"],
  ["GET /cashier/x-report", "cashier.z-report:view"],
  ["POST /cashier/z-report/close", "cashier.z-report:approve"],
  ["POST /cashier/checklist/:x/complete", "cashier.checklist:edit"],
  ["GET /cashier/bonuses/export-pdf", "cashier.bonuses:export"],

  ["POST /commercial/approvals/:x/approve", "commercial.dashboard:approve"],
  ["POST /commercial/approvals/:x/reject", "commercial.dashboard:approve"],
  ["POST /commercial/directives", "commercial.sellers:edit"],
  ["POST /commercial/sellers/:x/directive", "commercial.sellers:edit"],
  ["PATCH /commercial/sellers/:x/target", "commercial.sellers:edit"],
  ["POST /commercial/logo-tiger/sync", "commercial.logo-tiger-operator:edit"],
  ["POST /commercial/logo-tiger/refresh-prices", "commercial.logo-tiger-operator:edit"],
  ["POST /commercial/logo-tiger/price-lists/:x/approve", "commercial.logo-tiger-operator:approve"],
  ["POST /commercial/logo-tiger/price-lists/:x/reject", "commercial.logo-tiger-operator:approve"],
  ["PATCH /commercial/pricing/:x", "commercial.sales-pricing:edit"],
  ["POST /commercial/discounts/:x/decision", "commercial.sales-pricing:approve"],
  ["POST /commercial/customers", "commercial.customers:edit"],
  ["POST /commercial/contracts", "commercial.customers:edit"],
  ["POST /commercial/purchase-orders/:x/decision", "commercial.purchase-orders:approve"],
  ["POST /commercial/reports/send-to-boss", "commercial.reports:edit"],
  ["GET /commercial/reports/export", "commercial.reports:export"],

  ["PATCH /delivery/checklist/:x", "delivery.dashboard:edit"],
  ["PATCH /delivery/orders/:x/step", "delivery.orders:edit"],
  ["POST /delivery/orders/:x/complete", "delivery.orders:edit"],
  ["POST /delivery/orders/:x/signature", "delivery.orders:edit"],
  ["POST /delivery/orders/:x/photos", "delivery.photos:edit"],
  ["POST /delivery/route/optimize", "delivery.route:edit"],
  ["POST /delivery/tools/confirm", "delivery.vehicle-tools:edit"],
  ["POST /delivery/vehicle/report-issue", "delivery.vehicle-tools:edit"],
  ["GET /delivery/bonuses/export-pdf", "delivery.bonuses:export"],

  ["POST /hr/employees", "hr.employees:edit"],
  ["PATCH /hr/employees/:x", "hr.employees:edit"],
  ["POST /hr/attendance/mark", "hr.attendance:edit"],
  ["POST /hr/attendance/notify-late", "hr.attendance:edit"],
  ["PATCH /hr/attendance/schedule", "hr.attendance:edit"],
  ["POST /hr/attendance/approve-monthly", "hr.attendance:approve"],
  ["GET /hr/tabel/export", "hr.attendance:export"],
  ["POST /hr/leave-documents", "hr.leave-documents:edit"],
  ["POST /hr/documents/upload", "hr.leave-documents:edit"],
  ["POST /hr/requests/:x/:x", "hr.leave-documents:approve"],
  ["POST /hr/leaves/:x/:x", "hr.leave-documents:approve"],
  ["POST /hr/vacancies", "hr.recruitment:edit"],
  ["PATCH /hr/vacancies/:x", "hr.recruitment:edit"],
  ["POST /hr/candidates", "hr.recruitment:edit"],
  ["POST /hr/candidates/:x/:x", "hr.recruitment:approve"],
  ["POST /hr/payroll-kpi/send-to-accountant", "hr.payroll-kpi:edit"],

  ["POST /logistics/batches", "logistics.dashboard:edit"],
  ["POST /logistics/batches/:x/notify-warehouse", "logistics.reconciliation:edit"],
  ["POST /logistics/batches/:x/submit-valuation", "logistics.valuation:edit"],
  ["POST /logistics/orders", "logistics.orders:edit"],
  ["PATCH /logistics/orders/:x/stage", "logistics.orders:edit"],
  ["POST /logistics/invoices/upload", "logistics.invoices:edit"],
  ["PATCH /logistics/reconciliation/:x/items/:x", "logistics.reconciliation:edit"],
  ["POST /logistics/reconciliation/:x/discrepancy-act", "logistics.reconciliation:edit"],
  ["POST /logistics/reconciliation/:x/finalize", "logistics.reconciliation:approve"],
  ["POST /logistics/valuations/:x/submit-to-boss", "logistics.valuation:edit"],
  ["POST /logistics/valuations/:x/remind-boss", "logistics.valuation:edit"],
  ["POST /logistics/customs/expenses", "logistics.customs:edit"],
  ["PATCH /logistics/customs/:x/confirm-payment", "logistics.customs:approve"],

  ["POST /procurement/requests", "procurement.requests:edit"],
  ["POST /procurement/requests/merge-urgent", "procurement.requests:edit"],
  ["POST /procurement/requests/:x/convert-to-po", "procurement.orders:edit"],
  ["POST /procurement/orders", "procurement.orders:edit"],
  ["POST /procurement/orders/:x/quotes", "procurement.orders:edit"],
  ["PATCH /procurement/orders/:x/quotes", "procurement.orders:edit"],
  ["POST /procurement/orders/:x/submit-approval", "procurement.orders:edit"],
  ["POST /procurement/orders/:x/send-whatsapp", "procurement.orders:edit"],
  ["POST /procurement/suppliers", "procurement.suppliers:edit"],
  ["PATCH /procurement/suppliers/:x", "procurement.suppliers:edit"],
  ["POST /procurement/rfq", "procurement.suppliers:edit"],
  ["POST /procurement/rfq/broadcast", "procurement.suppliers:edit"],
  ["POST /procurement/payments/upload", "procurement.payments:edit"],
  ["POST /procurement/payments/:x/remind-approvers", "procurement.payments:edit"],
  ["POST /procurement/receiving", "procurement.receiving:edit"],
  ["POST /procurement/receiving/:x/discrepancy-act", "procurement.receiving:edit"],
  ["POST /procurement/receiving/:x/confirm-handover", "procurement.receiving:approve"],

  ["PATCH /seller/tasks/:x", "seller.checklist:edit"],
  ["PATCH /seller/checklist/:x/subtasks", "seller.checklist:edit"],
  ["POST /seller/checklist/:x/complete", "seller.checklist:edit"],
  ["PATCH /seller/directives/:x/status", "seller.directives:edit"],
  ["POST /seller/directives/:x/report", "seller.directives:edit"],
  ["POST /seller/quick-lead", "seller.dashboard:edit"],
  ["POST /seller/customers", "seller.dashboard:edit"],
  ["POST /seller/sales", "seller.sales:edit"],
  ["POST /seller/discount-requests", "seller.sales:edit"],
  ["GET /seller/bonuses/export-pdf", "seller.bonuses:export"],

  ["POST /warehouse/orders/:x/prepare", "warehouse.dashboard:edit"],
  ["POST /warehouse/supplier-order", "warehouse.dashboard:edit"],
  ["POST /warehouse/inbound", "warehouse.movements:edit"],
  ["POST /warehouse/movements", "warehouse.movements:edit"],
  ["GET /warehouse/movements/:x/waybill-pdf", "warehouse.movements:export"],
  ["POST /warehouse/inventory", "warehouse.inventory:edit"],
  ["PATCH /warehouse/inventory/:x/location", "warehouse.inventory:edit"],
  ["PATCH /warehouse/loading/:x/checklist", "warehouse.loading:edit"],
  ["POST /warehouse/loading/:x/dispatch", "warehouse.loading:approve"],
  ["POST /warehouse/logo-tiger/sync", "warehouse.logo-tiger:edit"],
  ["GET /warehouse/logo-tiger/export", "warehouse.logo-tiger:export"],
  ["POST /warehouse/audit/scan", "warehouse.audit:edit"],
  ["POST /warehouse/audit/:x/finalize", "warehouse.audit:approve"],

  ["POST /crm/tiger-queue/:x/entered", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/movements/:x/entered", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/finance/:x/entered", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/prices", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/prices/:x/entered", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/customers/:x/entered", "tiger-operator.dashboard:edit"],
  ["POST /crm/tiger-queue/contracts/:x/entered", "tiger-operator.dashboard:edit"],
];

const COMPILED_RULES = ACCESS_RULES.map(([route, permission]) => ({
  pattern: new RegExp(`^${route.replace(/:x/g, "[^/]+")}/?$`),
  literal: !route.includes(":x"),
  permission,
})).sort((a, b) => Number(b.literal) - Number(a.literal));

export function permissionForRequest(method: string, path: string): Permission | null {
  const key = `${method.toUpperCase()} ${path.split("?")[0]}`;
  return COMPILED_RULES.find((r) => r.pattern.test(key))?.permission ?? null;
}

type AccessUser = Pick<AuthUser, "role" | "panels" | "access">;

/**
 * Until the server sends `access`, a person keeps every section of their panels
 * and the server alone decides (403).
 */
export function can(user: AccessUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  if (user.role === "BOSS") return true;
  const [id, action] = permission.split(":") as [string, AccessAction];
  const section = SECTION_BY_ID.get(id);
  if (!section) return false;
  if (!user.access) {
    return (user.panels?.length ? user.panels : [user.role]).includes(section.panel);
  }
  const granted = user.access[id] ?? [];
  return granted.includes("view") && granted.includes(action);
}

export function sectionByPath(pathname: string): AccessSection | undefined {
  const [, path, key] = pathname.split("/");
  return SECTION_BY_ID.get(`${path}.${key}`);
}

export function allowedSections(user: AccessUser | null | undefined): AccessSection[] {
  return ACCESS_SECTIONS.filter((s) => can(user, `${s.id}:view`));
}

/** First screen after login. Null: the Boss has not given this person a panel yet. */
export function landingRoute(user: AccessUser): string | null {
  if (user.role === "BOSS" || !user.access) return ROLE_ROUTES[user.role];
  const sections = allowedSections(user);
  return (sections.find((s) => s.panel === user.role) ?? sections[0])?.route ?? null;
}

/** Every action of every section of one panel: the starting point of a built-in role. */
export function fullPanelAccess(panel: UserRole): AccessMap {
  return Object.fromEntries(
    ACCESS_SECTIONS.filter((s) => s.panel === panel).map((s) => [s.id, [...s.actions]])
  );
}

/** Turning "view" off closes the section, turning any other action on opens it. */
export function toggleAccess(map: AccessMap, id: string, action: AccessAction): AccessMap {
  const current = map[id] ?? [];
  const next = { ...map };
  if (current.includes(action)) {
    const rest = action === "view" ? [] : current.filter((a) => a !== action);
    if (rest.length) next[id] = rest;
    else delete next[id];
    return next;
  }
  const order = SECTION_BY_ID.get(id)?.actions ?? [];
  next[id] = order.filter((a) => a === "view" || a === action || current.includes(a));
  return next;
}

export function accessSummary(map: AccessMap): { sections: number; actions: number } {
  const lists = Object.entries(map).filter(([id, a]) => SECTION_BY_ID.has(id) && a.includes("view"));
  return { sections: lists.length, actions: lists.reduce((n, [, a]) => n + a.length, 0) };
}

export function accessPanels(map: AccessMap): UserRole[] {
  return ACCESS_PANELS.filter((p) =>
    p.sections.some((s) => map[s.id]?.includes("view"))
  ).map((p) => p.panel);
}

// ---------------------------------------------------------------------------
// The server's older 10 switches. They are sent next to `access`, so a server
// that does not know `access` yet still enforces the closest thing it has.
// ---------------------------------------------------------------------------

export type LegacyPermissions = Record<string, boolean>;

function legacyReadKeys(id: string): string[] {
  if (/\.(checklist|directives|bonuses)$/.test(id)) return [];
  if (id === "accountant.payroll") return ["cashRegister", "accountingPayroll"];
  if (id === "hr.payroll-kpi") return ["accountingPayroll"];
  if (id === "commercial.sales-pricing") return ["pricesDiscounts"];
  if (/tiger/.test(id)) {
    return ["logoTigerErp", ...(/^(cashier|accountant)/.test(id) ? ["cashRegister"] : []),
      ...(id.startsWith("warehouse") ? ["warehouseStock"] : [])];
  }
  if (/^(cashier|accountant)\./.test(id)) return ["cashRegister"];
  if (id === "seller.inventory" || /^(warehouse|procurement|logistics)\./.test(id)) {
    return ["warehouseStock"];
  }
  if (/^(seller|commercial)\./.test(id)) return ["salesOrders"];
  return [];
}

export function toLegacyPermissions(map: AccessMap): LegacyPermissions {
  const open = Object.entries(map).filter(([, a]) => a.includes("view"));
  const keys = new Set(open.flatMap(([id]) => legacyReadKeys(id)));
  const has = (...actions: AccessAction[]) =>
    open.some(([, a]) => actions.some((x) => a.includes(x)));
  const reads = ["salesOrders", "pricesDiscounts", "logoTigerErp", "warehouseStock",
    "cashRegister", "accountingPayroll"];
  return {
    ...Object.fromEntries(reads.map((k) => [k, keys.has(k)])),
    createEdit: has("edit", "approve"),
    exportExcelPdf: has("export"),
    deleteData: has("delete"),
    createPanel: false,
  };
}

/** What the 10 switches mean for a panel, shown while the server has no `access`. */
export function fromLegacyPermissions(panel: UserRole, p: LegacyPermissions): AccessMap {
  const allowed = (a: AccessAction) =>
    a === "view" ? true
      : a === "export" ? Boolean(p.exportExcelPdf)
      : a === "delete" ? Boolean(p.deleteData)
      : Boolean(p.createEdit);
  return Object.fromEntries(
    ACCESS_SECTIONS.filter((s) => s.panel === panel && legacyReadKeys(s.id).every((k) => p[k])).map(
      (s) => [s.id, s.actions.filter(allowed)]
    )
  );
}

// ---------------------------------------------------------------------------
// Who reports to whom
// ---------------------------------------------------------------------------

export const DEFAULT_MANAGER_ROLE: Record<UserRole, UserRole | null> = {
  BOSS: null,
  KOMMERSIYA_DIR: "BOSS",
  BUHGALTER: "BOSS",
  HR: "BOSS",
  LOGISTIKACY: "BOSS",
  SATYJY: "KOMMERSIYA_DIR",
  UPJUNCILIK: "KOMMERSIYA_DIR",
  KASSIR: "BUHGALTER",
  SKLADCY: "LOGISTIKACY",
  ELTIP_BERIJI: "SKLADCY",
  TIGER_OPERATOR: "KOMMERSIYA_DIR",
  ONUMCILIK: "BOSS",
};
