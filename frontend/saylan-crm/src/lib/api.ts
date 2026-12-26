import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { router } from "expo-router";
import { API_BASE_URL, ENABLE_MOCK_FALLBACK } from "@/config/env";
import { resolveMockResponse } from "@/lib/mockInterceptor";
import { can, permissionForRequest } from "@/lib/access";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { AuthUser, LoginRequest, LoginResponse } from "@/types/auth";
import {
  AcceptCashierPaymentResponse,
  AccountantAccountItem,
  AccountantAccountsResponse,
  AccountantBalanceResponse,
  AccountantDashboardResponse,
  AccountantExpenseItem,
  AccountantExpensesResponse,
  AccountantPayrollEmployee,
  AccountantPayrollResponse,
  AccountantProfileResponse,
  AccountantReportItem,
  AccountantReportsTaxResponse,
  AccountantSaleRevenueItem,
  AccountantSalesRevenueResponse,
  AccountantSettingsResponse,
  AccountantTigerSyncResponse,
  AccountantTransaction,
  AccountingEntry,
  BossDashboardResponse,
  CashierBonusesResponse,
  CashierChecklistResponse,
  CashierChecklistTask,
  CashierDashboardResponse,
  CashierPendingPaymentsResponse,
  CashierPrinterTestResponse,
  CashierProfileResponse,
  CashierSettingsResponse,
  CashierTigerSyncDetailResponse,
  CashierTigerSyncExportResponse,
  CashierTigerSyncResponse,
  CashierXReportResponse,
  CashierZReportResponse,
  ChangePasswordPayload,
  ChecklistItem,
  CloseCashierZReportPayload,
  CloseCashierZReportResponse,
  CompleteCashierChecklistPayload,
  CompleteChecklistTaskPayload,
  ConfirmCashierPaymentPayload,
  CreateAccountantAccountPayload,
  CreateAccountantExpensePayload,
  CreateAccountantRevenuePayload,
  CreateAccountantTransactionPayload,
  CreateAccountantTransferPayload,
  CreateAccountantTransferResponse,
  CreateDirectivePayload,
  CreateDirectiveResponse,
  CreateManualCashierPaymentPayload,
  CreatePayrollAdvancePayload,
  CreateSellerQuickLeadPayload,
  CreateSellerQuickLeadResponse,
  CreateSellerSalePayload,
  CreateSellerSaleResponse,
  Directive,
  ExportBonusPdfResponse,
  InventoryItem,
  RejectCashierPaymentPayload,
  RejectCashierPaymentResponse,
  ReserveInventoryPayload,
  ReserveInventoryResponse,
  SaleOrder,
  SellerBonusesResponse,
  SellerChecklistResponse,
  SellerChecklistSubTask,
  SellerChecklistTask,
  SellerDashboardResponse,
  SellerDirectiveItem,
  SellerDirectivesResponse,
  SellerProfileResponse,
  SellerSalesResponse,
  SubmitAccountantTaxPayload,
  SubmitDirectiveReportPayload,
  UpdateAccountantProfilePayload,
  UpdateAccountantSettingsPayload,
  UpdateCashierProfilePayload,
  UpdateCashierSettingsPayload,
  UpdateSellerProfilePayload,
  UpdateSellerTaskPayload,
} from "@/types/crm";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Logo Tiger answers can take 5 s, so the client must wait longer than that.
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    "Accept-Language": "tk-TM",
  },
});

/** Stops a request the Boss has not allowed. The server checks the same table. */
function assertAllowed(config: InternalAxiosRequestConfig) {
  const permission = permissionForRequest(config.method ?? "get", config.url ?? "");
  const { token, user } = useAuthStore.getState();
  if (!permission || !token || can(user, permission)) return;
  const detail = "Bu amala Başlyk rugsat bermedi";
  throw new AxiosError(detail, "ERR_NO_ACCESS", config, null, {
    data: { detail, code: "no_access" },
    status: 403,
    statusText: "Forbidden",
    headers: {},
    config,
  });
}

apiClient.interceptors.request.use((config) => {
  assertAllowed(config);
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isHandlingUnauthorized = false;

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const isLoginAttempt = error.config?.url?.includes("/auth/login");

    if (status === 401 && !isLoginAttempt) {
      if (!isHandlingUnauthorized) {
        isHandlingUnauthorized = true;
        try {
          await useAuthStore.getState().clearSession();
          useUiStore
            .getState()
            .showToast("Sessiýaňyz tamamlandy. Täzeden ulgama giriň.", "warning");
          router.replace("/login");
        } finally {
          setTimeout(() => {
            isHandlingUnauthorized = false;
          }, 1500);
        }
      }
      return Promise.reject(error);
    }

    if (status === 403 && !isLoginAttempt) {
      // Reading without a right shows the error state of the screen, not a toast per query.
      if (error.config?.method === "get" && error.code !== "ERR_NO_ACCESS") {
        return Promise.reject(error);
      }
      const errData = error.response?.data as { detail?: string } | undefined;
      useUiStore
        .getState()
        .showToast(
          errData?.detail || "Bu sahypa girmäge ygtyýaryňyz ýok",
          "error"
        );
      return Promise.reject(error);
    }

    if (status === 409) {
      const errData = error.response?.data as
        | { code?: string; detail?: string }
        | undefined;
      const fallbackMsg =
        errData?.code === "order_state"
          ? "Sargyt ýagdaýy üýtgedi. Sanawy täzeläň."
          : "Bu mümkinçilik entek elýeterli däl.";
      useUiStore
        .getState()
        .showToast(errData?.detail || fallbackMsg, "warning");
      return Promise.reject(error);
    }

    if (status === 503) {
      const errData = error.response?.data as
        | { code?: string; detail?: string }
        | undefined;
      if (errData?.code === "tiger_unavailable") {
        useUiStore
          .getState()
          .showToast(
            errData.detail || "Logo Tiger serweri häzir jogap bermeýär.",
            "error"
          );
        return Promise.reject(error);
      }
    }

    // Structured 400ms mock interceptor fallback when enabled and live endpoints fail or are pending
    if (ENABLE_MOCK_FALLBACK) {
      const mockResponse = await resolveMockResponse(error);
      if (mockResponse) {
        return mockResponse;
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Helper for any non-contract endpoints that still supply an inline fallback.
 */
export async function fetchWithMockFallback<T>(
  requestFn: () => Promise<T>,
  mockData: T
): Promise<T> {
  try {
    return await requestFn();
  } catch (error) {
    const axiosErr = error as AxiosError;
    const status = axiosErr.response?.status;
    const code = (axiosErr.response?.data as { code?: string } | undefined)?.code;
    if (
      !ENABLE_MOCK_FALLBACK ||
      (status && [400, 401, 403, 409, 422, 429].includes(status)) ||
      (status === 503 && code === "tiger_unavailable")
    ) {
      throw error;
    }
    return mockData;
  }
}

// ============================================================================
// 1. Auth API
// ============================================================================

export async function loginRequest(payload: LoginRequest): Promise<LoginResponse> {
  const trimmedUsername = payload.username.trim();
  const normalizedUsername =
    /^\d[\d\s-]*$/.test(trimmedUsername) && !trimmedUsername.startsWith("993")
      ? `+993 ${trimmedUsername}`
      : trimmedUsername;

  try {
    const response = await apiClient.post<LoginResponse>("/auth/login", {
      username: normalizedUsername,
      password: payload.password,
    });
    return response.data;
  } catch (error) {
    const axiosErr = error as AxiosError<{ detail?: string }>;
    const status = axiosErr.response?.status;
    const serverDetail = axiosErr.response?.data?.detail;
    if (status === 400 || status === 401 || status === 403) {
      throw new Error(serverDetail || "Telefon belgi ýa-da parol nädogry");
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Telefon belgi ýa-da parol nädogry");
  }
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await apiClient.get<AuthUser>("/auth/me");
  return response.data;
}

// ============================================================================
// 2. Boss / Baslyk API
// ============================================================================

export async function fetchBossDashboard(): Promise<BossDashboardResponse> {
  const response = await apiClient.get<BossDashboardResponse>("/boss/dashboard");
  return response.data;
}

export async function fetchBossDirectives(): Promise<Directive[]> {
  const response = await apiClient.get<Directive[]>("/boss/directives");
  return response.data;
}

export async function createBossDirective(
  payload: CreateDirectivePayload
): Promise<CreateDirectiveResponse> {
  const response = await apiClient.post<CreateDirectiveResponse>(
    "/boss/directives",
    payload
  );
  return response.data;
}

// ============================================================================
// 3. Salesperson / Satyjy API
// ============================================================================

export async function fetchSellerDashboard(): Promise<SellerDashboardResponse> {
  const response = await apiClient.get<SellerDashboardResponse>(
    "/seller/dashboard"
  );
  return response.data;
}

export async function createSellerSale(
  payload: CreateSellerSalePayload
): Promise<CreateSellerSaleResponse> {
  const response = await apiClient.post<CreateSellerSaleResponse>(
    "/seller/sales",
    payload
  );
  return response.data;
}

export async function fetchSellerSales(): Promise<SellerSalesResponse> {
  const response = await apiClient.get<SellerSalesResponse>("/seller/sales");
  return response.data;
}

export async function createSellerQuickLead(
  payload: CreateSellerQuickLeadPayload
): Promise<CreateSellerQuickLeadResponse> {
  const response = await apiClient.post<CreateSellerQuickLeadResponse>(
    "/seller/quick-lead",
    payload
  );
  return response.data;
}

export async function logSellerCustomerVisit(payload: {
  type: "visit" | "inquiry";
  phone: string;
  item_id?: string;
}): Promise<{ success: boolean }> {
  const response = await apiClient.post<{ success: boolean }>(
    "/seller/customers",
    payload
  );
  return response.data;
}

export async function fetchSellerDirectives(): Promise<SellerDirectivesResponse> {
  const response = await apiClient.get<SellerDirectivesResponse>(
    "/seller/directives"
  );
  return response.data;
}

export async function updateSellerDirectiveStatus(
  id: string,
  status: Directive["status"] | SellerDirectiveItem["status"]
): Promise<{ success: boolean; directive?: Directive | SellerDirectiveItem }> {
  const response = await apiClient.patch<{
    success: boolean;
    directive?: Directive | SellerDirectiveItem;
  }>(`/seller/directives/${encodeURIComponent(id)}/status`, { status });
  return response.data;
}

export async function submitSellerDirectiveReport(
  id: string,
  payload: SubmitDirectiveReportPayload
): Promise<{ success: boolean; directive?: SellerDirectiveItem }> {
  const response = await apiClient.post<{
    success: boolean;
    directive?: SellerDirectiveItem;
  }>(`/seller/directives/${encodeURIComponent(id)}/report`, payload);
  return response.data;
}

export async function fetchInventoryList(params?: {
  category?: string;
  search?: string;
  status?: string;
}): Promise<InventoryItem[]> {
  const response = await apiClient.get<InventoryItem[]>("/inventory", {
    params,
  });
  return response.data;
}

export async function fetchInventoryByCode(
  code: string
): Promise<InventoryItem> {
  const response = await apiClient.get<InventoryItem>(
    `/inventory/${encodeURIComponent(code)}`
  );
  return response.data;
}

export async function reserveInventoryItem(
  payload: ReserveInventoryPayload
): Promise<ReserveInventoryResponse> {
  const response = await apiClient.post<ReserveInventoryResponse>(
    "/inventory/reserve",
    payload
  );
  return response.data;
}

export async function releaseInventoryReservation(
  reservationId: string
): Promise<{ success: boolean; message?: string }> {
  const response = await apiClient.delete<{ success: boolean; message?: string }>(
    `/inventory/reserve/${encodeURIComponent(reservationId)}`
  );
  return response.data;
}

export async function fetchSellerBonuses(): Promise<SellerBonusesResponse> {
  const response = await apiClient.get<SellerBonusesResponse>("/seller/bonuses");
  return response.data;
}

export async function exportSellerBonusesPdf(): Promise<ExportBonusPdfResponse> {
  const response = await apiClient.get<ExportBonusPdfResponse>(
    "/seller/bonuses/export-pdf"
  );
  return response.data;
}

export async function fetchSellerProfile(): Promise<SellerProfileResponse> {
  const response = await apiClient.get<SellerProfileResponse>("/seller/profile");
  return response.data;
}

export async function updateSellerProfile(
  payload: UpdateSellerProfilePayload
): Promise<{ success: boolean; profile: SellerProfileResponse }> {
  const response = await apiClient.patch<{
    success: boolean;
    profile: SellerProfileResponse;
  }>("/seller/profile", payload);
  return response.data;
}

export async function changeAuthPassword(
  payload: ChangePasswordPayload
): Promise<{ success: boolean }> {
  const response = await apiClient.post<{ success: boolean }>(
    "/auth/change-password",
    payload
  );
  return response.data;
}

export async function fetchSellerTasks(): Promise<ChecklistItem[]> {
  const response = await apiClient.get<ChecklistItem[]>("/seller/tasks");
  return response.data;
}

export async function fetchSellerChecklist(): Promise<SellerChecklistResponse> {
  const response = await apiClient.get<SellerChecklistResponse>(
    "/seller/checklist"
  );
  return response.data;
}

export async function updateSellerChecklistSubtasks(
  id: string,
  sub_tasks: SellerChecklistSubTask[]
): Promise<{ success: boolean; task?: SellerChecklistTask }> {
  const response = await apiClient.patch<{
    success: boolean;
    task?: SellerChecklistTask;
  }>(`/seller/checklist/${encodeURIComponent(id)}/subtasks`, { sub_tasks });
  return response.data;
}

export async function completeSellerChecklistTask(
  id: string,
  payload: CompleteChecklistTaskPayload
): Promise<{ success: boolean; task?: SellerChecklistTask }> {
  const response = await apiClient.post<{
    success: boolean;
    task?: SellerChecklistTask;
  }>(`/seller/checklist/${encodeURIComponent(id)}/complete`, payload);
  return response.data;
}

export async function updateSellerTask(
  id: string,
  payload: UpdateSellerTaskPayload
): Promise<{ success: boolean; task: ChecklistItem }> {
  const response = await apiClient.patch<{ success: boolean; task: ChecklistItem }>(
    `/seller/tasks/${encodeURIComponent(id)}`,
    payload
  );
  return response.data;
}

// ============================================================================
// 4. Accountant / Buhgalter API
// ============================================================================

export async function fetchAccountantDashboard(): Promise<AccountantDashboardResponse> {
  const response = await apiClient.get<AccountantDashboardResponse>(
    "/accountant/dashboard"
  );
  return response.data;
}

export async function fetchAccountantBalance(): Promise<AccountantBalanceResponse> {
  const response = await apiClient.get<AccountantBalanceResponse>(
    "/accountant/balance"
  );
  return response.data;
}

export async function fetchAccountantTransactions(): Promise<AccountantTransaction[]> {
  const response = await apiClient.get<AccountantTransaction[]>(
    "/accountant/transactions"
  );
  return response.data;
}

export async function createAccountantTransaction(
  payload: CreateAccountantTransactionPayload
): Promise<{ success: boolean; transaction: AccountantTransaction }> {
  const response = await apiClient.post<{
    success: boolean;
    transaction: AccountantTransaction;
  }>("/accountant/transactions", payload);
  return response.data;
}

export async function fetchAccountantTigerSync(): Promise<AccountantTigerSyncResponse> {
  const response = await apiClient.get<AccountantTigerSyncResponse>(
    "/accountant/tiger-sync"
  );
  return response.data;
}

export async function forceAccountantTigerSync(): Promise<{
  success: boolean;
  syncedAt: string;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    syncedAt: string;
    message: string;
  }>("/accountant/tiger-sync/force");
  return response.data;
}

export async function exportAccountantTigerReport(): Promise<{
  success: boolean;
  fileName: string;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    fileName: string;
    message: string;
  }>("/accountant/tiger-sync/export");
  return response.data;
}

export async function sendAccountantReportToBoss(): Promise<{
  success: boolean;
  sentAt: string;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    sentAt: string;
    message: string;
  }>("/accountant/report/send");
  return response.data;
}

export async function fetchAccountantAccounts(): Promise<AccountantAccountsResponse> {
  const response = await apiClient.get<AccountantAccountsResponse>(
    "/accountant/accounts"
  );
  return response.data;
}

export async function createAccountantTransfer(
  payload: CreateAccountantTransferPayload
): Promise<CreateAccountantTransferResponse> {
  const response = await apiClient.post<CreateAccountantTransferResponse>(
    "/accountant/transfers",
    payload
  );
  return response.data;
}

export async function createAccountantAccount(
  payload: CreateAccountantAccountPayload
): Promise<{ success: boolean; account: AccountantAccountItem }> {
  const response = await apiClient.post<{
    success: boolean;
    account: AccountantAccountItem;
  }>("/accountant/accounts", payload);
  return response.data;
}

export async function fetchAccountantSalesRevenue(): Promise<AccountantSalesRevenueResponse> {
  const response = await apiClient.get<AccountantSalesRevenueResponse>(
    "/accountant/sales-revenue"
  );
  return response.data;
}

export async function createAccountantRevenue(
  payload: CreateAccountantRevenuePayload
): Promise<{ success: boolean; item: AccountantSaleRevenueItem }> {
  const response = await apiClient.post<{
    success: boolean;
    item: AccountantSaleRevenueItem;
  }>("/accountant/revenue", payload);
  return response.data;
}

export async function fetchAccountantExpenses(): Promise<AccountantExpensesResponse> {
  const response = await apiClient.get<AccountantExpensesResponse>(
    "/accountant/expenses"
  );
  return response.data;
}

export async function createAccountantExpense(
  payload: CreateAccountantExpensePayload
): Promise<{ success: boolean; item: AccountantExpenseItem }> {
  const response = await apiClient.post<{
    success: boolean;
    item: AccountantExpenseItem;
  }>("/accountant/expenses", payload);
  return response.data;
}

export async function fetchAccountantPayroll(): Promise<AccountantPayrollResponse> {
  const response = await apiClient.get<AccountantPayrollResponse>(
    "/accountant/payroll"
  );
  return response.data;
}

export async function approveAccountantPayroll(): Promise<{
  success: boolean;
  approvedCount: number;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    approvedCount: number;
    message: string;
  }>("/accountant/payroll/approve");
  return response.data;
}

export async function createAccountantPayrollAdvance(
  payload: CreatePayrollAdvancePayload
): Promise<{
  success: boolean;
  employee: AccountantPayrollEmployee;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    employee: AccountantPayrollEmployee;
    message: string;
  }>("/accountant/payroll/advance", payload);
  return response.data;
}

export async function fetchAccountantReportsTax(): Promise<AccountantReportsTaxResponse> {
  const response = await apiClient.get<AccountantReportsTaxResponse>(
    "/accountant/reports-tax"
  );
  return response.data;
}

export async function submitAccountantTax(
  payload?: SubmitAccountantTaxPayload
): Promise<{
  success: boolean;
  report?: AccountantReportItem;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    report?: AccountantReportItem;
    message: string;
  }>("/accountant/tax/submit", payload ?? {});
  return response.data;
}

export async function fetchAccountantSettings(): Promise<AccountantSettingsResponse> {
  const response = await apiClient.get<AccountantSettingsResponse>(
    "/accountant/settings"
  );
  return response.data;
}

export async function updateAccountantSettings(
  payload: UpdateAccountantSettingsPayload
): Promise<{
  success: boolean;
  settings: AccountantSettingsResponse;
  message: string;
}> {
  const response = await apiClient.patch<{
    success: boolean;
    settings: AccountantSettingsResponse;
    message: string;
  }>("/accountant/settings", payload);
  return response.data;
}

export async function testAccountantTigerConnection(): Promise<{
  success: boolean;
  latencyMs: number;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    latencyMs: number;
    message: string;
  }>("/accountant/tiger-test");
  return response.data;
}

export async function triggerAccountantBackup(): Promise<{
  success: boolean;
  lastBackupAt: string;
  fileName: string;
  message: string;
}> {
  const response = await apiClient.post<{
    success: boolean;
    lastBackupAt: string;
    fileName: string;
    message: string;
  }>("/accountant/backup");
  return response.data;
}

export async function fetchAccountantProfile(): Promise<AccountantProfileResponse> {
  const response = await apiClient.get<AccountantProfileResponse>(
    "/accountant/profile"
  );
  return response.data;
}

export async function updateAccountantProfile(
  payload: UpdateAccountantProfilePayload
): Promise<{ success: boolean; profile: AccountantProfileResponse }> {
  const response = await apiClient.patch<{
    success: boolean;
    profile: AccountantProfileResponse;
  }>("/accountant/profile", payload);
  return response.data;
}

// ============================================================================
// 5. Cashier / Kassir API
// ============================================================================

export async function fetchCashierDashboard(): Promise<CashierDashboardResponse> {
  const response = await apiClient.get<CashierDashboardResponse>(
    "/cashier/dashboard"
  );
  return response.data;
}

export async function acceptCashierPayment(
  orderId: string
): Promise<AcceptCashierPaymentResponse> {
  const response = await apiClient.post<AcceptCashierPaymentResponse>(
    `/cashier/payments/${encodeURIComponent(orderId)}/accept`
  );
  return response.data;
}

export async function createManualCashierPayment(
  payload: CreateManualCashierPaymentPayload
): Promise<AcceptCashierPaymentResponse> {
  const response = await apiClient.post<AcceptCashierPaymentResponse>(
    "/cashier/payments/manual",
    payload
  );
  return response.data;
}

export async function triggerCashierTigerSync(): Promise<CashierTigerSyncResponse> {
  const response = await apiClient.post<CashierTigerSyncResponse>(
    "/cashier/tiger-sync"
  );
  return response.data;
}

export async function closeCashierZReport(
  payload: CloseCashierZReportPayload
): Promise<CloseCashierZReportResponse> {
  const response = await apiClient.post<CloseCashierZReportResponse>(
    "/cashier/z-report/close",
    payload
  );
  return response.data;
}

export async function fetchCashierPendingPayments(): Promise<CashierPendingPaymentsResponse> {
  const response = await apiClient.get<CashierPendingPaymentsResponse>(
    "/cashier/pending-payments"
  );
  return response.data;
}

export async function confirmCashierPayment(
  orderId: string,
  payload: ConfirmCashierPaymentPayload
): Promise<AcceptCashierPaymentResponse> {
  const response = await apiClient.post<AcceptCashierPaymentResponse>(
    `/cashier/payments/${encodeURIComponent(orderId)}/confirm`,
    payload
  );
  return response.data;
}

export async function rejectCashierPayment(
  orderId: string,
  payload: RejectCashierPaymentPayload
): Promise<RejectCashierPaymentResponse> {
  const response = await apiClient.post<RejectCashierPaymentResponse>(
    `/cashier/payments/${encodeURIComponent(orderId)}/reject`,
    payload
  );
  return response.data;
}

export async function fetchCashierTigerSync(): Promise<CashierTigerSyncDetailResponse> {
  const response = await apiClient.get<CashierTigerSyncDetailResponse>(
    "/cashier/tiger-sync"
  );
  return response.data;
}

export async function runCashierTigerSync(): Promise<CashierTigerSyncResponse> {
  const response = await apiClient.post<CashierTigerSyncResponse>(
    "/cashier/tiger-sync/run"
  );
  return response.data;
}

export async function exportCashierTigerSyncReport(): Promise<CashierTigerSyncExportResponse> {
  const response = await apiClient.get<CashierTigerSyncExportResponse>(
    "/cashier/tiger-sync/export"
  );
  return response.data;
}

export async function fetchCashierZReport(): Promise<CashierZReportResponse> {
  const response = await apiClient.get<CashierZReportResponse>("/cashier/z-report");
  return response.data;
}

export async function fetchCashierXReport(): Promise<CashierXReportResponse> {
  const response = await apiClient.get<CashierXReportResponse>("/cashier/x-report");
  return response.data;
}

export async function fetchCashierChecklist(): Promise<CashierChecklistResponse> {
  const response = await apiClient.get<CashierChecklistResponse>(
    "/cashier/checklist"
  );
  return response.data;
}

export async function completeCashierChecklistTask(
  id: string,
  payload: CompleteCashierChecklistPayload
): Promise<{ success: boolean; task?: CashierChecklistTask }> {
  const response = await apiClient.post<{
    success: boolean;
    task?: CashierChecklistTask;
  }>(`/cashier/checklist/${encodeURIComponent(id)}/complete`, payload);
  return response.data;
}

export async function fetchCashierBonuses(): Promise<CashierBonusesResponse> {
  const response = await apiClient.get<CashierBonusesResponse>("/cashier/bonuses");
  return response.data;
}

export async function exportCashierBonusesPdf(): Promise<ExportBonusPdfResponse> {
  const response = await apiClient.get<ExportBonusPdfResponse>(
    "/cashier/bonuses/export-pdf"
  );
  return response.data;
}

export async function fetchCashierSettings(): Promise<CashierSettingsResponse> {
  const response = await apiClient.get<CashierSettingsResponse>(
    "/cashier/settings"
  );
  return response.data;
}

export async function updateCashierSettings(
  payload: UpdateCashierSettingsPayload
): Promise<{ success: boolean; settings: CashierSettingsResponse }> {
  const response = await apiClient.patch<{
    success: boolean;
    settings: CashierSettingsResponse;
  }>("/cashier/settings", payload);
  return response.data;
}

export async function testCashierPrinter(): Promise<CashierPrinterTestResponse> {
  const response = await apiClient.post<CashierPrinterTestResponse>(
    "/cashier/printer/test"
  );
  return response.data;
}

export async function fetchCashierProfile(): Promise<CashierProfileResponse> {
  const response = await apiClient.get<CashierProfileResponse>(
    "/cashier/profile"
  );
  return response.data;
}

export async function updateCashierProfile(
  payload: UpdateCashierProfilePayload
): Promise<{ success: boolean; profile: CashierProfileResponse }> {
  const response = await apiClient.patch<{
    success: boolean;
    profile: CashierProfileResponse;
  }>("/cashier/profile", payload);
  return response.data;
}
