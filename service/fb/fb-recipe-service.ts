import { randomUUID } from "node:crypto";
import {
  computeWeightedAverageConsumeCostMinor,
  divideRoundHalfUp,
  expandRecipeRequirements
} from "@/domain/fb/fb-rules";
import type {
  CostedRecipeResult,
  Recipe,
  RecipeIngredient,
  RecipeVersion,
  StockItem,
  StockMovement
} from "@/domain/fb/types";
import { assertCan, type AuthSubject } from "@/domain/rbac/can";
import { PERMISSIONS } from "@/domain/rbac/permissions";
import type { BusinessDate } from "@/domain/shared/business-date";
import type { CurrencyCode } from "@/domain/shared/money";
import type { UUID } from "@/domain/shared/types";
import type { InMemoryAuditStore } from "@/service/audit/audit-log";
import type { InMemoryFbStockService } from "@/service/fb/fb-stock-service";
import { executeIdempotent, type IdempotencyStore } from "@/service/shared/idempotency";

export interface SaleDeductionSnapshot {
  readonly orderId: UUID;
  readonly posMenuItemId: UUID;
  readonly recipeId: UUID;
  readonly recipeVersion: number;
  readonly portions: number;
  readonly warehouseId: UUID;
  readonly businessDate: BusinessDate;
  readonly totalCostMinor: number;
  readonly currency: CurrencyCode;
  readonly movements: readonly StockMovement[];
  readonly reversed: boolean;
}

export class InMemoryFbRecipeService {
  private readonly recipes = new Map<string, Recipe>();
  private readonly saleSnapshots = new Map<string, SaleDeductionSnapshot>();

  constructor(
    private readonly stockService: InMemoryFbStockService,
    private readonly auditStore: InMemoryAuditStore,
    private readonly idempotencyStore: IdempotencyStore
  ) {}

  private assertScope(subject: AuthSubject, tenantId: UUID, propertyId: UUID): void {
    if (subject.tenantId !== tenantId || subject.activePropertyId !== propertyId) {
      throw new Error("Kiracı veya tesis kapsamı uyuşmazlığı");
    }
  }

  createRecipe(
    subject: AuthSubject,
    input: {
      readonly id?: UUID;
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly code: string;
      readonly name: string;
      readonly posMenuItemId: UUID | null;
      readonly isSubRecipe?: boolean;
      readonly yieldPortions: number;
      readonly ingredients: readonly Omit<RecipeIngredient, "id">[];
      readonly currency?: CurrencyCode;
    }
  ): Recipe {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_RECIPE_MANAGE, { propertyId: input.propertyId });

    const now = new Date().toISOString();
    const version1: RecipeVersion = {
      versionNumber: 1,
      yieldPortions: input.yieldPortions,
      ingredients: input.ingredients.map((ing) => ({
        id: randomUUID(),
        ...ing
      })),
      effectiveFrom: now,
      createdByUserId: subject.userId,
      createdAt: now
    };

    const recipe: Recipe = {
      id: input.id ?? randomUUID(),
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      code: input.code,
      name: input.name,
      posMenuItemId: input.posMenuItemId,
      isSubRecipe: input.isSubRecipe ?? false,
      activeVersion: 1,
      versions: [version1],
      currency: input.currency ?? "TRY",
      isActive: true,
      createdAt: now,
      updatedAt: now,
      version: 1
    };

    this.recipes.set(recipe.id, recipe);
    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "fb.recipe.created",
      entityType: "fb_recipe",
      entityId: recipe.id,
      afterState: { code: recipe.code, activeVersion: 1 }
    });
    return recipe;
  }

  /**
   * Yeni reçete versiyonu yayınlar; önceki versiyonlar geçmiş satışların maliyetlendirilmesi için korunur.
   */
  publishNewVersion(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly recipeId: UUID;
      readonly yieldPortions: number;
      readonly ingredients: readonly Omit<RecipeIngredient, "id">[];
    }
  ): Recipe {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_RECIPE_MANAGE, { propertyId: input.propertyId });

    const existing = this.recipes.get(input.recipeId);
    if (
      !existing ||
      existing.tenantId !== input.tenantId ||
      existing.propertyId !== input.propertyId
    ) {
      throw new Error(`Reçete bulunamadı: ${input.recipeId}`);
    }

    const now = new Date().toISOString();
    const nextVersionNumber = existing.activeVersion + 1;
    const nextVersion: RecipeVersion = {
      versionNumber: nextVersionNumber,
      yieldPortions: input.yieldPortions,
      ingredients: input.ingredients.map((ing) => ({
        id: randomUUID(),
        ...ing
      })),
      effectiveFrom: now,
      createdByUserId: subject.userId,
      createdAt: now
    };

    const updated: Recipe = {
      ...existing,
      activeVersion: nextVersionNumber,
      versions: [...existing.versions, nextVersion],
      updatedAt: now,
      version: existing.version + 1
    };

    this.recipes.set(updated.id, updated);
    this.auditStore.append({
      tenantId: input.tenantId,
      propertyId: input.propertyId,
      actorUserId: subject.userId,
      action: "fb.recipe.version_published",
      entityType: "fb_recipe",
      entityId: updated.id,
      afterState: { activeVersion: nextVersionNumber }
    });
    return updated;
  }

  listRecipes(subject: AuthSubject, tenantId: UUID, propertyId: UUID): readonly Recipe[] {
    this.assertScope(subject, tenantId, propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId });
    return Array.from(this.recipes.values()).filter(
      (r) => r.tenantId === tenantId && r.propertyId === propertyId
    );
  }

  findByPosMenuItem(tenantId: UUID, propertyId: UUID, posMenuItemId: UUID): Recipe | null {
    return (
      Array.from(this.recipes.values()).find(
        (r) =>
          r.tenantId === tenantId &&
          r.propertyId === propertyId &&
          r.posMenuItemId === posMenuItemId &&
          r.isActive
      ) ?? null
    );
  }

  private buildMaps(subject: AuthSubject, tenantId: UUID, propertyId: UUID, warehouseId: UUID) {
    const recipesById = new Map<UUID, Recipe>();
    for (const r of this.recipes.values()) {
      if (r.tenantId === tenantId && r.propertyId === propertyId) {
        recipesById.set(r.id, r);
      }
    }
    const stockItemsById = new Map<UUID, StockItem>();
    const availableStockByItemId = new Map<UUID, number>();
    for (const item of this.stockService.listStockItems(subject, tenantId, propertyId)) {
      stockItemsById.set(item.id, item);
      const bal = this.stockService.getBalance(tenantId, propertyId, warehouseId, item.id);
      availableStockByItemId.set(item.id, bal.quantityBase);
    }
    return { recipesById, stockItemsById, availableStockByItemId };
  }

  /**
   * Belirli bir reçete versiyonunun güncel ağırlıklı ortalama maliyetini hesaplar.
   */
  costRecipeVersion(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly warehouseId: UUID;
      readonly recipeId: UUID;
      readonly versionNumber?: number;
      readonly portions?: number;
    }
  ): CostedRecipeResult {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_READ, { propertyId: input.propertyId });

    const recipe = this.recipes.get(input.recipeId);
    if (!recipe || recipe.tenantId !== input.tenantId || recipe.propertyId !== input.propertyId) {
      throw new Error(`Reçete bulunamadı: ${input.recipeId}`);
    }

    const portions = input.portions ?? 1;
    const { recipesById, stockItemsById, availableStockByItemId } = this.buildMaps(
      subject,
      input.tenantId,
      input.propertyId,
      input.warehouseId
    );

    const reqs = expandRecipeRequirements({
      recipe,
      versionNumber: input.versionNumber,
      portions,
      recipesById,
      stockItemsById,
      availableStockByItemId
    });

    let totalCostMinor = 0;
    for (const req of reqs) {
      const bal = this.stockService.getBalance(
        input.tenantId,
        input.propertyId,
        input.warehouseId,
        req.stockItemId
      );
      totalCostMinor += computeWeightedAverageConsumeCostMinor({
        currentTotalValueMinor: bal.totalValueMinor,
        currentBaseQty: bal.quantityBase,
        consumeBaseQty: req.grossBaseQty
      });
    }

    return {
      totalCostMinor,
      costPerPortionMinor: divideRoundHalfUp(totalCostMinor, portions),
      currency: recipe.currency
    };
  }

  /**
   * POS satışında reçeteye göre otomatik stok düşümü (satış anındaki reçete versiyonuyla).
   */
  async deductForPosSale(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly warehouseId: UUID;
      readonly orderId: UUID;
      readonly posMenuItemId: UUID;
      readonly portions: number;
      readonly businessDate: BusinessDate;
      readonly idempotencyKey: string;
    }
  ): Promise<SaleDeductionSnapshot | null> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    const recipe = this.findByPosMenuItem(input.tenantId, input.propertyId, input.posMenuItemId);
    if (!recipe) {
      return null;
    }

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        actorId: subject.userId,
        operation: "fb.recipe.sale_deduction",
        key: input.idempotencyKey
      },
      async () => {
        const { recipesById, stockItemsById, availableStockByItemId } = this.buildMaps(
          subject,
          input.tenantId,
          input.propertyId,
          input.warehouseId
        );

        const reqs = expandRecipeRequirements({
          recipe,
          versionNumber: recipe.activeVersion,
          portions: input.portions,
          recipesById,
          stockItemsById,
          availableStockByItemId
        });

        const allMovements: StockMovement[] = [];
        let totalCostMinor = 0;

        for (const req of reqs) {
          if (req.grossBaseQty <= 0) continue;
          const res = this.stockService.consumeStockInternal({
            actorUserId: subject.userId,
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            warehouseId: input.warehouseId,
            stockItemId: req.stockItemId,
            quantityBase: req.grossBaseQty,
            movementType: "SALE_DEDUCTION",
            referenceType: "pos_order",
            referenceId: input.orderId,
            businessDate: input.businessDate,
            reason: `POS Satış (${recipe.code} v${recipe.activeVersion})`
          });
          allMovements.push(...res.movements);
          totalCostMinor += res.totalCostMinor;
        }

        const snapshot: SaleDeductionSnapshot = {
          orderId: input.orderId,
          posMenuItemId: input.posMenuItemId,
          recipeId: recipe.id,
          recipeVersion: recipe.activeVersion,
          portions: input.portions,
          warehouseId: input.warehouseId,
          businessDate: input.businessDate,
          totalCostMinor,
          currency: recipe.currency,
          movements: allMovements,
          reversed: false
        };

        this.saleSnapshots.set(`${input.orderId}:${input.posMenuItemId}`, snapshot);
        return snapshot;
      }
    );
  }

  /**
   * POS satış iptalinde ters stok hareketi (SALE_REVERSAL) oluşturur.
   */
  async reverseForPosSale(
    subject: AuthSubject,
    input: {
      readonly tenantId: UUID;
      readonly propertyId: UUID;
      readonly orderId: UUID;
      readonly posMenuItemId: UUID;
      readonly businessDate: BusinessDate;
      readonly idempotencyKey: string;
    }
  ): Promise<readonly StockMovement[]> {
    this.assertScope(subject, input.tenantId, input.propertyId);
    assertCan(subject, PERMISSIONS.FB_STOCK_WRITE, { propertyId: input.propertyId });

    return executeIdempotent(
      this.idempotencyStore,
      {
        tenantId: input.tenantId,
        actorId: subject.userId,
        operation: "fb.recipe.sale_reversal",
        key: input.idempotencyKey
      },
      async () => {
        const key = `${input.orderId}:${input.posMenuItemId}`;
        const snapshot = this.saleSnapshots.get(key);
        if (!snapshot) {
          throw new Error(`İptal edilecek satış düşümü bulunamadı: ${input.orderId}`);
        }
        if (snapshot.reversed) {
          throw new Error(`Satış düşümü zaten ters kayıtla iptal edilmiş: ${input.orderId}`);
        }

        const reversalMovements: StockMovement[] = [];
        for (const mv of snapshot.movements) {
          const qtyToRestore = Math.abs(mv.deltaBaseQty);
          const rev = this.stockService.receiveStockInternal({
            actorUserId: subject.userId,
            tenantId: input.tenantId,
            propertyId: input.propertyId,
            warehouseId: mv.warehouseId,
            stockItemId: mv.stockItemId,
            quantityBase: qtyToRestore,
            totalCostMinor: mv.totalCostMinor,
            lotCode: `REV-${input.orderId.slice(0, 8)}`,
            expiryDate: "2099-12-31",
            movementType: "SALE_REVERSAL",
            referenceType: "pos_order_reversal",
            referenceId: input.orderId,
            reversedMovementId: mv.id,
            businessDate: input.businessDate,
            reason: `POS İptal Ters Hareket (${snapshot.recipeVersion})`
          });
          reversalMovements.push(rev);
        }

        this.saleSnapshots.set(key, { ...snapshot, reversed: true });

        this.auditStore.append({
          tenantId: input.tenantId,
          propertyId: input.propertyId,
          actorUserId: subject.userId,
          action: "fb.recipe.sale_reversed",
          entityType: "pos_order",
          entityId: input.orderId,
          afterState: {
            recipeId: snapshot.recipeId,
            recipeVersion: snapshot.recipeVersion,
            restoredCostMinor: snapshot.totalCostMinor
          }
        });

        return reversalMovements;
      }
    );
  }

  getSaleSnapshot(orderId: UUID, posMenuItemId: UUID): SaleDeductionSnapshot | null {
    return this.saleSnapshots.get(`${orderId}:${posMenuItemId}`) ?? null;
  }
}
