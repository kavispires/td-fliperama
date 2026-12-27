import { describe, expect, it } from 'vitest';
import { TRACK_IDS, TRACKS } from '../engine/tracks';
import { customRows, frameSpan, PROP_SHEET_CUP, PROP_SHEET_KINDS, SHEET_LAYOUTS, worldSheet } from './sheets';

describe('custom sheets drawn before the sheet grew', () => {
  it('keep their rows and leave the newer rows procedural', () => {
    // The user's 4x2 items PNG, and the original 4x3 objects PNG (at double resolution) on the 4x5 sheet.
    expect(customRows('items', 512, 256)).toBe(2);
    expect(customRows('items', 512, 384)).toBe(3);
    expect(customRows('objects', 1024, 768)).toBe(3);
    expect(customRows('objects', 512, 640)).toBe(5);
  });
});

describe('props sheets', () => {
  it("put every course's props on the shared objects sheet or its own cup's sheet", () => {
    for (const id of TRACK_IDS) {
      const def = TRACKS[id];
      for (const kind of [...def.scenery.kinds, ...(def.obstacles ?? []).map((o) => o.kind)]) {
        const sheet = worldSheet(kind);
        if (sheet !== 'objects')
          expect(PROP_SHEET_CUP[sheet as (typeof PROP_SHEET_KINDS)[number]]).toBe(def.cup);
      }
    }
  });

  it('keep the cell after a wide frame free for its second half', () => {
    for (const kind of PROP_SHEET_KINDS) {
      const { frames, cols } = SHEET_LAYOUTS[kind];
      frames.forEach((frame, i) => {
        if (frameSpan(frame) !== 2) return;
        expect(i % cols).toBeLessThan(cols - 1);
        expect(frames[i + 1]).toBe('');
      });
    }
  });
});
