import type { ReactNode } from 'react';

const OUTLINE = '#3B1F0B';

/** A mug silhouette: body w×h centered on (cx, cy), handle on the right, rim on top. */
function Mug({
  fill,
  cx = -2,
  cy = 1,
  w = 18,
  h = 20,
  handle = fill,
  rim = '#FFFFFF',
  children,
}: {
  fill: string;
  cx?: number;
  cy?: number;
  w?: number;
  h?: number;
  handle?: string;
  rim?: string;
  children?: ReactNode;
}) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  return (
    <g>
      <path
        d={`M${x + w - 1} ${y + h * 0.25} q${w * 0.45} 0 ${w * 0.4} ${h * 0.3} q-0.2 ${h * 0.3} -${w * 0.4} ${h * 0.25}`}
        fill="none"
        stroke={OUTLINE}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d={`M${x + w - 1} ${y + h * 0.25} q${w * 0.45} 0 ${w * 0.4} ${h * 0.3} q-0.2 ${h * 0.3} -${w * 0.4} ${h * 0.25}`}
        fill="none"
        stroke={handle}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d={`M${x} ${y} h${w} v${h - 3} q0 3 -3 3 h-${w - 6} q-3 0 -3 -3 Z`}
        fill={fill}
        stroke={OUTLINE}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <ellipse cx={cx} cy={y} rx={w / 2} ry="1.8" fill={rim} stroke={OUTLINE} strokeWidth="1" />
      {/* The mug is always empty. */}
      <ellipse cx={cx} cy={y + 0.3} rx={w / 2 - 1.6} ry="0.9" fill="#3B1F0B" opacity="0.15" />
      {children}
      <path
        d={`M${x + 2.5} ${y + 4} v${h - 9}`}
        stroke="#fff"
        strokeWidth="1.6"
        opacity="0.45"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Flaviane's tiny face printed on the merch. */
function Face({ cx = -2, cy = 3, r = 4.6 }: { cx?: number; cy?: number; r?: number }) {
  return (
    <g>
      <path
        d={`M${cx - r * 1.25} ${cy + r * 0.9} Q${cx - r * 1.4} ${cy - r * 1.3} ${cx} ${cy - r * 1.25} Q${cx + r * 1.4} ${cy - r * 1.3} ${cx + r * 1.25} ${cy + r * 0.9} Z`}
        fill="#3A2416"
      />
      <circle cx={cx} cy={cy} r={r * 0.82} fill="#C98B5E" />
      <path
        d={`M${cx - r * 0.35} ${cy + r * 0.3} Q${cx} ${cy + r * 0.65} ${cx + r * 0.35} ${cy + r * 0.3}`}
        stroke="#7F1D1D"
        strokeWidth="0.8"
        fill="none"
      />
      <circle cx={cx - r * 0.3} cy={cy - r * 0.1} r="0.55" fill="#1F130B" />
      <circle cx={cx + r * 0.3} cy={cy - r * 0.1} r="0.55" fill="#1F130B" />
    </g>
  );
}

function Sparkle({ x, y, s = 1, fill = '#FFFFFF' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -3 L0.8 -0.8 L3 0 L0.8 0.8 L0 3 L-0.8 0.8 L-3 0 L-0.8 -0.8 Z"
      fill={fill}
    />
  );
}

/** Each glyph is drawn in a 32×32 box centered on the origin. */
const GLYPHS: Record<string, ReactNode> = {
  classic_mug: (
    <Mug fill="#FACC15">
      <Face />
    </Mug>
  ),
  chrome_mug: (
    <g>
      <defs>
        <linearGradient id="fm-chrome" x1="0" x2="1">
          <stop offset="0" stopColor="#E2E8F0" />
          <stop offset="0.45" stopColor="#64748B" />
          <stop offset="0.55" stopColor="#F8FAFC" />
          <stop offset="1" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <Mug fill="url(#fm-chrome)" handle="#CBD5E1" />
      <Sparkle x={-6} y={-3} s={0.9} />
    </g>
  ),
  clutch_mug: (
    <g>
      <Mug fill="#F472B6" w={14} h={13} cy={5} handle="#FBCFE8" />
      <path d="M-8 -1 Q-2 -12 4 -1" fill="none" stroke="#FACC15" strokeWidth="1.6" />
      <rect x="-4" y="5" width="4" height="3" rx="1" fill="#FACC15" stroke={OUTLINE} strokeWidth="0.6" />
    </g>
  ),
  velvet_mug: (
    <Mug fill="#7C3AED" handle="#A78BFA" rim="#DDD6FE">
      {[-6, -2, 2].map((x) => (
        <path key={x} d={`M${x} -6 v13`} stroke="#5B21B6" strokeWidth="1.2" opacity="0.7" />
      ))}
    </Mug>
  ),
  xl_diva: (
    <g>
      <Mug fill="#DC2626" w={22} h={25} cy={1} handle="#FCA5A5">
        <text x="-2" y="5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FEF3C7">
          XL
        </text>
      </Mug>
    </g>
  ),
  glitter_mug: (
    <Mug fill="#E879F9" handle="#F0ABFC">
      {[
        [-7, -4],
        [0, -1],
        [-4, 4],
        [3, 6],
        [-8, 7],
        [2, -6],
      ].map(([x, y]) => (
        <Sparkle key={`${x}${y}`} x={x} y={y} s={0.7} fill={x % 2 ? '#FDE047' : '#FFFFFF'} />
      ))}
    </Mug>
  ),
  mug_shades: (
    <g>
      <path d="M-13 -3 Q0 -9 13 -3" stroke="#FACC15" strokeWidth="1.4" fill="none" />
      <rect x="-13" y="-4" width="11" height="8" rx="3.5" fill="#111827" stroke={OUTLINE} strokeWidth="1" />
      <rect x="2" y="-4" width="11" height="8" rx="3.5" fill="#111827" stroke={OUTLINE} strokeWidth="1" />
      <path d="M-2 -1 Q0 -3 2 -1" stroke="#111827" strokeWidth="1.6" fill="none" />
      <path d="M-11 -2 l4 0" stroke="#fff" strokeWidth="1" opacity="0.6" />
      <path d="M4 -2 l4 0" stroke="#fff" strokeWidth="1" opacity="0.6" />
      <g transform="translate(0 9) scale(0.38)">
        <Mug fill="#FACC15" cx={0} cy={0} />
      </g>
    </g>
  ),
  disco_mug: (
    <Mug fill="#38BDF8" handle="#BAE6FD">
      {[-8, -4, 0, 4].flatMap((x) =>
        [-6, -2, 2, 6].map((y) => (
          <rect
            key={`${x}${y}`}
            x={x - 1.4}
            y={y - 1.4}
            width="2.8"
            height="2.8"
            fill={(x + y) % 8 === 0 ? '#F0F9FF' : '#0EA5E9'}
            opacity="0.9"
          />
        )),
      )}
    </Mug>
  ),
  eau_de_flav: (
    <g>
      <rect x="-3" y="-14" width="6" height="5" rx="1" fill="#FACC15" stroke={OUTLINE} strokeWidth="1" />
      <path
        d="M-10 -8 h20 l2 6 v12 q0 3 -3 3 h-18 q-3 0 -3 -3 v-12 Z"
        fill="#FDA4AF"
        stroke={OUTLINE}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="-7" y="-1" width="14" height="8" rx="1.5" fill="#FFF1F2" />
      <text y="5" textAnchor="middle" fontSize="5.6" fontWeight="900" fill="#BE185D">
        FLAV
      </text>
      <Sparkle x={9} y={-12} s={0.8} fill="#FDE047" />
    </g>
  ),
  gold_lanyard: (
    <g>
      <path
        d="M-11 -13 Q-11 2 -3 4 M11 -13 Q11 2 3 4"
        fill="none"
        stroke="#CA8A04"
        strokeWidth="2.4"
        strokeDasharray="2 1.2"
      />
      <g transform="translate(-1 8) scale(0.55)">
        <Mug fill="#FACC15" cx={0} cy={0}>
          <Face cx={0} cy={2} />
        </Mug>
      </g>
    </g>
  ),
  wind_fan: (
    <g>
      <rect x="-1.6" y="2" width="3.2" height="12" rx="1.4" fill="#0F766E" stroke={OUTLINE} strokeWidth="1" />
      <circle cy="-4" r="10" fill="#CCFBF1" stroke={OUTLINE} strokeWidth="1.4" />
      {[0, 120, 240].map((angle) => (
        <path
          key={angle}
          transform={`translate(0 -4) rotate(${angle})`}
          d="M0 0 Q6 -3 7 -8 Q1 -7 0 0 Z"
          fill="#14B8A6"
        />
      ))}
      <circle cy="-4" r="2" fill="#FACC15" stroke={OUTLINE} strokeWidth="0.8" />
    </g>
  ),
  ring_light: (
    <g>
      <rect x="-1" y="6" width="2" height="8" fill="#334155" />
      <path d="M-6 14 h12" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      <circle cy="-3" r="11" fill="#FEF9C3" opacity="0.5" />
      <circle cy="-3" r="9.5" fill="none" stroke={OUTLINE} strokeWidth="5" />
      <circle cy="-3" r="9.5" fill="none" stroke="#FFFFFF" strokeWidth="3.4" />
      <rect x="-3" y="-8" width="6" height="10" rx="1.2" fill="#1F2937" />
    </g>
  ),
  silk_robe: (
    <g>
      <path
        d="M-8 -12 L-13 12 L13 12 L8 -12 L3 -12 L0 -4 L-3 -12 Z"
        fill="#BE185D"
        stroke={OUTLINE}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M-9 -12 Q-14 -4 -13 12 M9 -12 Q14 -4 13 12"
        stroke="#FFF7ED"
        strokeWidth="3.4"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M-8 3 h16" stroke="#FACC15" strokeWidth="1.8" />
      <path d="M-3 -12 L0 -4 L3 -12" fill="none" stroke="#F9A8D4" strokeWidth="1" />
    </g>
  ),
  vip_mug: (
    <Mug fill="#9333EA" handle="#D8B4FE">
      <text x="-2" y="4" textAnchor="middle" fontSize="7" fontWeight="900" fill="#FDE047">
        VIP
      </text>
      {[-9, -5, 1, 5].map((x) => (
        <circle key={x} cx={x} cy="-6" r="1.1" fill="#F5F3FF" />
      ))}
    </Mug>
  ),
  mug_handbag: (
    <g>
      <path d="M-7 -4 Q-7 -14 0 -14 Q7 -14 7 -4" fill="none" stroke="#78350F" strokeWidth="2.4" />
      <path
        d="M-13 -4 h26 l-2 16 q-0.4 2 -2.5 2 h-17 q-2.1 0 -2.5 -2 Z"
        fill="#92400E"
        stroke={OUTLINE}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M-13 -4 h26 v4 h-26 Z" fill="#78350F" />
      <circle cy="0" r="1.6" fill="#FACC15" />
      <g transform="translate(-1 7) scale(0.34)">
        <Mug fill="#FACC15" cx={0} cy={0} />
      </g>
    </g>
  ),
  gold_mug: (
    <g>
      <defs>
        <linearGradient id="fm-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#FDE047" />
          <stop offset="0.5" stopColor="#CA8A04" />
          <stop offset="0.6" stopColor="#FEF08A" />
          <stop offset="1" stopColor="#A16207" />
        </linearGradient>
      </defs>
      <Mug fill="url(#fm-gold)" handle="#EAB308" rim="#FEF9C3">
        <path
          d="M-2 -4 l1.5 3 3.2 0.4 -2.4 2.2 0.6 3.2 -2.9 -1.6 -2.9 1.6 0.6 -3.2 -2.4 -2.2 3.2 -0.4 Z"
          fill="#FFFFFF"
          opacity="0.9"
        />
      </Mug>
      <Sparkle x={10} y={-11} s={0.9} fill="#FEF08A" />
    </g>
  ),
};

/** Product glyph for use inside an SVG, centered on (x, y). */
export function ToppingGlyph({
  id,
  x = 0,
  y = 0,
  size = 32,
}: {
  id: string;
  x?: number;
  y?: number;
  size?: number;
}) {
  const scale = size / 32;
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>{GLYPHS[id] ?? <Mug fill="#FACC15" />}</g>;
}

/** Standalone product icon for HTML layouts. */
export function ToppingIcon({ id, size = 28, className }: { id: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="-16 -16 32 32" className={className} aria-hidden="true">
      <ToppingGlyph id={id} />
    </svg>
  );
}
