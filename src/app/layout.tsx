import type { Metadata } from "next";
import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "OryctesWatch – Oued Souf",
  description: "Geospatial distribution and ecological risk assessment of Oryctes agamemnon in date palm groves of Oued Souf, Algeria.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
