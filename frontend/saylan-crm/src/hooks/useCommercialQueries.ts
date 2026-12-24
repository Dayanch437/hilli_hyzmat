import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  CommercialApprovalActionPayload,
  CommercialDashboardResponse,
  CreateCommercialDirectivePayload,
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
