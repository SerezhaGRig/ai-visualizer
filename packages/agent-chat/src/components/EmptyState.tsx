/** Empty state when no messages exist */
export function EmptyState() {
  return (
    <div className="ac-flex ac-flex-col ac-items-center ac-justify-center ac-py-16 ac-text-center ac-select-none">
      <div className="ac-w-14 ac-h-14 ac-rounded-2xl ac-bg-gradient-to-br ac-from-blue-500/20 ac-to-violet-500/20 ac-flex ac-items-center ac-justify-center ac-mb-5">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ac-text-blue-400"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </div>
      <p className="ac-text-sm ac-font-medium ac-text-slate-300 ac-mb-1">No messages yet</p>
      <p className="ac-text-xs ac-text-slate-500">
        Start a conversation by typing a message below.
      </p>
    </div>
  );
}
