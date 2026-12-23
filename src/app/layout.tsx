import type { Metadata, Viewport } from 'next';
import { Inter, Poppins, Outfit, Plus_Jakarta_Sans, Playfair_Display, Patrick_Hand, Caveat } from 'next/font/google';
import { Toaster } from "@/components/ui/toaster"
import './globals.css';
import { Providers } from '@/components/providers';
import { BottomNavBar } from '@/components/bottom-nav-bar';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-inter',
});

const poppins = Poppins({
  weight: ['600', '700', '800', '900'],
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  preload: false,
  variable: '--font-poppins',
});

const outfit = Outfit({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-outfit',
});

// Dekoratif / sunum fontları yalnızca kullanıldıkları ekranlarda indirilir.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  preload: false,
  variable: '--font-jakarta',
});

const playfair = Playfair_Display({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  preload: false,
  variable: '--font-playfair',
});

const patrickHand = Patrick_Hand({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  preload: false,
  variable: '--font-patrick-hand',
});

const caveat = Caveat({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  preload: false,
  variable: '--font-caveat',
});

export const metadata: Metadata = {
  title: 'Din Dersi Atölyesi',
  description: 'Din Dersi Atölyesi - Eğlenerek Değerlerimizi Öğrenelim',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1.0,
  maximumScale: 1.0,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#020617',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className={`${inter.variable} ${poppins.variable} ${outfit.variable} ${jakarta.variable} ${playfair.variable} ${patrickHand.variable} ${caveat.variable} font-body`}>
          <Providers>
              {children}
              <Toaster />
              <Suspense fallback={<div className="fixed bottom-0 left-0 right-0 h-[70px] bg-slate-950 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-white"/></div>}>
                <BottomNavBar />
              </Suspense>
          </Providers>
      </body>
    </html>
  );
}
