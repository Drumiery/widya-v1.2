'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastState {
  toasts: Array<Toast>;
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  dismissAll: () => void;
}

export const useToastStore = create<ToastState>()(
  persist(
    (set) => ({
      toasts: [],
      addToast: (toast) => {
        const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const newToast = { ...toast, id, duration: toast.duration ?? 5000 };
        set((state) => ({ toasts: [...state.toasts, { ...toast, id, duration: toast.duration ?? 5000 }] }));
        
        // Auto remove
        setTimeout(() => {
          const state = useToastStore.getState();
          state.removeToast(id);
        }, toast.duration ?? 5000);
      },
      removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
      dismissAll: () => set({ toasts: [] }),
    }),
    {
      name: 'widya-toasts',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);

export function useToast() {
  return useToastStore();
}

export function toast(toast: Omit<Toast, 'id'>) {
  useToastStore.getState().addToast(toast);
}

export const toastHelpers = {
  success: (message: string, duration?: number) => toast({ type: 'success', message, duration }),
  error: (message: string, duration?: number) => toast({ type: 'error', message, duration }),
  warning: (message: string, duration?: number) => toast({ type: 'warning', message, duration }),
  info: (message: string, duration?: number) => toast({ type: 'info', message, duration }),
};