import type { BranchCode, StatusVariant } from "@/types/crm";

export type ProductionStage =
  | "measuring"
  | "design_approved"
  | "cutting"
  | "assembling"
  | "qc_passed"
  | "handed_to_warehouse";

export interface ProductionStageMeta {
  key: ProductionStage;
  label: string;
  shortLabel: string;
  nextActionLabel?: string;
  nextStage?: ProductionStage;
  variant: StatusVariant;
}

export const PRODUCTION_STAGES: ProductionStageMeta[] = [
  {
    key: "measuring",
    label: "Ölçeg alynýar (Zamer)",
    shortLabel: "Ölçeg",
    nextActionLabel: "Çyzgyny tassykla",
    nextStage: "design_approved",
    variant: "warning",
  },
  {
    key: "design_approved",
    label: "Çyzgy tassyklandy",
    shortLabel: "Çyzgy",
    nextActionLabel: "Kesime geçir",
    nextStage: "cutting",
    variant: "info",
  },
  {
    key: "cutting",
    label: "Kesim / Taýýarlyk",
    shortLabel: "Kesim",
    nextActionLabel: "Ýygnaýyşa geçir",
    nextStage: "assembling",
    variant: "info",
  },
  {
    key: "assembling",
    label: "Önümçilik ýygnaýyş",
    shortLabel: "Ýygnaýyş",
    nextActionLabel: "OTK-dan geçir",
    nextStage: "qc_passed",
    variant: "warning",
  },
  {
    key: "qc_passed",
    label: "Hil barlagy (OTK) geçdi",
    shortLabel: "OTK",
    nextActionLabel: "Sklada tabşyr",
    nextStage: "handed_to_warehouse",
    variant: "success",
  },
  {
    key: "handed_to_warehouse",
    label: "Sklada tabşyryldy",
    shortLabel: "Skladda",
    variant: "success",
  },
];

export function stageMeta(stage: ProductionStage): ProductionStageMeta {
  return (
    PRODUCTION_STAGES.find((s) => s.key === stage) || PRODUCTION_STAGES[0]
  );
}

export interface ProductionOrderItem {
  id: string;
  code: string;
  orderCode: string;
  branchCode: BranchCode;
  orderKind: "production" | "custom";
  customerName: string;
  customerPhone: string;
  productName: string;
  stage: ProductionStage;
  dimensionsSpec: string;
  materialNotes: string;
  drawingName?: string;
  drawingUrl?: string;
  measurerName?: string;
  operatorName?: string;
  dueDate: string;
  createdAt: string;
}

export interface ProductionOrdersResponse {
  items: ProductionOrderItem[];
}

export interface CreateProductionOrderPayload {
  order_code?: string;
  branch_code: BranchCode;
  order_kind: "production" | "custom";
  customer_name: string;
  customer_phone: string;
  product_name: string;
  dimensions_spec?: string;
  material_notes?: string;
  due_date?: string;
}

export interface UpdateProductionStagePayload {
  stage: ProductionStage;
  dimensions_spec?: string;
  material_notes?: string;
}
