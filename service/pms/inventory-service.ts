import { computeDailyInventory, matchesRoomFilter } from "@/domain/pms/inventory";
import type {
  DailyInventoryRecord,
  PhysicalRoomStatus,
  PmsPhysicalRoom,
  PmsRoomType,
  Reservation
} from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import { assertExpectedVersion } from "@/service/shared/optimistic-lock";

/**
 * Eşzamanlı rezervasyonlarda envanter kilidi (per-key FIFO mutex).
 * PostgreSQL'de `SELECT ... FOR UPDATE` + `chk_inventory_sold_within_limit` ile aynı garantiyi bellek içinde sağlar.
 */
export class InventoryMutex {
  private readonly queues = new Map<string, Promise<void>>();

  async runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(key) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => next);
    this.queues.set(key, chained);

    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.queues.get(key) === chained) {
        this.queues.delete(key);
      }
    }
  }
}

export class InMemoryInventoryService {
  private readonly roomTypes: PmsRoomType[] = [];
  private readonly rooms: PmsPhysicalRoom[] = [];
  private readonly overbookingOverrides = new Map<string, number>();
  private readonly mutex = new InventoryMutex();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  seed(roomTypes: readonly PmsRoomType[], rooms: readonly PmsPhysicalRoom[]): void {
    this.roomTypes.push(...roomTypes);
    this.rooms.push(...rooms);
  }

  getMutex(): InventoryMutex {
    return this.mutex;
  }

  listRoomTypes(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly PmsRoomType[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return this.roomTypes.filter((rt) => rt.tenantId === tenantId && rt.propertyId === propertyId);
  }

  listRooms(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    filter?: {
      readonly roomTypeCode?: string;
      readonly floor?: number;
      readonly zone?: string;
      readonly requiredFeatures?: readonly string[];
    }
  ): readonly PmsPhysicalRoom[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return this.rooms.filter(
      (r) =>
        r.tenantId === tenantId &&
        r.propertyId === propertyId &&
        (!filter || matchesRoomFilter(r, filter))
    );
  }

  findRoomInternal(tenantId: UUID, propertyId: UUID, roomId: UUID): PmsPhysicalRoom | null {
    return (
      this.rooms.find(
        (r) => r.tenantId === tenantId && r.propertyId === propertyId && r.id === roomId
      ) ?? null
    );
  }

  findRoomTypeInternal(tenantId: UUID, propertyId: UUID, code: string): PmsRoomType | null {
    return (
      this.roomTypes.find(
        (rt) => rt.tenantId === tenantId && rt.propertyId === propertyId && rt.code === code
      ) ?? null
    );
  }

  getDailyInventory(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate,
    activeReservations: readonly Reservation[]
  ): readonly DailyInventoryRecord[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    return this.computePropertyInventoryInternal(
      tenantId,
      propertyId,
      businessDate,
      activeReservations
    );
  }

  computePropertyInventoryInternal(
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate,
    activeReservations: readonly Reservation[]
  ): readonly DailyInventoryRecord[] {
    const types = this.roomTypes.filter(
      (rt) => rt.tenantId === tenantId && rt.propertyId === propertyId
    );
    const propRooms = this.rooms.filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId
    );

    return types.map((roomType) => {
      const overrideKey = `${tenantId}:${propertyId}:${businessDate}:${roomType.code}`;
      return computeDailyInventory({
        tenantId,
        propertyId,
        businessDate,
        roomType,
        rooms: propRooms,
        activeReservations,
        overbookingLimitOverride: this.overbookingOverrides.get(overrideKey)
      });
    });
  }

  setOverbookingLimit(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    businessDate: BusinessDate,
    roomTypeCode: string,
    limit: number,
    meta: { ipAddress: string; userAgent: string }
  ): number {
    assertCan(subject, PERMISSIONS.PMS_INVENTORY_MANAGE, { tenantId, propertyId });
    if (!Number.isSafeInteger(limit) || limit < 0) {
      throw new Error("Overbooking limiti 0 veya pozitif tamsayı olmalıdır.");
    }
    const key = `${tenantId}:${propertyId}:${businessDate}:${roomTypeCode}`;
    const prev = this.overbookingOverrides.get(key) ?? 0;
    this.overbookingOverrides.set(key, limit);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.inventory.overbooking_updated",
      resourceType: "room_inventory_daily",
      resourceId: key,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { overbookingLimit: prev },
      afterState: { overbookingLimit: limit }
    });

    return limit;
  }

  updateRoomStatus(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    roomId: UUID,
    status: PhysicalRoomStatus,
    expectedVersion: number,
    meta: { ipAddress: string; userAgent: string }
  ): PmsPhysicalRoom {
    const canManage =
      status === "OOO" || status === "OOS"
        ? PERMISSIONS.PMS_INVENTORY_MANAGE
        : PERMISSIONS.PMS_HOUSEKEEPING_UPDATE;
    assertCan(subject, canManage, {
      tenantId,
      propertyId,
      departmentId: subject.departmentId ?? undefined
    });

    const idx = this.rooms.findIndex(
      (r) => r.id === roomId && r.tenantId === tenantId && r.propertyId === propertyId
    );
    if (idx === -1) {
      throw new Error("Fiziksel oda bulunamadı.");
    }
    const current = this.rooms[idx]!;
    assertExpectedVersion("PmsPhysicalRoom", current, expectedVersion);

    const updated: PmsPhysicalRoom = {
      ...current,
      status,
      version: current.version + 1
    };
    this.rooms[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.room.status_updated",
      resourceType: "property_room",
      resourceId: roomId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, version: updated.version }
    });

    return updated;
  }

  /**
   * Modül içi servisler (Ön Büro check-out, Teknik Servis arıza/kapanış vb.) için oda durumunu günceller.
   */
  updateRoomStatusInternal(
    tenantId: UUID,
    propertyId: UUID,
    roomId: UUID,
    status: PhysicalRoomStatus,
    actorUserId: UUID,
    reason: string,
    meta: { ipAddress: string; userAgent: string }
  ): PmsPhysicalRoom {
    const idx = this.rooms.findIndex(
      (r) => r.id === roomId && r.tenantId === tenantId && r.propertyId === propertyId
    );
    if (idx === -1) {
      throw new Error("Fiziksel oda bulunamadı.");
    }
    const current = this.rooms[idx]!;
    if (current.status === status) {
      return current;
    }
    const updated: PmsPhysicalRoom = {
      ...current,
      status,
      version: current.version + 1
    };
    this.rooms[idx] = updated;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId,
      actorType: "USER",
      action: "pms.room.status_updated",
      resourceType: "property_room",
      resourceId: roomId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { status: current.status, version: current.version },
      afterState: { status: updated.status, version: updated.version, reason }
    });

    return updated;
  }
}
