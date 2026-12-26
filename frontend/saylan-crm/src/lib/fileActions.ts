import { Linking, Platform, Share } from "react-native";
import { useUiStore } from "@/store/uiStore";

export type Cell = string | number | boolean | null | undefined;

const toast = (message: string, type: "success" | "info" | "error") =>
  useUiStore.getState().showToast(message, type);

const isWeb = Platform.OS === "web" && typeof document !== "undefined";

function csvCell(value: Cell): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Excel runs text that starts with these characters as a formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeHtml(value: Cell): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function shareText(title: string, message: string) {
  try {
    await Share.share({ title, message });
  } catch {
    toast("Paýlaşyp bolmady", "error");
  }
}

/** Saves the rows as a CSV file that Excel opens. On a phone it opens the share sheet. */
export function exportCsv(name: string, headers: string[], rows: Cell[][]) {
  if (rows.length === 0) {
    toast("Ýüklemek üçin ýazgy ýok", "info");
    return;
  }
  const csv = [headers, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  if (!isWeb) {
    void shareText(name, csv);
    return;
  }
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`${rows.length} ýazgy Excel (CSV) faýlyna ýüklendi`, "success");
}

export interface PrintSection {
  heading?: string;
  /** Label and value pairs. */
  facts?: [string, Cell][];
  table?: { headers: string[]; rows: Cell[][] };
}

/** Opens the print window, where the user can also choose "Save as PDF". */
export function printDocument(title: string, sections: PrintSection[]) {
  if (!isWeb) {
    const text = sections
      .flatMap((s) => [
        s.heading ?? "",
        ...(s.facts ?? []).map(([k, v]) => `${k}: ${v ?? "-"}`),
        ...(s.table?.rows ?? []).map((r) => r.map((c) => c ?? "-").join(" | ")),
      ])
      .filter(Boolean)
      .join("\n");
    void shareText(title, `${title}\n${text}`);
    return;
  }
  const body = sections
    .map((s) => {
      const heading = s.heading ? `<h2>${escapeHtml(s.heading)}</h2>` : "";
      const facts = s.facts
        ? `<table class="facts">${s.facts
            .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v ?? "-")}</td></tr>`)
            .join("")}</table>`
        : "";
      const table = s.table
        ? `<table><thead><tr>${s.table.headers
            .map((h) => `<th>${escapeHtml(h)}</th>`)
            .join("")}</tr></thead><tbody>${s.table.rows
            .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>`
        : "";
      return heading + facts + table;
    })
    .join("");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.appendChild(frame);
  const page = frame.contentWindow;
  if (!page) {
    frame.remove();
    toast("Çap penjiresini açyp bolmady", "error");
    return;
  }
  page.document.write(`<!doctype html><html lang="tk"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
body{font:13px/1.45 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:19px;margin:0 0 2px}h2{font-size:14px;margin:18px 0 6px}
p{color:#555;margin:0 0 14px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left;vertical-align:top}
th{background:#f3f3f3}.facts th{width:38%}tr{break-inside:avoid}</style></head><body><h1>${escapeHtml(title)}</h1><p>Saýlan Mebel, ${escapeHtml(
    new Date().toLocaleString("ru-RU")
  )}</p>${body}</body></html>`);
  page.document.close();
  page.addEventListener("afterprint", () => frame.remove());
  page.focus();
  page.print();
}

async function openUrl(url: string, failMessage: string) {
  try {
    await Linking.openURL(url);
  } catch {
    toast(failMessage, "error");
  }
}

const digits = (phone?: string | null) => (phone ?? "").replace(/\D/g, "");

/** Opens WhatsApp with the text ready. Without a phone the user picks the chat. */
export function openWhatsApp(text: string, phone?: string | null) {
  void openUrl(
    `https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`,
    "WhatsApp açylmady"
  );
}

export function callPhone(phone?: string | null) {
  if (!digits(phone)) {
    toast("Telefon belgisi girizilmedik", "error");
    return;
  }
  void openUrl(`tel:+${digits(phone)}`, "Jaň edip bolmady");
}

export function sendSms(phone?: string | null) {
  if (!digits(phone)) {
    toast("Telefon belgisi girizilmedik", "error");
    return;
  }
  void openUrl(`sms:+${digits(phone)}`, "SMS penjiresi açylmady");
}

/** For buttons whose server side does not exist yet: say so, never claim success. */
export function notConnected(what: string) {
  toast(`${what}: serwer tarapy entek birikdirilmedi`, "info");
}

/** Lets the user choose a file (web). Resolves with null when nothing is chosen. */
export function pickFile(accept: string): Promise<File | null> {
  if (!isWeb) {
    toast("Faýl saýlamak häzirlikçe diňe web görnüşinde işleýär", "info");
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

/** Server message of a failed request, or the given text. */
export function apiErrorText(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  return fallback;
}

/** "12 000" -> 12000; null when the text is not a positive amount. */
export function parseAmount(text: string): number | null {
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Multipart body for requests that carry files. Empty values are left out. */
export function toFormData(fields: object): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    form.append(key, value instanceof Blob ? value : String(value));
  }
  return form;
}

export const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };
