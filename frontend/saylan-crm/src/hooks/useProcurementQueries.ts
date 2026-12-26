import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  ConvertRequestToPoResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  CreateWarehouseRequestPayload,
  CreateWarehouseRequestResponse,
  MergeUrgentRequestsPayload,
  MergeUrgentRequestsResponse,
  ProcurementDashboardResponse,
  ProcurementOrdersListResponse,
  ProcurementProfileData,
  ProcurementProfileResponse,
  ProcurementRequestsResponse,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  RevokeOtherSessionsResponse,
  SendOrderWhatsappResponse,
  SubmitProcurementApprovalResponse,
  TestProcurementIntegrationsResponse,
  UpdateOrderQuotesPayload,
  UpdateOrderQuotesResponse,
  UpdateProcurementProfileResponse,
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
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
    },
  });
}

export function useProcurementOrdersQuery(params?: {
  status?: string;
  supplier?: string;
}) {
  return useQuery({
    queryKey: [
      "procurement-orders",
      params?.status ?? "all",
      params?.supplier ?? "all",
    ],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementOrdersListResponse>(
          "/procurement/orders",
          {
            params: {
              status: params?.status || undefined,
              supplier: params?.supplier || undefined,
            },
          }
        )
      ).data,
  });
}

export function useUpdateOrderQuotesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: UpdateOrderQuotesPayload;
    }) => {
      const { data } = await apiClient.patch<UpdateOrderQuotesResponse>(
        `/procurement/orders/${encodeURIComponent(orderId)}/quotes`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useSendOrderWhatsappMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data } = await apiClient.post<SendOrderWhatsappResponse>(
        `/procurement/orders/${encodeURIComponent(orderId)}/send-whatsapp`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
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

export function useProcurementProfileQuery() {
  return useQuery({
    queryKey: ["procurement-profile"],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementProfileResponse>(
          "/procurement/profile"
        )
      ).data,
  });
}

export function useUpdateProcurementProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<ProcurementProfileData>) => {
      const { data } = await apiClient.patch<UpdateProcurementProfileResponse>(
        "/procurement/profile",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-profile"] });
    },
  });
}

export function useRevokeProcurementOtherSessionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<RevokeOtherSessionsResponse>(
        "/auth/sessions/revoke-others",
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-profile"] });
    },
  });
}

export function useProcurementRequestsQuery(params?: {
  urgency?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: [
      "procurement-requests",
      params?.urgency ?? "all",
      params?.status ?? "all",
    ],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementRequestsResponse>(
          "/procurement/requests",
          {
            params: {
              urgency: params?.urgency || undefined,
              status: params?.status || undefined,
            },
          }
        )
      ).data,
  });
}

export function useCreateWarehouseRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateWarehouseRequestPayload) => {
      const { data } = await apiClient.post<CreateWarehouseRequestResponse>(
        "/procurement/requests",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-requests"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useConvertRequestToPoMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { data } = await apiClient.post<ConvertRequestToPoResponse>(
        `/procurement/requests/${encodeURIComponent(requestId)}/convert-to-po`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-requests"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useMergeUrgentRequestsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: MergeUrgentRequestsPayload) => {
      const { data } = await apiClient.post<MergeUrgentRequestsResponse>(
        "/procurement/requests/merge-urgent",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-requests"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}
