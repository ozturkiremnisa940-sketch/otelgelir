import type { GuestProfile } from "@/domain/pms/types";
import type { UUID } from "@/domain/shared/types";

export interface CreateGuestInput {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly nationality: string;
  readonly idNumberMasked: string;
  readonly vipLevel?: GuestProfile["vipLevel"];
  readonly kvkkConsentGiven: boolean;
  readonly kvkkConsentVersion?: string | null;
  readonly notes?: string | null;
  readonly now?: Date;
}

export function createGuestProfile(input: CreateGuestInput): GuestProfile {
  const now = input.now ?? new Date();
  if (!input.fullName.trim()) {
    throw new Error("Misafir adı zorunludur.");
  }
  if (!input.kvkkConsentGiven) {
    throw new Error("KVKK açık rıza kaydı olmadan misafir profili oluşturulamaz.");
  }

  return {
    id: input.id,
    tenantId: input.tenantId,
    propertyId: input.propertyId,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    nationality: input.nationality.trim().toUpperCase(),
    idNumberMasked: input.idNumberMasked.trim(),
    vipLevel: input.vipLevel ?? "NONE",
    kvkkConsentGiven: true,
    kvkkConsentAt: now,
    kvkkConsentVersion: input.kvkkConsentVersion ?? "KVKK-v2.1",
    mergedIntoGuestId: null,
    stayHistory: [],
    notes: input.notes ?? null,
    version: 1,
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Mükerrer iki misafir profilini birleştirir:
 * - Hedef (primary) profil konaklama geçmişini alır
 * - Kaynak (duplicate) profil `mergedIntoGuestId` ile işaretlenir
 * - Aynı kiracıya ait olma zorunluluğu kontrol edilir
 */
export function mergeGuestProfiles(
  primary: GuestProfile,
  duplicate: GuestProfile,
  now = new Date()
): { readonly mergedPrimary: GuestProfile; readonly archivedDuplicate: GuestProfile } {
  if (primary.tenantId !== duplicate.tenantId) {
    throw new Error("Farklı kiracılara ait misafir profilleri birleştirilemez.");
  }
  if (primary.id === duplicate.id) {
    throw new Error("Aynı misafir profili kendisiyle birleştirilemez.");
  }
  if (duplicate.mergedIntoGuestId !== null) {
    throw new Error("Kaynak misafir profili zaten başka bir profile birleştirilmiş.");
  }

  const seenReservationIds = new Set(primary.stayHistory.map((s) => s.reservationId));
  const combinedHistory = [
    ...primary.stayHistory,
    ...duplicate.stayHistory.filter((s) => !seenReservationIds.has(s.reservationId))
  ];

  const mergedPrimary: GuestProfile = {
    ...primary,
    email: primary.email || duplicate.email,
    phone: primary.phone || duplicate.phone,
    stayHistory: combinedHistory,
    kvkkConsentGiven: primary.kvkkConsentGiven || duplicate.kvkkConsentGiven,
    kvkkConsentAt: primary.kvkkConsentAt ?? duplicate.kvkkConsentAt,
    kvkkConsentVersion: primary.kvkkConsentVersion ?? duplicate.kvkkConsentVersion,
    version: primary.version + 1,
    updatedAt: now
  };

  const archivedDuplicate: GuestProfile = {
    ...duplicate,
    mergedIntoGuestId: primary.id,
    version: duplicate.version + 1,
    updatedAt: now
  };

  return { mergedPrimary, archivedDuplicate };
}
