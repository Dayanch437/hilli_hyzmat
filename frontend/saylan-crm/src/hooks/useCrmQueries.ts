import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptCashierPayment,
  apiClient,
  approveAccountantPayroll,
  changeAuthPassword,
  closeCashierZReport,
  completeCashierChecklistTask,
  completeSellerChecklistTask,
  confirmCashierPayment,
  createAccountantAccount,
  createAccountantExpense,
  createAccountantPayrollAdvance,
  createAccountantRevenue,
  createAccountantTransaction,
  createAccountantTransfer,
  createBossDirective,
  createManualCashierPayment,
  createSellerQuickLead,
  createSellerSale,
  exportAccountantTigerReport,
  exportCashierBonusesPdf,
  exportCashierTigerSyncReport,
  exportSellerBonusesPdf,
  fetchAccountantAccounts,
  fetchAccountantBalance,
  fetchAccountantDashboard,
  fetchAccountantExpenses,
  fetchAccountantPayroll,
  fetchAccountantProfile,
  fetchAccountantReportsTax,
  fetchAccountantSalesRevenue,
  fetchAccountantSettings,
  fetchAccountantTigerSync,
  fetchAccountantTransactions,
  fetchBossDashboard,
  fetchBossDirectives,
  fetchCashierBonuses,
  fetchCashierChecklist,
  fetchCashierDashboard,
  fetchCashierPendingPayments,
  fetchCashierProfile,
  fetchCashierSettings,
  fetchCashierTigerSync,
  fetchCashierXReport,
  fetchCashierZReport,
  fetchCurrentUser,
  fetchInventoryByCode,
  fetchInventoryList,
  releaseInventoryReservation,
  reserveInventoryItem,
  fetchSellerBonuses,
  fetchSellerChecklist,
  fetchSellerDashboard,
  fetchSellerDirectives,
  fetchSellerProfile,
  fetchSellerSales,
  fetchSellerTasks,
  fetchWithMockFallback,
  forceAccountantTigerSync,
  logSellerCustomerVisit,
  rejectCashierPayment,
  runCashierTigerSync,
  sendAccountantReportToBoss,
  submitAccountantTax,
  submitSellerDirectiveReport,
  testAccountantTigerConnection,
  testCashierPrinter,
  triggerAccountantBackup,
  triggerCashierTigerSync,
  updateAccountantProfile,
  updateAccountantSettings,
  updateCashierProfile,
  updateCashierSettings,
  updateSellerChecklistSubtasks,
  updateSellerDirectiveStatus,
  updateSellerProfile,
  updateSellerTask,
} from "@/lib/api";
import {
  MOCK_ATTENDANCE,
  MOCK_BONUSES,
  MOCK_CASHIER_CHECKLIST,
  MOCK_CONFIRMED_TRANSACTIONS,
  MOCK_DELIVERY_CHECKLIST,
  MOCK_DELIVERY_ORDERS,
  MOCK_EMPLOYEES,
  MOCK_INVENTORY,
  MOCK_PENDING_PAYMENTS,
  MOCK_VEHICLES,
  MOCK_WEEKLY_SALES,
} from "@/data/mockData";
import { useAuthStore } from "@/store/authStore";
import {
  AttendanceRecord,
  BonusEntry,
  ChangePasswordPayload,
  ChecklistItem,
  CompleteCashierChecklistPayload,
  CompleteChecklistTaskPayload,
  CompleteDeliveryOrderPayload,
  CompleteDeliveryOrderResponse,
  ConfirmCashierPaymentPayload,
  ConfirmDeliveryToolsResponse,
  CaptureDeliverySignaturePayload,
  CaptureDeliverySignatureResponse,
  CreateAccountantAccountPayload,
  CreateAccountantExpensePayload,
  CreateAccountantRevenuePayload,
  CreateAccountantTransactionPayload,
  CreateAccountantTransferPayload,
  CreateDirectivePayload,
  CreateManualCashierPaymentPayload,
  CreatePayrollAdvancePayload,
  CreateSellerQuickLeadPayload,
  CreateSellerSalePayload,
  DeliveryBonusesResponse,
  DeliveryDashboardResponse,
  DeliveryOrder,
  DeliveryOrderStepPayload,
  DeliveryOrderStepResponse,
  DeliveryPhotosResponse,
  DeliveryProfileResponse,
  DeliveryRouteResponse,
  DeliverySettingsResponse,
  DeliveryVehicleToolsResponse,
  Directive,
  EmployeeRecord,
  ExportDeliveryBonusPdfResponse,
  InventoryItem,
  OptimizeDeliveryRouteResponse,
  RejectCashierPaymentPayload,
  ReportVehicleIssuePayload,
  ReportVehicleIssueResponse,
  ReserveInventoryPayload,
  SaleOrder,
  SellerChecklistSubTask,
  SellerDirectiveItem,
  SubmitAccountantTaxPayload,
  SubmitDirectiveReportPayload,
  ToggleDeliveryChecklistResponse,
  UpdateAccountantProfilePayload,
  UpdateAccountantSettingsPayload,
  UpdateCashierProfilePayload,
  UpdateCashierSettingsPayload,
  UpdateDeliveryProfilePayload,
  UpdateDeliverySettingsPayload,
  UpdateSellerProfilePayload,
  UpdateSellerTaskPayload,
  UploadDeliveryPhotoPayload,
  UploadDeliveryPhotoResponse,
  VehicleTelemetry,
  WeeklySalesPoint,
} from "@/types/crm";

// ============================================================================
// 1. Auth Queries
// ============================================================================

export function useAuthMeQuery() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["auth-me", token],
    queryFn: fetchCurrentUser,
    enabled: Boolean(token),
    // A right the Boss takes away must leave the screen without a new login.
    refetchInterval: 60_000,
  });
}

// ============================================================================
// 2. Boss / Baslyk Queries & Mutations
// ============================================================================

export function useBossDashboardQuery() {
  return useQuery({
    queryKey: ["boss-dashboard"],
    queryFn: fetchBossDashboard,
  });
}

export function useDirectivesQuery() {
  return useQuery({
    queryKey: ["boss-directives"],
    queryFn: fetchBossDirectives,
  });
}

export function useCreateBossDirectiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateDirectivePayload) => createBossDirective(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["boss-directives"] });
      queryClient.invalidateQueries({ queryKey: ["seller-directives"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

// ============================================================================
// 3. Salesperson / Satyjy Queries & Mutations
// ============================================================================

export function useSellerDashboardQuery() {
  return useQuery({
    queryKey: ["seller-dashboard"],
    queryFn: fetchSellerDashboard,
  });
}

export function useSellerProfileQuery() {
  return useQuery({
    queryKey: ["seller-profile"],
    queryFn: fetchSellerProfile,
  });
}

export function useUpdateSellerProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSellerProfilePayload) =>
      updateSellerProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-profile"] });
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => changeAuthPassword(payload),
  });
}

export function useSellerBonusesQuery() {
  return useQuery({
    queryKey: ["seller-bonuses"],
    queryFn: fetchSellerBonuses,
  });
}

export function useExportSellerBonusesPdfMutation() {
  return useMutation({
    mutationFn: exportSellerBonusesPdf,
  });
}

export function useSellerChecklistQuery() {
  return useQuery({
    queryKey: ["seller-checklist"],
    queryFn: fetchSellerChecklist,
  });
}

export function useUpdateChecklistSubtasksMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      sub_tasks,
    }: {
      id: string;
      sub_tasks: SellerChecklistSubTask[];
    }) => updateSellerChecklistSubtasks(id, sub_tasks),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-checklist"] });
    },
  });
}

export function useCompleteChecklistTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: CompleteChecklistTaskPayload;
    }) => completeSellerChecklistTask(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-checklist"] });
      queryClient.invalidateQueries({ queryKey: ["seller-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

export function useSellerTasksQuery() {
  return useQuery({
    queryKey: ["seller-tasks"],
    queryFn: fetchSellerTasks,
  });
}

export function useSellerSalesQuery() {
  return useQuery({
    queryKey: ["seller-sales"],
    queryFn: fetchSellerSales,
  });
}

export function useCreateSellerSaleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSellerSalePayload) => createSellerSale(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-pending"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useCreateSellerQuickLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSellerQuickLeadPayload) =>
      createSellerQuickLead(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["seller-sales"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-pending"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useLogSellerCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { type: "visit" | "inquiry"; phone: string; item_id?: string }) =>
      logSellerCustomerVisit(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

export function useReserveInventoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReserveInventoryPayload) =>
      reserveInventoryItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-detail"] });
    },
  });
}

export function useReleaseReservationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reservationId: string) =>
      releaseInventoryReservation(reservationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-detail"] });
    },
  });
}

export function useSellerDirectivesQuery() {
  return useQuery({
    queryKey: ["seller-directives"],
    queryFn: fetchSellerDirectives,
  });
}

export function useUpdateSellerDirectiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Directive["status"] | SellerDirectiveItem["status"];
    }) => updateSellerDirectiveStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-directives"] });
      queryClient.invalidateQueries({ queryKey: ["boss-directives"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useSubmitDirectiveReportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: SubmitDirectiveReportPayload;
    }) => submitSellerDirectiveReport(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-directives"] });
      queryClient.invalidateQueries({ queryKey: ["boss-directives"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useUpdateSellerTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSellerTaskPayload }) =>
      updateSellerTask(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["seller-checklist"] });
      queryClient.invalidateQueries({ queryKey: ["seller-dashboard"] });
    },
  });
}

// ============================================================================
// 4. Accountant / Buhgalter Queries & Mutations
// ============================================================================

export interface SellerDiscountRequestItem {
  id: string;
  item_id: string;
  item_name?: string;
  quantity: number;
  percent: number;
  customer_name: string;
  reason?: string;
  status: "pending" | "approved" | "rejected" | string;
  created_at?: string;
}

export function useSellerDiscountRequestsQuery() {
  return useQuery<SellerDiscountRequestItem[]>({
    queryKey: ["seller-discount-requests"],
    queryFn: async () => {
      const { data } = await apiClient.get<
        SellerDiscountRequestItem[] | { items?: SellerDiscountRequestItem[]; results?: SellerDiscountRequestItem[] }
      >("/seller/discount-requests");
      if (Array.isArray(data)) return data;
      return data.items ?? data.results ?? [];
    },
  });
}

export function useCreateSellerDiscountRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      item_id: string;
      quantity: number;
      percent: number;
      customer_name: string;
      reason?: string;
    }) =>
      (
        await apiClient.post<{ success?: boolean; message?: string }>(
          "/seller/discount-requests",
          payload
        )
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-discount-requests"] });
    },
  });
}

export function useAccountantDashboardQuery() {
  return useQuery({
    queryKey: ["accountant-dashboard"],
    queryFn: fetchAccountantDashboard,
  });
}

export function useAccountantBalanceQuery() {
  return useQuery({
    queryKey: ["accountant-balance"],
    queryFn: fetchAccountantBalance,
  });
}

export function useAccountantTransactionsQuery() {
  return useQuery({
    queryKey: ["accountant-transactions"],
    queryFn: fetchAccountantTransactions,
  });
}

export function useCreateAccountantTransactionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountantTransactionPayload) =>
      createAccountantTransaction(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-balance"] });
    },
  });
}

export function useAccountantTigerSyncQuery() {
  return useQuery({
    queryKey: ["accountant-tiger-sync"],
    queryFn: fetchAccountantTigerSync,
  });
}

export function useForceAccountantTigerSyncMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: forceAccountantTigerSync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-tiger-sync"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useExportAccountantTigerReportMutation() {
  return useMutation({
    mutationFn: exportAccountantTigerReport,
  });
}

export function useSendAccountantReportMutation() {
  return useMutation({
    mutationFn: sendAccountantReportToBoss,
  });
}

export function useAccountantAccountsQuery() {
  return useQuery({
    queryKey: ["accountant-accounts"],
    queryFn: fetchAccountantAccounts,
  });
}

export function useCreateAccountantTransferMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountantTransferPayload) =>
      createAccountantTransfer(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-balance"] });
    },
  });
}

export function useCreateAccountantAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountantAccountPayload) =>
      createAccountantAccount(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useAccountantSalesRevenueQuery() {
  return useQuery({
    queryKey: ["accountant-sales-revenue"],
    queryFn: fetchAccountantSalesRevenue,
  });
}

export function useCreateAccountantRevenueMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountantRevenuePayload) =>
      createAccountantRevenue(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-sales-revenue"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useAccountantExpensesQuery() {
  return useQuery({
    queryKey: ["accountant-expenses"],
    queryFn: fetchAccountantExpenses,
  });
}

export function useCreateAccountantExpenseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAccountantExpensePayload) =>
      createAccountantExpense(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-expenses"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export interface AccountantPurchasePaymentItem {
  id: string;
  invoiceNo?: string;
  orderCode?: string;
  supplierName?: string;
  material?: string;
  amountTmt?: number;
  payableTmt?: number;
  method?: string;
  stage?: string;
  createdAt?: string;
}

export function useAccountantPurchasePaymentsQuery() {
  return useQuery<AccountantPurchasePaymentItem[]>({
    queryKey: ["accountant-purchase-payments"],
    queryFn: async () =>
      (await apiClient.get<AccountantPurchasePaymentItem[]>("/accountant/purchase-payments"))
        .data,
  });
}

export function usePayAccountantPurchaseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      accountLabel,
    }: {
      id: string;
      accountLabel: string;
    }) =>
      (
        await apiClient.post<{ success: boolean; message: string }>(
          `/accountant/purchase-payments/${encodeURIComponent(id)}/pay`,
          { accountLabel }
        )
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-purchase-payments"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-expenses"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useAccountantPayrollQuery() {
  return useQuery({
    queryKey: ["accountant-payroll"],
    queryFn: fetchAccountantPayroll,
  });
}

export function useApproveAccountantPayrollMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: approveAccountantPayroll,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-payroll"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useCreatePayrollAdvanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePayrollAdvancePayload) =>
      createAccountantPayrollAdvance(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-payroll"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useAccountantReportsTaxQuery() {
  return useQuery({
    queryKey: ["accountant-reports-tax"],
    queryFn: fetchAccountantReportsTax,
  });
}

export function useSubmitAccountantTaxMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: SubmitAccountantTaxPayload) =>
      submitAccountantTax(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-reports-tax"] });
      queryClient.invalidateQueries({ queryKey: ["accountant-dashboard"] });
    },
  });
}

export function useAccountantSettingsQuery() {
  return useQuery({
    queryKey: ["accountant-settings"],
    queryFn: fetchAccountantSettings,
  });
}

export function useUpdateAccountantSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAccountantSettingsPayload) =>
      updateAccountantSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-settings"] });
    },
  });
}

export function useTestAccountantTigerMutation() {
  return useMutation({
    mutationFn: testAccountantTigerConnection,
  });
}

export function useTriggerAccountantBackupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: triggerAccountantBackup,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-settings"] });
    },
  });
}

export function useAccountantProfileQuery() {
  return useQuery({
    queryKey: ["accountant-profile"],
    queryFn: fetchAccountantProfile,
  });
}

export function useUpdateAccountantProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAccountantProfilePayload) =>
      updateAccountantProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountant-profile"] });
    },
  });
}

// ============================================================================
// 5. Cashier / Kassir Queries & Mutations
// ============================================================================

export function useCashierDashboardQuery() {
  return useQuery({
    queryKey: ["cashier-dashboard"],
    queryFn: fetchCashierDashboard,
  });
}

export function useAcceptCashierPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => acceptCashierPayment(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-pending"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-confirmed"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useCreateManualCashierPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateManualCashierPaymentPayload) =>
      createManualCashierPayment(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-confirmed"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useTriggerCashierTigerSyncMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: triggerCashierTigerSync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
    },
  });
}

export function useCloseCashierZReportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: closeCashierZReport,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-z-report"] });
    },
  });
}

export function useCashierZReportQuery() {
  return useQuery({
    queryKey: ["cashier-z-report"],
    queryFn: fetchCashierZReport,
  });
}

export function useFetchCashierXReportMutation() {
  return useMutation({
    mutationFn: fetchCashierXReport,
  });
}

export function useCashierChecklistQuery() {
  return useQuery({
    queryKey: ["cashier-checklist"],
    queryFn: fetchCashierChecklist,
  });
}

export function useCompleteCashierChecklistMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: CompleteCashierChecklistPayload;
    }) => completeCashierChecklistTask(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-checklist"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-z-report"] });
    },
  });
}

export function useCashierBonusesQuery() {
  return useQuery({
    queryKey: ["cashier-bonuses"],
    queryFn: fetchCashierBonuses,
  });
}

export function useExportCashierBonusesPdfMutation() {
  return useMutation({
    mutationFn: exportCashierBonusesPdf,
  });
}

export function useCashierSettingsQuery() {
  return useQuery({
    queryKey: ["cashier-settings"],
    queryFn: fetchCashierSettings,
  });
}

export function useUpdateCashierSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCashierSettingsPayload) =>
      updateCashierSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-settings"] });
    },
  });
}

export function useTestCashierPrinterMutation() {
  return useMutation({
    mutationFn: testCashierPrinter,
  });
}

export function useCashierProfileQuery() {
  return useQuery({
    queryKey: ["cashier-profile"],
    queryFn: fetchCashierProfile,
  });
}

export function useUpdateCashierProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCashierProfilePayload) =>
      updateCashierProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-profile"] });
    },
  });
}

export function useCashierPendingPaymentsQuery() {
  return useQuery({
    queryKey: ["cashier-pending"],
    queryFn: fetchCashierPendingPayments,
  });
}

export function useConfirmCashierPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: ConfirmCashierPaymentPayload;
    }) => confirmCashierPayment(orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-pending"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-confirmed"] });
      queryClient.invalidateQueries({ queryKey: ["boss-dashboard"] });
    },
  });
}

export function useRejectCashierPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: RejectCashierPaymentPayload;
    }) => rejectCashierPayment(orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-pending"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
    },
  });
}

export function useCashierTigerSyncQuery() {
  return useQuery({
    queryKey: ["cashier-tiger-sync"],
    queryFn: fetchCashierTigerSync,
  });
}

export function useRunCashierTigerSyncMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runCashierTigerSync,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cashier-tiger-sync"] });
      queryClient.invalidateQueries({ queryKey: ["cashier-dashboard"] });
    },
  });
}

export function useExportCashierTigerSyncMutation() {
  return useMutation({
    mutationFn: exportCashierTigerSyncReport,
  });
}

// ============================================================================
// 5. Shared / Auxiliary Panel Queries
// ============================================================================

export type AttendancePeriod = "today" | "yesterday" | "week" | "month";

export function useAttendanceQuery(period: AttendancePeriod = "today") {
  return useQuery({
    queryKey: ["attendance", period],
    queryFn: () =>
      fetchWithMockFallback<AttendanceRecord[]>(
        async () => (await apiClient.get("/attendance", { params: { period } })).data,
        MOCK_ATTENDANCE
      ),
  });
}

export function useEmployeesQuery() {
  return useQuery({
    queryKey: ["employees"],
    queryFn: () =>
      fetchWithMockFallback<EmployeeRecord[]>(
        async () => (await apiClient.get("/employees")).data,
        MOCK_EMPLOYEES
      ),
  });
}

export function useWeeklySalesQuery() {
  return useQuery({
    queryKey: ["weekly-sales"],
    queryFn: () =>
      fetchWithMockFallback<WeeklySalesPoint[]>(
        async () => (await apiClient.get("/sales/weekly")).data,
        MOCK_WEEKLY_SALES
      ),
  });
}

export function useVehiclesQuery() {
  return useQuery({
    queryKey: ["vehicles-gps"],
    queryFn: () =>
      fetchWithMockFallback<VehicleTelemetry[]>(
        async () => (await apiClient.get("/delivery/vehicles")).data,
        MOCK_VEHICLES
      ),
  });
}

export function useInventoryQuery(params?: {
  category?: string;
  search?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ["inventory", params?.category || "", params?.search || "", params?.status || ""],
    queryFn: () =>
      fetchWithMockFallback<InventoryItem[]>(
        () => fetchInventoryList(params),
        MOCK_INVENTORY
      ),
  });
}

export function useInventoryDetailQuery(code?: string) {
  return useQuery({
    queryKey: ["inventory-detail", code],
    queryFn: () => fetchInventoryByCode(code || "M-1024"),
    enabled: Boolean(code),
  });
}

export function useChecklistQuery(role: "SATYJY" | "KASSIR" | "ELTIP_BERIJI") {
  return useQuery({
    queryKey: role === "SATYJY" ? ["seller-tasks"] : ["checklist", role],
    queryFn: () => {
      if (role === "SATYJY") {
        return fetchSellerTasks();
      }
      const mock =
        role === "KASSIR" ? MOCK_CASHIER_CHECKLIST : MOCK_DELIVERY_CHECKLIST;
      return fetchWithMockFallback<ChecklistItem[]>(
        async () =>
          (await apiClient.get(`/checklists/${role.toLowerCase()}`)).data,
        mock
      );
    },
  });
}

export function usePendingPaymentsQuery() {
  return useCashierPendingPaymentsQuery();
}

export function useConfirmedTransactionsQuery() {
  return useQuery({
    queryKey: ["cashier-confirmed"],
    queryFn: () =>
      fetchWithMockFallback<SaleOrder[]>(
        async () => (await apiClient.get("/cashier/transactions")).data,
        MOCK_CONFIRMED_TRANSACTIONS
      ),
  });
}

export function useDeliveryOrdersQuery() {
  return useQuery({
    queryKey: ["delivery-orders"],
    queryFn: () =>
      fetchWithMockFallback<DeliveryOrder[]>(
        async () => (await apiClient.get("/delivery/orders")).data,
        MOCK_DELIVERY_ORDERS
      ),
  });
}

export function useDeliveryDashboardQuery() {
  const completedOrders = MOCK_DELIVERY_ORDERS.filter(
    (o) => o.status === "Gurnaldy"
  ).length;
  const inTransitOrders = MOCK_DELIVERY_ORDERS.filter(
    (o) => o.status === "Ýolda"
  ).length;
  const pendingOrders = MOCK_DELIVERY_ORDERS.filter(
    (o) => o.status === "Ýüklenen"
  ).length;
  const installedPhotoCount = MOCK_DELIVERY_ORDERS.filter(
    (o) => o.hasPhotoProof
  ).length;
  const dailyDistanceKm = MOCK_DELIVERY_ORDERS.reduce(
    (sum, o) => sum + o.distanceKm,
    0
  );

  const fallback: DeliveryDashboardResponse = {
    kpi: {
      todayTotalOrders: MOCK_DELIVERY_ORDERS.length,
      completedOrders,
      inTransitOrders,
      pendingOrders,
      loadedFurnitureSets: 4,
      loadedFurnitureSummary: "Ugolok diwan, krowat, şkaf, stol",
      installedPhotoCount,
      dailyDistanceKm,
      vehicleRouteSummary: "Aşgabat şäheri • Toyota HiAce",
      satisfactionPct: 100,
      todayBonusTmt: 150,
      ordersBadgeCount: inTransitOrders + pendingOrders,
      photosBadgeCount: installedPhotoCount,
    },
    orders: MOCK_DELIVERY_ORDERS,
    checklist: MOCK_DELIVERY_CHECKLIST,
  };

  return useQuery({
    queryKey: ["delivery-dashboard"],
    queryFn: () =>
      fetchWithMockFallback<DeliveryDashboardResponse>(
        async () => (await apiClient.get("/delivery/dashboard")).data,
        fallback
      ),
  });
}

export function useUpdateDeliveryOrderStepMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: DeliveryOrderStepPayload;
    }): Promise<DeliveryOrderStepResponse> => {
      const { data } = await apiClient.patch<DeliveryOrderStepResponse>(
        `/delivery/orders/${encodeURIComponent(orderId)}/step`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
    },
  });
}

export function useToggleDeliveryChecklistMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      itemId: string
    ): Promise<ToggleDeliveryChecklistResponse> => {
      const { data } = await apiClient.patch<ToggleDeliveryChecklistResponse>(
        `/delivery/checklist/${encodeURIComponent(itemId)}`
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["checklist", "ELTIP_BERIJI"] });
    },
  });
}

export function useCompleteDeliveryOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload?: CompleteDeliveryOrderPayload;
    }): Promise<CompleteDeliveryOrderResponse> => {
      const { data } = await apiClient.post<CompleteDeliveryOrderResponse>(
        `/delivery/orders/${encodeURIComponent(orderId)}/complete`,
        payload ?? {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-dashboard"] });
    },
  });
}

export function useCaptureDeliverySignatureMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: CaptureDeliverySignaturePayload;
    }): Promise<CaptureDeliverySignatureResponse> => {
      const { data } = await apiClient.post<CaptureDeliverySignatureResponse>(
        `/delivery/orders/${encodeURIComponent(orderId)}/signature`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-dashboard"] });
    },
  });
}

export function useDeliveryRouteQuery() {
  return useQuery({
    queryKey: ["delivery-route"],
    queryFn: async () =>
      (await apiClient.get<DeliveryRouteResponse>("/delivery/route")).data,
  });
}

export function useOptimizeDeliveryRouteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<OptimizeDeliveryRouteResponse> => {
      const { data } = await apiClient.post<OptimizeDeliveryRouteResponse>(
        "/delivery/route/optimize"
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-route"] });
    },
  });
}

export function useDeliveryPhotosQuery() {
  return useQuery({
    queryKey: ["delivery-photos"],
    queryFn: async () =>
      (await apiClient.get<DeliveryPhotosResponse>("/delivery/photos")).data,
  });
}

export function useUploadDeliveryPhotoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: UploadDeliveryPhotoPayload;
    }): Promise<UploadDeliveryPhotoResponse> => {
      if (payload.file) {
        const form = new FormData();
        form.append("file", payload.file);
        form.append("label", payload.label);
        form.append("kind", payload.kind);
        const { data } = await apiClient.post<UploadDeliveryPhotoResponse>(
          `/delivery/orders/${encodeURIComponent(orderId)}/photos`,
          form,
          { headers: { "Content-Type": "multipart/form-data" } }
        );
        return data;
      }
      const { data } = await apiClient.post<UploadDeliveryPhotoResponse>(
        `/delivery/orders/${encodeURIComponent(orderId)}/photos`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-photos"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-dashboard"] });
    },
  });
}

export function useDeliveryVehicleToolsQuery() {
  return useQuery({
    queryKey: ["delivery-vehicle-tools"],
    queryFn: async () =>
      (
        await apiClient.get<DeliveryVehicleToolsResponse>(
          "/delivery/vehicle-tools"
        )
      ).data,
  });
}

export function useReportVehicleIssueMutation() {
  return useMutation({
    mutationFn: async (
      payload: ReportVehicleIssuePayload
    ): Promise<ReportVehicleIssueResponse> => {
      const { data } = await apiClient.post<ReportVehicleIssueResponse>(
        "/delivery/vehicle/report-issue",
        payload
      );
      return data;
    },
  });
}

export function useConfirmDeliveryToolsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ConfirmDeliveryToolsResponse> => {
      const { data } = await apiClient.post<ConfirmDeliveryToolsResponse>(
        "/delivery/tools/confirm"
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-vehicle-tools"] });
    },
  });
}

export function useDeliveryBonusesQuery() {
  return useQuery({
    queryKey: ["delivery-bonuses"],
    queryFn: async () =>
      (await apiClient.get<DeliveryBonusesResponse>("/delivery/bonuses")).data,
  });
}

export function useExportDeliveryBonusPdfMutation() {
  return useMutation({
    mutationFn: async (): Promise<ExportDeliveryBonusPdfResponse> => {
      const { data } = await apiClient.get<ExportDeliveryBonusPdfResponse>(
        "/delivery/bonuses/export-pdf"
      );
      return data;
    },
  });
}

export function useDeliverySettingsQuery() {
  return useQuery({
    queryKey: ["delivery-settings"],
    queryFn: async () =>
      (await apiClient.get<DeliverySettingsResponse>("/delivery/settings"))
        .data,
  });
}

export function useUpdateDeliverySettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateDeliverySettingsPayload) => {
      const { data } = await apiClient.put<{
        success: boolean;
        settings: DeliverySettingsResponse;
        message: string;
      }>("/delivery/settings", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-settings"] });
    },
  });
}

export function useDeliveryProfileQuery() {
  return useQuery({
    queryKey: ["delivery-profile"],
    queryFn: async () =>
      (await apiClient.get<DeliveryProfileResponse>("/delivery/profile")).data,
  });
}

export function useUpdateDeliveryProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateDeliveryProfilePayload) => {
      const { data } = await apiClient.put<{
        success: boolean;
        profile: DeliveryProfileResponse;
        message: string;
      }>("/delivery/profile", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-profile"] });
    },
  });
}

export function useBonusesQuery() {
  return useQuery({
    queryKey: ["bonuses"],
    queryFn: () =>
      fetchWithMockFallback<BonusEntry[]>(
        async () => (await apiClient.get("/bonuses")).data,
        MOCK_BONUSES
      ),
  });
}
