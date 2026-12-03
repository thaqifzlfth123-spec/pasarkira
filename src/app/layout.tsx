import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { TopNav } from '@/components/TopNav';
import { AppSplash } from '@/components/AppSplash';
import { RouteLoader } from '@/components/RouteLoader';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PasarKira',
  description: 'Banding jumlah bakul pasar penuh merentasi 3 pasar berdekatan.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ms" className={jakarta.variable}>
      <body className="font-jakarta bg-paper text-ink min-h-dvh antialiased">
        <AppSplash />
        <RouteLoader />
        {/* Laptop: sticky top navbar (design doc §05) */}
        <TopNav />
        {/* Responsive main container (design doc §06): centered, max-w
            1280px, phone bottom padding clears the fixed bottom nav */}
        <main className="mx-auto w-full max-w-dashboard px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
          {children}
        </main>
      </body>
    </html>
  );
}
