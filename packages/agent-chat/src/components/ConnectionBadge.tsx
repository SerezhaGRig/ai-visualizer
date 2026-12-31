import { cn } from '../utils/styling';

/** Connection status badge */
export function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <div className="ac-flex ac-items-center ac-gap-1.5">
      <span
        className={cn(
          'ac-w-2 ac-h-2 ac-rounded-full ac-transition-colors ac-duration-500',
          connected ? 'ac-bg-emerald-400' : 'ac-bg-red-400 ac-animate-pulse',
        )}
      />
      <span className="ac-text-[10px] ac-uppercase ac-tracking-widest ac-text-slate-500 ac-font-medium">
        {connected ? 'Connected' : 'Reconnecting…'}
      </span>
    </div>
  );
}
