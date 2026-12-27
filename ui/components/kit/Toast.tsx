"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { StatusBadge, type BadgeTone } from "@/ui/components/kit/StatusBadge";

export interface ToastMessage {
  readonly id: string;
  readonly title: string;
  readonly tone: BadgeTone;
}

interface ToastContextValue {
  readonly notify: (title: string, tone?: BadgeTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<readonly ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, tone: BadgeTone = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: "fixed",
          right: "1rem",
          bottom: "5rem",
          zIndex: 80,
          display: "grid",
          gap: "0.5rem",
          maxWidth: "min(360px, calc(100vw - 2rem))"
        }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="ui-card"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              boxShadow: "var(--shadow-md)",
              padding: "0.75rem 1rem"
            }}
          >
            <StatusBadge tone={toast.tone} label={toast.title} />
            <button
              type="button"
              className="ui-btn ui-btn-ghost"
              style={{ minHeight: "36px", minWidth: "36px", padding: "0.25rem" }}
              onClick={() => dismiss(toast.id)}
              aria-label="Bildirimi kapat"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notify: () => undefined
    };
  }
  return ctx;
}
