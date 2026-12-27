import { randomUUID } from "node:crypto";
import type { PaymentProviderToken } from "@/domain/pos/types";
import type { CurrencyCode } from "@/domain/shared/money";

export interface PaymentCaptureRequest {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
  readonly providerTokenInput: string;
  readonly idempotencyKey: string;
}

export interface PaymentRefundRequest {
  readonly originalToken: PaymentProviderToken;
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
  readonly reason: string;
}

export interface PaymentProviderAdapter {
  readonly providerName: string;
  capture(req: PaymentCaptureRequest): PaymentProviderToken;
  refund(req: PaymentRefundRequest): PaymentProviderToken;
}

/**
 * Kural 9: Kart numarası saklanmaz; ham kart numarası (13-19 hane) gelirse reddedilir.
 */
function assertNoRawCardNumber(input: string): void {
  const digitsOnly = input.replace(/[\s-]/g, "");
  if (/^\d{13,19}$/.test(digitsOnly)) {
    throw new Error(
      "Güvenlik ihlali: Ham kart numarası (PAN) kabul edilmez ve saklanmaz; yalnızca sağlayıcı token'ı kullanın"
    );
  }
}

export class SimulatedPaymentAdapter implements PaymentProviderAdapter {
  readonly providerName = "SIMULATED_VPOS";

  capture(req: PaymentCaptureRequest): PaymentProviderToken {
    if (!Number.isSafeInteger(req.amountMinor) || req.amountMinor <= 0) {
      throw new Error("Ödeme tutarı pozitif tam sayı olmalıdır");
    }
    if (!req.providerTokenInput || req.providerTokenInput.trim().length < 4) {
      throw new Error("Ödeme sağlayıcı token'ı gereklidir");
    }
    assertNoRawCardNumber(req.providerTokenInput);

    return {
      providerName: this.providerName,
      tokenId: req.providerTokenInput.startsWith("tok_")
        ? req.providerTokenInput
        : `tok_${randomUUID().slice(0, 12)}`,
      authCode: `AUTH_${req.idempotencyKey.slice(0, 6).toUpperCase()}`,
      status: "CAPTURED"
    };
  }

  refund(req: PaymentRefundRequest): PaymentProviderToken {
    if (!Number.isSafeInteger(req.amountMinor) || req.amountMinor <= 0) {
      throw new Error("İade tutarı pozitif tam sayı olmalıdır");
    }
    if (!req.reason || req.reason.trim().length < 3) {
      throw new Error("Ödeme iadesi için gerekçe zorunludur");
    }
    return {
      providerName: req.originalToken.providerName,
      tokenId: req.originalToken.tokenId,
      authCode: `REF_${randomUUID().slice(0, 6).toUpperCase()}`,
      status: "REFUNDED"
    };
  }
}
