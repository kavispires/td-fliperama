import { describe, expect, it } from 'vitest';
import { FINAL_STAGE } from '../engine/stages';
import { metralhadoresText } from '../i18n/text';
import { storyAfterStage, storyBeforeStage } from './storyline';

const t = metralhadoresText.en.story;
const hero = { id: 'flaviane', name: 'Flaviane' } as const;
// Kavis, not the stage's built-in Maris: the cage holds whoever the save shuffled there.
const names = { stage: 'The Street', boss: 'Boi-Boteco', caged: { id: 'kavis', name: 'Kavis' } } as const;

describe('storyBeforeStage', () => {
  it('opens a fresh save with the prologue, then the stage intro with the caged friend', () => {
    const story = storyBeforeStage(t, [], hero, 0, names);
    expect(story.keys).toEqual(['prologue']);
    expect(story.ending).toBe('stage');
    expect(story.slides).toHaveLength(4);
    const intro = story.slides[3];
    expect(intro.text).toContain('Kavis');
    expect(intro.text).toContain('Boi-Boteco');
    expect(intro.portraits).toEqual([
      { art: { kind: 'boss', id: 'boi_boteco' } },
      { art: { kind: 'friend', id: 'kavis', frame: 'caged1' }, caged: true },
    ]);
  });

  it('cages every friend but the hero in the prologue', () => {
    const cages = storyBeforeStage(t, [], { id: 'maris', name: 'Maris' }, 0, names).slides[2];
    expect(cages.text).toContain('Maris');
    const caged = cages.portraits.filter((p) => p.caged).map((p) => p.art.kind === 'friend' && p.art.id);
    expect(caged).not.toContain('maris');
    expect(caged).toContain('flaviane');
    expect(caged).toHaveLength(8);
  });

  it('skips the prologue once seen and gives the tower its two-slide lead-up', () => {
    expect(storyBeforeStage(t, ['prologue'], hero, 3, names).slides).toHaveLength(1);
    const tower = storyBeforeStage(t, ['prologue'], hero, FINAL_STAGE, { ...names, caged: null });
    expect(tower.slides.map((s) => s.title)).toEqual(t.towerBefore.map((s) => s.title));
  });
});

describe('storyAfterStage', () => {
  const after = {
    stage: 'The Street',
    boss: 'Boi-Boteco',
    rescued: { id: 'maris', name: 'Maris' },
  } as const;

  it('frees the friend with the full line once, then the short one on replays', () => {
    const first = storyAfterStage(t, ['prologue'], 0, after);
    expect(first.keys).toEqual(['after:street']);
    expect(first.slides[0].text).toBe(t.freed.street('Maris', 'Boi-Boteco'));
    expect(first.slides[0].portraits).toEqual([{ art: { kind: 'friend', id: 'maris', frame: 'portrait' } }]);
    expect(storyAfterStage(t, ['after:street'], 0, after).slides[0].text).toBe(t.freedAgain('Maris'));
  });

  it('ends the game after the tower', () => {
    const ending = storyAfterStage(t, [], FINAL_STAGE, { ...after, rescued: null });
    expect(ending.keys).toEqual(['ending']);
    expect(ending.slides.map((s) => s.title)).toEqual(t.ending.map((s) => s.title));
  });
});
