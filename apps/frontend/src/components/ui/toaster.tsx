'use client';

import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function Toaster({ position = 'bottom-right', toastOptions = {} }: { position?: string; toastOptions?: any }) {
  const { toasts } = useToast();

  return (
    <div
      className={cn(
        'fixed z-50 flex flex-col gap-2 p-4 pointer-events-none',
        {
          'bottom-0 right-0': position === 'bottom-right',
          'bottom-0 left-0': position === 'bottom-left',
          'top-0 right-0': position === 'top-right',
          'top-0 left-0': position === 'top-left',
        }
      )}
      role="region"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          type={toast.type}
          message={toast.message}
          onClose={() => dismissToast(toast.id)}
          duration={toast.duration}
        />
      ))}
    </div>
  );
}

function Toast({ type, message, onClose, duration = 5000 }: { type: string; message: string; onClose: () => void; duration?: number }) {
  const icons = {
    success: (
      <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
    error: (
      <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
      </svg>
    ),
    warning: (
      <svg className="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    info: (
      <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  };

  return (
    <div
      className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border min-w-[300px] max-w-md animate-in slide-in-from-right duration-200"
      className={
        'bg-white dark:bg-gray-800 border-border shadow-lg ' +
        ({
          success: 'border-l-4 border-green-500',
          error: 'border-l-4 border-red-500',
          warning: 'border-l-4 border-yellow-500',
          info: 'border-l-4 border-blue-500',
        }[type] || '')
      }
      role="alert"
    >
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">{icons[type as keyof typeof icons] || icons.info}</div>
        <p className="flex-1 text-sm font-medium text-gray-900 dark:text-white">{message}</p>
        <button
          onClick={onClose}
          className="flex-shrink-0 p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          aria-label="Dismiss"
        >
          <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function dismissToast(id: string) {
  // This would be handled by the toast store
  console.log('Dismiss toast:', id);
}