import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  CreateProductionOrderPayload,
  ProductionOrderItem,
  ProductionOrdersResponse,
  ProductionStage,
  UpdateProductionStagePayload,
} from "@/types/production";

export function useProductionOrdersQuery(stage?: ProductionStage | "all") {
  return useQuery({
    queryKey: ["production-orders", stage || "all"],
    queryFn: async () => {
      const params = stage && stage !== "all" ? { stage } : undefined;
      const res = await apiClient.get<ProductionOrdersResponse>(
        "/production/orders",
        { params }
      );
      return res.data;
    },
  });
}

export function useCreateProductionOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateProductionOrderPayload) => {
      const res = await apiClient.post<{
        success: boolean;
        order: ProductionOrderItem;
      }>("/production/orders", payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["production-orders"] });
    },
  });
}

export function useUpdateProductionStageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateProductionStagePayload;
    }) => {
      const res = await apiClient.patch<{
        success: boolean;
        order: ProductionOrderItem;
      }>(`/production/orders/${encodeURIComponent(id)}/stage`, payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["production-orders"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}

export function useUploadProductionDrawingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("file", file);
      const res = await apiClient.post<{
        success: boolean;
        drawingName: string;
        drawingUrl?: string;
      }>(`/production/orders/${encodeURIComponent(id)}/drawing`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["production-orders"] });
    },
  });
}
