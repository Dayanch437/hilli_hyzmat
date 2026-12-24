import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  CreateSupplierOrderPayload,
  CreateWarehouseInboundPayload,
  CreateWarehouseInventoryPayload,
  PrepareWarehouseOrderPayload,
  UpdateWarehouseLocationPayload,
  WarehouseDashboardResponse,
  WarehouseInventoryResponse,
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
      queryClient.invalidateQueries({ queryKey: ["warehouse-inventory"] });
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
      queryClient.invalidateQueries({ queryKey: ["warehouse-inventory"] });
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

export function useWarehouseInventoryQuery(params?: {
  category?: string;
  zone?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: [
      "warehouse-inventory",
      params?.category ?? "all",
      params?.zone ?? "all",
      params?.search ?? "",
    ],
    queryFn: async () =>
      (
        await apiClient.get<WarehouseInventoryResponse>("/warehouse/inventory", {
          params,
        })
      ).data,
  });
}

export function useCreateWarehouseInventoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateWarehouseInventoryPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/inventory", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}

export function useUpdateWarehouseLocationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sku,
      payload,
    }: {
      sku: string;
      payload: UpdateWarehouseLocationPayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/warehouse/inventory/${encodeURIComponent(sku)}/location`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}
