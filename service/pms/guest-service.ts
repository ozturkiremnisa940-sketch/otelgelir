import { createGuestProfile, mergeGuestProfiles, type CreateGuestInput } from "@/domain/pms/guest";
import type { GuestProfile, GuestStaySummary } from "@/domain/pms/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export class InMemoryGuestService {
  private readonly guestsByTenant = new Map<UUID, GuestProfile[]>();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  seed(guests: readonly GuestProfile[]): void {
    for (const g of guests) {
      const list = this.guestsByTenant.get(g.tenantId) ?? [];
      list.push(g);
      this.guestsByTenant.set(g.tenantId, list);
    }
  }

  listGuests(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    includeMerged = false
  ): readonly GuestProfile[] {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    const list = this.guestsByTenant.get(tenantId) ?? [];
    return list.filter(
      (g) => g.propertyId === propertyId && (includeMerged || g.mergedIntoGuestId === null)
    );
  }

  getGuest(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    guestId: UUID
  ): GuestProfile | null {
    assertCan(subject, PERMISSIONS.PMS_RESERVATION_READ, { tenantId, propertyId });
    const g = this.findGuestInternal(tenantId, guestId);
    if (!g || g.propertyId !== propertyId) return null;
    return g;
  }

  findGuestInternal(tenantId: UUID, guestId: UUID): GuestProfile | null {
    const list = this.guestsByTenant.get(tenantId) ?? [];
    return list.find((g) => g.id === guestId) ?? null;
  }

  createGuest(
    subject: AuthSubject,
    input: CreateGuestInput,
    meta: { ipAddress: string; userAgent: string }
  ): GuestProfile {
    assertCan(subject, PERMISSIONS.PMS_GUEST_MANAGE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId
    });

    const profile = createGuestProfile(input);
    const list = this.guestsByTenant.get(input.tenantId) ?? [];
    list.push(profile);
    this.guestsByTenant.set(input.tenantId, list);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.guest.created",
      resourceType: "guest",
      resourceId: profile.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: {
        kvkkConsentGiven: profile.kvkkConsentGiven,
        kvkkConsentVersion: profile.kvkkConsentVersion
      },
      createdAt: profile.createdAt
    });

    return profile;
  }

  appendStayHistoryInternal(tenantId: UUID, guestId: UUID, stay: GuestStaySummary): void {
    const list = this.guestsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((g) => g.id === guestId);
    if (idx === -1) return;
    const current = list[idx]!;
    const existingIdx = current.stayHistory.findIndex(
      (s) => s.reservationId === stay.reservationId
    );
    const nextHistory = [...current.stayHistory];
    if (existingIdx >= 0) {
      nextHistory[existingIdx] = stay;
    } else {
      nextHistory.push(stay);
    }
    list[idx] = {
      ...current,
      stayHistory: nextHistory,
      updatedAt: new Date()
    };
  }

  mergeGuests(
    subject: AuthSubject,
    tenantId: UUID,
    propertyId: UUID,
    primaryGuestId: UUID,
    duplicateGuestId: UUID,
    meta: { ipAddress: string; userAgent: string }
  ): { readonly mergedPrimary: GuestProfile; readonly archivedDuplicate: GuestProfile } {
    assertCan(subject, PERMISSIONS.PMS_GUEST_MANAGE, { tenantId, propertyId });

    const list = this.guestsByTenant.get(tenantId) ?? [];
    const primaryIdx = list.findIndex(
      (g) => g.id === primaryGuestId && g.propertyId === propertyId
    );
    const dupIdx = list.findIndex((g) => g.id === duplicateGuestId && g.propertyId === propertyId);

    if (primaryIdx === -1 || dupIdx === -1) {
      throw new Error("Birleştirilecek misafir profilleri bulunamadı.");
    }

    const primary = list[primaryIdx]!;
    const duplicate = list[dupIdx]!;
    const result = mergeGuestProfiles(primary, duplicate);

    list[primaryIdx] = result.mergedPrimary;
    list[dupIdx] = result.archivedDuplicate;

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId,
      actorUserId: subject.userId,
      actorType: "USER",
      action: "pms.guest.merged",
      resourceType: "guest",
      resourceId: primaryGuestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: {
        primaryStayCount: primary.stayHistory.length,
        duplicateId: duplicateGuestId
      },
      afterState: {
        primaryStayCount: result.mergedPrimary.stayHistory.length,
        archivedDuplicateId: duplicateGuestId,
        mergedIntoGuestId: primaryGuestId
      }
    });

    return result;
  }
}
