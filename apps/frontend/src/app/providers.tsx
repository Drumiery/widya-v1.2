'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState, useEffect } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { ThemeProvider } from 'next-themes';

export default function ProvidersWrapper({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Initialize theme
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('widya-ui');
      if (savedTheme) {
        try {
          const parsed = JSON.parse(savedTheme);
          if (parsed.state?.theme === 'dark') {
            document.documentElement.classList.add('dark');
          } else if (parsed.state?.theme === 'light') {
            document.documentElement.classList.remove('dark');
          }
        } catch (error) {
          console.error('Failed to parse theme:', error);
        }
      }
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {mounted && (
          <>
            {children}
            <Toaster position="bottom-right" toastOptions={{ duration: 5000 }} />
            <ReactQueryDevtools initialIsOpen={false} />
          </>
        )}
      </ThemeProvider>
    </QueryClientProvider>
  );
}