import type { Metadata, Viewport } from "next";
import { Host_Grotesk } from "next/font/google";
import { AppProvider } from "@/lib/store/provider";
import "./globals.css";

const host = Host_Grotesk({
  variable: "--font-host",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "Networking Asistanı", template: "%s · Networking Asistanı" },
  description: "Şehrindeki doğru etkinliği bul, kiminle tanışacağını önceden bil, tanıştıklarına zamanında geri dön.",
};

export const viewport: Viewport = {
  themeColor: "#0a1a2c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${host.variable} h-full antialiased`}>
      <body className="min-h-full">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
