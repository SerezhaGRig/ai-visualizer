import { cn } from '../utils/styling';

/** Skeleton loader shown during history fetch */
export function MessageSkeleton() {
  return (
    <div className="ac-space-y-4 ac-py-4 ac-animate-pulse">
      {[0.6, 0.45, 0.7].map((width, i) => (
        <div key={i} className={cn('ac-flex', i % 2 === 0 ? 'ac-justify-start' : 'ac-justify-end')}>
          <div
            className="ac-h-10 ac-rounded-xl ac-bg-white/[0.06]"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}
