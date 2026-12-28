import type {
  HousekeepingTaskStatus,
  LostAndFoundStatus,
  MaintenanceStatus,
  PhysicalRoomStatus
} from "@/domain/pms/types";

const ALLOWED_HK_TASK_TRANSITIONS: Record<
  HousekeepingTaskStatus,
  readonly HousekeepingTaskStatus[]
> = {
  PENDING: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: ["INSPECTED", "PENDING"],
  INSPECTED: [],
  CANCELLED: []
};

export function canTransitionHousekeepingTask(
  from: HousekeepingTaskStatus,
  to: HousekeepingTaskStatus
): boolean {
  return ALLOWED_HK_TASK_TRANSITIONS[from].includes(to);
}

const ALLOWED_MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, readonly MaintenanceStatus[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: []
};

export function canTransitionMaintenanceStatus(
  from: MaintenanceStatus,
  to: MaintenanceStatus
): boolean {
  return ALLOWED_MAINTENANCE_TRANSITIONS[from].includes(to);
}

const ALLOWED_LOST_FOUND_TRANSITIONS: Record<LostAndFoundStatus, readonly LostAndFoundStatus[]> = {
  FOUND: ["CLAIMED", "DISPOSED"],
  CLAIMED: [],
  DISPOSED: []
};

export function canTransitionLostAndFoundStatus(
  from: LostAndFoundStatus,
  to: LostAndFoundStatus
): boolean {
  return ALLOWED_LOST_FOUND_TRANSITIONS[from].includes(to);
}

export function isRoomSellableStatus(status: PhysicalRoomStatus): boolean {
  return status === "CLEAN" || status === "INSPECTED" || status === "DIRTY";
}

export function mapHousekeepingTaskToRoomStatus(
  taskStatus: HousekeepingTaskStatus
): PhysicalRoomStatus | null {
  if (taskStatus === "COMPLETED") return "CLEAN";
  if (taskStatus === "INSPECTED") return "INSPECTED";
  return null;
}
