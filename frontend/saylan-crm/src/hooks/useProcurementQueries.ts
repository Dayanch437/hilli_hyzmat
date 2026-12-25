import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  ProcurementDashboardResponse,
  SubmitProcurementApprovalResponse,
} from "@/types/procurement";

export function useProcurementDashboardQuery() {
  return useQuery({
    queryKey: ["procurement-dashboard"],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementDashboardResponse>(
          "/procurement/dashboard"
        )
      ).data,
  });
}

export function useSubmitProcurementApprovalMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data } = await apiClient.post<SubmitProcurementApprovalResponse>(
        `/procurement/orders/${encodeURIComponent(orderId)}/submit-approval`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useBroadcastRfqMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BroadcastRfqPayload) => {
      const { data } = await apiClient.post<BroadcastRfqResponse>(
        "/procurement/rfq/broadcast",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useCreateProcurementOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateProcurementOrderPayload) => {
      const { data } = await apiClient.post<CreateProcurementOrderResponse>(
        "/procurement/orders",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}
