export const dynamic = 'force-dynamic';

import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ClientLayout from "@/components/layouts/ClientLayout";
import { isPwaDisabled } from "@/libs/pwa/config";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "FoodLister - Organiza os teus restaurantes favoritos",
  description: "Aplicação para organizar e descobrir restaurantes",
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'FoodLister', statusBarStyle: 'black' },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: { images: ['/og-image.png'] },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 3,
  viewportFit: 'cover',
  themeColor: '#050505',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt" data-theme="dark" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased mesh-gradient-bg">
        <ClientLayout pwaDisabled={isPwaDisabled()}>{children}</ClientLayout>
      </body>
    </html>
  );
}
