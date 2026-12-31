import React, { useCallback } from 'react';
import type { ChatMessage, InteractiveComponent, AgentChatProps } from '../types';
import { cn, formatTime } from '../utils/styling';
import { InteractiveWidget } from './InteractiveWidget';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MessageBubbleProps {
  message: ChatMessage;
  onInteraction: (
    messageId: string,
    componentId: string,
    actionId: string,
    selectedItems?: string[],
  ) => void;
  renderCustomComponent?: AgentChatProps['renderCustomComponent'];
}

export function MessageBubble({
  message,
  onInteraction,
  renderCustomComponent,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  if (message.isHidden) {
    return null;
  }

  const handleComponentSubmit = useCallback(
    (component: InteractiveComponent) => (actionId: string, selectedItems?: string[]) => {
      onInteraction(message.id, component.id, actionId, selectedItems);
    },
    [message.id, onInteraction],
  );

  if (isSystem) {
    return (
      <div className="ac-flex ac-justify-center ac-py-2">
        <div className="ac-px-4 ac-py-1.5 ac-rounded-full ac-bg-white/[0.04] ac-border ac-border-white/5 ac-text-xs ac-text-slate-400">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn('ac-flex ac-gap-3 ac-group', isUser ? 'ac-justify-end' : 'ac-justify-start')}
    >
      {/* Avatar (assistant only) */}
      {!isUser && (
        <div className="ac-avatar ac-w-8 ac-h-8 ac-rounded-lg ac-bg-gradient-to-br ac-from-violet-500 ac-to-blue-600 ac-flex ac-items-center ac-justify-center ac-shrink-0 ac-mt-1">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 8V4H8" />
            <rect width="16" height="12" x="4" y="8" rx="2" />
            <path d="M2 14h2" />
            <path d="M20 14h2" />
            <path d="M15 13v2" />
            <path d="M9 13v2" />
          </svg>
        </div>
      )}

      <div
        className={cn('ac-bubble-col ac-max-w-[80%] ac-min-w-0', isUser ? 'ac-order-first' : '')}
      >
        {/* Bubble */}
        <div
          className={cn(
            'ac-rounded-2xl ac-px-4 ac-py-3 ac-text-sm ac-leading-relaxed ac-break-words',
            isUser
              ? 'ac-bg-blue-600 ac-text-white ac-rounded-br-md'
              : 'ac-bg-white/[0.06] ac-text-slate-200 ac-border ac-border-white/[0.06] ac-rounded-bl-md [&>p]:ac-mb-2 [&>p:last-child]:ac-mb-0 [&_pre]:ac-bg-black/40 [&_pre]:ac-p-3 [&_pre]:ac-rounded-lg [&_pre]:ac-mt-2 [&_pre]:ac-mb-2 [&_code]:ac-font-mono [&_code]:ac-text-[13px] [&_:not(pre)>code]:ac-bg-white/10 [&_:not(pre)>code]:ac-px-1 [&_:not(pre)>code]:ac-py-0.5 [&_:not(pre)>code]:ac-rounded [&_a]:ac-text-blue-400 [&_a:hover]:ac-underline [&_ul]:ac-list-disc [&_ul]:ac-ml-4 [&_ol]:ac-list-decimal [&_ol]:ac-ml-4',
          )}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>

        {message.interactive_components?.map((comp) => {
          if (renderCustomComponent) {
            const submit = handleComponentSubmit(comp);
            const custom = renderCustomComponent(comp, { submit });
            if (custom !== undefined && custom !== null)
              return <React.Fragment key={comp.id}>{custom}</React.Fragment>;
          }
          return (
            <InteractiveWidget
              key={comp.id}
              component={comp}
              onSubmit={handleComponentSubmit(comp)}
            />
          );
        })}

        {/* Browser actions badge */}
        {message.tool_requests && message.tool_requests.length > 0 && (
          <div className="ac-mt-2 ac-flex ac-items-center ac-gap-1.5 ac-text-[11px] ac-text-amber-400/80">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            {message.tool_requests.length} tool request
            {message.tool_requests.length !== 1 ? 's' : ''} dispatched
          </div>
        )}

        {/* Timestamp */}
        <p
          className={cn(
            'ac-timestamp ac-text-[10px] ac-mt-1.5 ac-opacity-0 group-hover:ac-opacity-100 ac-transition-opacity ac-duration-300',
            isUser ? 'ac-text-right ac-text-blue-300/50' : 'ac-text-slate-500',
          )}
        >
          {formatTime(message.created_at)}
        </p>
      </div>
    </div>
  );
}
