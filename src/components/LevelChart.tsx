import { useState } from 'react'
import type { RatingPoint } from '@/domain/rating'
import { formatShort } from '@/lib/dates'

/** Validated single-series colour (brand-600: passes lightness, chroma and contrast checks). */
const LINE = 'var(--color-brand-600)'
const W = 600
const H = 200
const PAD = { top: 16, right: 44, bottom: 28, left: 34 }

/**
 * One player's effective level after each week with results, against their
 * assessed level (dashed). Hover or focus a point for the exact value; a table
 * view is underneath for screen readers and anyone who prefers numbers.
 */
export function LevelChart({ points, assessed }: { points: RatingPoint[]; assessed: number }) {
  const [active, setActive] = useState<number | null>(null)

  if (!points.length) {
    return <p className="text-sm text-slate-500">Record some results to see their level change.</p>
  }

  const values = [...points.map((p) => p.rating), assessed]
  const lo = Math.floor((Math.min(...values) - 0.25) * 2) / 2
  const hi = Math.ceil((Math.max(...values) + 0.25) * 2) / 2
  const x = (i: number) =>
    points.length === 1
      ? PAD.left + (W - PAD.left - PAD.right) / 2
      : PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1)
  const y = (v: number) => PAD.top + ((hi - v) * (H - PAD.top - PAD.bottom)) / (hi - lo)
  const ticks: number[] = []
  const step = hi - lo > 2 ? 1 : 0.5
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(t)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.rating)}`).join(' ')
  const last = points[points.length - 1]!
  const shown = active !== null ? points[active] : null

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`Level over ${points.length} week${points.length === 1 ? '' : 's'}, now ${last.rating.toFixed(1)}`}
          onMouseLeave={() => setActive(null)}
        >
          {/* Recessive grid and y-axis labels */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="#e2e8f0"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-slate-500 text-[11px]"
              >
                {t.toFixed(1)}
              </text>
            </g>
          ))}
          {/* Assessed level reference */}
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(assessed)}
            y2={y(assessed)}
            stroke="#94a3b8"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
          <text
            x={W - PAD.right + 4}
            y={y(assessed)}
            dy="0.32em"
            className="fill-slate-500 text-[10px]"
          >
            assessed
          </text>
          {/* X labels: first and last week only */}
          <text
            x={x(0)}
            y={H - 8}
            textAnchor={points.length === 1 ? 'middle' : 'start'}
            className="fill-slate-500 text-[11px]"
          >
            {formatShort(points[0]!.date)}
          </text>
          {points.length > 1 && (
            <text
              x={x(points.length - 1)}
              y={H - 8}
              textAnchor="end"
              className="fill-slate-500 text-[11px]"
            >
              {formatShort(last.date)}
            </text>
          )}
          {/* The line */}
          {points.length > 1 && (
            <path
              d={path}
              fill="none"
              stroke={LINE}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {/* Markers with a surface ring, plus larger invisible hit targets */}
          {points.map((p, i) => (
            <g key={p.weekId}>
              <circle
                cx={x(i)}
                cy={y(p.rating)}
                r={active === i ? 6 : 4.5}
                fill={LINE}
                stroke="#fff"
                strokeWidth={2}
              />
              <circle
                cx={x(i)}
                cy={y(p.rating)}
                r={14}
                fill="transparent"
                tabIndex={0}
                aria-label={`${formatShort(p.date)}: level ${p.rating.toFixed(1)}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-pointer focus:outline-none"
              />
            </g>
          ))}
          {/* Direct label on the latest value */}
          <text
            x={x(points.length - 1) + 10}
            y={y(last.rating)}
            dy="0.32em"
            className="fill-slate-800 text-[12px] font-semibold"
          >
            {last.rating.toFixed(1)}
          </text>
        </svg>
        {shown && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-md bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow"
            style={{
              left: `${(x(active!) / W) * 100}%`,
              top: `${(y(shown.rating) / H) * 100}%`,
              marginTop: -10,
            }}
          >
            Week of {formatShort(shown.date)} · level {shown.rating.toFixed(2)}
          </div>
        )}
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-slate-600">Show as table</summary>
        <table className="mt-1 w-full max-w-xs">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-0.5 font-medium">Week of</th>
              <th className="py-0.5 text-right font-medium">Level</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.weekId}>
                <td className="py-0.5">{formatShort(p.date)}</td>
                <td className="py-0.5 text-right tabular-nums">{p.rating.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
