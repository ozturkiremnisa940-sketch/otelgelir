import {
  canTransitionHousekeepingTask,
  canTransitionLostAndFoundStatus,
  canTransitionMaintenanceStatus,
  mapHousekeepingTaskToRoomStatus
} from "@/domain/pms/housekeeping";
import type {
  HousekeepingTask,
  HousekeepingTaskStatus,
  HousekeepingTaskType,
  LostAndFoundItem,
  LostAndFoundStatus,
  MaintenanceCategory,
  MaintenanceStatus,
  MaintenanceWorkOrder,
  PhotoAttachment,
  TaskPriority
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryInventoryService } from "@/service/pms/inventory-service";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

export class InMemoryHousekeepingService {
  private readonly tasksByTenant = new Map<UUID, HousekeepingTask[]>();
  private readonly workOrdersByTenant = new Map<UUID, MaintenanceWorkOrder[]>();
  private readonly lostFoundByTenant = new Map<UUID, LostAndFoundItem[]>();

  constructor(
    private readonly inventoryService: InMemoryInventoryService,
    private readonly auditStore: InMemoryAuditStore
  ) {}

  seed(params: {
    readonly tasks?: readonly HousekeepingTask[];
    readonly workOrders?: readonly MaintenanceWorkOrder[];
    readonly lostAndFound?: readonly LostAndFoundItem[];
  }): void {
    for (const t of params.tasks ?? []) {
      const list = this.tasksByTenant.get(t.tenantId) ?? [];
      list.push(t);
      this.tasksByTenant.set(t.tenantId, list);
    }
    for (const wo of params.workOrders ?? []) {
      const list = this.workOrdersByTenant.get(wo.tenantId) ?? [];
      list.push(wo);
      this.workOrdersByTenant.set(wo.tenantId, list);
    }
    for (const lf of params.lostAndFound ?? []) {
      const list = this.lostFoundByTenant.get(lf.tenantId) ?? [];
      list.push(lf);
      this.lostFoundByTenant.set(lf.tenantId, list);
    }
  }

  listTasks(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    filter?: {
      readonly status?: HousekeepingTaskStatus;
      readonly priority?: TaskPriority;
      readonly floor?: number;
      readonly zone?: string;
    }
  ): readonly HousekeepingTask[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.tasksByTenant.get(tenantId) ?? []).filter(
      (t) =>
        t.propertyId === propertyId &&
        (!filter?.status || t.status === filter.status) &&
        (!filter?.priority || t.priority === filter.priority) &&
        (filter?.floor === undefined || t.floor === filter.floor) &&
        (!filter?.zone || t.zone === filter.zone)
    );
  }

  createTask(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly roomId: UUID;
      readonly taskType: HousekeepingTaskType;
      readonly priority?: TaskPriority;
      readonly assignedToUserId?: UUID | null;
      readonly assignedToName?: string | null;
      readonly notes?: string | null;
    },
    meta: { ipAddress: string; userAgent: string }
  ): HousekeepingTask {
    assertCan(subject, PERMISSIONS.PMS_HOUSEKEEPING_UPDATE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      departmentId: subject.departmentId ?? undefined
    });
    return this.createTaskInternal(subject.userId, input, meta);
  }

  createTaskInternal(
    actorUserId: UUID,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly roomId: UUID;
      readonly taskType: HousekeepingTaskType;
      readonly priority?: TaskPriority;
      readonly assignedToUserId?: UUID | null;
      readonly assignedToName?: string | null;
      readonly notes?: string | null;
    },
    meta: { ipAddress: string; userAgent: string }
  ): HousekeepingTask {
    const room = this.inventoryService.findRoomInternal(
      input.tenantId,
      input.propertyId,
      input.roomId
    );
    if (!room) {
      throw new Error("Housekeeping görevi için oda bulunamadı.");
    }
    const now = new Date();
    const task: HousekeepingTask = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      roomId: room.id,
      roomNumber: room.roomNumber,
      floor: room.floor,
      zone: room.zone,
      taskType: input.taskType,
      priority: input.priority ?? "NORMAL",
      status: "PENDING",
      assignedToUserId: input.assignedToUserId ?? null,
      assignedToName: input.assignedToName ?? null,
      notes: input.notes ?? null,
      photoAttachments: [],
      createdAt: now,
      completedAt: null,
      inspectedBy: null,
      version: 1
    };

    const list = this.tasksByTenant.get(input.tenantId) ?? [];
    list.push(task);
    this.tasksByTenant.set(input.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId,
      actorType: "USER",
      action: "pms.housekeeping.task_created",
      resourceType: "housekeeping_task",
      resourceId: task.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        roomNumber: task.roomNumber,
        taskType: task.taskType,
        priority: task.priority
      },
      createdAt: now
    });

    return task;
  }

  assignTask(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    taskId: UUID,
    assignedToUserId: UUID,
    assignedToName: string,
    expectedVersion: number,
    meta: { ipAddress: string; userAgent: string }
  ): HousekeepingTask {
    assertCan(subject, PERMISSIONS.PMS_HOUSEKEEPING_UPDATE, {
      tenantId,
      propertyId,
      departmentId: subject.departmentId ?? undefined
    });
    const list = this.tasksByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((t) => t.id === taskId && t.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("Housekeeping görevi bulunamadı.");
    }
    const current = list[idx]!;
    assertExpectedVersion("HousekeepingTask", current, expectedVersion);

    const updated: HousekeepingTask = {
      ...current,
      assignedToUserId,
      assignedToName,
      version: current.version + 1
    };
    list[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.housekeeping.task_assigned",
      resourceType: "housekeeping_task",
      resourceId: taskId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { assignedToName: current.assignedToName, version: current.version },
      afterState: { assignedToName: updated.assignedToName, version: updated.version }
    });

    return updated;
  }

  updateTaskStatus(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    taskId: UUID,
    nextStatus: HousekeepingTaskStatus,
    expectedVersion: number,
    meta: { ipAddress: string; userAgent: string }
  ): HousekeepingTask {
    assertCan(subject, PERMISSIONS.PMS_HOUSEKEEPING_UPDATE, {
      tenantId,
      propertyId,
      departmentId: subject.departmentId ?? undefined
    });
    const list = this.tasksByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((t) => t.id === taskId && t.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("Housekeeping görevi bulunamadı.");
    }
    const current = list[idx]!;
    assertExpectedVersion("HousekeepingTask", current, expectedVersion);

    if (!canTransitionHousekeepingTask(current.status, nextStatus)) {
      throw new Error(`Geçersiz görev durumu geçişi: ${current.status} -> ${nextStatus}`);
    }

    const now = new Date();
    const updated: HousekeepingTask = {
      ...current,
      status: nextStatus,
      completedAt: nextStatus === "COMPLETED" ? now : current.completedAt,
      inspectedBy: nextStatus === "INSPECTED" ? subject.userId : current.inspectedBy,
      version: current.version + 1
    };
    list[idx] = updated;

    const mappedRoomStatus = mapHousekeepingTaskToRoomStatus(nextStatus);
    if (mappedRoomStatus) {
      this.inventoryService.updateRoomStatusInternal(
        tenantId,
        propertyId,
        current.roomId,
        mappedRoomStatus,
        subject.userId,
        `HK görev durumu: ${nextStatus}`,
        meta
      );
    }

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.housekeeping.task_status_updated",
      resourceType: "housekeeping_task",
      resourceId: taskId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, version: updated.version },
      createdAt: now
    });

    return updated;
  }

  reportPhotoFaultFromTask(
    subject: AuthSubject,
    params: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly taskId: UUID;
      readonly photoUrl: string;
      readonly caption: string;
      readonly faultTitle: string;
      readonly category: MaintenanceCategory;
      readonly priority: TaskPriority;
      readonly blocksRoomAsOoo: boolean;
    },
    meta: { ipAddress: string; userAgent: string }
  ): { readonly task: HousekeepingTask; readonly workOrder: MaintenanceWorkOrder } {
    assertCan(subject, PERMISSIONS.PMS_HOUSEKEEPING_UPDATE, {
      tenantId: params.tenantId,
      propertyId: params.propertyId,
      departmentId: subject.departmentId ?? undefined
    });
    assertCan(subject, PERMISSIONS.PMS_MAINTENANCE_MANAGE, {
      tenantId: params.tenantId,
      propertyId: params.propertyId
    });

    const list = this.tasksByTenant.get(params.tenantId) ?? [];
    const idx = list.findIndex(
      (t) => t.id === params.taskId && t.propertyId === params.propertyId
    );
    if (idx === -1) {
      throw new Error("Housekeeping görevi bulunamadı.");
    }
    const current = list[idx]!;
    const photo: PhotoAttachment = {
      id: crypto.randomUUID(),
      url: params.photoUrl,
      caption: params.caption,
      uploadedAt: new Date()
    };
    const updatedTask: HousekeepingTask = {
      ...current,
      photoAttachments: [...current.photoAttachments, photo],
      version: current.version + 1
    };
    list[idx] = updatedTask;

    const workOrder = this.createWorkOrder(
      subject,
      {
        tenantId: params.tenantId,
        propertyId: params.propertyId,
        roomId: current.roomId,
        title: params.faultTitle,
        description: params.caption,
        category: params.category,
        priority: params.priority,
        blocksRoomAsOoo: params.blocksRoomAsOoo,
        photoUrls: [params.photoUrl]
      },
      meta
    );

    return { task: updatedTask, workOrder };
  }

  // --- Teknik Servis İş Emirleri ---

  listWorkOrders(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    status?: MaintenanceStatus
  ): readonly MaintenanceWorkOrder[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.workOrdersByTenant.get(tenantId) ?? []).filter(
      (wo) => wo.propertyId === propertyId && (!status || wo.status === status)
    );
  }

  createWorkOrder(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly roomId: UUID;
      readonly title: string;
      readonly description?: string;
      readonly category?: MaintenanceCategory;
      readonly priority?: TaskPriority;
      readonly blocksRoomAsOoo: boolean;
      readonly photoUrls?: readonly string[];
      readonly assignedTo?: string | null;
    },
    meta: { ipAddress: string; userAgent: string }
  ): MaintenanceWorkOrder {
    assertCan(subject, PERMISSIONS.PMS_MAINTENANCE_MANAGE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });
    const room = this.inventoryService.findRoomInternal(
      input.tenantId,
      input.propertyId,
      input.roomId
    );
    if (!room) {
      throw new Error("İş emri için oda bulunamadı.");
    }

    const now = new Date();
    const wo: MaintenanceWorkOrder = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      roomId: room.id,
      roomNumber: room.roomNumber,
      title: input.title,
      description: input.description ?? "",
      category: input.category ?? "OTHER",
      priority: input.priority ?? "NORMAL",
      status: "OPEN",
      blocksRoomAsOoo: input.blocksRoomAsOoo,
      photoUrls: input.photoUrls ?? [],
      reportedBy: subject.userId,
      assignedTo: input.assignedTo ?? null,
      createdAt: now,
      resolvedAt: null,
      version: 1
    };

    const list = this.workOrdersByTenant.get(input.tenantId) ?? [];
    list.push(wo);
    this.workOrdersByTenant.set(input.tenantId, list);

    if (input.blocksRoomAsOoo) {
      this.inventoryService.updateRoomStatusInternal(
        input.tenantId,
        input.propertyId,
        room.id,
        "OOO",
        subject.userId,
        `Teknik servis iş emri: ${wo.title}`,
        meta
      );
    }

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.maintenance.work_order_created",
      resourceType: "maintenance_work_order",
      resourceId: wo.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        roomNumber: wo.roomNumber,
        title: wo.title,
        blocksRoomAsOoo: wo.blocksRoomAsOoo
      },
      createdAt: now
    });

    return wo;
  }

  updateWorkOrderStatus(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    workOrderId: UUID,
    nextStatus: MaintenanceStatus,
    expectedVersion: number,
    meta: { ipAddress: string; userAgent: string }
  ): MaintenanceWorkOrder {
    assertCan(subject, PERMISSIONS.PMS_MAINTENANCE_MANAGE, { tenantId, propertyId });
    const list = this.workOrdersByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((wo) => wo.id === workOrderId && wo.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("Teknik servis iş emri bulunamadı.");
    }
    const current = list[idx]!;
    assertExpectedVersion("MaintenanceWorkOrder", current, expectedVersion);

    if (!canTransitionMaintenanceStatus(current.status, nextStatus)) {
      throw new Error(`Geçersiz iş emri durumu geçişi: ${current.status} -> ${nextStatus}`);
    }

    const now = new Date();
    const updated: MaintenanceWorkOrder = {
      ...current,
      status: nextStatus,
      resolvedAt: nextStatus === "RESOLVED" || nextStatus === "CLOSED" ? now : current.resolvedAt,
      version: current.version + 1
    };
    list[idx] = updated;

    if (
      current.blocksRoomAsOoo &&
      (nextStatus === "RESOLVED" || nextStatus === "CLOSED")
    ) {
      this.inventoryService.updateRoomStatusInternal(
        tenantId,
        propertyId,
        current.roomId,
        "DIRTY",
        subject.userId,
        `İş emri kapatıldı (${updated.title}); oda temizlik bekliyor`,
        meta
      );
    }

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.maintenance.work_order_updated",
      resourceType: "maintenance_work_order",
      resourceId: workOrderId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, version: updated.version },
      createdAt: now
    });

    return updated;
  }

  // --- Kayıp Eşya ---

  listLostAndFound(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    status?: LostAndFoundStatus
  ): readonly LostAndFoundItem[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return (this.lostFoundByTenant.get(tenantId) ?? []).filter(
      (item) => item.propertyId === propertyId && (!status || item.status === status)
    );
  }

  recordLostItem(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly roomId?: UUID | null;
      readonly roomNumber?: string | null;
      readonly foundLocation: string;
      readonly itemName: string;
      readonly description?: string;
      readonly category?: string;
      readonly notes?: string | null;
    },
    meta: { ipAddress: string; userAgent: string }
  ): LostAndFoundItem {
    assertCan(subject, PERMISSIONS.PMS_LOST_FOUND_MANAGE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });
    const now = new Date();
    const item: LostAndFoundItem = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      roomId: input.roomId ?? null,
      roomNumber: input.roomNumber ?? null,
      foundLocation: input.foundLocation,
      itemName: input.itemName,
      description: input.description ?? "",
      category: input.category ?? "GENERAL",
      status: "FOUND",
      foundBy: subject.userId,
      foundAt: now,
      claimedByGuestName: null,
      claimedAt: null,
      notes: input.notes ?? null,
      version: 1
    };
    const list = this.lostFoundByTenant.get(input.tenantId) ?? [];
    list.push(item);
    this.lostFoundByTenant.set(input.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.lost_found.recorded",
      resourceType: "lost_and_found",
      resourceId: item.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: { itemName: item.itemName, foundLocation: item.foundLocation },
      createdAt: now
    });

    return item;
  }

  updateLostItemStatus(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    itemId: UUID,
    nextStatus: LostAndFoundStatus,
    expectedVersion: number,
    claimedByGuestName: string | null,
    meta: { ipAddress: string; userAgent: string }
  ): LostAndFoundItem {
    assertCan(subject, PERMISSIONS.PMS_LOST_FOUND_MANAGE, { tenantId, propertyId });
    const list = this.lostFoundByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((i) => i.id === itemId && i.propertyId === propertyId);
    if (idx === -1) {
      throw new Error("Kayıp eşya kaydı bulunamadı.");
    }
    const current = list[idx]!;
    assertExpectedVersion("LostAndFoundItem", current, expectedVersion);

    if (!canTransitionLostAndFoundStatus(current.status, nextStatus)) {
      throw new Error(`Geçersiz kayıp eşya durumu geçişi: ${current.status} -> ${nextStatus}`);
    }
    if (nextStatus === "CLAIMED" && !claimedByGuestName?.trim()) {
      throw new Error("Teslim edilen misafir adı zorunludur.");
    }

    const now = new Date();
    const updated: LostAndFoundItem = {
      ...current,
      status: nextStatus,
      claimedByGuestName: nextStatus === "CLAIMED" ? claimedByGuestName : current.claimedByGuestName,
      claimedAt: nextStatus === "CLAIMED" ? now : current.claimedAt,
      version: current.version + 1
    };
    list[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.lost_found.status_updated",
      resourceType: "lost_and_found",
      resourceId: itemId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, claimedByGuestName: updated.claimedByGuestName },
      createdAt: now
    });

    return updated;
  }
}
