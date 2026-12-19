import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { TrendingDown, TrendingUp } from 'lucide-react';

const TONES = {
  green: { stroke: '#22c55e', text: 'text-emerald-300', bg: 'from-emerald-500/20' },
  gold: { stroke: '#D4A017', text: 'text-amber-300', bg: 'from-amber-500/20' },
  sky: { stroke: '#38bdf8', text: 'text-sky-300', bg: 'from-sky-500/20' },
  violet: { stroke: '#a78bfa', text: 'text-violet-300', bg: 'from-violet-500/20' },
  rose: { stroke: '#fb7185', text: 'text-rose-300', bg: 'from-rose-500/20' },
} as const;
export type Tone = keyof typeof TONES;

export function Sparkline({ values, tone = 'green', height = 36 }: { values: number[]; tone?: Tone; height?: number }) {
  const w = 120;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => [i * step, height - 2 - (v / max) * (height - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w},${height} L0,${height} Z`;
  const id = `sp-${tone}`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="h-9 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={TONES[tone].stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={TONES[tone].stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={TONES[tone].stroke} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function KpiCard({
  label, total, series, previousTotal, icon: Icon, tone = 'green', hint, href,
}: {
  label: string; total: number; series: number[]; previousTotal: number; icon: LucideIcon; tone?: Tone; hint?: string; href?: string;
}) {
  const pct = previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;
  const up = (pct ?? 0) >= 0;
  const body = (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${TONES[tone].bg} to-transparent opacity-70`} />
      <div className="relative flex items-start justify-between">
        <p className="text-sm text-[var(--text-secondary)]">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-2)] ${TONES[tone].text}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="relative mt-2 flex items-end justify-between gap-3">
        <p className="text-3xl font-semibold tracking-tight text-[var(--text)]">{total.toLocaleString()}</p>
        {pct !== null && (
          <span className={`mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${up ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
            {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {up ? '+' : ''}{pct}%
          </span>
        )}
      </div>
      <div className="relative mt-3"><Sparkline values={series} tone={tone} /></div>
      {hint && <p className="relative mt-1 text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function RangeSwitch({ current, options = [7, 30, 90] }: { current: number; options?: number[] }) {
  return (
    <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-sm" role="group" aria-label="Date range">
      {options.map((d) => (
        <Link
          key={d}
          href={`/admin/dashboard?days=${d}`}
          className={`rounded-lg px-3 py-1.5 ${d === current ? 'bg-[var(--accent)] font-medium text-[#0b1a10]' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'}`}
        >
          {d}d
        </Link>
      ))}
    </div>
  );
}

export function Funnel({ stages }: { stages: { stage: string; value: number }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <ol className="space-y-3">
      {stages.map((s, i) => {
        const prev = i > 0 ? stages[i - 1].value : 0;
        const conv = i > 1 && prev > 0 ? Math.round((s.value / prev) * 100) : null;
        return (
          <li key={s.stage}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-[var(--text-secondary)]">{s.stage}</span>
              <span className="font-medium text-[var(--text)]">
                {s.value.toLocaleString()}
                {conv !== null && <span className="ml-2 text-xs text-[var(--text-muted)]">{conv}% of previous</span>}
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400" style={{ width: `${Math.max(2, (s.value / max) * 100)}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Gauge({ label, value, suffix = '%', tone = 'green', hint, fill }: { label: string; value: number | null; suffix?: string; tone?: Tone; hint?: string; fill?: number }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.min(100, Math.max(0, fill ?? value));
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="h-20 w-20 shrink-0 -rotate-90" role="img" aria-label={`${label}: ${value ?? 'no data'}`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={TONES[tone].stroke} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} />
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" transform="rotate(90 50 50)" fill="var(--text)" fontSize="20" fontWeight="600">
          {value === null ? '–' : `${value}${suffix}`}
        </text>
      </svg>
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--text)]">{label}</p>
        {hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
      </div>
    </div>
  );
}

export function Donut({ parts }: { parts: { label: string; value: number; tone: Tone }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90" role="img" aria-label="Share by part">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="14" />
        {total > 0 && parts.map((p) => {
          const len = (p.value / total) * c;
          const el = <circle key={p.label} cx="50" cy="50" r={r} fill="none" stroke={TONES[p.tone].stroke} strokeWidth="14" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: TONES[p.tone].stroke }} />
            <span className="text-[var(--text-secondary)]">{p.label}</span>
            <span className="font-medium text-[var(--text)]">{p.value.toLocaleString()}</span>
            {total > 0 && <span className="text-xs text-[var(--text-muted)]">{Math.round((p.value / total) * 100)}%</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function Heatmap({ grid }: { grid: number[][] }) {
  const max = Math.max(1, ...grid.flat());
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[520px]">
        <div className="ml-10 grid gap-[3px] text-[10px] text-[var(--text-muted)]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
          {Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center">{h % 3 === 0 ? h : ''}</span>)}
        </div>
        {grid.map((row, d) => (
          <div key={d} className="mt-[3px] flex items-center gap-2">
            <span className="w-8 text-xs text-[var(--text-muted)]">{DAYS[d]}</span>
            <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
              {row.map((v, h) => (
                <div
                  key={h}
                  title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 · ${v} posts and answers`}
                  className="aspect-square rounded-[3px]"
                  style={{ background: v === 0 ? 'var(--surface-2)' : `rgba(34,197,94,${0.18 + (v / max) * 0.82})` }}
                />
              ))}
            </div>
          </div>
        ))}
        <p className="ml-10 mt-2 text-[11px] text-[var(--text-muted)]">Hours in Gulf time (UTC+4). Darker means more posts and answers.</p>
      </div>
    </div>
  );
}

export function StatusChip({ label, ok, detail }: { label: string; ok: boolean; detail?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${ok ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'}`}>
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />
      {label}{detail ? ` · ${detail}` : ''}
    </span>
  );
}
