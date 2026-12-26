import { useTranslation } from '@shared/i18n';
import { MenuButton, Overlay } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowLeft, Play } from 'lucide-react';
import { useState } from 'react';
import { metralhadoresText } from '../i18n/text';
import { SheetCell } from './SheetCell';
import type { Story } from './storyline';

/**
 * Story slides around a stage: Next steps through them, Skip jumps to the last one's action. Before a stage
 * the last slide offers Go! (start the run) and Back (stay on the stage select).
 */
export function StorySlides({
  story,
  onDone,
  onBack,
}: {
  story: Story;
  onDone: () => void;
  /** Before a stage: leave without playing. */
  onBack?: () => void;
}) {
  const t = useTranslation(metralhadoresText).story;
  const [index, setIndex] = useState(0);
  const slide = story.slides[index];
  const last = index === story.slides.length - 1;
  const crowd = slide.portraits.length > 3;
  const beforeStage = story.ending === 'stage';
  return (
    <Overlay wide>
      <div key={index} className="mt-pop flex w-full flex-col items-center gap-3">
        {story.slides.length > 1 && (
          <p className="text-xs font-semibold tracking-[0.25em] text-white/50 uppercase">
            {t.label(index + 1, story.slides.length)}
          </p>
        )}
        <div className={clsx('flex flex-wrap items-end justify-center', crowd ? 'gap-1' : 'gap-4')}>
          {slide.portraits.map(({ art }, i) => (
            <SheetCell
              key={`${index}-${i}`}
              art={art}
              className={crowd ? 'size-14 sm:size-16' : 'size-28 sm:size-36'}
            />
          ))}
        </div>
        <h2 className="font-display text-3xl font-black text-accent-bright">{slide.title}</h2>
        <p className="max-w-lg text-lg text-white/90">{slide.text}</p>
      </div>
      <div className="grid w-full max-w-sm gap-2">
        <MenuButton
          primary
          autoFocus
          key={`next-${index}`}
          onClick={() => (last ? onDone() : setIndex(index + 1))}
        >
          {last ? (
            beforeStage ? (
              <span className="inline-flex items-center gap-2">
                <Play className="size-5" aria-hidden="true" /> {t.go}
              </span>
            ) : (
              t.continue
            )
          ) : (
            t.next
          )}
        </MenuButton>
        {!last && (
          <MenuButton back onClick={() => setIndex(story.slides.length - 1)}>
            {t.skip}
          </MenuButton>
        )}
        {last && beforeStage && onBack && (
          <MenuButton back onClick={onBack}>
            <span className="inline-flex items-center gap-2">
              <ArrowLeft className="size-4" aria-hidden="true" /> {t.back}
            </span>
          </MenuButton>
        )}
      </div>
    </Overlay>
  );
}
