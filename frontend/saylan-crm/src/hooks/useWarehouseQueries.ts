import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { labelToIso } from "@/lib/dates";
import {
  AuditFinalizePayload,
  AuditScanPayload,
  CreateSupplierOrderPayload,
  CreateWarehouseInboundPayload,
  CreateWarehouseInventoryPayload,
  CreateWarehouseMovementPayload,
  PrepareWarehouseOrderPayload,
  ScanPackagePayload,
  UpdateLoadingChecklistPayload,
  UpdateWarehouseLocationPayload,
  UpdateWarehouseProfilePayload,
  UpdateWarehouseSettingsPayload,
  WarehouseAuditResponse,
  WarehouseDashboardResponse,
  WarehouseInventoryResponse,
  WarehouseLoadingResponse,
  WarehouseMovementsResponse,
  WarehouseProfileResponse,
  WarehouseSettingsResponse,
  WarehouseTigerStatusResponse,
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
      queryClient.invalidateQueries({ queryKey: ["warehouse-loading"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-movements"] });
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
      queryClient.invalidateQueries({ queryKey: ["warehouse-movements"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-logo-tiger"] });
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

export function useWarehouseMovementsQuery(params?: {
  type?: string;
  date?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: [
      "warehouse-movements",
      params?.type ?? "all",
      params?.date ?? "all",
      params?.search ?? "",
    ],
    queryFn: async () =>
      (
        await apiClient.get<WarehouseMovementsResponse>("/warehouse/movements", {
          params: {
            ...params,
            date:
              params?.date === "Ähli seneler"
                ? undefined
                : params?.date && labelToIso(params.date),
          },
        })
      ).data,
  });
}

export function useCreateWarehouseMovementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateWarehouseMovementPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/movements", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-movements"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
    },
  });
}

export function useDownloadMovementWaybillMutation() {
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.get<{
        success: boolean;
        fileName: string;
        message: string;
      }>(`/warehouse/movements/${encodeURIComponent(id)}/waybill-pdf`);
      return data;
    },
  });
}

export function useWarehouseLoadingQuery() {
  return useQuery({
    queryKey: ["warehouse-loading"],
    queryFn: async () =>
      (await apiClient.get<WarehouseLoadingResponse>("/warehouse/loading"))
        .data,
  });
}

export function useUpdateLoadingChecklistMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateLoadingChecklistPayload;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message: string;
      }>(`/warehouse/loading/${encodeURIComponent(id)}/checklist`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-loading"] });
    },
  });
}

export function useDispatchLoadingOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/warehouse/loading/${encodeURIComponent(id)}/dispatch`, {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-loading"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-movements"] });
    },
  });
}

export function useScanWarehousePackageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: ScanPackagePayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/warehouse/orders/${encodeURIComponent(id)}/scan-package`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-loading"] });
    },
  });
}

export function useWarehouseTigerStatusQuery() {
  return useQuery({
    queryKey: ["warehouse-logo-tiger"],
    queryFn: async () =>
      (
        await apiClient.get<WarehouseTigerStatusResponse>(
          "/warehouse/logo-tiger/status"
        )
      ).data,
  });
}

export function useSyncWarehouseTigerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload?: {
      toggleAutoSync?: boolean;
      verifyOnly?: boolean;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/logo-tiger/sync", payload ?? {});
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-logo-tiger"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-settings"] });
    },
  });
}

export function useExportWarehouseTigerMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.get<{
        success: boolean;
        fileName: string;
        message: string;
      }>("/warehouse/logo-tiger/export");
      return data;
    },
  });
}

export function useWarehouseAuditQuery() {
  return useQuery({
    queryKey: ["warehouse-audit"],
    queryFn: async () =>
      (await apiClient.get<WarehouseAuditResponse>("/warehouse/audit")).data,
  });
}

export function useAuditScanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AuditScanPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>("/warehouse/audit/scan", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-audit"] });
    },
  });
}

export function useFinalizeAuditMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: AuditFinalizePayload;
    }) => {
      const { data } = await apiClient.post<{
        success: boolean;
        message: string;
      }>(`/warehouse/audit/${encodeURIComponent(id)}/finalize`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-audit"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-logo-tiger"] });
    },
  });
}

export function useWarehouseSettingsQuery() {
  return useQuery({
    queryKey: ["warehouse-settings"],
    queryFn: async () =>
      (await apiClient.get<WarehouseSettingsResponse>("/warehouse/settings"))
        .data,
  });
}

export function useUpdateWarehouseSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateWarehouseSettingsPayload) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        settings: WarehouseSettingsResponse;
        message: string;
      }>("/warehouse/settings", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-settings"] });
      queryClient.invalidateQueries({ queryKey: ["warehouse-logo-tiger"] });
    },
  });
}

export function useTestTigerConnectionMutation() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<{
        success: boolean;
        latencyMs: number;
        message: string;
      }>("/warehouse/logo-tiger/test-connection", {});
      return data;
    },
  });
}

export function useWarehouseProfileQuery() {
  return useQuery({
    queryKey: ["warehouse-profile"],
    queryFn: async () =>
      (await apiClient.get<WarehouseProfileResponse>("/warehouse/profile"))
        .data,
  });
}

export function useUpdateWarehouseProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateWarehouseProfilePayload) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        profile: WarehouseProfileResponse;
        message: string;
      }>("/warehouse/profile", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warehouse-profile"] });
    },
  });
}
