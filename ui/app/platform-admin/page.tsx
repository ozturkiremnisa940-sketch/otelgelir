"use client";

import { useState, type FormEvent } from "react";
import { getMessages } from "@/ui/i18n/messages";
import { StateView } from "@/ui/components/StateView";

export default function PlatformAdminPage() {
  const t = getMessages("tr").platform;
  const [authorized] = useState(true);
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState(30);
  const [submitted, setSubmitted] = useState(false);

  if (!authorized) {
    return (
      <main style={{ padding: "1.5rem" }}>
        <StateView status="unauthorized" />
      </main>
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <main style={{ maxWidth: "36rem", margin: "0 auto", padding: "1.5rem", fontFamily: "system-ui, sans-serif" }}>
      <h1>{t.title}</h1>
      <p>{t.subtitle}</p>
      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.875rem" }}>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          <span>{t.reasonLabel}</span>
          <textarea
            required
            minLength={10}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            style={{ padding: "0.5rem" }}
          />
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          <span>{t.durationLabel}</span>
          <input
            type="number"
            min={1}
            max={120}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            style={{ padding: "0.5rem" }}
          />
        </label>
        <button type="submit" style={{ padding: "0.625rem", cursor: "pointer" }}>
          {t.grantButton}
        </button>
        {submitted && <p role="status">Destek erişim talebi denetim izine kaydedildi.</p>}
      </form>
    </main>
  );
}
