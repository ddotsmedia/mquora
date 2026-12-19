'use client';

// Opens the browser print dialog; "Save as PDF" is one of its options. The page's print styles hide menus and buttons.
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
    >
      Print / Save as PDF
    </button>
  );
}
