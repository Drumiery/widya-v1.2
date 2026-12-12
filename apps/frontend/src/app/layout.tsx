import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  weight: ['300', '400', '500', '510', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Widya v1.2 - POS & Retail Management',
  description: 'Sistem POS Multi-Tenant Modern untuk Retail Indonesia',
  keywords: ['POS', 'Retail', 'Multi-tenant', 'Indonesia', 'Pajak', 'Stok', 'Kasir'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#08090a" />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('widya-ui');
                  if (theme) {
                    var parsed = JSON.parse(theme);
                    if (parsed.state?.theme === 'dark') {
                      document.documentElement.classList.add('dark');
                    } else if (parsed.state?.theme === 'light') {
                      document.documentElement.classList.remove('dark');
                    }
                  } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
                    document.documentElement.classList.add('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}