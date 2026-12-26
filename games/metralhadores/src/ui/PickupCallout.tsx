import { CalloutBurst } from '@shared/ui/CalloutBurst';
import { PICKUP_COLORS } from '../renderer/sheets';
import type { PickupSplash } from './pickupSplash';
import { SheetCell } from './SheetCell';

export function PickupCallout({ splash, onDone }: { splash: PickupSplash; onDone: () => void }) {
  const left = splash.side === 'left';
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <CalloutBurst
        key={splash.key}
        text={splash.text}
        side={splash.side}
        color={PICKUP_COLORS[splash.kind]}
        icon={<SheetCell art={{ kind: 'pickup', id: splash.kind }} className="size-[1.6em] shrink-0" />}
        className={left ? 'top-[25%] left-[3%]' : 'top-[25%] right-[3%]'}
        // Longer than the shared 1.2 s so there is time to read what the item does.
        style={{ animationDuration: '1.8s' }}
        textClassName="text-[clamp(12px,3cqw,24px)]"
        onDone={onDone}
      />
    </div>
  );
}
