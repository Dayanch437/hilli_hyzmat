import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  ProcurementDashboardResponse,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  SubmitProcurementApprovalResponse,
  TestProcurementIntegrationsResponse,
  UpdateProcurementSettingsResponse,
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

export function useProcurementSettingsQuery() {
  return useQuery({
    queryKey: ["procurement-settings"],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementSettingsResponse>(
          "/procurement/settings"
        )
      ).data,
  });
}

export function useUpdateProcurementSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<ProcurementSettingsData>) => {
      const { data } = await apiClient.patch<UpdateProcurementSettingsResponse>(
        "/procurement/settings",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-settings"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useTestProcurementIntegrationsMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } =
        await apiClient.post<TestProcurementIntegrationsResponse>(
          "/procurement/integrations/test",
          {}
        );
      return data;
    },
  });
}
