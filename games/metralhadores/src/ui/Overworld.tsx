import { useControls } from '@shared/controls';
import { connectedGamepad, PAD_START, padDirections, padPressed } from '@shared/gamepad';
import { useLanguage, useTranslation } from '@shared/i18n';
import { type Binding, ControlBadge } from '@shared/ui/controls';
import { MenuButton } from '@shared/ui/kit';
import { Home, Swords, Trophy } from 'lucide-react';
import { type MouseEvent, useEffect, useRef } from 'react';
import { CHARACTERS } from '../engine/characters';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { hopStage, MAP_NODES } from '../engine/overworld';
import { isStageUnlocked, stageRescue } from '../engine/progress';
import { FINAL_STAGE, STAGES } from '../engine/stages';
import type { CharacterId, SaveData } from '../engine/types';
import { foeName, stageName } from '../i18n/content';
import { metralhadoresText } from '../i18n/text';
import { drawOverworld } from '../renderer/overworld';
import { SpriteBank } from '../renderer/spriteBank';
import { fitStage } from './GameCanvas';

const RES = 2;
const HOP_TIME = 0.32;
const PAD_A = 0;
const PAD_B = 1;
const bank = new SpriteBank();

const ENTER_BINDING: Binding = { keyboard: ['Enter'], xbox: ['A'], touch: [] };
const TITLE_BINDING: Binding = { keyboard: ['Esc'], xbox: ['B'], touch: [] };

function PadHint({ binding }: { binding: Binding }) {
  const scheme = useControls();
  const first = binding[scheme][0];
  return first ? <ControlBadge scheme={scheme}>{first}</ControlBadge> : null;
}

const format = (n: number) => n.toLocaleString('en-US');

/**
 * The campaign map: hop between open stages (←/→, D-pad, or tap a node), enter with Enter / Space / A,
 * back to the title with Esc / B. Entering asks who plays.
 */
export function Overworld({
  save,
  node,
  heroId,
  active,
  onNode,
  onEnter,
  onTitle,
}: {
  save: SaveData;
  node: number;
  heroId: CharacterId;
  /** False while an overlay (settings, story) owns the input. */
  active: boolean;
  onNode: (node: number) => void;
  onEnter: (node: number) => void;
  onTitle: () => void;
}) {
  const t = useTranslation(metralhadoresText).map;
  const language = useLanguage();
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ save, node, heroId, active, onNode, onEnter, onTitle });
  live.current = { save, node, heroId, active, onNode, onEnter, onTitle };

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !frame || !stage || !ctx) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const resize = () => {
      const box = frame.getBoundingClientRect();
      const { width, height } = fitStage(Math.max(160, box.width), Math.max(120, box.height));
      stage.style.width = `${width}px`;
      stage.style.height = `${height}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    const start = MAP_NODES[live.current.node] ?? MAP_NODES[0];
    const hero = {
      x: start.x,
      y: start.y,
      fromX: start.x,
      fromY: start.y,
      hop: 0,
      facing: 1 as 1 | -1,
      at: live.current.node,
    };
    const padHeld = new Set<string>(['a', 'start', 'b']);
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const hop = (dir: -1 | 1) => {
      const { save: s, node: from } = live.current;
      const to = hopStage(s, from, dir);
      if (to !== from) live.current.onNode(to);
    };
    const enter = () => {
      const { save: s, node: n } = live.current;
      if (isStageUnlocked(s, n) && hero.hop === 0) live.current.onEnter(n);
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      time += dt;
      const target = live.current.node;
      if (target !== hero.at) {
        hero.fromX = hero.x;
        hero.fromY = hero.y;
        hero.at = target;
        hero.hop = 0.0001;
        const to = MAP_NODES[target];
        if (to.x !== hero.x) hero.facing = to.x > hero.x ? 1 : -1;
      }
      const to = MAP_NODES[hero.at];
      if (hero.hop > 0) {
        hero.hop += dt / HOP_TIME;
        if (hero.hop >= 1 || motion.matches) hero.hop = 0;
        const k = hero.hop === 0 ? 1 : hero.hop;
        hero.x = hero.fromX + (to.x - hero.fromX) * k;
        hero.y = hero.fromY + (to.y - hero.fromY) * k;
      } else {
        hero.x = to.x;
        hero.y = to.y;
      }
      if (live.current.active) {
        const pad = connectedGamepad();
        const dirs = padDirections(pad);
        const press = (name: string, down: boolean, fn: () => void) => {
          if (!down) padHeld.delete(name);
          else if (!padHeld.has(name)) {
            padHeld.add(name);
            fn();
          }
        };
        press('left', dirs.left || dirs.down, () => hop(-1));
        press('right', dirs.right || dirs.up, () => hop(1));
        press('a', padPressed(pad, PAD_A), enter);
        press('start', padPressed(pad, PAD_START), enter);
        press('b', padPressed(pad, PAD_B), () => live.current.onTitle());
      } else {
        for (const k of ['a', 'start', 'b']) padHeld.add(k);
      }
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      drawOverworld(
        ctx,
        {
          save: live.current.save,
          node: hero.at,
          heroX: hero.x,
          heroY: hero.y,
          heroId: live.current.heroId,
          facing: hero.facing,
          hop: hero.hop,
          t: time,
          reducedMotion: motion.matches,
        },
        bank,
      );
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (event: KeyboardEvent) => {
      if (!live.current.active || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('dialog, input, select, textarea')) return;
      const onButton = !!target?.closest('button, a');
      switch (event.code) {
        case 'ArrowLeft':
        case 'KeyA':
        case 'ArrowDown':
        case 'KeyS':
          hop(-1);
          break;
        case 'ArrowRight':
        case 'KeyD':
        case 'ArrowUp':
        case 'KeyW':
          hop(1);
          break;
        case 'Space':
        case 'Enter':
          if (onButton) return;
          if (!event.repeat) enter();
          break;
        case 'Escape':
          live.current.onTitle();
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const onCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT;
    const hit = MAP_NODES.findIndex((p) => Math.hypot(p.x - x, p.y - 4 - y) < 18);
    if (hit < 0 || !isStageUnlocked(save, hit)) return;
    if (hit === node) onEnter(hit);
    else onNode(hit);
  };

  const spec = STAGES[node];
  const open = isStageUnlocked(save, node);
  const caged = stageRescue(save, node);
  const best = save.bestScores[node];

  return (
    <main className="flex h-dvh flex-col items-center gap-2 overflow-hidden p-2 sm:p-4">
      <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
        <div
          ref={stageRef}
          className="@container relative overflow-hidden rounded-xl bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
        >
          <canvas
            ref={canvasRef}
            width={VIEW_WIDTH * RES}
            height={VIEW_HEIGHT * RES}
            className="block size-full cursor-pointer"
            role="img"
            aria-label={t.canvas}
            onClick={onCanvasClick}
          />
          <div className="pointer-events-none absolute top-[1.5cqw] left-[1.5cqw] max-w-[55%] rounded-lg bg-black/65 px-[1.5cqw] py-[1cqw] text-[clamp(9px,2.2cqw,15px)] leading-tight">
            <p className="font-display text-[0.8em] font-black tracking-widest text-white/60 uppercase">
              {t.stage(node + 1)}
            </p>
            {open ? (
              <>
                <p className="font-display font-black text-accent-bright">{stageName(language, spec.id)}</p>
                <p className="text-rose-300">{spec.bossId ? foeName(language, spec.bossId) : t.megamix}</p>
                <p className="text-white/80">
                  {caged.length
                    ? t.rescue(caged.map((id) => CHARACTERS[id].name).join(' & '))
                    : node === FINAL_STAGE
                      ? t.final
                      : spec.finale === 'horde' && !save.clearedStages.includes(node)
                        ? t.megamixReward
                        : null}
                </p>
                {save.clearedStages.includes(node) && (
                  <p className="inline-flex items-center gap-1 text-amber-300">
                    <Trophy className="size-[1em]" aria-hidden="true" /> {t.cleared}
                    {best ? ` · ${t.best(format(best))}` : ''}
                  </p>
                )}
              </>
            ) : (
              <p className="font-display font-black">???</p>
            )}
          </div>
          <p className="pointer-events-none absolute right-[1.5cqw] bottom-[1.5cqw] rounded bg-black/55 px-2 py-0.5 text-[clamp(8px,1.8cqw,12px)] text-white/80">
            {t.hint}
          </p>
        </div>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-2">
        <MenuButton primary autoFocus disabled={!open} onClick={() => onEnter(node)}>
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> {t.enter}
            <PadHint binding={ENTER_BINDING} />
          </span>
        </MenuButton>
        <MenuButton back onClick={onTitle}>
          <span className="inline-flex items-center gap-2">
            <Home className="size-4" aria-hidden="true" /> {t.title}
            <PadHint binding={TITLE_BINDING} />
          </span>
        </MenuButton>
      </nav>
    </main>
  );
}
