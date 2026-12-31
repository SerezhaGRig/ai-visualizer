/** Typing / status indicator */
export function StatusIndicator({ status, detail }: { status: string; detail?: string }) {
  if (status === 'idle') return null;

  const labels: Record<string, string> = {
    typing: 'Agent is typing',
    running_browser: 'Running browser automation',
  };

  return (
    <div className="ac-flex ac-items-center ac-gap-2.5 ac-px-4 ac-py-2.5 ac-mx-1">
      {/* Animated dots */}
      <div className="ac-flex ac-gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="ac-w-1.5 ac-h-1.5 ac-rounded-full ac-bg-blue-400"
            style={{
              animation: 'ac-bounce 1.4s infinite ease-in-out both',
              animationDelay: `${i * 0.16}s`,
            }}
          />
        ))}
      </div>
      <span className="ac-text-xs ac-text-slate-400">
        {labels[status] ?? status}
        {detail && <span className="ac-text-slate-500"> · {detail}</span>}
      </span>
    </div>
  );
}
