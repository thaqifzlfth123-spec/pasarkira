'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { TopNav } from '@/components/TopNav';

const STANDALONE_PATHS = ['/welcome', '/auth/callback'];

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const standalone = STANDALONE_PATHS.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/'),
  );

  if (standalone) {
    return <main className="min-h-dvh w-full">{children}</main>;
  }

  return (
    <>
      {/* Laptop: sticky top navbar (design doc §05) */}
      <TopNav />
      {/* Responsive main container (design doc §06): centered, max-w
          1280px, phone bottom padding clears the fixed bottom nav */}
      <main className="mx-auto w-full max-w-dashboard px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
        {children}
      </main>
    </>
  );
}
