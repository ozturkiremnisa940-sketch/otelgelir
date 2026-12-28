import { describe, expect, it } from "vitest";
import {
  applyApprovalRequest,
  createApprovalRequest,
  decideApprovalRequest,
  expireOverdueApproval
} from "@/domain/admin/approval";
import { previewCsvImport } from "@/domain/admin/csv-import";
import {
  clonePropertyTemplate,
  validatePropertyWizardConfig
} from "@/domain/admin/property-wizard";
import { PHASE4_DEMO_DATA } from "@/data/seed";

describe("Faz 4 Domain: Onay Motoru, CSV İçe Aktarım ve Tesis Şablonu", () => {
  const tenantId = "10000000-0000-4000-8000-000000000001";
  const propertyId = "11000000-0000-4000-8000-000000000001";
  const requesterId = "14000000-0000-4000-8000-000000000002";
  const approverId = "14000000-0000-4000-8000-000000000001";

  it("genel onay motoru: talep -> onay -> uygula akışını çalıştırır ve kendi talebini onaylamayı engeller", () => {
    const now = new Date("2026-12-27T10:00:00Z");
    const req = createApprovalRequest({
      id: "req-1",
      tenantId,
      propertyId,
      type: "FOLIO_OVERRIDE",
      title: "Folio Düzeltmesi",
      description: "VIP indirim düzeltmesi",
      resourceType: "folio_charge",
      resourceId: "FC-1",
      requesterUserId: requesterId,
      requesterName: "Mehmet Kaya",
      amountMinor: 45_000,
      ttlMinutes: 60,
      now
    });

    expect(req.status).toBe("PENDING");

    expect(() =>
      decideApprovalRequest(req, {
        approverUserId: requesterId,
        approverName: "Mehmet Kaya",
        decision: "APPROVE",
        reason: "Kendi kendimi onaylıyorum",
        now
      })
    ).toThrow(/SELF_APPROVAL_FORBIDDEN/);

    const approved = decideApprovalRequest(req, {
      approverUserId: approverId,
      approverName: "Ayşe Yılmaz",
      decision: "APPROVE",
      reason: "VIP misafir memnuniyeti için onaylandı.",
      now: new Date("2026-12-27T10:15:00Z")
    });
    expect(approved.status).toBe("APPROVED");

    const applied = applyApprovalRequest(approved, new Date("2026-12-27T10:16:00Z"));
    expect(applied.status).toBe("APPLIED");
    expect(applied.version).toBe(3);

    // İdempotent tekrar uygulama aynı durumu korur
    const appliedAgain = applyApprovalRequest(applied);
    expect(appliedAgain.status).toBe("APPLIED");
    expect(appliedAgain.version).toBe(3);
  });

  it("süre aşımına uğrayan onay talebini EXPIRED yapar ve onaylanmasını engeller", () => {
    const created = createApprovalRequest({
      id: "req-exp",
      tenantId,
      propertyId,
      type: "PAYMENT",
      title: "Tedarikçi Ödemesi",
      description: "Fatura onayı",
      resourceType: "supplier_payment",
      resourceId: "FAT-1",
      requesterUserId: requesterId,
      requesterName: "Mehmet Kaya",
      ttlMinutes: 30,
      now: new Date("2026-12-27T10:00:00Z")
    });

    const lateTime = new Date("2026-12-27T10:45:00Z");
    expect(() =>
      decideApprovalRequest(created, {
        approverUserId: approverId,
        approverName: "Ayşe Yılmaz",
        decision: "APPROVE",
        reason: "Geç onay denemesi",
        now: lateTime
      })
    ).toThrow(/APPROVAL_EXPIRED/);

    const expired = expireOverdueApproval(created, lateTime);
    expect(expired.status).toBe("EXPIRED");
  });

  it("CSV içe aktarma: oda, ürün ve cari için geçerli ve hatalı satırları önizler", () => {
    const roomPreview = previewCsvImport(
      "ROOM",
      "roomNumber,roomTypeCode,floor\n101,STD,1\n101,STD,1\n,DLX,-1"
    );
    expect(roomPreview.totalRows).toBe(3);
    expect(roomPreview.validCount).toBe(1);
    expect(roomPreview.errorCount).toBe(2);

    const productPreview = previewCsvImport("PRODUCT", PHASE4_DEMO_DATA.sampleCsv.PRODUCT);
    expect(productPreview.validCount).toBe(2);
    expect(productPreview.errorCount).toBe(0);

    const accountPreview = previewCsvImport("ACCOUNT", PHASE4_DEMO_DATA.sampleCsv.ACCOUNT);
    expect(accountPreview.validCount).toBe(2);
    expect(accountPreview.errorCount).toBe(0);
  });

  it("tesis sihirbazı doğrulaması ve tesis şablonu kopyalama çalışır", () => {
    const source = PHASE4_DEMO_DATA.propertyConfigs[0]!;
    expect(validatePropertyWizardConfig(source)).toEqual([]);

    const cloned = clonePropertyTemplate(source, {
      propertyId: "11000000-0000-4000-8000-000000000099",
      propertyCode: "izm-ces",
      propertyName: "Anadolu Çeşme",
      includeRooms: false
    });

    expect(cloned.propertyCode).toBe("IZM-CES");
    expect(cloned.roomTypes.length).toBe(source.roomTypes.length);
    expect(cloned.departments.length).toBe(source.departments.length);
    expect(cloned.taxes.length).toBe(source.taxes.length);
    expect(cloned.rooms.length).toBe(0);
  });
});
