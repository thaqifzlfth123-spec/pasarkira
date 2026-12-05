import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppSplash } from '@/components/AppSplash';
import { RouteLoader } from '@/components/RouteLoader';
import { AuthProvider } from '@/components/AuthProvider';
import { AppFrame } from '@/components/AppFrame';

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
        <AuthProvider>
          <AppSplash />
          <RouteLoader />
          <AppFrame>{children}</AppFrame>
        </AuthProvider>
      </body>
    </html>
  );
}
