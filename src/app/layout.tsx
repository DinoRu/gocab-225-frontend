import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui";
import { AuthProvider } from "@/lib/auth";
import { AuthGuard } from "@/components/AuthGuard";
import { AppShell } from "@/components/AppShell";
import { PdfViewerHost } from "@/components/PdfViewer";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Kickas — Gestion des commandes de pièces",
  description: "Suivi des commandes et pièces détachées",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* Thème enregistré appliqué avant l'affichage (pas de flash clair → sombre). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AuthProvider>
          <ToastProvider>
            <AuthGuard>
              <AppShell>{children}</AppShell>
            </AuthGuard>
            <PdfViewerHost />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
