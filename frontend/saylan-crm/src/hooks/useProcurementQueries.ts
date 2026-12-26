import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { MULTIPART, toFormData } from "@/lib/fileActions";
import {
  BroadcastRfqPayload,
  BroadcastRfqResponse,
  ConfirmHandoverResponse,
  ConvertRequestToPoResponse,
  CreateDiscrepancyActPayload,
  CreateDiscrepancyActResponse,
  CreateProcurementOrderPayload,
  CreateProcurementOrderResponse,
  CreateReceivingActPayload,
  CreateReceivingActResponse,
  CreateSupplierPayload,
  CreateSupplierResponse,
  CreateWarehouseRequestPayload,
  CreateWarehouseRequestResponse,
  MergeUrgentRequestsPayload,
  MergeUrgentRequestsResponse,
  ProcurementDashboardResponse,
  ProcurementOrdersListResponse,
  ProcurementPaymentsResponse,
  ProcurementProfileData,
  ProcurementProfileResponse,
  ProcurementReceivingResponse,
  ProcurementRequestsResponse,
  ProcurementSettingsData,
  ProcurementSettingsResponse,
  ProcurementSuppliersResponse,
  RemindApproversResponse,
  RevokeOtherSessionsResponse,
  SendOrderWhatsappResponse,
  SendProcurementChatPayload,
  SendProcurementChatResponse,
  SendRfqPayload,
  SendRfqResponse,
  SubmitProcurementApprovalResponse,
  SupplierPriceCompareResponse,
  TestProcurementIntegrationsResponse,
  UpdateOrderQuotesPayload,
  UpdateOrderQuotesResponse,
  UpdateProcurementPasswordPayload,
  UpdateProcurementPasswordResponse,
  UpdateProcurementProfileResponse,
  UpdateProcurementSettingsResponse,
  UploadPaymentInvoicePayload,
  UploadPaymentInvoiceResponse,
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

export function useAddOrderQuoteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: {
        supplierName: string;
        totalPriceTmt: number;
        deliveryDays?: number;
        note?: string;
      };
    }) => {
      const { data } = await apiClient.post(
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

export function useUpdateSupplierMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Record<string, unknown>;
    }) => {
      const { data } = await apiClient.patch(
        `/procurement/suppliers/${encodeURIComponent(id)}`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-suppliers"] });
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

export function useProcurementSuppliersQuery(params?: {
  category?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: [
      "procurement-suppliers",
      params?.category ?? "all",
      params?.search ?? "",
    ],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementSuppliersResponse>(
          "/procurement/suppliers",
          {
            params: {
              category: params?.category || undefined,
              search: params?.search || undefined,
            },
          }
        )
      ).data,
  });
}

export function useCreateSupplierMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSupplierPayload) => {
      const { data } = await apiClient.post<CreateSupplierResponse>(
        "/procurement/suppliers",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-suppliers"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useSupplierPriceCompareQuery(sku?: string) {
  return useQuery({
    queryKey: ["procurement-price-compare", sku ?? "MDF-18MM"],
    queryFn: async () =>
      (
        await apiClient.get<SupplierPriceCompareResponse>(
          "/procurement/suppliers/price-compare",
          {
            params: { sku: sku || "MDF-18MM" },
          }
        )
      ).data,
  });
}

export function useSendRfqMutation() {
  return useMutation({
    mutationFn: async (payload: SendRfqPayload) => {
      const { data } = await apiClient.post<SendRfqResponse>(
        "/procurement/rfq",
        payload
      );
      return data;
    },
  });
}

export function useProcurementPaymentsQuery(params?: {
  status?: string;
  method?: string;
}) {
  return useQuery({
    queryKey: [
      "procurement-payments",
      params?.status ?? "all",
      params?.method ?? "all",
    ],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementPaymentsResponse>(
          "/procurement/payments",
          {
            params: {
              status: params?.status || undefined,
              method: params?.method || undefined,
            },
          }
        )
      ).data,
  });
}

export function useUploadPaymentInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UploadPaymentInvoicePayload) => {
      const { data } = await apiClient.post<UploadPaymentInvoiceResponse>(
        "/procurement/payments/upload",
        toFormData(payload),
        MULTIPART
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-payments"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useRemindApproversMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (paymentId: string) => {
      const { data } = await apiClient.post<RemindApproversResponse>(
        `/procurement/payments/${encodeURIComponent(paymentId)}/remind-approvers`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-payments"] });
    },
  });
}

export function useProcurementReceivingQuery(params?: {
  status?: string;
  warehouse?: string;
}) {
  return useQuery({
    queryKey: [
      "procurement-receiving",
      params?.status ?? "all",
      params?.warehouse ?? "all",
    ],
    queryFn: async () =>
      (
        await apiClient.get<ProcurementReceivingResponse>(
          "/procurement/receiving",
          {
            params: {
              status: params?.status || undefined,
              warehouse: params?.warehouse || undefined,
            },
          }
        )
      ).data,
  });
}

export function useCreateReceivingActMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateReceivingActPayload) => {
      const { data } = await apiClient.post<CreateReceivingActResponse>(
        "/procurement/receiving",
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-receiving"] });
    },
  });
}

export function useConfirmHandoverMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (actId: string) => {
      const { data } = await apiClient.post<ConfirmHandoverResponse>(
        `/procurement/receiving/${encodeURIComponent(actId)}/confirm-handover`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-receiving"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-orders"] });
      queryClient.invalidateQueries({ queryKey: ["procurement-dashboard"] });
    },
  });
}

export function useCreateDiscrepancyActMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      actId,
      payload,
    }: {
      actId: string;
      payload: CreateDiscrepancyActPayload;
    }) => {
      const { data } = await apiClient.post<CreateDiscrepancyActResponse>(
        `/procurement/receiving/${encodeURIComponent(actId)}/discrepancy-act`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["procurement-receiving"] });
    },
  });
}

export function useUpdateProcurementPasswordMutation() {
  return useMutation({
    mutationFn: async (payload: UpdateProcurementPasswordPayload) => {
      const { data } =
        await apiClient.post<UpdateProcurementPasswordResponse>(
          "/procurement/profile/password",
          payload
        );
      return data;
    },
  });
}

export function useSendProcurementChatMutation() {
  return useMutation({
    mutationFn: async (payload: SendProcurementChatPayload) => {
      const { data } = await apiClient.post<SendProcurementChatResponse>(
        "/procurement/chat/send",
        payload
      );
      return data;
    },
  });
}
