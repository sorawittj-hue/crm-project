import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronRight, AlertTriangle } from 'lucide-react';
import { useSubscription } from '../../../hooks/useSubscription';
import { activityStatus } from '../../../utils/dealActivity';
import { cn } from '../../../lib/utils';
import NextStep from '../deal/NextStep';

const DISC = {
  overdue: 'bg-bad-fill text-white',
  today: 'bg-good-fill text-white',
  planned: 'bg-line text-ink-2',
};

/** The deal's next appointment at a glance. Opens a small form to book or finish one. */
export default function ActivityButton({ deal, pending = [], onUpdate }) {
  const [open, setOpen] = useState(false);
  const { canUsePremiumFeatures } = useSubscription();
  const { kind, text } = activityStatus(pending);

  return (
    // Clicks inside the popover bubble through React to the card, which would open the deal
    <span onClick={(e) => e.stopPropagation()}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label={`${text} ${deal.title || deal.company}`}
          title={text}
          className="-m-1 flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-sunken"
        >
          {kind === 'none'
            ? <AlertTriangle size={18} className="text-alert" />
            : <span className={cn('flex h-5 w-5 items-center justify-center rounded-full', DISC[kind])}><ChevronRight size={14} strokeWidth={2.5} /></span>}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={6} collisionPadding={12} className="z-50 w-[min(440px,calc(100vw-24px))] rounded-xl border border-line bg-surface p-4 shadow-pop outline-none">
            <p className="mb-2 truncate text-xs text-ink-3">{[deal.company, deal.title].filter(Boolean).join(' · ')}</p>
            <NextStep deal={deal} activities={pending} onUpdate={onUpdate} canUseAi={canUsePremiumFeatures} onSaved={() => setOpen(false)} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}
