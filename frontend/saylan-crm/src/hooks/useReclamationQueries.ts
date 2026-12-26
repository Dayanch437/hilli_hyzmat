import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type { BranchCode } from "@/types/crm";

export type ReclamationKind =
  | "damage"
  | "missing_part"
  | "wrong_item"
  | "return";

export type ReclamationFaultStage =
  | "production"
  | "warehouse"
  | "loading"
  | "transit"
  | "assembly";

export type ReclamationStatus = "open" | "in_service" | "resolved";

export interface ReclamationItem {
  id: string;
  code: string;
  orderCode: string;
  branchCode?: BranchCode;
  customerName: string;
  productName: string;
  kind: ReclamationKind;
  faultStage?: ReclamationFaultStage;
  status: ReclamationStatus;
  description: string;
  resolutionNote?: string;
  createdAt: string;
}

export interface CreateReclamationPayload {
  order_code: string;
  branch_code?: BranchCode;
  customer_name: string;
  product_name: string;
  kind: ReclamationKind;
  fault_stage?: ReclamationFaultStage;
  description: string;
}

export interface AccountantReconciliationResponse {
  crmVsCashierDiffTmt: number;
  crmVsTigerDiffTmt: number;
  warehouseVsTigerDiffItems: number;
  overdueTigerQueueCount: number;
  summaryNote: string;
  items: {
    id: string;
    source: "CRM ↔ Kassa" | "CRM ↔ Logo Tiger" | "Sklad ↔ Logo Tiger";
    reference: string;
    detail: string;
    diffLabel: string;
    severity: "ok" | "warning" | "danger";
  }[];
}

export function useReclamationsQuery() {
  return useQuery({
    queryKey: ["reclamations"],
    queryFn: async () =>
      (await apiClient.get<{ items: ReclamationItem[] }>("/reclamations")).data,
  });
}

export function useCreateReclamationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateReclamationPayload) => {
      const { data } = await apiClient.post<{
        success: boolean;
        reclamation: ReclamationItem;
      }>("/reclamations", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reclamations"] });
    },
  });
}

export function useResolveReclamationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      resolution_note,
    }: {
      id: string;
      resolution_note: string;
    }) => {
      const { data } = await apiClient.patch<{
        success: boolean;
        message?: string;
      }>(`/reclamations/${encodeURIComponent(id)}/resolve`, {
        resolution_note,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reclamations"] });
    },
  });
}

export function useAccountantReconciliationQuery() {
  return useQuery({
    queryKey: ["accountant-reconciliation"],
    queryFn: async () =>
      (
        await apiClient.get<AccountantReconciliationResponse>(
          "/accountant/reconciliation"
        )
      ).data,
  });
}
