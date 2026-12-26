import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type {
  CreateDeliveryTripPayload,
  DispatchOrdersResponse,
  FuelLogPayload,
  RescheduleDeliveryPayload,
} from "@/types/dispatch";

export function useDispatchOrdersQuery() {
  return useQuery({
    queryKey: ["dispatch-orders"],
    queryFn: async () =>
      (await apiClient.get<DispatchOrdersResponse>("/dispatch/orders")).data,
  });
}

export function useCreateDeliveryTripMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateDeliveryTripPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        tripId: string;
        message: string;
      }>("/dispatch/trips", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dispatch-orders"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
    },
  });
}

export function useRescheduleDeliveryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: RescheduleDeliveryPayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/dispatch/orders/${encodeURIComponent(id)}/reschedule`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dispatch-orders"] });
    },
  });
}

export function useConfirmTripLoadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (tripId: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/delivery/trips/${encodeURIComponent(tripId)}/load-confirm`, {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
    },
  });
}

export function useLogTripFuelMutation() {
  return useMutation({
    mutationFn: async ({
      tripId,
      payload,
    }: {
      tripId: string;
      payload: FuelLogPayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/delivery/trips/${encodeURIComponent(tripId)}/fuel-log`, payload);
      return data;
    },
  });
}

export function useCompleteAssemblyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ orderId, note }: { orderId: string; note?: string }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/delivery/orders/${encodeURIComponent(orderId)}/assembly-complete`, {
        note,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
    },
  });
}
