import type {
  PlatformModuleCode,
  SubscriptionPlan,
  TenantSubscription
} from "@/domain/admin/types";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";

export interface PlatformAdminIdentity {
  readonly platformAdminId: UUID;
  readonly isPlatformAdmin: true;
}

export class InMemoryPlatformService {
  private readonly subscriptions = new Map<UUID, TenantSubscription>();

  constructor(private readonly auditStore: InMemoryAuditStore) {}

  seed(items: readonly TenantSubscription[]): void {
    for (const item of items) {
      this.subscriptions.set(item.tenantId, item);
    }
  }

  private assertPlatformAdmin(actor: PlatformAdminIdentity): void {
    if (!actor.isPlatformAdmin || !actor.platformAdminId) {
      throw new Error("Bu işlem yalnızca Platform Yöneticisi tarafından yapılabilir.");
    }
  }

  listTenants(actor: PlatformAdminIdentity): readonly TenantSubscription[] {
    this.assertPlatformAdmin(actor);
    return Array.from(this.subscriptions.values());
  }

  createTenant(
    actor: PlatformAdminIdentity,
    input: {
      readonly tenantId: UUID;
      readonly tenantName: string;
      readonly tenantSlug: string;
      readonly plan: SubscriptionPlan;
      readonly enabledModules: readonly PlatformModuleCode[];
    },
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): TenantSubscription {
    this.assertPlatformAdmin(actor);

    const slug = input.tenantSlug.trim().toLowerCase();
    for (const existing of this.subscriptions.values()) {
      if (existing.tenantSlug === slug) {
        throw new Error(`'${slug}' slug değeri zaten kullanımda.`);
      }
    }

    const sub: TenantSubscription = {
      tenantId: input.tenantId,
      tenantName: input.tenantName.trim(),
      tenantSlug: slug,
      plan: input.plan,
      isActive: true,
      enabledModules: [...input.enabledModules],
      usage: {
        propertiesCount: 0,
        roomsCount: 0,
        activeUsersCount: 1,
        monthlyReservations: 0
      },
      updatedAt: now,
      version: 1
    };

    this.subscriptions.set(sub.tenantId, sub);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId: sub.tenantId,
      propertyId: null,
      actorUserId: actor.platformAdminId,
      actorType: "PLATFORM_ADMIN",
      action: "platform.tenant.created",
      resourceType: "tenant_subscription",
      resourceId: sub.tenantId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      afterState: { plan: sub.plan, enabledModules: sub.enabledModules },
      createdAt: now
    });

    return sub;
  }

  updatePackageAndModules(
    actor: PlatformAdminIdentity,
    tenantId: UUID,
    update: { plan?: SubscriptionPlan; enabledModules?: readonly PlatformModuleCode[] },
    meta: { ipAddress: string; userAgent: string },
    now = new Date()
  ): TenantSubscription {
    this.assertPlatformAdmin(actor);

    const current = this.subscriptions.get(tenantId);
    if (!current) {
      throw new Error("Kiracı aboneliği bulunamadı.");
    }

    const next: TenantSubscription = {
      ...current,
      plan: update.plan ?? current.plan,
      enabledModules: update.enabledModules ? [...update.enabledModules] : current.enabledModules,
      updatedAt: now,
      version: current.version + 1
    };

    this.subscriptions.set(tenantId, next);

    this.auditStore.append(crypto.randomUUID(), {
      tenantId,
      propertyId: null,
      actorUserId: actor.platformAdminId,
      actorType: "PLATFORM_ADMIN",
      action: "platform.tenant.subscription_updated",
      resourceType: "tenant_subscription",
      resourceId: tenantId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      beforeState: { plan: current.plan, enabledModules: current.enabledModules },
      afterState: { plan: next.plan, enabledModules: next.enabledModules },
      createdAt: now
    });

    return next;
  }
}
