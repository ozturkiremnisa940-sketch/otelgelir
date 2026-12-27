import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Otel Yönetim Platformu",
  description: "Çok kiracılı otel yönetim, PMS, POS, F&B, finans ve gelir yönetimi platformu"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
