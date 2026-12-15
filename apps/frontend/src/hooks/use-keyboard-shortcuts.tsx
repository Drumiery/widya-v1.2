'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface KeyboardShortcut {
  key: string;
  description?: string;
  action: () => void;
  global?: boolean;
  preventDefault?: boolean;
}

interface KeyboardShortcutsContextType {
  shortcuts: KeyboardShortcut[];
  registerShortcut: (shortcut: KeyboardShortcut) => () => void;
  unregisterShortcut: (key: string) => void;
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

const KeyboardShortcutsContext = createContext<KeyboardShortcutsContextType | undefined>(undefined);

export function KeyboardShortcutsProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [shortcuts, setShortcuts] = useState<KeyboardShortcut[]>([]);
  const [enabledState, setEnabledState] = useState(enabled);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!enabledState) return;
      
      // Don't trigger shortcuts when typing in inputs
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        // Allow shortcuts with Ctrl/Cmd/Meta even in inputs
        if (!event.ctrlKey && !event.metaKey && !event.altKey) return;
      }

      const pressedKey = event.key.toLowerCase();
      const isCtrl = event.ctrlKey || event.metaKey;
      const isAlt = event.altKey;
      const isShift = event.shiftKey;

      for (const shortcut of shortcuts) {
        const shortcutKey = shortcut.key.toLowerCase();
        const shortcutCtrl = shortcut.key.startsWith('ctrl+') || shortcut.key.startsWith('cmd+');
        const shortcutAlt = shortcut.key.startsWith('alt+');
        const shortcutShift = shortcut.key.startsWith('shift+');

        const matchCtrl = shortcutCtrl ? isCtrl : !shortcut.key.includes('ctrl+') && !shortcut.key.includes('cmd+');
        const matchAlt = shortcutAlt ? isAlt : !shortcut.key.includes('alt+');
        const matchShift = shortcutShift ? isShift : !shortcut.key.includes('shift+');
        const matchKey = shortcutKey === pressedKey || 
          (shortcutCtrl && pressedKey === shortcut.key.replace('ctrl+', '').replace('cmd+', '')) ||
          (shortcutAlt && pressedKey === shortcut.key.replace('alt+', '')) ||
          (shortcutShift && pressedKey === shortcut.key.replace('shift+', ''));

        if (matchCtrl && matchAlt && matchShift && matchKey) {
          if (shortcut.preventDefault !== false) {
            event.preventDefault();
          }
          shortcut.action();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts, enabledState]);

  const registerShortcut = (shortcut: KeyboardShortcut) => {
    setShortcuts((prev) => [...prev.filter((s) => s.key !== shortcut.key), shortcut]);
    return () => setShortcuts((prev) => prev.filter((s) => s.key !== shortcut.key));
  };

  const unregisterShortcut = (key: string) => {
    setShortcuts((prev) => prev.filter((s) => s.key !== key));
  };

  const value = {
    shortcuts,
    registerShortcut,
    unregisterShortcut,
    enabled: enabledState,
    setEnabled: setEnabledState,
  };

  return <KeyboardShortcutsContext.Provider value={value}>{children}</KeyboardShortcutsContext.Provider>;
}

export function useKeyboardShortcuts() {
  const context = useContext(KeyboardShortcutsContext);
  if (!context) {
    throw new Error('useKeyboardShortcuts must be used within a KeyboardShortcutsProvider');
  }
  return context;
}

export function useShortcut(key: string, action: () => void, options: { global?: boolean; preventDefault?: boolean } = {}) {
  const { registerShortcut, unregisterShortcut } = useKeyboardShortcuts();
  
  useEffect(() => {
    const unregister = registerShortcut({ key, action, description: '', ...options });
    return unregister;
  }, [key, action, options.global, options.preventDefault]);
}