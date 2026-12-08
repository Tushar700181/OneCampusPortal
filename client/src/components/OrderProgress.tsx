import { Check } from 'lucide-react';
import type { OrderStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STEPS: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Delivered'];
const LABEL: Record<string, string> = { Pending: 'Placed', Accepted: 'Accepted', Preparing: 'Cooking', Ready: 'Ready', Delivered: 'Delivered' };

export function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === 'Cancelled') return <p className="text-sm text-rose-600">This order was cancelled.</p>;
  const idx = STEPS.indexOf(status);
  return (
    <ol className="flex items-center">
      {STEPS.map((s, i) => (
        <li key={s} className={cn('flex items-center', i < STEPS.length - 1 && 'flex-1')}>
          <div className="flex flex-col items-center gap-1">
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-full text-xs font-semibold transition',
                i < idx && 'bg-emerald-500 text-white',
                i === idx && 'bg-brand-600 text-white ring-4 ring-brand-500/20',
                i > idx && 'bg-slate-200 text-slate-500 dark:bg-slate-800',
              )}
            >
              {i < idx ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn('text-[11px]', i <= idx ? 'font-medium text-slate-700 dark:text-slate-200' : 'text-slate-400')}>{LABEL[s]}</span>
          </div>
          {i < STEPS.length - 1 && <div className={cn('mx-1 mb-5 h-0.5 flex-1 rounded', i < idx ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-800')} />}
        </li>
      ))}
    </ol>
  );
}
