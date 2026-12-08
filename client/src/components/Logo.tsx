import { cn } from '@/lib/utils';

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn('flex items-center gap-2 font-semibold tracking-tight', className)}>
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className={cn('text-lg', light ? 'text-white' : 'text-slate-900 dark:text-white')}>
        One<span className="text-brand-600 dark:text-brand-400">Campus</span>
      </span>
    </span>
  );
}
