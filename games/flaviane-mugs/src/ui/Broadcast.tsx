import { useLanguage, useTranslation } from '@shared/i18n';
import { useRosterMode } from '@shared/rosterMode';
import clsx from 'clsx';
import { useMemo } from 'react';
import { SpokespersonFrame } from '../art/Spokesperson';
import type { SpokespersonExpression } from '../art/spokespersonSheet';
import { HOTLINE, tickerItems } from '../i18n/content';
import { text } from '../i18n/text';

export const PIP_WIDTH = 132;
export const PIP_HEIGHT = 116;
export const TICKER_HEIGHT = 22;

/** The corner “● LIVE” cam: Flaviane reacting to the broadcast, plus the fake hotline. */
export function SpokespersonCam({
  expression,
  faded,
}: {
  expression: SpokespersonExpression;
  /** Something on the map sits under the cam, so it steps back. */
  faded: boolean;
}) {
  const language = useLanguage();
  const t = useTranslation(text).pip;
  return (
    <div
      data-pip-cam=""
      className={clsx(
        'pointer-events-none absolute right-2 top-2 flex flex-col overflow-hidden rounded-lg border-2 border-[#facc15] bg-gradient-to-b from-[#fde68a] to-[#f59e0b] shadow-lg shadow-black/40 transition-opacity duration-300',
        faded ? 'opacity-35' : 'opacity-100',
      )}
      style={{ width: PIP_WIDTH, height: PIP_HEIGHT }}
    >
      <div className="absolute left-1 top-1 z-10 flex items-center gap-1 rounded bg-red-600 px-1.5 py-px text-[10px] font-black tracking-wider text-white">
        <span className="animate-pulse">●</span> {t.live}
      </div>
      <div className="flex flex-1 items-end justify-center overflow-hidden">
        <SpokespersonFrame expression={expression} size={92} />
      </div>
      <div className="bg-[#78350f] py-0.5 text-center font-mono text-[11px] font-black tracking-wide text-[#facc15]">
        {HOTLINE[language]}
      </div>
    </div>
  );
}

/** The scrolling chyron: disclaimers, taglines and the friends' five-star reviews. */
export function Ticker() {
  const language = useLanguage();
  const roster = useRosterMode();
  const t = useTranslation(text).pip;
  const items = useMemo(() => tickerItems(language, roster), [language, roster]);
  const line = items.join('   ◆   ');
  // Roughly 70 px/s, whatever the language or roster.
  const duration = Math.max(40, line.length * 0.09);
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center overflow-hidden bg-[#78350f]/92 text-[12px] font-bold text-amber-50"
      style={{ height: TICKER_HEIGHT }}
    >
      <span className="z-10 flex h-full shrink-0 items-center bg-[#facc15] px-2 font-black tracking-wider text-[#78350f]">
        {t.callNow} {HOTLINE[language]}
      </span>
      <div className="relative h-full flex-1 overflow-hidden">
        <div
          className="fm-ticker-track absolute left-0 top-0 flex h-full items-center whitespace-nowrap"
          style={{ animationDuration: `${duration}s` }}
        >
          <span className="pr-12">{line}</span>
          <span className="pr-12" aria-hidden="true">
            {line}
          </span>
        </div>
      </div>
    </div>
  );
}
