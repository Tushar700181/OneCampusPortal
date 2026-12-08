import type { Availability, Period, Slot } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Badge, type Tone } from './ui';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const availTone: Record<Availability['status'], Tone> = {
  Available: 'green',
  'In Class': 'blue',
  'In Lab': 'violet',
  'In Meeting': 'amber',
  Busy: 'red',
  'On Leave': 'red',
  Unavailable: 'red',
  'Off Hours': 'slate',
  Hidden: 'slate',
};

export function AvailabilityBadge({ a }: { a: Availability }) {
  return (
    <Badge tone={availTone[a.status]} dot>
      {a.status}
    </Badge>
  );
}

export function availabilityLine(a: Availability) {
  if (a.status === 'Hidden') return 'Timetable is private';
  if (a.subject) return `${a.subject} · ${a.location}${a.until ? ` until ${a.until}` : ''}`;
  if (a.until && a.status === 'Unavailable') return `${a.detail} until ${a.until}`;
  if (a.until) return `${a.detail ?? ''} until ${a.until}`;
  return a.detail ?? '';
}

const slotStyle: Record<Slot['type'], string> = {
  class: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-200 dark:ring-sky-500/30',
  lab: 'bg-violet-50 text-violet-800 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-200 dark:ring-violet-500/30',
  meeting: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30',
};

/** Weekly grid. `onCell` makes cells clickable (free cells for booking, any cell for editing). */
export function TimetableGrid({
  periods,
  slots,
  today,
  onCell,
  selected,
  freeLabel = 'Free',
}: {
  periods: Period[];
  slots: Slot[];
  today?: string;
  onCell?: (day: string, period: string, slot?: Slot) => void;
  selected?: string;
  freeLabel?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-separate border-spacing-1.5 text-sm">
        <thead>
          <tr>
            <th className="w-14" />
            {periods.map((p) => (
              <th key={p.period} className="px-1 pb-1 text-left font-medium text-slate-500">
                <span className="block text-slate-800 dark:text-slate-200">{p.period}</span>
                <span className="text-xs font-normal">
                  {p.start_time}–{p.end_time}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day) => (
            <tr key={day}>
              <th className={cn('rounded-lg px-2 text-left font-medium', day === today ? 'bg-brand-600 text-white' : 'text-slate-500')}>{day}</th>
              {periods.map((p) => {
                const slot = slots.find((s) => s.day === day && s.period === p.period);
                const key = `${day}_${p.period}`;
                const clickable = !!onCell;
                return (
                  <td key={p.period} className="h-16 p-0 align-top">
                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => onCell?.(day, p.period, slot)}
                      className={cn(
                        'flex size-full flex-col items-start justify-center rounded-xl px-2.5 py-2 text-left ring-1 transition',
                        slot ? slotStyle[slot.type] : 'bg-slate-50 text-slate-400 ring-slate-100 dark:bg-slate-800/40 dark:ring-slate-800',
                        clickable && 'hover:ring-2 hover:ring-brand-400',
                        selected === key && 'ring-2 ring-brand-600',
                        !clickable && 'cursor-default',
                      )}
                    >
                      {slot ? (
                        <>
                          <span className="line-clamp-1 text-xs font-semibold">{slot.subject || slot.type}</span>
                          <span className="text-[11px] opacity-80">{slot.location}</span>
                        </>
                      ) : (
                        <span className="text-xs">{freeLabel}</span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
