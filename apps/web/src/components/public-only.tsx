'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

// Hides the public navbar/footer inside the admin console (own layout) and inside embeds on other sites.
export function PublicOnly({ children }: { children: ReactNode }) {
  const path = usePathname();
  return path?.startsWith('/admin') || path?.startsWith('/embed') ? null : <>{children}</>;
}
