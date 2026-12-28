import type {
  NotificationChannel,
  NotificationItem,
  NotificationPriority
} from "@/domain/admin/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { UUID } from "@/domain/shared/types";

export interface DispatchNotificationInput {
  readonly id: UUID;
  readonly tenantId: UUID;
  readonly propertyId: UUID | null;
  readonly recipientUserId: UUID;
  readonly channel: NotificationChannel;
  readonly priority: NotificationPriority;
  readonly title: string;
  readonly body: string;
  readonly category: string;
  readonly actionUrl?: string | null;
  readonly now?: Date;
}

export class InMemoryNotificationService {
  private readonly itemsByTenant = new Map<UUID, NotificationItem[]>();

  seed(items: readonly NotificationItem[]): void {
    for (const item of items) {
      const list = this.itemsByTenant.get(item.tenantId) ?? [];
      list.push(item);
      this.itemsByTenant.set(item.tenantId, list);
    }
  }

  dispatch(subject: AuthSubject, input: DispatchNotificationInput): NotificationItem {
    assertCan(subject, PERMISSIONS.ADMIN_NOTIFICATION_MANAGE, {
      tenantId: input.tenantId,
      propertyId: input.propertyId ?? subject.propertyId
    });

    const emailStatus = input.channel === "IN_APP" ? "NOT_REQUIRED" : "SENT";
    const item: NotificationItem = {
      id: input.id,
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      recipientUserId: input.recipientUserId,
      channel: input.channel,
      priority: input.priority,
      title: input.title,
      body: input.body,
      category: input.category,
      isRead: false,
      emailStatus,
      actionUrl: input.actionUrl ?? null,
      createdAt: input.now ?? new Date(),
      readAt: null
    };

    const list = this.itemsByTenant.get(input.tenantId) ?? [];
    list.unshift(item);
    this.itemsByTenant.set(input.tenantId, list);
    return item;
  }

  listForUser(
    subject: AuthSubject,
    tenantId: UUID,
    filters?: { unreadOnly?: boolean; priority?: NotificationPriority }
  ): readonly NotificationItem[] {
    assertCan(subject, PERMISSIONS.ADMIN_NOTIFICATION_READ, { tenantId });

    const list = this.itemsByTenant.get(tenantId) ?? [];
    return list.filter((n) => {
      if (n.recipientUserId !== subject.userId && subject.roleCode !== "TENANT_ADMIN") {
        return false;
      }
      if (filters?.unreadOnly && n.isRead) return false;
      if (filters?.priority && n.priority !== filters.priority) return false;
      return true;
    });
  }

  markAsRead(
    subject: AuthSubject,
    tenantId: UUID,
    notificationId: UUID,
    now = new Date()
  ): NotificationItem {
    assertCan(subject, PERMISSIONS.ADMIN_NOTIFICATION_READ, { tenantId });

    const list = this.itemsByTenant.get(tenantId) ?? [];
    const idx = list.findIndex((n) => n.id === notificationId);
    if (idx === -1) {
      throw new Error("Bildirim bulunamadı.");
    }
    const current = list[idx]!;
    if (current.recipientUserId !== subject.userId && subject.roleCode !== "TENANT_ADMIN") {
      throw new Error("Başka bir kullanıcıya ait bildirim işaretlenemez.");
    }
    const updated: NotificationItem = { ...current, isRead: true, readAt: now };
    list[idx] = updated;
    return updated;
  }
}
