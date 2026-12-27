import { useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { useEffect, useRef } from 'react';
import { BOSSES } from '../engine/bosses';
import { ALL_CHARACTER_IDS } from '../engine/characters';
import { ENEMIES } from '../engine/enemies';
import type { BossId, EnemyKind } from '../engine/types';
import { metralhadoresText } from '../i18n/text';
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
      <MenuButton primary autoFocus back onClick={onClose} icon="close">
        {t.close}
      </MenuButton>
    </Screen>
  );
}
