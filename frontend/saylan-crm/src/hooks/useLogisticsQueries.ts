import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  CreateImportBatchPayload,
  LogisticsActionResponse,
  LogisticsDashboardResponse,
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

export function useUploadInvoiceExcelMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UploadInvoiceExcelPayload) => {
      const { data } = await apiClient.post<LogisticsActionResponse>(
        "/logistics/invoices/upload",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics-dashboard"] });
    },
  });
}
