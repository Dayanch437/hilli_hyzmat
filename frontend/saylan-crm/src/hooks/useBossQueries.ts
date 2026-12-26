import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { SalesBonusTier } from "@/lib/bonus";
import {
  ApproveValuationPayload,
  BossActionResponse,
  BossBonusesResponse,
  BossMonthlyReportResponse,
  BossProfile,
  BossProfileResponse,
  BossSalesArchiveResponse,
  BossSettings,
  BossSettingsResponse,
  BossValuationsResponse,
  GrantBossBonusPayload,
  PurchaseApprovalsResponse,
  PurchaseDecisionPayload,
} from "@/types/boss";

const get = async <T>(url: string, params?: Record<string, string>) =>
  (await apiClient.get<T>(url, { params })).data;

const enc = encodeURIComponent;

export const useBossBonusesQuery = (period: string) =>
  useQuery({
    queryKey: ["boss-bonuses", period],
    queryFn: () => get<BossBonusesResponse>("/boss/bonuses", { period }),
  });

export function useGrantBossBonusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: GrantBossBonusPayload) =>
      (await apiClient.post<BossActionResponse>("/boss/bonuses", payload)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["boss-bonuses"] }),
  });
}

export function useSaveBossBonusRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tiers: SalesBonusTier[]) =>
      (await apiClient.put<BossActionResponse>("/boss/bonus-rule", { tiers })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["boss-bonuses"] });
      qc.invalidateQueries({ queryKey: ["seller-bonuses"] });
    },
  });
}

export function useApproveBossBonusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ rowId, period }: { rowId: string; period: string }) =>
      (
        await apiClient.post<BossActionResponse>(
          `/boss/bonuses/${enc(rowId)}/approve`,
          { period }
        )
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["boss-bonuses"] }),
  });
}

export const useBossSalesArchiveQuery = (period: string) =>
  useQuery({
    queryKey: ["boss-sales-archive", period],
    queryFn: () =>
      get<BossSalesArchiveResponse>("/boss/sales-archive", { period }),
  });

export function useBossTigerSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await apiClient.post<BossActionResponse>("/boss/tiger-sync")).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["boss-sales-archive"] });
      qc.invalidateQueries({ queryKey: ["boss-monthly-report"] });
    },
  });
}

export const useBossMonthlyReportQuery = (period: string) =>
  useQuery({
    queryKey: ["boss-monthly-report", period],
    queryFn: () =>
      get<BossMonthlyReportResponse>("/boss/monthly-report", { period }),
  });

export const useBossSettingsQuery = () =>
  useQuery({
    queryKey: ["boss-settings"],
    queryFn: () => get<BossSettingsResponse>("/boss/settings"),
  });

export function useUpdateBossSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BossSettings) =>
      (await apiClient.patch<BossSettingsResponse>("/boss/settings", payload))
        .data,
    onSuccess: (data) => qc.setQueryData(["boss-settings"], data),
  });
}

export const useTestBossIntegrationMutation = () =>
  useMutation({
    mutationFn: async (id: string) =>
      (
        await apiClient.post<BossActionResponse>(
          `/boss/integrations/${enc(id)}/test`
        )
      ).data,
  });

export const useBossBackupMutation = () =>
  useMutation({
    mutationFn: async () =>
      (await apiClient.post<BossActionResponse>("/boss/backup")).data,
  });

export const useBossProfileQuery = () =>
  useQuery({
    queryKey: ["boss-profile"],
    queryFn: () => get<BossProfileResponse>("/boss/profile"),
  });

export function useUpdateBossProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BossProfile) =>
      (await apiClient.patch<BossProfileResponse>("/boss/profile", payload))
        .data,
    onSuccess: (data) => qc.setQueryData(["boss-profile"], data),
  });
}

export function useCompleteBossDirectiveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (
        await apiClient.patch<BossActionResponse>(
          `/boss/directives/${enc(id)}/status`,
          { status: "Tamamlandy" }
        )
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["boss-directives"] }),
  });
}

export type ApprovalOwner = "boss" | "commercial";

export const usePurchaseApprovalsQuery = (owner: ApprovalOwner) =>
  useQuery({
    queryKey: ["purchase-approvals", owner],
    queryFn: () => get<PurchaseApprovalsResponse>(`/${owner}/purchase-orders`),
  });

export function usePurchaseDecisionMutation(owner: ApprovalOwner) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: PurchaseDecisionPayload) =>
      (
        await apiClient.post<BossActionResponse>(
          `/${owner}/purchase-orders/${enc(id)}/decision`,
          body
        )
      ).data,
    // Also after a failure: someone else may have decided already (409).
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["purchase-approvals"] });
      qc.invalidateQueries({ queryKey: ["procurement-orders"] });
      qc.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export const useBossValuationsQuery = () =>
  useQuery({
    queryKey: ["boss-valuations"],
    queryFn: () => get<BossValuationsResponse>("/boss/valuations"),
  });

export function useApproveValuationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ batchId, items }: ApproveValuationPayload) =>
      (
        await apiClient.post<BossActionResponse>(
          `/boss/valuations/${enc(batchId)}/approve`,
          { items }
        )
      ).data,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["boss-valuations"] });
      qc.invalidateQueries({ queryKey: ["logistics-valuation"] });
    },
  });
}

export function useReturnValuationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ batchId, note }: { batchId: string; note: string }) =>
      (
        await apiClient.post<BossActionResponse>(
          `/boss/valuations/${enc(batchId)}/return`,
          { note }
        )
      ).data,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["boss-valuations"] });
      qc.invalidateQueries({ queryKey: ["logistics-valuation"] });
    },
  });
}

export interface BossPurchasePaymentItem {
  id: string;
  invoiceNo?: string;
  orderCode?: string;
  supplierName?: string;
  material?: string;
  amountTmt?: number;
  payableTmt?: number;
  method?: string;
  stage?: string;
  note?: string;
  createdAt?: string;
}

export const useBossPurchasePaymentsQuery = () =>
  useQuery({
    queryKey: ["boss-purchase-payments"],
    queryFn: () =>
      get<{ payments: BossPurchasePaymentItem[] }>("/boss/purchases"),
  });

export function useBossPurchasePaymentDecisionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
      note = "",
    }: {
      id: string;
      action: "approve" | "reject";
      note?: string;
    }) =>
      (
        await apiClient.post<BossActionResponse>(
          `/boss/purchase-payments/${enc(id)}/${action}`,
          { note }
        )
      ).data,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["boss-purchase-payments"] });
      qc.invalidateQueries({ queryKey: ["procurement-payments"] });
      qc.invalidateQueries({ queryKey: ["accountant-purchase-payments"] });
    },
  });
}
