import type { Metadata } from "next";
import {
  ServiceHealthMonitor,
  ServiceHealthProvider,
} from "@/components/ServiceHealthMonitor";
import "./globals.css";

export const metadata: Metadata = {
  title: "Service MEPI",
  description: "Service Desk interno de TI",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="font-body">
        <ServiceHealthProvider>
          {children}
          <ServiceHealthMonitor />
        </ServiceHealthProvider>
      </body>
    </html>
  );
}
