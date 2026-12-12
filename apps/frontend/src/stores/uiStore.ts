import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface UIState {
  // Theme
  theme: 'light' | 'dark' | 'system';
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;
  
  // POS mode
  isPOSMode: boolean;
  setPOSMode: (enabled: boolean) => void;
  togglePOSMode: () => void;
  
  // Sidebar
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  
  // Mobile menu
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  
  // Modals
  modals: Record<string, boolean>;
  openModal: (key: string) => void;
  closeModal: (key: string) => void;
  closeAllModals: () => void;
  
  // Toasts
  toasts: Array<{ id: string; type: 'success' | 'error' | 'warning' | 'info'; message: string; duration?: number }>;
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  
  // Keyboard shortcuts
  shortcutsEnabled: boolean;
  setShortcutsEnabled: (enabled: boolean) => void;
  
  // Loading states
  globalLoading: boolean;
  setGlobalLoading: (loading: boolean) => void;
  
  // Offline status
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
}

type Toast = {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
};

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      // Theme
      theme: 'system',
      setTheme: (theme) => {
        set({ theme });
        if (typeof window !== 'undefined') {
          const root = document.documentElement;
          if (theme === 'dark') {
            root.classList.add('dark');
          } else if (theme === 'light') {
            root.classList.remove('dark');
          } else {
            if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
              root.classList.add('dark');
            } else {
              root.classList.remove('dark');
            }
          }
        }
      },
      toggleTheme: () => {
        const { theme } = get();
        const newTheme = theme === 'dark' ? 'light' : 'dark';
        get().setTheme(newTheme);
      },
      
      // POS Mode
      isPOSMode: false,
      setPOSMode: (enabled) => set({ isPOSMode: enabled }),
      togglePOSMode: () => set((state) => ({ isPOSMode: !state.isPOSMode })),
      
      // Sidebar
      sidebarOpen: true,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      
      // Mobile menu
      mobileMenuOpen: false,
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      
      // Modals
      modals: {},
      openModal: (key) => set((state) => ({ modals: { ...state.modals, [key]: true } })),
      closeModal: (key) => set((state) => ({ modals: { ...state.modals, [key]: false } })),
      closeAllModals: () => set({ modals: {} }),
      
      // Toasts
      toasts: [],
      addToast: (toast) => {
        const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const newToast = { ...toast, id, duration: toast.duration ?? 5000 };
        set((state) => ({ toasts: [...state.toasts, newToast] }));
        
        // Auto remove
        setTimeout(() => {
          get().removeToast(newToast.id);
        }, newToast.duration);
      },
      removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
      
      // Shortcuts
      shortcutsEnabled: true,
      setShortcutsEnabled: (enabled) => set({ shortcutsEnabled: enabled }),
      
      // Global loading
      globalLoading: false,
      setGlobalLoading: (loading) => set({ globalLoading: loading }),
      
      // Online status
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      setIsOnline: (online) => set({ isOnline: online }),
    }),
    {
      name: 'widya-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        theme: state.theme,
        isPOSMode: state.isPOSMode,
        sidebarOpen: state.sidebarOpen,
        shortcutsEnabled: state.shortcutsEnabled,
      }),
    }
  )
);