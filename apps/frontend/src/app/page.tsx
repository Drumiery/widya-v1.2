'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore } from '@/stores/uiStore';
import { Loader2, Building2 } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const { isPOSMode } = useUIStore();

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        router.push('/pos');
      } else {
        router.push('/login');
      }
    }
  }, [isAuthenticated, isLoading, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white dark:from-linear-marketing dark:to-linear-panel flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-24 h-24 rounded-2xl bg-brand-600 mb-6">
          <Building2 className="h-12 w-12 text-white" />
        </div>
        <h1 className="text-4xl font-bold text-foreground mb-2">Widya v1.2</h1>
        <p className="text-muted-foreground text-lg">Sistem POS Multi-Tenant untuk Retail Indonesia</p>
        <div className="mt-8 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        </div>
        <p className="mt-4 text-muted-foreground">Memuat...</p>
      </div>
    </div>
  );
}

export default function Home() {
  return <HomePage />;
}