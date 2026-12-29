import type { SpokespersonExpression } from './spokespersonSheet';
import { SPOKESPERSON_COLUMNS, SPOKESPERSON_EXPRESSIONS } from './spokespersonSheet';

const SHEETS = import.meta.glob('../../assets/spokesperson/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** The hand-drawn sheet at `assets/spokesperson/flaviane.png`, when someone has dropped one in. */
export const SPOKESPERSON_SHEET_URL: string | undefined = SHEETS['../../assets/spokesperson/flaviane.png'];

const SKIN = '#C98B5E';
const SKIN_SHADE = '#B07448';
const HAIR = '#2E1C12';
const LINE = '#3B1F0B';

function Brows({ expression }: { expression: SpokespersonExpression }) {
  const lift = expression === 'combo' || expression === 'frenzy' ? -2 : 0;
  if (expression === 'miss')
    return <path d="M-15 -14 L-6 -12 M15 -14 L6 -12" stroke={HAIR} strokeWidth="2.2" strokeLinecap="round" />;
  if (expression === 'one_star')
    return <path d="M-15 -11 L-6 -15 M15 -11 L6 -15" stroke={HAIR} strokeWidth="2.2" strokeLinecap="round" />;
  return (
    <path
      d={`M-15 ${-13 + lift} Q-10 ${-16 + lift} -5 ${-13 + lift} M15 ${-13 + lift} Q10 ${-16 + lift} 5 ${-13 + lift}`}
      stroke={HAIR}
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
    />
  );
}

function Eyes({ expression }: { expression: SpokespersonExpression }) {
  if (expression === 'combo')
    return (
      <g>
        <path
          d="M-14 -6 Q-10 -10 -6 -6 M6 -6 Q10 -10 14 -6"
          stroke={LINE}
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <path d="M-15 -8 l-2 -1.5 M15 -8 l2 -1.5" stroke={LINE} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    );
  if (expression === 'frenzy')
    return (
      <g>
        {[-10, 10].map((x) => (
          <path
            key={x}
            transform={`translate(${x} -7)`}
            d="M0 -4.5 L1.3 -1.3 L4.5 -1 L2 1.1 L2.8 4.4 L0 2.6 L-2.8 4.4 L-2 1.1 L-4.5 -1 L-1.3 -1.3 Z"
            fill="#FACC15"
            stroke={LINE}
            strokeWidth="0.8"
          />
        ))}
      </g>
    );
  const wide = expression === 'miss' || expression === 'one_star';
  return (
    <g>
      {[-10, 10].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="-7" rx="4" ry={wide ? 4.2 : 3.4} fill="#fff" />
          <circle cx={x + (expression === 'one_star' ? 0 : 0.6)} cy="-6.6" r="2.4" fill="#4A2A16" />
          <circle cx={x + 1.3} cy="-7.6" r="0.8" fill="#fff" />
          <path
            d={`M${x - 4.5} -9.5 Q${x} -12 ${x + 4.5} -9.5`}
            stroke={LINE}
            strokeWidth="1.4"
            fill="none"
          />
        </g>
      ))}
    </g>
  );
}

function Mouth({ expression }: { expression: SpokespersonExpression }) {
  switch (expression) {
    case 'combo':
      return (
        <path d="M-8 7 Q0 17 8 7 Z" fill="#7F1D1D" stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" />
      );
    case 'frenzy':
      return (
        <g>
          <path
            d="M-10 6 Q0 20 10 6 Z"
            fill="#7F1D1D"
            stroke={LINE}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M-8 7 h16 l-1 2.4 h-14 Z" fill="#fff" />
        </g>
      );
    case 'miss':
      return <ellipse cy="10" rx="4" ry="5" fill="#7F1D1D" stroke={LINE} strokeWidth="1.2" />;
    case 'one_star':
      return (
        <path
          d="M-7 12 Q-3.5 8 0 11 Q3.5 8 7 12"
          stroke={LINE}
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
        />
      );
    default:
      return (
        <g>
          <path
            d="M-8 6 Q0 14 8 6 Q0 9 -8 6 Z"
            fill="#fff"
            stroke={LINE}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M-8 6 Q0 14 8 6" stroke="#BE123C" strokeWidth="1.6" fill="none" />
        </g>
      );
  }
}

/**
 * Flaviane on the LIVE cam, in a 100×100 box centered on the origin: long dark wavy hair, warm tan skin,
 * yellow tank top, and her empty white mug raised to the camera.
 */
export function FlavianeFigure({ expression }: { expression: SpokespersonExpression }) {
  const bob = expression === 'frenzy' ? -3 : expression === 'combo' ? -1.5 : 0;
  const mugRaised = expression === 'combo' || expression === 'frenzy';
  return (
    <g>
      {/* Back hair */}
      <path
        d="M-30 46 Q-40 18 -32 -8 Q-34 -40 0 -42 Q34 -40 32 -8 Q40 18 30 46 Z"
        fill={HAIR}
        transform={`translate(0 ${bob})`}
      />
      {/* Shoulders and yellow tank top */}
      <path d="M-44 52 Q-42 24 -16 22 L16 22 Q42 24 44 52 Z" fill={SKIN} stroke={LINE} strokeWidth="1.4" />
      <path
        d="M-30 52 Q-30 32 -18 28 L-14 22 Q0 32 14 22 L18 28 Q30 32 30 52 Z"
        fill="#FACC15"
        stroke={LINE}
        strokeWidth="1.4"
      />
      <path d="M-18 28 L-15 18 M18 28 L15 18" stroke="#FACC15" strokeWidth="3" />
      <g transform={`translate(0 ${bob})`}>
        <rect x="-7" y="10" width="14" height="14" fill={SKIN_SHADE} />
        <ellipse cx="0" cy="-4" rx="20" ry="23" fill={SKIN} stroke={LINE} strokeWidth="1.4" />
        {/* Front hair: middle part with waves framing the face */}
        <path d="M0 -27 Q-18 -30 -22 -12 Q-24 6 -28 22 Q-36 4 -30 -16 Q-24 -38 0 -36 Z" fill={HAIR} />
        <path d="M0 -27 Q18 -30 22 -12 Q24 6 28 22 Q36 4 30 -16 Q24 -38 0 -36 Z" fill={HAIR} />
        <path d="M-26 0 q-4 6 0 12 M26 0 q4 6 0 12" stroke="#4A2E1E" strokeWidth="1.4" fill="none" />
        {(expression === 'combo' || expression === 'frenzy') && (
          <g fill="#F472B6" opacity="0.45">
            <ellipse cx="-13" cy="3" rx="4" ry="2.4" />
            <ellipse cx="13" cy="3" rx="4" ry="2.4" />
          </g>
        )}
        <Brows expression={expression} />
        <Eyes expression={expression} />
        <path d="M0 -3 Q-2 3 1 3" stroke={SKIN_SHADE} strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <Mouth expression={expression} />
        {expression === 'one_star' && <path d="M18 -14 q2 4 0 6 q-2 -2 0 -6 Z" fill="#7DD3FC" />}
        {expression === 'miss' && (
          <text x="24" y="-18" fontSize="14" fontWeight="900" fill="#EF4444" stroke={LINE} strokeWidth="0.6">
            !
          </text>
        )}
      </g>
      {/* Arm raising the empty white mug */}
      <g transform={mugRaised ? 'translate(30 6) rotate(-14)' : 'translate(30 18)'}>
        <path d="M-6 34 Q-10 18 -4 8" stroke={SKIN} strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M-6 34 Q-10 18 -4 8" stroke={LINE} strokeWidth="1" fill="none" opacity="0.4" />
        <path
          d="M6 -8 q7 0 7 6 q0 6 -7 6"
          fill="none"
          stroke={LINE}
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M6 -8 q7 0 7 6 q0 6 -7 6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M-9 -14 h16 v18 q0 3 -3 3 h-10 q-3 0 -3 -3 Z"
          fill="#FFFFFF"
          stroke={LINE}
          strokeWidth="1.4"
        />
        <ellipse cx="-1" cy="-14" rx="8" ry="1.8" fill="#F1F5F9" stroke={LINE} strokeWidth="1" />
        <text x="-1" y="-1" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#CA8A04">
          FLAV
        </text>
        <ellipse cx="-5" cy="6" rx="5" ry="4" fill={SKIN} stroke={LINE} strokeWidth="1" />
      </g>
      {expression === 'frenzy' &&
        [
          [-40, -30],
          [40, -36],
          [-44, 10],
        ].map(([x, y]) => (
          <path
            key={`${x}${y}`}
            transform={`translate(${x} ${y})`}
            d="M0 -5 L1.4 -1.4 L5 0 L1.4 1.4 L0 5 L-1.4 1.4 L-5 0 L-1.4 -1.4 Z"
            fill="#FDE047"
          />
        ))}
    </g>
  );
}

/** One frame of the cam: the drop-in sprite sheet when present, otherwise the procedural Flaviane. */
export function SpokespersonFrame({
  expression,
  size,
  sheetUrl = SPOKESPERSON_SHEET_URL,
}: {
  expression: SpokespersonExpression;
  size: number;
  sheetUrl?: string;
}) {
  if (sheetUrl) {
    const index = SPOKESPERSON_EXPRESSIONS.indexOf(expression);
    return (
      <div
        data-spokesperson={expression}
        role="img"
        aria-label="Flaviane"
        style={{
          width: size,
          height: size,
          backgroundImage: `url(${sheetUrl})`,
          backgroundSize: `${SPOKESPERSON_COLUMNS * 100}% 100%`,
          backgroundPosition: `${(index / (SPOKESPERSON_COLUMNS - 1)) * 100}% 0`,
        }}
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      data-spokesperson={expression}
      role="img"
      aria-label="Flaviane"
    >
      <FlavianeFigure expression={expression} />
    </svg>
  );
}
