import { useId, type CSSProperties, type ReactNode } from 'react';

export const chartPalette = ['#5B8CFF', '#8B5CF6', '#FB923C', '#22D3EE', '#F472B6', '#A3E635'];

export type Slice = { label: string; value: number; color?: string };

/** Donut chart. Slices are drawn proportionally to `total` (defaults to their sum). */
export function Donut({
  slices,
  total,
  label,
  size = 176,
  stroke = 15,
  children,
}: {
  slices: Slice[];
  total?: number;
  label: string;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const r = 50 - stroke / 2;
  const c = 2 * Math.PI * r;
  const sum = total ?? slices.reduce((n, s) => n + Math.max(0, s.value), 0);
  let offset = 0;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 1.6 : 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" role="img" aria-label={label}>
        <circle className="donut-track" cx="50" cy="50" r={r} fill="none" strokeWidth={stroke} />
        {sum > 0 &&
          slices.map((s, i) => {
            const v = Math.max(0, s.value);
            if (!v) return null;
            const len = Math.max(0, (v / sum) * c - gap);
            const el = (
              <circle
                key={s.label + i}
                className="donut-seg"
                cx="50"
                cy="50"
                r={r}
                fill="none"
                strokeWidth={stroke}
                stroke={s.color ?? chartPalette[i % chartPalette.length]}
                strokeLinecap="butt"
                transform="rotate(-90 50 50)"
                style={
                  {
                    strokeDasharray: `${len} ${c - len}`,
                    strokeDashoffset: -offset,
                    '--c': c,
                  } as CSSProperties
                }
              />
            );
            offset += (v / sum) * c;
            return el;
          })}
      </svg>
      {children && <div className="donut-center">{children}</div>}
    </div>
  );
}

/** Circular progress ring (value out of max). */
export function Ring({
  value,
  max,
  label,
  size = 68,
  stroke = 9,
  tone = 'mint',
}: {
  value: number;
  max: number;
  label: string;
  size?: number;
  stroke?: number;
  tone?: 'mint' | 'amber';
}) {
  const gid = 'ring' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = 50 - stroke / 2;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <svg
      className={'ring ring-' + tone}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone === 'amber' ? '#F59E0B' : '#5B8CFF'} />
          <stop offset="1" stopColor={tone === 'amber' ? '#FB923C' : '#A78BFA'} />
        </linearGradient>
      </defs>
      <circle className="ring-track" cx="50" cy="50" r={r} fill="none" strokeWidth={stroke} />
      <circle
        className="ring-value"
        cx="50"
        cy="50"
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        stroke={`url(#${gid})`}
        transform="rotate(-90 50 50)"
        style={
          {
            strokeDasharray: `${c * ratio} ${c}`,
            '--c': c,
          } as CSSProperties
        }
      />
      <text x="50" y="50" textAnchor="middle" dominantBaseline="central" className="ring-text">
        {value}/{max}
      </text>
    </svg>
  );
}

/** Horizontal stacked bar. */
export function SegmentBar({ slices, label }: { slices: Slice[]; label: string }) {
  const sum = slices.reduce((n, s) => n + Math.max(0, s.value), 0);
  return (
    <div className="segbar" role="img" aria-label={label}>
      {sum === 0 ? (
        <span className="segbar-empty" />
      ) : (
        slices.map(
          (s, i) =>
            s.value > 0 && (
              <span
                key={s.label + i}
                className="segbar-seg"
                style={{
                  flexGrow: s.value,
                  background: s.color ?? chartPalette[i % chartPalette.length],
                }}
              />
            ),
        )
      )}
    </div>
  );
}

export function Legend({ slices }: { slices: (Slice & { display?: string })[] }) {
  return (
    <ul className="legend">
      {slices.map((s, i) => (
        <li key={s.label + i}>
          <span
            className="legend-dot"
            style={{ background: s.color ?? chartPalette[i % chartPalette.length] }}
            aria-hidden="true"
          />
          <span className="legend-label">{s.label}</span>
          <b className="legend-value">{s.display ?? s.value}</b>
        </li>
      ))}
    </ul>
  );
}

/** KPI card used by dashboards. */
export function Kpi({
  label,
  value,
  hint,
  tone = 'mint',
  visual,
  children,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'mint' | 'amber' | 'neutral';
  visual?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={'kpi kpi-' + tone}>
      <div className="kpi-head">
        <span className="kpi-label">{label}</span>
        {visual && <span className="kpi-visual">{visual}</span>}
      </div>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
      {children}
    </div>
  );
}
