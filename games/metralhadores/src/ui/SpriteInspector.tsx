import { useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { useEffect, useRef } from 'react';
import { BOSSES } from '../engine/bosses';
import { ALL_CHARACTER_IDS } from '../engine/characters';
import { ENEMIES } from '../engine/enemies';
import type { BossId, EnemyKind } from '../engine/types';
import { metralhadoresText } from '../i18n/text';
import { EFFECT_SHEET_IDS, EFFECT_SHEETS, type EffectSheet, effectSheetPath } from '../renderer/effects';
import { type SheetKey, sheetPath } from '../renderer/sheets';
import { SpriteBank } from '../renderer/spriteBank';

const bank = new SpriteBank();

function Sheet({ sheetKey, label }: { sheetKey: SheetKey; label: string }) {
  const t = useTranslation(metralhadoresText).inspector;
  const ref = useRef<HTMLCanvasElement>(null);
  const sheet = bank.get(sheetKey);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !ref.current) return;
    ref.current.width = sheet.canvas.width;
    ref.current.height = sheet.canvas.height;
    ctx.drawImage(sheet.canvas, 0, 0);
  }, [sheet]);
  return (
    <figure className="rounded-lg border border-white/10 bg-[repeating-conic-gradient(#ffffff10_0_25%,transparent_0_50%)] bg-[length:16px_16px] p-1">
      <canvas ref={ref} className="h-16 w-auto" role="img" aria-label={label} />
      <figcaption className="text-[0.625rem] text-white/70">
        {label} · {sheetPath(sheetKey)} · {sheet.custom ? t.custom : t.procedural}
      </figcaption>
    </figure>
  );
}

/** An attack-effects sheet (if dropped in) and which of its effects have art. */
function EffectSheetCard({ sheet }: { sheet: EffectSheet }) {
  const t = useTranslation(metralhadoresText).inspector;
  const ref = useRef<HTMLCanvasElement>(null);
  const canvas = bank.prop(effectSheetPath(sheet));
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !ref.current || !canvas) return;
    ref.current.width = canvas.width;
    ref.current.height = canvas.height;
    ctx.drawImage(canvas, 0, 0);
  }, [canvas]);
  const drawn = EFFECT_SHEETS[sheet].filter((id) => bank.effect(id));
  return (
    <figure className="max-w-64 rounded-lg border border-white/10 bg-[repeating-conic-gradient(#ffffff10_0_25%,transparent_0_50%)] bg-[length:16px_16px] p-1">
      {canvas ? <canvas ref={ref} className="h-32 w-auto" role="img" aria-label={sheet} /> : null}
      <figcaption className="text-[0.625rem] text-white/70">
        {effectSheetPath(sheet)} · {canvas ? t.custom : t.codeDrawn}
        {canvas ? ` · ${drawn.length}/${EFFECT_SHEETS[sheet].length}: ${drawn.join(', ')}` : ''}
      </figcaption>
    </figure>
  );
}

/** Debug-only: every sheet the game draws, and whether it comes from a drop-in PNG. */
export function SpriteInspector({ onClose }: { onClose: () => void }) {
  const t = useTranslation(metralhadoresText).inspector;
  return (
    <Screen>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.heading}</h2>
      <div className="flex flex-wrap justify-center gap-2">
        {ALL_CHARACTER_IDS.map((id) => (
          <Sheet key={id} sheetKey={{ kind: 'player', id }} label={id} />
        ))}
        {(Object.keys(ENEMIES) as EnemyKind[]).map((id) => (
          <Sheet key={id} sheetKey={{ kind: 'enemy', id }} label={id} />
        ))}
        {(Object.keys(BOSSES) as BossId[]).map((id) => (
          <Sheet key={id} sheetKey={{ kind: 'boss', id }} label={id} />
        ))}
      </div>
      <h3 className="font-display text-xl font-black text-accent-bright">{t.effects}</h3>
      <div className="flex flex-wrap justify-center gap-2">
        {EFFECT_SHEET_IDS.map((sheet) => (
          <EffectSheetCard key={sheet} sheet={sheet} />
        ))}
      </div>
      <MenuButton primary autoFocus back onClick={onClose} icon="close">
        {t.close}
      </MenuButton>
    </Screen>
  );
}
