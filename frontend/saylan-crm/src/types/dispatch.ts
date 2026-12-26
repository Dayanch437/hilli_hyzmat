import type { BranchCode, StatusVariant } from "@/types/crm";

export type DeliveryCrewRole = "driver" | "loader" | "assembler";

export type DispatchBucket = "unscheduled" | "today" | "tomorrow" | "overdue";

export interface DispatchOrderItem {
  id: string;
  orderCode: string;
  branchCode: BranchCode;
  customerName: string;
  customerPhone: string;
  address: string;
  floorInfo: string;
  hasElevator: boolean;
  productName: string;
  boxesCount: number;
  needsAssembly: boolean;
  bucket: DispatchBucket;
  scheduledDate?: string;
  timeSlot?: string;
  tripId?: string;
  driverName?: string;
  vehiclePlate?: string;
  loaderNames?: string[];
  assemblerNames?: string[];
  statusLabel: string;
  statusVariant: StatusVariant;
}

export interface DispatchCrewDirectory {
  drivers: { id: string; name: string; vehiclePlate: string }[];
  loaders: { id: string; name: string }[];
  assemblers: { id: string; name: string }[];
}

export interface DispatchOrdersResponse {
  items: DispatchOrderItem[];
  crew: DispatchCrewDirectory;
}

export interface CreateDeliveryTripPayload {
  order_ids: string[];
  scheduled_date: string;
  time_slot: string;
  driver_id: string;
  loader_ids: string[];
  assembler_ids: string[];
}

export interface RescheduleDeliveryPayload {
  scheduled_date: string;
  time_slot?: string;
  reason: string;
}

export interface FuelLogPayload {
  odometer_start?: number;
  odometer_end?: number;
  fuel_liters: number;
  note?: string;
}
