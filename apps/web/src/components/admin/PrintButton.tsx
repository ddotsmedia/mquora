'use client';

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[#0b1a10] print:hidden">
      Print or save as PDF
    </button>
  );
}
