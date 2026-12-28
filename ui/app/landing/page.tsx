"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PHASE2_SEED, PHASE15_DEMO_DATA } from "@/data/seed";
import { calculateRoi, NINE_MODULES_SHOWCASE, PACKAGE_TIERS } from "@/domain/pilot/pilot-rules";
import type { DemoLeadRequest, PackageTierCode } from "@/domain/pilot/types";
import { StatusBadge, useToast } from "@/ui/components/kit";
import { AppShell } from "@/ui/components/shell/AppShell";
import { useTheme } from "@/ui/components/ThemeProvider";
import { formatMoney } from "@/ui/i18n/format";
import { getMessages } from "@/ui/i18n/messages";

export default function LandingMarketingPage() {
  const { locale } = useTheme();
  const { notify } = useToast();
  const t = getMessages(locale);

  const [roomCount, setRoomCount] = useState(60);
  const [occupancyPct, setOccupancyPct] = useState(74);
  const [adrTl, setAdrTl] = useState(3200);
  const [fbRevenueTl, setFbRevenueTl] = useState(1_150_000);
  const [energyCostTl, setEnergyCostTl] = useState(190_000);
  const [foodWastePct, setFoodWastePct] = useState(8);
  const [closingHours, setClosingHours] = useState(24);
  const [selectedPackage, setSelectedPackage] = useState<PackageTierCode>("KURUMSAL");

  const [leads, setLeads] = useState<DemoLeadRequest[]>(() => [...PHASE15_DEMO_DATA.demoLeads]);
  const [hotelName, setHotelName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [leadNotes, setLeadNotes] = useState("");

  const roi = useMemo(
    () =>
      calculateRoi({
        roomCount: Math.max(1, roomCount),
        currentOccupancyPct: Math.min(100, Math.max(0, occupancyPct)),
        currentAdrMinor: Math.max(10_000, adrTl * 100),
        monthlyFbRevenueMinor: Math.max(0, fbRevenueTl * 100),
        monthlyEnergyCostMinor: Math.max(0, energyCostTl * 100),
        currentFoodWastePct: Math.max(0, foodWastePct),
        monthlyClosingHours: Math.max(0, closingHours),
        selectedPackage
      }),
    [
      roomCount,
      occupancyPct,
      adrTl,
      fbRevenueTl,
      energyCostTl,
      foodWastePct,
      closingHours,
      selectedPackage
    ]
  );

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelName.trim() || !contactEmail.trim()) return;
    const newLead: DemoLeadRequest = {
      id: `lead-${Date.now()}`,
      tenantId: PHASE2_SEED.tenants[0]!.id,
      propertyId: PHASE2_SEED.properties[0]!.id,
      hotelName: hotelName.trim(),
      contactName: contactName.trim() || "-",
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim() || "-",
      roomCount,
      interestedPackage: selectedPackage,
      notes: leadNotes.trim(),
      status: "NEW",
      createdAtUtc: new Date().toISOString()
    };
    setLeads((prev) => [newLead, ...prev]);
    setHotelName("");
    setContactName("");
    setContactEmail("");
    setContactPhone("");
    setLeadNotes("");
    notify(
      locale === "tr"
        ? "Demo talebiniz alındı, ekibimiz 7 dakikalık canlı sunum için dönüş yapacak."
        : "Demo request received; our team will schedule your 7-minute live walkthrough.",
      "success"
    );
  };

  return (
    <AppShell>
      {/* Değer Vaadi Hero */}
      <section
        style={{
          background: "linear-gradient(135deg, #2563EB, #EC4899, #F97316)",
          color: "#ffffff",
          borderRadius: "16px",
          padding: "2rem",
          marginBottom: "1.5rem"
        }}
      >
        <div style={{ maxWidth: "780px" }}>
          <h1 style={{ margin: 0, fontSize: "1.85rem", lineHeight: 1.2 }}>{t.landing.title}</h1>
          <p style={{ margin: "0.75rem 0 1.25rem", fontSize: "1.05rem", opacity: 0.95 }}>
            {t.landing.subtitle}
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <a href="#demo-request" className="ui-btn ui-btn-primary">
              {t.landing.tabs.demoRequest}
            </a>
            <Link href="/pilot" className="ui-btn ui-btn-secondary">
              {locale === "tr"
                ? "7 Dakikalık Canlı Senaryoyu Başlat →"
                : "Launch 7-Min Live Pitch →"}
            </Link>
          </div>
        </div>
      </section>

      {/* 9 Modül ve Ekran Görüntüsü Önizlemeleri */}
      <section className="ui-card" style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>{t.landing.tabs.overview}</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: "1rem"
          }}
        >
          {NINE_MODULES_SHOWCASE.map((mod) => (
            <div
              key={mod.id}
              className="ui-card"
              style={{
                margin: 0,
                borderTop: `4px solid ${mod.accentHex}`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between"
              }}
            >
              <div>
                <h3 style={{ margin: "0 0 0.35rem" }}>
                  {locale === "tr" ? mod.nameTr : mod.nameEn}
                </h3>
                <p style={{ fontSize: "0.9rem", margin: "0 0 0.6rem" }}>
                  {locale === "tr" ? mod.summaryTr : mod.summaryEn}
                </p>
                <div
                  style={{
                    background: "rgba(37, 99, 235, 0.06)",
                    borderRadius: "8px",
                    padding: "0.6rem",
                    fontSize: "0.8rem",
                    marginBottom: "0.75rem"
                  }}
                >
                  <strong>{locale === "tr" ? mod.heroComponentTr : mod.heroComponentEn}</strong>
                  <div style={{ opacity: 0.8, marginTop: "0.2rem" }}>
                    {locale === "tr" ? mod.screenshotCaptionTr : mod.screenshotCaptionEn}
                  </div>
                </div>
              </div>
              <Link href={mod.route} className="ui-btn ui-btn-ghost">
                {locale === "tr" ? "Canlı Ekranı Gör →" : "View Live Screen →"}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Paketler: Temel, Pro, Kurumsal */}
      <section className="ui-card" style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>{t.landing.tabs.packages}</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: "1rem"
          }}
        >
          {PACKAGE_TIERS.map((pkg) => (
            <div
              key={pkg.code}
              className="ui-card"
              style={{
                margin: 0,
                border: selectedPackage === pkg.code ? "2px solid #2563EB" : undefined
              }}
            >
              <div
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <h3 style={{ margin: 0 }}>{locale === "tr" ? pkg.nameTr : pkg.nameEn}</h3>
                {pkg.code === "KURUMSAL" && <StatusBadge tone="info" label="ROI Max" />}
              </div>
              <p style={{ fontSize: "0.88rem", opacity: 0.85 }}>
                {locale === "tr" ? pkg.taglineTr : pkg.taglineEn}
              </p>
              <div
                className="tabular-nums"
                style={{ fontSize: "1.35rem", fontWeight: 700, marginBottom: "0.5rem" }}
              >
                {formatMoney(
                  { amountMinor: pkg.monthlyPricePerRoomMinor, currency: "TRY" },
                  locale
                )}{" "}
                <span style={{ fontSize: "0.8rem", fontWeight: 400 }}>/ oda / ay</span>
              </div>
              <ul style={{ paddingLeft: "1.1rem", fontSize: "0.88rem" }}>
                {(locale === "tr" ? pkg.highlightsTr : pkg.highlightsEn).map((h) => (
                  <li key={h} style={{ marginBottom: "0.25rem" }}>
                    {h}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`ui-btn ${selectedPackage === pkg.code ? "ui-btn-primary" : "ui-btn-secondary"}`}
                onClick={() => setSelectedPackage(pkg.code)}
              >
                {selectedPackage === pkg.code
                  ? locale === "tr"
                    ? "Seçili Paket"
                    : "Selected"
                  : locale === "tr"
                    ? "ROI'da Seç"
                    : "Select in ROI"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ROI Hesaplayıcı (Varsayımlar Açıkça Yazılı) */}
      <section className="ui-card" style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>{t.landing.tabs.roi}</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem"
          }}
        >
          <label>
            <span>Oda Sayısı</span>
            <input
              className="ui-input"
              type="number"
              min={1}
              value={roomCount}
              onChange={(e) => setRoomCount(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Doluluk (%)</span>
            <input
              className="ui-input"
              type="number"
              min={0}
              max={100}
              value={occupancyPct}
              onChange={(e) => setOccupancyPct(Number(e.target.value))}
            />
          </label>
          <label>
            <span>ADR (TL)</span>
            <input
              className="ui-input"
              type="number"
              min={100}
              value={adrTl}
              onChange={(e) => setAdrTl(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Aylık F&B Cirosu (TL)</span>
            <input
              className="ui-input"
              type="number"
              min={0}
              value={fbRevenueTl}
              onChange={(e) => setFbRevenueTl(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Aylık Enerji Faturası (TL)</span>
            <input
              className="ui-input"
              type="number"
              min={0}
              value={energyCostTl}
              onChange={(e) => setEnergyCostTl(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Mevcut Fire Oranı (%)</span>
            <input
              className="ui-input"
              type="number"
              min={0}
              max={50}
              value={foodWastePct}
              onChange={(e) => setFoodWastePct(Number(e.target.value))}
            />
          </label>
          <label>
            <span>Aylık Kapanış Süresi (Saat)</span>
            <input
              className="ui-input"
              type="number"
              min={0}
              value={closingHours}
              onChange={(e) => setClosingHours(Number(e.target.value))}
            />
          </label>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "0.75rem",
            marginBottom: "1rem"
          }}
        >
          <div className="ui-card" style={{ margin: 0 }}>
            <div style={{ fontSize: "0.8rem" }}>Aylık Yazılım Bedeli</div>
            <strong className="tabular-nums">
              {formatMoney({ amountMinor: roi.monthlySoftwareCostMinor, currency: "TRY" }, locale)}
            </strong>
          </div>
          <div className="ui-card" style={{ margin: 0 }}>
            <div style={{ fontSize: "0.8rem" }}>Toplam Aylık Katkı</div>
            <strong className="tabular-nums">
              {formatMoney({ amountMinor: roi.totalMonthlyBenefitMinor, currency: "TRY" }, locale)}
            </strong>
          </div>
          <div className="ui-card" style={{ margin: 0 }}>
            <div style={{ fontSize: "0.8rem" }}>Net Aylık Kazanç</div>
            <strong className="tabular-nums">
              {formatMoney({ amountMinor: roi.netMonthlyGainMinor, currency: "TRY" }, locale)}
            </strong>
          </div>
          <div className="ui-card" style={{ margin: 0 }}>
            <div style={{ fontSize: "0.8rem" }}>Geri Ödeme / ROI</div>
            <strong className="tabular-nums">
              {roi.paybackDays} gün · %{roi.roiPercent}
            </strong>
          </div>
        </div>

        <h3>
          {locale === "tr" ? "Hesaplama Varsayımları (Şeffaf Model)" : "Explicit ROI Assumptions"}
        </h3>
        <ul>
          {roi.assumptions.map((a) => (
            <li key={a.key}>
              <strong>{locale === "tr" ? a.labelTr : a.labelEn}:</strong> {a.valueText}
            </li>
          ))}
        </ul>
      </section>

      {/* Demo Talebi Formu */}
      <section id="demo-request" className="ui-card">
        <h2 style={{ marginTop: 0 }}>{t.landing.tabs.demoRequest}</h2>
        <form
          onSubmit={handleLeadSubmit}
          style={{ display: "grid", gap: "0.75rem", maxWidth: "620px" }}
        >
          <input
            className="ui-input"
            required
            placeholder={locale === "tr" ? "Otel Adı *" : "Hotel Name *"}
            value={hotelName}
            onChange={(e) => setHotelName(e.target.value)}
          />
          <input
            className="ui-input"
            placeholder={locale === "tr" ? "Yetkili Adı Soyadı" : "Contact Name"}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
          <input
            className="ui-input"
            required
            type="email"
            placeholder={locale === "tr" ? "Kurumsal E-posta *" : "Work Email *"}
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
          />
          <input
            className="ui-input"
            placeholder={locale === "tr" ? "Telefon" : "Phone"}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
          <textarea
            className="ui-input"
            rows={2}
            placeholder={
              locale === "tr" ? "Öncelikli modül veya notlarınız" : "Priority modules or notes"
            }
            value={leadNotes}
            onChange={(e) => setLeadNotes(e.target.value)}
          />
          <div>
            <button type="submit" className="ui-btn ui-btn-primary">
              {t.landing.tabs.demoRequest}
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: "1.25rem" }}>
          {locale === "tr" ? "Son Demo Talepleri" : "Recent Demo Requests"}
        </h3>
        <ul>
          {leads.map((l) => (
            <li key={l.id}>
              <StatusBadge tone="info" label={l.status} /> <strong>{l.hotelName}</strong> (
              {l.roomCount} oda · {l.interestedPackage}) — {l.contactEmail}
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
