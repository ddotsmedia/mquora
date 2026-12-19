'use client';

import { useMemo } from 'react';
import qrcode from '@/lib/vendor/qrcode-generator';

// Draws a QR code as an inline SVG. Always black on white so every scanner can read it.
export function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: n + 8 };
  }, [value]);

  return (
    <svg role="img" aria-label="QR code for your authenticator app" viewBox={`0 0 ${count} ${count}`} width={size} height={size} className="rounded-lg bg-white" shapeRendering="crispEdges">
      <path d={path} fill="#000" />
    </svg>
  );
}
