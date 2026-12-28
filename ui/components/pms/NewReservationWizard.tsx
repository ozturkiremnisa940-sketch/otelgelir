"use client";

import { useMemo, useState } from "react";
import { calculateNightlyRates } from "@/domain/pms/reservation";
import type {
  GuestProfile,
  MarketSegment,
  PmsPhysicalRoom,
  PmsRoomType,
  RatePlan,
  SalesChannel
} from "@/domain/pms/types";
import { addDaysToBusinessDate, type BusinessDate } from "@/domain/shared/business-date";
import { formatMoneyMinor } from "@/ui/i18n/format";
import type { Locale } from "@/ui/i18n/messages";

interface NewReservationWizardProps {
  readonly open: boolean;
  readonly defaultCheckIn: BusinessDate;
  readonly roomTypes: readonly PmsRoomType[];
  readonly rooms: readonly PmsPhysicalRoom[];
  readonly guests: readonly GuestProfile[];
  readonly ratePlans: readonly RatePlan[];
  readonly locale: Locale;
  readonly labels: {
    readonly title: string;
    readonly step1: string;
    readonly step2: string;
    readonly step3: string;
    readonly next: string;
    readonly back: string;
    readonly submit: string;
  };
  readonly onClose: () => void;
  readonly onSubmit: (payload: {
    readonly checkInDate: BusinessDate;
    readonly checkOutDate: BusinessDate;
    readonly roomTypeCode: string;
    readonly assignedRoomId: string | null;
    readonly channel: SalesChannel;
    readonly segment: MarketSegment;
    readonly adults: number;
    readonly children: number;
    readonly guestId: string | null;
    readonly newGuest?: {
      readonly fullName: string;
      readonly email: string;
      readonly phone: string;
      readonly kvkkConsentGiven: boolean;
    };
    readonly ratePlanCode: string;
    readonly status: "OPTION" | "CONFIRMED";
  }) => void;
}

export function NewReservationWizard({
  open,
  defaultCheckIn,
  roomTypes,
  rooms,
  guests,
  ratePlans,
  locale,
  labels,
  onClose,
  onSubmit
}: NewReservationWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [checkInDate, setCheckInDate] = useState<BusinessDate>(defaultCheckIn);
  const [checkOutDate, setCheckOutDate] = useState<BusinessDate>(
    addDaysToBusinessDate(defaultCheckIn, 2)
  );
  const [roomTypeCode, setRoomTypeCode] = useState<string>(roomTypes[0]?.code ?? "STD");
  const [assignedRoomId, setAssignedRoomId] = useState<string>("");
  const [channel, setChannel] = useState<SalesChannel>("DIRECT");
  const [segment, setSegment] = useState<MarketSegment>("LEISURE");
  const [adults, setAdults] = useState<number>(2);
  const [children, setChildren] = useState<number>(0);

  const [guestMode, setGuestMode] = useState<"EXISTING" | "NEW">("EXISTING");
  const [selectedGuestId, setSelectedGuestId] = useState<string>(guests[0]?.id ?? "");
  const [newGuestName, setNewGuestName] = useState("");
  const [newGuestEmail, setNewGuestEmail] = useState("");
  const [newGuestPhone, setNewGuestPhone] = useState("");
  const [kvkkConsent, setKvkkConsent] = useState(true);

  const [ratePlanCode, setRatePlanCode] = useState<string>(ratePlans[0]?.code ?? "BAR");
  const [resStatus, setResStatus] = useState<"OPTION" | "CONFIRMED">("CONFIRMED");
  const [error, setError] = useState<string | null>(null);

  const matchingRooms = useMemo(
    () =>
      rooms.filter(
        (r) => r.roomTypeCode === roomTypeCode && r.status !== "OOO" && r.status !== "OOS"
      ),
    [rooms, roomTypeCode]
  );

  const selectedRatePlan = useMemo(
    () => ratePlans.find((rp) => rp.code === ratePlanCode) ?? ratePlans[0],
    [ratePlans, ratePlanCode]
  );

  const pricingPreview = useMemo(() => {
    if (!selectedRatePlan) return null;
    try {
      return calculateNightlyRates({
        checkInDate,
        checkOutDate,
        ratePlan: selectedRatePlan
      });
    } catch {
      return null;
    }
  }, [checkInDate, checkOutDate, selectedRatePlan]);

  if (!open) return null;

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (checkOutDate <= checkInDate) {
        setError("Çıkış tarihi giriş tarihinden sonra olmalıdır.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (guestMode === "NEW") {
        if (!newGuestName.trim()) {
          setError("Yeni misafir adı zorunludur.");
          return;
        }
        if (!kvkkConsent) {
          setError("KVKK açık rızası onaylanmadan kayıt yapılamaz.");
          return;
        }
      } else if (!selectedGuestId) {
        setError("Lütfen bir misafir seçin.");
        return;
      }
      setStep(3);
    }
  };

  const handleFinalSubmit = () => {
    if (!pricingPreview) {
      setError("Geçersiz tarih aralığı veya fiyat planı.");
      return;
    }
    onSubmit({
      checkInDate,
      checkOutDate,
      roomTypeCode,
      assignedRoomId: assignedRoomId || null,
      channel,
      segment,
      adults,
      children,
      guestId: guestMode === "EXISTING" ? selectedGuestId : null,
      newGuest:
        guestMode === "NEW"
          ? {
              fullName: newGuestName,
              email: newGuestEmail,
              phone: newGuestPhone,
              kvkkConsentGiven: kvkkConsent
            }
          : undefined,
      ratePlanCode,
      status: resStatus
    });
    setStep(1);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 85,
        backgroundColor: "rgba(11, 16, 38, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem"
      }}
    >
      <div
        className="ui-card"
        style={{
          width: "min(640px, 100%)",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "1.25rem"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem"
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{labels.title}</h2>
          <button
            type="button"
            className="ui-btn ui-btn-ghost"
            onClick={onClose}
            style={{ minHeight: "44px" }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
          <span className={step === 1 ? "ui-badge ui-badge-info" : "ui-badge"}>{labels.step1}</span>
          <span className={step === 2 ? "ui-badge ui-badge-info" : "ui-badge"}>{labels.step2}</span>
          <span className={step === 3 ? "ui-badge ui-badge-info" : "ui-badge"}>{labels.step3}</span>
        </div>

        {error && (
          <div
            role="alert"
            style={{ color: "var(--color-danger)", marginBottom: "0.75rem", fontSize: "0.875rem" }}
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <div
            style={{
              display: "grid",
              gap: "0.75rem",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))"
            }}
          >
            <label>
              <div>Giriş Tarihi</div>
              <input
                type="date"
                className="ui-input"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value as BusinessDate)}
              />
            </label>
            <label>
              <div>Çıkış Tarihi</div>
              <input
                type="date"
                className="ui-input"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value as BusinessDate)}
              />
            </label>
            <label>
              <div>Oda Tipi</div>
              <select
                className="ui-input"
                value={roomTypeCode}
                onChange={(e) => {
                  setRoomTypeCode(e.target.value);
                  setAssignedRoomId("");
                }}
              >
                {roomTypes.map((rt) => (
                  <option key={rt.code} value={rt.code}>
                    {rt.code} — {rt.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <div>Fiziksel Oda (Opsiyonel)</div>
              <select
                className="ui-input"
                value={assignedRoomId}
                onChange={(e) => setAssignedRoomId(e.target.value)}
              >
                <option value="">Atanmadı (Oda Tipi Havuzu)</option>
                {matchingRooms.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    {rm.roomNumber} (Kat {rm.floor} · {rm.status})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <div>Kanal</div>
              <select
                className="ui-input"
                value={channel}
                onChange={(e) => setChannel(e.target.value as SalesChannel)}
              >
                <option value="DIRECT">DIRECT</option>
                <option value="BOOKING_COM">BOOKING_COM</option>
                <option value="EXPEDIA">EXPEDIA</option>
                <option value="CORPORATE">CORPORATE</option>
                <option value="AGENCY">AGENCY</option>
                <option value="PHONE">PHONE</option>
              </select>
            </label>
            <label>
              <div>Segment</div>
              <select
                className="ui-input"
                value={segment}
                onChange={(e) => setSegment(e.target.value as MarketSegment)}
              >
                <option value="LEISURE">LEISURE</option>
                <option value="CORPORATE">CORPORATE</option>
                <option value="GROUP">GROUP</option>
                <option value="VIP">VIP</option>
              </select>
            </label>
            <label>
              <div>Yetişkin</div>
              <input
                type="number"
                min={1}
                max={6}
                className="ui-input"
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
              />
            </label>
            <label>
              <div>Çocuk</div>
              <input
                type="number"
                min={0}
                max={4}
                className="ui-input"
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                className={
                  guestMode === "EXISTING" ? "ui-btn ui-btn-primary" : "ui-btn ui-btn-ghost"
                }
                onClick={() => setGuestMode("EXISTING")}
              >
                Kayıtlı Misafir
              </button>
              <button
                type="button"
                className={guestMode === "NEW" ? "ui-btn ui-btn-primary" : "ui-btn ui-btn-ghost"}
                onClick={() => setGuestMode("NEW")}
              >
                Yeni Misafir Profili
              </button>
            </div>

            {guestMode === "EXISTING" ? (
              <label>
                <div>Misafir Seçimi</div>
                <select
                  className="ui-input"
                  value={selectedGuestId}
                  onChange={(e) => setSelectedGuestId(e.target.value)}
                >
                  {guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.email || g.phone}) · KVKK {g.kvkkConsentGiven ? "✓" : "✗"}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                <label>
                  <div>Ad Soyad</div>
                  <input
                    type="text"
                    className="ui-input"
                    value={newGuestName}
                    onChange={(e) => setNewGuestName(e.target.value)}
                  />
                </label>
                <label>
                  <div>E-posta</div>
                  <input
                    type="email"
                    className="ui-input"
                    value={newGuestEmail}
                    onChange={(e) => setNewGuestEmail(e.target.value)}
                  />
                </label>
                <label>
                  <div>Telefon</div>
                  <input
                    type="tel"
                    className="ui-input"
                    value={newGuestPhone}
                    onChange={(e) => setNewGuestPhone(e.target.value)}
                  />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input
                    type="checkbox"
                    checked={kvkkConsent}
                    onChange={(e) => setKvkkConsent(e.target.checked)}
                  />
                  <span>KVKK açık rıza metni okundu ve onaylandı (KVKK-v2.1)</span>
                </label>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "1fr 1fr" }}>
              <label>
                <div>Fiyat Planı</div>
                <select
                  className="ui-input"
                  value={ratePlanCode}
                  onChange={(e) => setRatePlanCode(e.target.value)}
                >
                  {ratePlans.map((rp) => (
                    <option key={rp.code} value={rp.code}>
                      {rp.code} — {rp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <div>Rezervasyon Durumu</div>
                <select
                  className="ui-input"
                  value={resStatus}
                  onChange={(e) => setResStatus(e.target.value as "OPTION" | "CONFIRMED")}
                >
                  <option value="CONFIRMED">Onaylı (CONFIRMED)</option>
                  <option value="OPTION">Opsiyonlu (OPTION)</option>
                </select>
              </label>
            </div>

            {pricingPreview && (
              <div
                className="ui-card"
                style={{ padding: "0.75rem", backgroundColor: "var(--color-bg)" }}
              >
                <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>
                  Gecelik Fiyat Dökümü ({pricingPreview.nights} Gece)
                </div>
                {pricingPreview.nightlyRates.map((nr) => (
                  <div
                    key={nr.businessDate}
                    className="tabular-nums"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.875rem",
                      padding: "0.15rem 0"
                    }}
                  >
                    <span>{nr.businessDate}</span>
                    <span>
                      {formatMoneyMinor(nr.baseRateMinor, nr.currency, locale)} + KDV{" "}
                      {formatMoneyMinor(nr.taxMinor, nr.currency, locale)} ={" "}
                      <strong>{formatMoneyMinor(nr.totalMinor, nr.currency, locale)}</strong>
                    </span>
                  </div>
                ))}
                <div
                  className="tabular-nums"
                  style={{
                    borderTop: "1px solid var(--color-border)",
                    marginTop: "0.5rem",
                    paddingTop: "0.5rem",
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700
                  }}
                >
                  <span>Toplam Tutar</span>
                  <span>
                    {formatMoneyMinor(
                      pricingPreview.totalAmountMinor,
                      pricingPreview.currency,
                      locale
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1.25rem" }}>
          <button
            type="button"
            className="ui-btn ui-btn-ghost"
            disabled={step === 1}
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            style={{ minHeight: "44px" }}
          >
            {labels.back}
          </button>

          {step < 3 ? (
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={handleNext}
              style={{ minHeight: "44px" }}
            >
              {labels.next}
            </button>
          ) : (
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={handleFinalSubmit}
              style={{ minHeight: "44px" }}
            >
              {labels.submit}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
