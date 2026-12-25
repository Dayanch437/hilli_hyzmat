import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  CommercialApprovalActionPayload,
  CommercialCustomersResponse,
  CommercialDashboardResponse,
  CommercialDiscountDecisionPayload,
  CommercialLogoTigerResponse,
  CommercialPricingResponse,
  CommercialProfileResponse,
  CommercialReportsResponse,
  CommercialSellersResponse,
  CommercialSettingsResponse,
  CreateCommercialContractPayload,
  CreateCommercialCustomerPayload,
  CreateCommercialDirectivePayload,
  SendSellerDirectivePayload,
  UpdateCommercialPricePayload,
  UpdateCommercialProfilePayload,
  UpdateCommercialSettingsPayload,
  UpdateSellerTargetPayload,
} from "@/types/commercial";

export function useCommercialDashboardQuery() {
  return useQuery({
    queryKey: ["commercial-dashboard"],
    queryFn: async () =>
      (
        await apiClient.get<CommercialDashboardResponse>(
          "/commercial/dashboard"
        )
      ).data,
  });
}

export function useApproveCommercialRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload?: CommercialApprovalActionPayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        pendingCount: number;
      }>(
        `/commercial/approvals/${encodeURIComponent(id)}/approve`,
        payload ?? {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useRejectCommercialRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload?: CommercialApprovalActionPayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        pendingCount: number;
      }>(
        `/commercial/approvals/${encodeURIComponent(id)}/reject`,
        payload ?? {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useCreateCommercialDirectiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCommercialDirectivePayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/commercial/directives", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useRefreshLogoTigerPricesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        lastUpdated: string;
      }>("/commercial/logo-tiger/refresh-prices", {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

// Kernel 56: Sellers & Sales Plan
export function useCommercialSellersQuery(month = "2026-12") {
  return useQuery({
    queryKey: ["commercial-sellers", month],
    queryFn: async () =>
      (
        await apiClient.get<CommercialSellersResponse>("/commercial/sellers", {
          params: { month },
        })
      ).data,
  });
}

export function useUpdateSellerTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateSellerTargetPayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/commercial/sellers/${encodeURIComponent(id)}/target`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-sellers"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useSendSellerDirectiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: SendSellerDirectivePayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/commercial/sellers/${encodeURIComponent(id)}/directive`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-sellers"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

// Kernel 57: Logo Tiger Operator & ERP Control
export function useCommercialLogoTigerQuery() {
  return useQuery({
    queryKey: ["commercial-logo-tiger"],
    queryFn: async () =>
      (
        await apiClient.get<CommercialLogoTigerResponse>(
          "/commercial/logo-tiger/operations"
        )
      ).data,
  });
}

export function useSyncCommercialLogoTigerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
        lastCheckTime: string;
      }>("/commercial/logo-tiger/sync", {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-logo-tiger"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useApproveLogoTigerPriceListMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(
        `/commercial/logo-tiger/price-lists/${encodeURIComponent(id)}/approve`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-logo-tiger"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useRejectLogoTigerPriceListMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(
        `/commercial/logo-tiger/price-lists/${encodeURIComponent(id)}/reject`,
        {}
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-logo-tiger"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

// Kernel 58: Sales, Pricing & Discount Policy
export function useCommercialPricingQuery() {
  return useQuery({
    queryKey: ["commercial-pricing"],
    queryFn: async () =>
      (await apiClient.get<CommercialPricingResponse>("/commercial/pricing"))
        .data,
  });
}

export function useDecideCommercialDiscountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: CommercialDiscountDecisionPayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/commercial/discounts/${encodeURIComponent(id)}/decision`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-pricing"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-dashboard"] });
    },
  });
}

export function useUpdateCommercialPriceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sku,
      payload,
    }: {
      sku: string;
      payload: UpdateCommercialPricePayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/commercial/pricing/${encodeURIComponent(sku)}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-pricing"] });
      queryClient.invalidateQueries({ queryKey: ["commercial-logo-tiger"] });
    },
  });
}

// Kernel 59: Customers & CRM Management
export function useCommercialCustomersQuery(params?: {
  segment?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ["commercial-customers", params?.segment ?? "all", params?.status ?? "all"],
    queryFn: async () =>
      (
        await apiClient.get<CommercialCustomersResponse>(
          "/commercial/customers",
          { params }
        )
      ).data,
  });
}

export function useCreateCommercialCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCommercialCustomerPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/commercial/customers", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-customers"] });
    },
  });
}

export function useCreateCommercialContractMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCommercialContractPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/commercial/contracts", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-customers"] });
    },
  });
}

// Kernel 60: Commercial Reports & Analytics
export function useCommercialReportsQuery(period = "2026-12") {
  return useQuery({
    queryKey: ["commercial-reports", period],
    queryFn: async () =>
      (
        await apiClient.get<CommercialReportsResponse>("/commercial/reports", {
          params: { period },
        })
      ).data,
  });
}

export function useSendCommercialReportToBossMutation() {
  return useMutation({
    mutationFn: async (period: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/commercial/reports/send-to-boss", { period });
      return data;
    },
  });
}

export function useExportCommercialReportMutation() {
  return useMutation({
    mutationFn: async (format: "pdf" | "xlsx") => {
      const { data } = await apiClient.get<{
        success: boolean;
        message: string;
      }>("/commercial/reports/export", { params: { format } });
      return data;
    },
  });
}

// Kernel 61: Commercial Settings
export function useCommercialSettingsQuery() {
  return useQuery({
    queryKey: ["commercial-settings"],
    queryFn: async () =>
      (
        await apiClient.get<CommercialSettingsResponse>("/commercial/settings")
      ).data,
  });
}

export function useUpdateCommercialSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateCommercialSettingsPayload) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>("/commercial/settings", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-settings"] });
    },
  });
}

export function useTestLogoTigerConnectionMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        latencyMs: number;
        message: string;
      }>("/commercial/logo-tiger/test-connection", {});
      return data;
    },
  });
}

// Kernel 62: Commercial Director Profile
export function useCommercialProfileQuery() {
  return useQuery({
    queryKey: ["commercial-profile"],
    queryFn: async () =>
      (await apiClient.get<CommercialProfileResponse>("/commercial/profile"))
        .data,
  });
}

export function useUpdateCommercialProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateCommercialProfilePayload) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>("/commercial/profile", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["commercial-profile"] });
    },
  });
}
