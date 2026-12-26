import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type TigerQueueTab =
  | "sales"
  | "movements"
  | "finance"
  | "prices"
  | "customers"
  | "contracts";

export interface TigerQueueBaseItem {
  id: number;
  code: string;
  created_by?: string;
  created_at?: string;
  tiger_fiche_no: string | null;
  tiger_entered_at: string | null;
}

export interface TigerSaleQueueItem extends TigerQueueBaseItem {
  paid_at: string | null;
  seller: string;
  tiger_salesman_ref: number | null;
  cashier: string;
  customer_name: string;
  customer_phone: string;
  item_code: string;
  item_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  amount: number;
  payment_method: string;
}

export interface TigerMovementQueueItem extends TigerQueueBaseItem {
  direction: "in" | "out";
  item_code: string;
  item_name: string;
  quantity: number;
  source: string;
  waybill_no: string;
}

export interface TigerFinanceQueueItem extends TigerQueueBaseItem {
  kind: string;
  amount: number;
  description: string;
  counterparty: string;
  category: string;
  account: string;
  to_account: string;
  payment_type: string;
  staff_account: string;
}

export interface TigerPriceQueueItem extends TigerQueueBaseItem {
  item_code: string;
  item_name: string;
  old_price: number;
  new_price: number;
  note: string;
  status: string;
}

export interface TigerCustomerQueueItem extends TigerQueueBaseItem {
  name: string;
  phone: string;
  kind: string;
  company_name: string;
  city: string;
}

export interface TigerContractQueueItem extends TigerQueueBaseItem {
  customer_name: string;
  contract_type: string;
  planned_amount: number;
  discount_percent: number;
}

export type TigerQueueAnyItem =
  | TigerSaleQueueItem
  | TigerMovementQueueItem
  | TigerFinanceQueueItem
  | TigerPriceQueueItem
  | TigerCustomerQueueItem
  | TigerContractQueueItem;

export interface TigerQueueResponse<T = TigerQueueAnyItem> {
  count: number;
  results: T[];
}

const QUEUE_PATHS: Record<TigerQueueTab, string> = {
  sales: "/crm/tiger-queue/",
  movements: "/crm/tiger-queue/movements/",
  finance: "/crm/tiger-queue/finance/",
  prices: "/crm/tiger-queue/prices/",
  customers: "/crm/tiger-queue/customers/",
  contracts: "/crm/tiger-queue/contracts/",
};

export function useTigerQueueQuery(tab: TigerQueueTab, entered: boolean) {
  return useQuery<TigerQueueResponse>({
    queryKey: ["tiger-queue", tab, entered],
    queryFn: async () => {
      const { data } = await apiClient.get<TigerQueueResponse>(QUEUE_PATHS[tab], {
        params: entered ? { entered: "true" } : undefined,
      });
      return data;
    },
    refetchInterval: 30_000,
  });
}

export function useMarkTigerEnteredMutation(tab: TigerQueueTab) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ficheNo }: { id: number; ficheNo: string }) => {
      const base = QUEUE_PATHS[tab];
      const { data } = await apiClient.post(`${base}${id}/entered/`, {
        fiche_no: ficheNo.trim(),
      });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tiger-queue", tab] });
    },
  });
}

export function useProposeTigerPriceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      item_code: string;
      new_price: number;
      note?: string;
    }) => {
      const { data } = await apiClient.post("/crm/tiger-queue/prices/", payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tiger-queue", "prices"] });
    },
  });
}
