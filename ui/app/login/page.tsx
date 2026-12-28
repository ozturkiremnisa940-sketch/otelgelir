"use client";

import { useState, type FormEvent } from "react";
import { getMessages } from "@/ui/i18n/messages";
import { StateView } from "@/ui/components/StateView";

export default function LoginPage() {
  const t = getMessages("tr").auth;
  const [mode, setMode] = useState<"password" | "pin">("password");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg("");
    setTimeout(() => {
      setStatus("idle");
    }, 300);
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        fontFamily: "system-ui, sans-serif"
      }}
    >
      <section
        aria-labelledby="login-heading"
        style={{
          width: "100%",
          maxWidth: "28rem",
          border: "1px solid #e5e7eb",
          borderRadius: "0.75rem",
          padding: "1.5rem"
        }}
      >
        <h1 id="login-heading" style={{ fontSize: "1.375rem", marginTop: 0 }}>
          {t.loginTitle}
        </h1>

        <div
          role="tablist"
          aria-label="Giriş yöntemi"
          style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "password"}
            onClick={() => setMode("password")}
            style={{
              flex: 1,
              padding: "0.5rem",
              borderRadius: "0.5rem",
              border: "1px solid #d1d5db",
              background: mode === "password" ? "#111827" : "#ffffff",
              color: mode === "password" ? "#ffffff" : "#111827",
              cursor: "pointer"
            }}
          >
            {t.tabPassword}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "pin"}
            onClick={() => setMode("pin")}
            style={{
              flex: 1,
              padding: "0.5rem",
              borderRadius: "0.5rem",
              border: "1px solid #d1d5db",
              background: mode === "pin" ? "#111827" : "#ffffff",
              color: mode === "pin" ? "#ffffff" : "#111827",
              cursor: "pointer"
            }}
          >
            {t.tabPin}
          </button>
        </div>

        {status === "loading" && <StateView status="loading" />}
        {status === "error" && (
          <StateView status="error" errorMessage={errorMsg} onRetry={() => setStatus("idle")} />
        )}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.875rem" }}>
          {mode === "password" ? (
            <>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.email}</span>
                <input type="email" required autoComplete="email" style={{ padding: "0.5rem" }} />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.password}</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  style={{ padding: "0.5rem" }}
                />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.totpCode}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  style={{ padding: "0.5rem" }}
                />
              </label>
              <p style={{ margin: 0, fontSize: "0.875rem", color: "#4b5563" }}>{t.mfaNotice}</p>
              <button type="submit" style={{ padding: "0.625rem", cursor: "pointer" }}>
                {t.submitLogin}
              </button>
            </>
          ) : (
            <>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.deviceCode}</span>
                <input type="text" required style={{ padding: "0.5rem" }} />
              </label>
              <label style={{ display: "grid", gap: "0.25rem" }}>
                <span>{t.pinCode}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4,6}"
                  required
                  style={{ padding: "0.5rem" }}
                />
              </label>
              <button type="submit" style={{ padding: "0.625rem", cursor: "pointer" }}>
                {t.submitPin}
              </button>
            </>
          )}
        </form>
      </section>
    </main>
  );
}
