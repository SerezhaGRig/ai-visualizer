import { useState } from 'react';
import type {
  ButtonGroupComponent,
  ConfirmationCardComponent,
  InteractiveComponent,
} from '../types';

/* ------------------------------------------------------------------ */
/*  Props                                                              */
/* ------------------------------------------------------------------ */

interface InteractiveWidgetProps {
  component: InteractiveComponent;
  onSubmit: (actionId: string, selectedItems?: string[]) => void;
}

/* ------------------------------------------------------------------ */
/*  Button Group                                                       */
/* ------------------------------------------------------------------ */

function ButtonGroup({
  component,
  onSubmit,
}: {
  component: ButtonGroupComponent;
  onSubmit: (actionId: string) => void;
}) {
  const styleMap: Record<string, string> = {
    primary: 'ac-bg-blue-600 ac-text-white hover:ac-bg-blue-700 ac-shadow-sm hover:ac-shadow-md',
    secondary: 'ac-bg-white/10 ac-text-slate-200 hover:ac-bg-white/15 ac-border ac-border-white/10',
    danger: 'ac-bg-red-600/90 ac-text-white hover:ac-bg-red-700 ac-shadow-sm',
  };

  return (
    <div
      className="ac-btn-group ac-flex ac-flex-wrap ac-gap-2 ac-mt-3"
      data-widget-id={component.id}
    >
      {component.buttons.map((btn) => {
        const variant = btn.style ?? 'secondary';
        const disabled = component.disabled === true;

        return (
          <button
            key={btn.action_id}
            type="button"
            disabled={disabled}
            onClick={() => onSubmit(btn.action_id)}
            className={[
              'ac-inline-flex ac-items-center ac-gap-1.5',
              'ac-px-4 ac-py-2 ac-rounded-lg ac-text-sm ac-font-medium',
              'ac-transition-all ac-duration-200',
              'focus:ac-outline-none focus:ac-ring-2 focus:ac-ring-blue-500/40',
              disabled
                ? 'ac-opacity-50 ac-cursor-not-allowed ac-pointer-events-none'
                : `ac-cursor-pointer ${styleMap[variant]}`,
            ].join(' ')}
          >
            {btn.label}
          </button>
        );
      })}

      {component.disabled && (
        <span className="ac-text-xs ac-text-slate-400 ac-italic ac-self-center ac-ml-1">
          ✓ Submitted
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Confirmation Card                                                  */
/* ------------------------------------------------------------------ */

function ConfirmationCard({
  component,
  onSubmit,
}: {
  component: ConfirmationCardComponent;
  onSubmit: (actionId: string, selectedItems?: string[]) => void;
}) {
  const isResolved = component.status === 'confirmed' || component.status === 'cancelled';

  const selectionMode = component.selection_mode || 'multiple';

  // Initialize selected items state
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (selectionMode === 'none') {
      return component.items?.map((item) => item.id) || [];
    }
    return component.items?.filter((item) => item.selected !== false).map((item) => item.id) || [];
  });

  const handleSelect = (id: string) => {
    if (isResolved || selectionMode === 'none') return;
    if (selectionMode === 'single') {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  const statusBadge: Record<string, { label: string; className: string }> = {
    confirmed: {
      label: '✓ Confirmed',
      className: 'ac-bg-emerald-500/15 ac-text-emerald-400 ac-border-emerald-500/20',
    },
    cancelled: {
      label: '✕ Cancelled',
      className: 'ac-bg-red-500/15 ac-text-red-400 ac-border-red-500/20',
    },
  };

  return (
    <div
      className={[
        'ac-mt-3 ac-rounded-xl ac-border ac-overflow-hidden ac-transition-all ac-duration-300',
        isResolved
          ? 'ac-border-white/5 ac-bg-white/[0.02]'
          : 'ac-border-white/10 ac-bg-white/[0.04]',
      ].join(' ')}
      data-widget-id={component.id}
    >
      {/* Header */}
      <div className="ac-card-section ac-px-5 ac-py-4 ac-border-b ac-border-white/5">
        <div className="ac-flex ac-items-center ac-justify-between ac-gap-3">
          <div className="ac-flex ac-items-center ac-gap-2.5 ac-min-w-0">
            <div
              className={[
                'ac-w-8 ac-h-8 ac-rounded-lg ac-flex ac-items-center ac-justify-center ac-text-sm',
                isResolved ? 'ac-bg-white/5' : 'ac-bg-amber-500/15',
              ].join(' ')}
            >
              {isResolved ? (component.status === 'confirmed' ? '✓' : '✕') : '⚡'}
            </div>
            <h4 className="ac-text-sm ac-font-semibold ac-text-slate-100">{component.title}</h4>
          </div>

          {isResolved && component.status && statusBadge[component.status] && (
            <span
              className={[
                'ac-px-2.5 ac-py-1 ac-rounded-full ac-text-[11px] ac-font-semibold ac-border',
                statusBadge[component.status].className,
              ].join(' ')}
            >
              {statusBadge[component.status].label}
            </span>
          )}
        </div>

        {component.description && (
          <p className="ac-mt-2 ac-text-xs ac-text-slate-400 ac-leading-relaxed">
            {component.description}
          </p>
        )}

        {/* Selectable Items */}
        {component.items && component.items.length > 0 && (
          <div className="ac-mt-3 ac-space-y-2">
            {component.items.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const isInteractive = !isResolved && selectionMode !== 'none';

              return (
                <label
                  key={item.id}
                  className={[
                    'ac-flex ac-items-start ac-gap-3 ac-p-2 ac-rounded-lg ac-transition-colors',
                    isInteractive ? 'hover:ac-bg-white/5 ac-cursor-pointer' : 'ac-opacity-80',
                    isSelected && isInteractive ? 'ac-bg-white/[0.03]' : '',
                    isResolved && !isSelected ? 'ac-opacity-30 ac-hidden' : '',
                  ].join(' ')}
                >
                  <div className="ac-pt-0.5">
                    {selectionMode === 'multiple' && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleSelect(item.id)}
                        disabled={isResolved}
                        className="ac-w-4 ac-h-4 ac-rounded ac-border-white/20 ac-bg-white/10 ac-text-blue-500 focus:ac-ring-blue-500/50 ac-transition-all"
                      />
                    )}
                    {selectionMode === 'single' && (
                      <input
                        type="radio"
                        name={`group-${component.id}`}
                        checked={isSelected}
                        onChange={() => handleSelect(item.id)}
                        disabled={isResolved}
                        className="ac-w-4 ac-h-4 ac-rounded-full ac-border-white/20 ac-bg-white/10 ac-text-blue-500 focus:ac-ring-blue-500/50 ac-transition-all"
                      />
                    )}
                    {selectionMode === 'none' && (
                      <span className="ac-w-1.5 ac-h-1.5 ac-mt-2 ac-rounded-full ac-bg-slate-500 ac-block" />
                    )}
                  </div>
                  <div className="ac-flex-1">
                    <span className="ac-text-sm ac-text-slate-300">{item.description}</span>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview Data */}
      {component.preview_data && Object.keys(component.preview_data).length > 0 && (
        <div className="ac-card-section ac-px-5 ac-py-3 ac-border-b ac-border-white/5">
          <dl className="ac-space-y-2">
            {Object.entries(component.preview_data).map(([key, value]) => (
              <div key={key} className="ac-preview-row ac-flex ac-items-start ac-gap-3">
                <dt className="ac-text-[11px] ac-uppercase ac-tracking-wider ac-text-slate-500 ac-font-medium ac-min-w-[100px] ac-pt-0.5">
                  {key}
                </dt>
                <dd className="ac-text-sm ac-text-slate-300 ac-font-mono">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {/* Actions */}
      <div className="ac-card-section ac-px-5 ac-py-3">
        {isResolved ? (
          <p className="ac-text-xs ac-text-slate-500 ac-italic">
            Action completed · {component.status}
          </p>
        ) : (
          <div className="ac-card-actions ac-flex ac-items-center ac-gap-2">
            <button
              type="button"
              onClick={() => onSubmit(component.actions.confirm.action_id, selectedIds)}
              className={[
                'ac-px-4 ac-py-2 ac-rounded-lg ac-text-sm ac-font-medium ac-transition-all ac-duration-200',
                'ac-bg-emerald-600 ac-text-white hover:ac-bg-emerald-700 ac-shadow-sm hover:ac-shadow-md',
                'focus:ac-outline-none focus:ac-ring-2 focus:ac-ring-emerald-500/40',
              ].join(' ')}
            >
              {component.actions.confirm.label}
            </button>
            <button
              type="button"
              onClick={() => onSubmit(component.actions.cancel.action_id, selectedIds)}
              className={[
                'ac-px-4 ac-py-2 ac-rounded-lg ac-text-sm ac-font-medium ac-transition-all ac-duration-200',
                'ac-bg-white/10 ac-text-slate-300 hover:ac-bg-white/15 ac-border ac-border-white/10',
                'focus:ac-outline-none focus:ac-ring-2 focus:ac-ring-red-500/40',
              ].join(' ')}
            >
              {component.actions.cancel.label}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Exported Wrapper                                                   */
/* ------------------------------------------------------------------ */

export function InteractiveWidget({ component, onSubmit }: InteractiveWidgetProps) {
  switch (component.type) {
    case 'button_group':
      return <ButtonGroup component={component} onSubmit={onSubmit} />;
    case 'confirmation_card':
      return <ConfirmationCard component={component} onSubmit={onSubmit} />;
    case 'toast':
      // Toasts are handled globally in AgentChat.tsx
      return null;
    default: {
      // Exhaustive check — if new types are added, TypeScript will flag this
      const _exhaustive: never = component;
      console.warn('[agent-chat] Unknown interactive component type:', _exhaustive);
      return null;
    }
  }
}
