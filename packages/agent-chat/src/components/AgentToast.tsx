import { useEffect, useState, useRef } from 'react';
import type { ToastComponent } from '../types';

interface AgentToastProps {
  component: ToastComponent;
  onView: () => void;
  onDismiss: () => void;
}

export function AgentToast({ component, onView, onDismiss }: AgentToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [translateY, setTranslateY] = useState(-20);
  const startY = useRef(0);

  useEffect(() => {
    // Mount animation
    requestAnimationFrame(() => {
      setIsVisible(true);
      setTranslateY(0);
    });
  }, [component.id]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const currentY = e.touches[0].clientY;
    const diff = currentY - startY.current;
    if (diff < 0) {
      // dragging up
      setTranslateY(diff);
    }
  };

  const handleTouchEnd = () => {
    if (translateY < -30) {
      handleDismiss();
    } else {
      setTranslateY(0);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    setTranslateY(-40);
    setTimeout(onDismiss, 300);
  };

  const handleView = () => {
    setIsVisible(false);
    setTranslateY(-40);
    setTimeout(onView, 300);
  };

  return (
    <button
      type="button"
      onClick={handleView}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ transform: `translateY(${translateY}px)` }}
      className={[
        'ac-group ac-flex ac-items-center ac-gap-2.5 ac-px-3 ac-py-2 ac-w-auto ac-min-w-[180px] ac-max-w-[280px]',
        'ac-rounded-full ac-shadow-lg ac-cursor-pointer ac-transition-all ac-duration-300 ac-ease-out',
        'ac-bg-[#1a1a24]/90 ac-backdrop-blur-md ac-border ac-border-white/[0.08] hover:ac-bg-[#242430]/90 active:ac-scale-95',
        isVisible ? 'ac-opacity-100' : 'ac-opacity-0 ac-pointer-events-none',
      ].join(' ')}
    >
      <div className="ac-w-5 ac-h-5 ac-rounded-full ac-bg-gradient-to-br ac-from-violet-500 ac-to-blue-600 ac-flex ac-items-center ac-justify-center ac-shadow-sm ac-shrink-0">
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </div>

      <div className="ac-flex-1 ac-text-left ac-min-w-0">
        <span className="ac-block ac-text-xs ac-font-medium ac-text-slate-200 ac-truncate">
          {component.message}
        </span>
      </div>

      <div className="ac-shrink-0 ac-text-slate-500 group-hover:ac-text-slate-300 ac-transition-colors">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </div>
    </button>
  );
}
