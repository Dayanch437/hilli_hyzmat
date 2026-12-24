import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  CreateSupplierOrderPayload,
  CreateWarehouseInboundPayload,
  PrepareWarehouseOrderPayload,
  WarehouseDashboardResponse,
} from "@/types/warehouse";

export function useWarehouseDashboardQuery() {
  return useQuery({
    queryKey: ["warehouse-dashboard"],
    queryFn: async () =>
      (await apiClient.get<WarehouseDashboardResponse>("/warehouse/dashboard"))
        .data,
  });
}

export function usePrepareWarehouseOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload?: PrepareWarehouseOrderPayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/warehouse/orders/${encodeURIComponent(id)}/prepare`, payload ?? {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}

export function useCreateWarehouseInboundMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateWarehouseInboundPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/inbound", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}

export function useCreateSupplierOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSupplierOrderPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/supplier-order", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}
