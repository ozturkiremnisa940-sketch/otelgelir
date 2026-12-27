import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/ui/styles/tokens.css";
import "@/ui/styles/shell.css";
import { ThemeProvider } from "@/ui/components/ThemeProvider";
import { ToastProvider } from "@/ui/components/kit/Toast";

export const metadata: Metadata = {
  title: "Otel Yönetim Platformu",
  description: "Çok kiracılı otel yönetim, PMS, POS, F&B, finans ve gelir yönetimi platformu"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
