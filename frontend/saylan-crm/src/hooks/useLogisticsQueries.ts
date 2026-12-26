import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { MULTIPART, toFormData } from "@/lib/fileActions";
import {
  AddCustomsExpensePayload,
  CreateImportBatchPayload,
  CreateLogisticsOrderPayload,
  LogisticsActionResponse,
  LogisticsCustomsResponse,
  LogisticsDashboardResponse,
  LogisticsInvoicesResponse,
  LogisticsOrderActionResponse,
  LogisticsOrderStage,
  LogisticsOrdersResponse,
  LogisticsProfileData,
  LogisticsProfileResponse,
  LogisticsReconciliationResponse,
  LogisticsSettingsData,
  LogisticsSettingsResponse,
  LogisticsValuationResponse,
  UpdateReconciliationItemPayload,
  UploadInvoiceExcelPayload,
} from "@/types/logistics";

export function useLogisticsDashboardQuery() {
  return useQuery({
    queryKey: ["logistics-dashboard"],
    queryFn: async () =>
      (await apiClient.get<LogisticsDashboardResponse>("/logistics/dashboard"))
        .data,
  });
}

export function useSubmitLogisticsValuationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (batchId: string) => {
      const { data } = await apiClient.post<LogisticsActionResponse>(
        `/logistics/batches/${encodeURIComponent(batchId)}/submit-valuation`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useNotifyWarehouseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (batchId: string) => {
      const { data } = await apiClient.post<LogisticsActionResponse>(
        `/logistics/batches/${encodeURIComponent(batchId)}/notify-warehouse`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useCreateImportBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateImportBatchPayload) => {
      const { data } = await apiClient.post<LogisticsActionResponse>(
        "/logistics/batches",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useLogisticsInvoicesQuery(params?: {
  status?: string;
  supplier?: string;
}) {
  return useQuery({
    queryKey: ["logistics-invoices", params?.status ?? "all", params?.supplier ?? "all"],
    queryFn: async () =>
      (
        await apiClient.get<LogisticsInvoicesResponse>("/logistics/invoices", {
          params: {
            status: params?.status || undefined,
            supplier: params?.supplier || undefined,
          },
        })
      ).data,
  });
}

export function useUploadInvoiceExcelMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UploadInvoiceExcelPayload) => {
      const { data } = await apiClient.post<LogisticsActionResponse>(
        "/logistics/invoices/upload",
        toFormData(payload),
        MULTIPART
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-invoices"] });
    },
  });
}

export function useLogisticsOrdersQuery(params?: {
  status?: string;
  country?: string;
}) {
  return useQuery({
    queryKey: [
      "logistics-orders",
      params?.status ?? "all",
      params?.country ?? "all",
    ],
    queryFn: async () =>
      (
        await apiClient.get<LogisticsOrdersResponse>("/logistics/orders", {
          params: {
            status: params?.status || undefined,
            country: params?.country || undefined,
          },
        })
      ).data,
  });
}

export function useCreateLogisticsOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLogisticsOrderPayload) => {
      const { data } = await apiClient.post<LogisticsOrderActionResponse>(
        "/logistics/orders",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-orders"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useUpdateLogisticsOrderStageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      stage,
    }: {
      id: string;
      stage: LogisticsOrderStage;
    }) => {
      const { data } = await apiClient.patch<LogisticsOrderActionResponse>(
        `/logistics/orders/${encodeURIComponent(id)}/stage`,
        { stage }
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-orders"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useLogisticsReconciliationQuery(batchId: string) {
  return useQuery({
    queryKey: ["logistics-reconciliation", batchId],
    queryFn: async () =>
      (
        await apiClient.get<LogisticsReconciliationResponse>(
          `/logistics/reconciliation/${encodeURIComponent(batchId)}`
        )
      ).data,
    enabled: Boolean(batchId),
  });
}

export function useUpdateReconciliationItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      batchId,
      sku,
      payload,
    }: {
      batchId: string;
      sku: string;
      payload: UpdateReconciliationItemPayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(
        `/logistics/reconciliation/${encodeURIComponent(
          batchId
        )}/items/${encodeURIComponent(sku)}`,
        payload
      );
      return data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["logistics-reconciliation", vars.batchId],
      });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useGenerateDiscrepancyActMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (batchId: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        actFileName: string;
      }>(
        `/logistics/reconciliation/${encodeURIComponent(
          batchId
        )}/discrepancy-act`,
        {}
      );
      return data;
    },
    onSuccess: (_data, batchId) => {
      queryClient.invalidateQueries({
        queryKey: ["logistics-reconciliation", batchId],
      });
    },
  });
}

export function useFinalizeReconciliationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      batchId,
      useActualQtyBase,
    }: {
      batchId: string;
      useActualQtyBase: boolean;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/logistics/reconciliation/${encodeURIComponent(batchId)}/finalize`, {
        useActualQtyBase,
      });
      return data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["logistics-reconciliation", vars.batchId],
      });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-invoices"] });
    },
  });
}

export function useLogisticsValuationQuery(batchId: string) {
  return useQuery({
    queryKey: ["logistics-valuation", batchId],
    queryFn: async () =>
      (
        await apiClient.get<LogisticsValuationResponse>(
          `/logistics/valuations/${encodeURIComponent(batchId)}`
        )
      ).data,
    enabled: Boolean(batchId),
  });
}

export function useSubmitValuationToBossMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      batchId,
      note,
    }: {
      batchId: string;
      note: string;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(
        `/logistics/valuations/${encodeURIComponent(batchId)}/submit-to-boss`,
        { note }
      );
      return data;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: ["logistics-valuation", vars.batchId],
      });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useRemindBossValuationMutation() {
  return useMutation({
    mutationFn: async (batchId: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(
        `/logistics/valuations/${encodeURIComponent(batchId)}/remind-boss`,
        {}
      );
      return data;
    },
  });
}

export function useLogisticsCustomsQuery() {
  return useQuery({
    queryKey: ["logistics-customs"],
    queryFn: async () =>
      (await apiClient.get<LogisticsCustomsResponse>("/logistics/customs"))
        .data,
  });
}

export function useAddCustomsExpenseMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AddCustomsExpensePayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/logistics/customs/expenses", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-customs"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-valuation"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useConfirmCustomsPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (recordId: string) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(
        `/logistics/customs/${encodeURIComponent(recordId)}/confirm-payment`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-customs"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-valuation"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}

export function useLogisticsSettingsQuery() {
  return useQuery({
    queryKey: ["logistics-settings"],
    queryFn: async () =>
      (await apiClient.get<LogisticsSettingsResponse>("/logistics/settings"))
        .data,
  });
}

export function useUpdateLogisticsSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<LogisticsSettingsData>) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
        settings: LogisticsSettingsData;
      }>("/logistics/settings", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-settings"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-valuation"] });
      queryClient.invalidateQueries({ queryKey: ["logistics-customs"] });
    },
  });
}

export function useTestLogisticsIntegrationsMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        latencyMs: number;
      }>("/logistics/integrations/test", {});
      return data;
    },
  });
}

export function useLogisticsProfileQuery() {
  return useQuery({
    queryKey: ["logistics-profile"],
    queryFn: async () =>
      (await apiClient.get<LogisticsProfileResponse>("/logistics/profile"))
        .data,
  });
}

export function useUpdateLogisticsProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: Partial<
        Pick<
          LogisticsProfileData,
          "fullName" | "email" | "phone" | "workSchedule" | "avatarRemoved"
        >
      >
    ) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
        profile: LogisticsProfileData;
      }>("/logistics/profile", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-profile"] });
    },
  });
}

export function useRevokeOtherSessionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/auth/sessions/revoke-others", {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-profile"] });
    },
  });
}
