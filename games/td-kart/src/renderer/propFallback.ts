/**
 * Placeholder art for the roadside props until their PNGs land: a recognizable silhouette in the right
 * colours, standing on the foot line (y = 116) of a 128 px cell (256 px wide for the 2x1 banners).
 */
import type { Ctx2D } from './proceduralFallback';
import type { PropFrame } from './sheets';

/** Shared objects-sheet props that also get a placeholder here. */
export type PlaceholderProp =
  | PropFrame
  | 'utility_pole'
  | 'botijao_gas'
  | 'araucaria'
  | 'churrasqueira'
  | 'lamp_post'
  | 'plastic_chair'
  | 'broad_tree'
  | 'giant_speaker';

const FOOT = 116;
const INK = '#111';

function paint(ctx: Ctx2D, fill: string, stroke = INK, width = 3): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, fill: string, stroke = INK, width = 3) {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  paint(ctx, fill, stroke, width);
}

function disc(ctx: Ctx2D, x: number, y: number, r: number, fill: string, stroke = INK, width = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  paint(ctx, fill, stroke, width);
}

function oval(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = INK) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  paint(ctx, fill, stroke);
}

function poly(
  ctx: Ctx2D,
  pts: readonly (readonly [number, number])[],
  fill: string,
  stroke = INK,
  width = 3,
) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  paint(ctx, fill, stroke, width);
}

function line(ctx: Ctx2D, pts: readonly (readonly [number, number])[], color: string, width: number) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function label(ctx: Ctx2D, text: string, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function trunk(ctx: Ctx2D, x: number, top: number, w: number, color = '#6b4423') {
  rect(ctx, x - w / 2, top, w, FOOT - top + 4, color);
}

function die(ctx: Ctx2D, x: number, y: number, s: number, fill: string, pip: string) {
  rect(ctx, x - s / 2, y - s / 2, s, s, fill);
  ctx.fillStyle = pip;
  for (const [dx, dy] of [
    [-0.25, -0.25],
    [0.25, 0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0, 0],
  ]) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

function crystal(ctx: Ctx2D, x: number, base: number, w: number, h: number, fill: string) {
  poly(
    ctx,
    [
      [x, base - h],
      [x + w / 2, base - h * 0.7],
      [x + w / 3, base],
      [x - w / 3, base],
      [x - w / 2, base - h * 0.7],
    ],
    fill,
    '#2e1065',
  );
}

export function drawPropFallback(ctx: Ctx2D, frame: PlaceholderProp): void {
  switch (frame) {
    // Objects sheet, shared.
    case 'utility_pole':
      trunk(ctx, 64, 8, 12, '#78716c');
      rect(ctx, 30, 22, 68, 8, '#57534e');
      line(
        ctx,
        [
          [2, 30],
          [126, 36],
        ],
        '#111',
        2,
      );
      line(
        ctx,
        [
          [2, 44],
          [126, 40],
        ],
        '#111',
        2,
      );
      rect(ctx, 70, 60, 18, 22, '#a8a29e');
      return;
    case 'botijao_gas':
      oval(ctx, 64, 74, 34, 42, '#cbd5e1');
      rect(ctx, 50, 22, 28, 12, '#94a3b8');
      rect(ctx, 38, 108, 52, 10, '#64748b');
      line(
        ctx,
        [
          [34, 74],
          [94, 74],
        ],
        '#64748b',
        3,
      );
      return;
    case 'araucaria':
      trunk(ctx, 64, 34, 10);
      for (const [y, w] of [
        [14, 50],
        [34, 40],
        [52, 28],
      ] as const) {
        poly(
          ctx,
          [
            [64 - w, y + 6],
            [64, y - 6],
            [64 + w, y + 6],
            [64 + w - 8, y + 14],
            [64 - w + 8, y + 14],
          ],
          '#166534',
          '#052e16',
        );
      }
      return;
    case 'churrasqueira':
      line(
        ctx,
        [
          [40, 74],
          [30, FOOT],
        ],
        INK,
        5,
      );
      line(
        ctx,
        [
          [88, 74],
          [98, FOOT],
        ],
        INK,
        5,
      );
      poly(
        ctx,
        [
          [20, 50],
          [108, 50],
          [96, 80],
          [32, 80],
        ],
        '#27272a',
      );
      for (const x of [40, 56, 72, 88]) disc(ctx, x, 50, 6, '#f97316', '#7c2d12', 2);
      line(
        ctx,
        [
          [50, 40],
          [56, 20],
        ],
        'rgba(212,212,216,0.7)',
        4,
      );
      line(
        ctx,
        [
          [76, 40],
          [70, 16],
        ],
        'rgba(212,212,216,0.7)',
        4,
      );
      return;
    case 'lamp_post':
      trunk(ctx, 64, 30, 8, '#1f2937');
      rect(ctx, 52, 104, 24, 14, '#1f2937');
      poly(
        ctx,
        [
          [44, 30],
          [84, 30],
          [76, 6],
          [52, 6],
        ],
        '#fde68a',
        '#1f2937',
      );
      return;
    case 'plastic_chair':
      rect(ctx, 36, 22, 56, 40, '#ef4444', '#991b1b');
      rect(ctx, 30, 62, 68, 12, '#ef4444', '#991b1b');
      line(
        ctx,
        [
          [36, 74],
          [32, FOOT],
        ],
        '#991b1b',
        6,
      );
      line(
        ctx,
        [
          [92, 74],
          [96, FOOT],
        ],
        '#991b1b',
        6,
      );
      return;
    case 'broad_tree':
      trunk(ctx, 64, 60, 14);
      disc(ctx, 64, 44, 40, '#22c55e', '#14532d');
      disc(ctx, 40, 58, 22, '#16a34a', '#14532d');
      disc(ctx, 88, 58, 22, '#16a34a', '#14532d');
      return;
    case 'giant_speaker':
      rect(ctx, 26, 8, 76, 110, '#18181b');
      disc(ctx, 64, 40, 22, '#3f3f46');
      disc(ctx, 64, 40, 8, '#a1a1aa');
      disc(ctx, 64, 88, 18, '#3f3f46');
      return;

    // Cup 1.
    case 'tire_stack':
      for (const y of [100, 76, 52]) oval(ctx, 64, y, 38, 14, '#27272a', '#000');
      oval(ctx, 64, 50, 16, 5, '#facc15', '#000');
      return;
    case 'soccer_goal':
      rect(ctx, 10, 30, 108, 86, 'rgba(255,255,255,0.15)', '#f8fafc', 6);
      for (let x = 22; x < 118; x += 14)
        line(
          ctx,
          [
            [x, 32],
            [x, 114],
          ],
          'rgba(255,255,255,0.5)',
          1,
        );
      for (let y = 44; y < 116; y += 14)
        line(
          ctx,
          [
            [12, y],
            [116, y],
          ],
          'rgba(255,255,255,0.5)',
          1,
        );
      return;
    case 'marigold_cluster':
      for (const [x, y] of [
        [40, 84],
        [64, 70],
        [88, 84],
        [52, 100],
        [78, 100],
      ] as const) {
        disc(ctx, x, y, 16, '#f97316', '#9a3412');
        disc(ctx, x, y, 6, '#fde047', '#9a3412', 1);
      }
      return;
    case 'terracotta_planter':
      poly(
        ctx,
        [
          [30, 70],
          [98, 70],
          [88, FOOT],
          [40, FOOT],
        ],
        '#c2410c',
      );
      disc(ctx, 48, 58, 14, '#22c55e', '#14532d');
      disc(ctx, 80, 58, 14, '#22c55e', '#14532d');
      disc(ctx, 64, 46, 16, '#f472b6', '#9d174d');
      return;
    case 'garden_arch':
      ctx.beginPath();
      ctx.arc(64, 64, 46, Math.PI, 0);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 10;
      ctx.stroke();
      line(
        ctx,
        [
          [18, 64],
          [18, FOOT],
        ],
        '#78350f',
        10,
      );
      line(
        ctx,
        [
          [110, 64],
          [110, FOOT],
        ],
        '#78350f',
        10,
      );
      for (const [x, y] of [
        [22, 40],
        [64, 18],
        [106, 40],
        [40, 24],
        [88, 24],
      ] as const)
        disc(ctx, x, y, 8, '#fb7185', '#9f1239', 2);
      return;
    case 'beach_umbrella':
      line(
        ctx,
        [
          [64, 30],
          [64, FOOT],
        ],
        '#e7e5e4',
        4,
      );
      poly(
        ctx,
        [
          [10, 46],
          [64, 8],
          [118, 46],
        ],
        '#111827',
      );
      poly(
        ctx,
        [
          [37, 46],
          [64, 8],
          [64, 46],
        ],
        '#f9fafb',
      );
      poly(
        ctx,
        [
          [91, 46],
          [64, 8],
          [118, 46],
        ],
        '#f9fafb',
      );
      return;
    case 'coconut_palm':
      line(
        ctx,
        [
          [60, FOOT],
          [64, 70],
          [74, 30],
        ],
        '#a16207',
        10,
      );
      for (const [dx, dy] of [
        [-44, 10],
        [44, 14],
        [-30, -18],
        [34, -16],
      ] as const)
        line(
          ctx,
          [
            [74, 30],
            [74 + dx, 30 + dy],
          ],
          '#15803d',
          9,
        );
      disc(ctx, 70, 38, 6, '#78350f', '#000', 1);
      disc(ctx, 80, 38, 6, '#78350f', '#000', 1);
      return;
    case 'surfboard':
      oval(ctx, 64, 62, 18, 56, '#38bdf8', '#0c4a6e');
      line(
        ctx,
        [
          [64, 10],
          [64, FOOT - 4],
        ],
        '#f8fafc',
        3,
      );
      oval(ctx, 64, FOOT, 30, 6, '#fcd34d', '#a16207');
      return;

    // Cup 2.
    case 'flaviane_banner':
      line(
        ctx,
        [
          [20, 40],
          [20, FOOT],
        ],
        '#3f3f46',
        6,
      );
      line(
        ctx,
        [
          [236, 40],
          [236, FOOT],
        ],
        '#3f3f46',
        6,
      );
      rect(ctx, 8, 14, 240, 64, '#fef3c7', '#78350f');
      rect(ctx, 20, 24, 44, 44, '#ffffff', '#1e3a8a');
      label(ctx, 'FLAVIANE', 150, 36, 26, '#78350f');
      label(ctx, 'CAFÉ', 150, 62, 20, '#1e3a8a');
      return;
    case 'chalkboard_menu':
      poly(
        ctx,
        [
          [34, FOOT],
          [52, 20],
          [76, 20],
          [94, FOOT],
        ],
        '#78350f',
      );
      rect(ctx, 40, 28, 48, 62, '#1f2937', '#78350f');
      for (let y = 40; y < 86; y += 12)
        line(
          ctx,
          [
            [46, y],
            [82, y],
          ],
          '#e5e7eb',
          2,
        );
      return;
    case 'caixa_dagua':
      line(
        ctx,
        [
          [34, 70],
          [34, FOOT],
        ],
        '#57534e',
        6,
      );
      line(
        ctx,
        [
          [94, 70],
          [94, FOOT],
        ],
        '#57534e',
        6,
      );
      rect(ctx, 26, 64, 76, 10, '#57534e');
      poly(
        ctx,
        [
          [28, 30],
          [100, 30],
          [94, 64],
          [34, 64],
        ],
        '#2563eb',
        '#1e3a8a',
      );
      oval(ctx, 64, 30, 36, 8, '#3b82f6', '#1e3a8a');
      return;
    case 'laundry_facade':
      rect(ctx, 8, 14, 112, 102, '#f472b6', '#9d174d');
      rect(ctx, 22, 30, 24, 22, '#0ea5e9', '#0c4a6e');
      rect(ctx, 80, 30, 24, 22, '#0ea5e9', '#0c4a6e');
      rect(ctx, 52, 74, 26, 42, '#7c2d12');
      line(
        ctx,
        [
          [8, 64],
          [120, 64],
        ],
        '#111',
        1,
      );
      rect(ctx, 22, 64, 14, 18, '#facc15', '#111', 1);
      rect(ctx, 90, 64, 14, 16, '#22c55e', '#111', 1);
      return;
    case 'samambaia':
      poly(
        ctx,
        [
          [40, 84],
          [88, 84],
          [82, FOOT],
          [46, FOOT],
        ],
        '#a16207',
      );
      for (const [dx, dy] of [
        [-46, 20],
        [46, 20],
        [-30, -20],
        [30, -20],
        [0, -34],
      ] as const)
        line(
          ctx,
          [
            [64, 82],
            [64 + dx, 82 + dy - 20],
          ],
          '#16a34a',
          8,
        );
      return;
    case 'checkered_pylon':
      for (let r = 0; r < 6; r++)
        for (let c = 0; c < 2; c++)
          rect(ctx, 48 + c * 16, 20 + r * 16, 16, 16, (r + c) % 2 === 0 ? '#f8fafc' : '#111', '#111', 1);
      return;
    case 'racing_light':
      trunk(ctx, 64, 80, 8, '#3f3f46');
      rect(ctx, 40, 8, 48, 74, '#18181b');
      disc(ctx, 64, 24, 9, '#ef4444', '#000', 2);
      disc(ctx, 64, 46, 9, '#facc15', '#000', 2);
      disc(ctx, 64, 68, 9, '#22c55e', '#000', 2);
      return;
    case 'sponsor_barrier':
      rect(ctx, 6, 50, 244, 66, '#f8fafc', '#111');
      for (let x = 6; x < 250; x += 40) rect(ctx, x, 50, 20, 10, '#ef4444', '#111', 1);
      label(ctx, 'DIDIGO RACING', 128, 90, 26, '#1d4ed8');
      return;

    // Cup 3.
    case 'mandacaru':
      rect(ctx, 54, 20, 20, 96, '#4d7c0f', '#1a2e05');
      rect(ctx, 26, 50, 28, 14, '#4d7c0f', '#1a2e05');
      rect(ctx, 26, 30, 14, 30, '#4d7c0f', '#1a2e05');
      rect(ctx, 74, 60, 28, 14, '#4d7c0f', '#1a2e05');
      rect(ctx, 88, 38, 14, 34, '#4d7c0f', '#1a2e05');
      return;
    case 'wagon_fence':
      for (const x of [14, 64, 114])
        line(
          ctx,
          [
            [x, 52],
            [x, FOOT],
          ],
          '#92400e',
          8,
        );
      line(
        ctx,
        [
          [8, 66],
          [120, 66],
        ],
        '#92400e',
        6,
      );
      line(
        ctx,
        [
          [8, 92],
          [120, 92],
        ],
        '#92400e',
        6,
      );
      disc(ctx, 64, 80, 26, 'rgba(0,0,0,0)', '#78350f', 6);
      for (let a = 0; a < Math.PI; a += Math.PI / 4)
        line(
          ctx,
          [
            [64 - Math.cos(a) * 24, 80 - Math.sin(a) * 24],
            [64 + Math.cos(a) * 24, 80 + Math.sin(a) * 24],
          ],
          '#78350f',
          3,
        );
      return;
    case 'hay_bale':
      oval(ctx, 64, 84, 48, 32, '#eab308', '#854d0e');
      oval(ctx, 64, 84, 18, 14, '#ca8a04', '#854d0e');
      line(
        ctx,
        [
          [22, 70],
          [106, 70],
        ],
        '#a16207',
        2,
      );
      return;
    case 'storm_tree':
      line(
        ctx,
        [
          [60, FOOT],
          [66, 64],
          [90, 30],
        ],
        '#3f2a1d',
        10,
      );
      for (const [x, y, r] of [
        [96, 32, 18],
        [78, 22, 16],
        [108, 50, 14],
      ] as const)
        disc(ctx, x, y, r, '#14532d', '#052e16');
      return;
    case 'tesla_coil':
      rect(ctx, 50, 50, 28, 66, '#78716c');
      for (let y = 56; y < 112; y += 8)
        line(
          ctx,
          [
            [50, y],
            [78, y],
          ],
          '#b45309',
          2,
        );
      oval(ctx, 64, 40, 30, 14, '#a1a1aa');
      line(
        ctx,
        [
          [64, 30],
          [44, 10],
          [56, 12],
          [36, -4],
        ],
        '#a5f3fc',
        4,
      );
      line(
        ctx,
        [
          [64, 30],
          [86, 8],
          [76, 10],
          [96, -4],
        ],
        '#a5f3fc',
        4,
      );
      return;
    case 'stage_truss':
      for (const x of [16, 112]) rect(ctx, x - 6, 14, 12, 102, '#a1a1aa');
      rect(ctx, 10, 10, 108, 12, '#a1a1aa');
      for (const [x, c] of [
        [40, '#f472b6'],
        [64, '#60a5fa'],
        [88, '#facc15'],
      ] as const)
        poly(
          ctx,
          [
            [x - 8, 22],
            [x + 8, 22],
            [x + 4, 34],
            [x - 4, 34],
          ],
          c,
        );
      return;
    case 'snowy_pine':
      trunk(ctx, 64, 100, 16, '#5b3a29');
      for (const [y, w] of [
        [8, 26],
        [36, 40],
        [64, 54],
      ] as const) {
        poly(
          ctx,
          [
            [64, y],
            [64 + w, y + 42],
            [64 - w, y + 42],
          ],
          '#166534',
          '#052e16',
        );
        rect(ctx, 64 - w * 0.5, y + 38, w, 5, '#f8fafc', '#f8fafc', 1);
      }
      return;
    case 'gift_boxes':
      rect(ctx, 16, 64, 52, 52, '#dc2626');
      rect(ctx, 38, 64, 8, 52, '#facc15', '#facc15', 1);
      rect(ctx, 66, 80, 46, 36, '#16a34a');
      rect(ctx, 86, 80, 6, 36, '#f8fafc', '#f8fafc', 1);
      rect(ctx, 40, 32, 36, 32, '#2563eb');
      rect(ctx, 55, 32, 6, 32, '#f8fafc', '#f8fafc', 1);
      return;
    case 'snowman':
      disc(ctx, 64, 92, 26, '#f8fafc', '#94a3b8');
      disc(ctx, 64, 52, 20, '#f8fafc', '#94a3b8');
      disc(ctx, 64, 22, 14, '#f8fafc', '#94a3b8');
      poly(
        ctx,
        [
          [64, 22],
          [82, 26],
          [64, 28],
        ],
        '#f97316',
        '#9a3412',
        1,
      );
      rect(ctx, 50, 4, 28, 6, '#111');
      return;

    // Cup 4.
    case 'd6_pillar':
      rect(ctx, 44, 70, 40, 46, '#78716c');
      die(ctx, 64, 42, 48, '#f8fafc', '#111');
      return;
    case 'd6_tree':
      trunk(ctx, 64, 60, 12);
      die(ctx, 44, 44, 34, '#ef4444', '#fff');
      die(ctx, 84, 40, 34, '#3b82f6', '#fff');
      die(ctx, 64, 18, 30, '#22c55e', '#fff');
      return;
    case 'crystal_cluster':
      crystal(ctx, 40, FOOT, 30, 60, '#c084fc');
      crystal(ctx, 86, FOOT, 30, 70, '#a855f7');
      crystal(ctx, 64, FOOT, 38, 108, '#e9d5ff');
      return;
    case 'crystal_tree':
      line(
        ctx,
        [
          [64, FOOT],
          [64, 50],
        ],
        '#4c1d95',
        8,
      );
      crystal(ctx, 40, 60, 22, 40, '#c084fc');
      crystal(ctx, 88, 60, 22, 40, '#a855f7');
      crystal(ctx, 64, 50, 26, 50, '#e9d5ff');
      return;
    case 'tarot_card':
      rect(ctx, 36, 10, 56, 92, '#1e1b4b', '#facc15');
      disc(ctx, 64, 48, 16, '#facc15', '#facc15', 1);
      label(ctx, 'XVII', 64, 84, 14, '#facc15');
      oval(ctx, 64, FOOT, 22, 4, 'rgba(168,85,247,0.5)', 'rgba(0,0,0,0)');
      return;
    case 'magma_spire':
      poly(
        ctx,
        [
          [30, FOOT],
          [52, 40],
          [64, 6],
          [78, 44],
          [98, FOOT],
        ],
        '#292524',
        '#000',
      );
      line(
        ctx,
        [
          [54, 100],
          [62, 60],
          [70, 76],
          [76, 46],
        ],
        '#f97316',
        4,
      );
      return;
    case 'flaming_barrel':
      rect(ctx, 38, 52, 52, 64, '#7f1d1d');
      line(
        ctx,
        [
          [38, 70],
          [90, 70],
        ],
        '#111',
        3,
      );
      line(
        ctx,
        [
          [38, 98],
          [90, 98],
        ],
        '#111',
        3,
      );
      poly(
        ctx,
        [
          [44, 52],
          [52, 18],
          [64, 36],
          [74, 8],
          [84, 52],
        ],
        '#f97316',
        '#b91c1c',
      );
      return;
    case 'dead_tree':
      line(
        ctx,
        [
          [64, FOOT],
          [64, 40],
        ],
        '#292524',
        10,
      );
      line(
        ctx,
        [
          [64, 60],
          [34, 30],
          [26, 34],
        ],
        '#292524',
        6,
      );
      line(
        ctx,
        [
          [64, 50],
          [94, 22],
          [102, 26],
        ],
        '#292524',
        6,
      );
      line(
        ctx,
        [
          [64, 40],
          [58, 12],
        ],
        '#292524',
        5,
      );
      return;

    // Rainbow.
    case 'arcade_cabinet':
      poly(
        ctx,
        [
          [36, FOOT],
          [36, 20],
          [92, 12],
          [92, FOOT],
        ],
        '#7c3aed',
        '#1e1b4b',
      );
      rect(ctx, 44, 30, 40, 32, '#0f172a', '#22d3ee');
      rect(ctx, 40, 70, 48, 12, '#1e1b4b');
      disc(ctx, 54, 76, 4, '#ef4444', '#000', 1);
      disc(ctx, 72, 76, 4, '#facc15', '#000', 1);
      return;
    case 'neon_totem':
      rect(ctx, 54, 40, 20, 76, '#1e1b4b', '#f472b6');
      poly(
        ctx,
        [
          [64, 4],
          [92, 40],
          [64, 52],
          [36, 40],
        ],
        'rgba(34,211,238,0.6)',
        '#22d3ee',
      );
      return;
    case 'crt_stack':
      rect(ctx, 20, 70, 88, 46, '#3f3f46');
      rect(ctx, 30, 78, 52, 32, '#22c55e', '#000');
      rect(ctx, 34, 26, 60, 44, '#52525b');
      rect(ctx, 42, 34, 36, 28, '#ec4899', '#000');
      rect(ctx, 50, 4, 28, 22, '#71717a');
      return;
  }
}
