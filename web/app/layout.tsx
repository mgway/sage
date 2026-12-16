import type {Metadata, Viewport} from 'next';
import Script from 'next/script';
import {THEME_BOOTSTRAP_SCRIPT, THEME_COLOR_LIGHT} from '@/lib/themeStorage';
import './globals.css';
import {Providers} from './providers';

export const metadata: Metadata = {
  title: 'Sage',
  description: 'Recipes and grocery lists',
  applicationName: 'Sage',
  manifest: '/manifest.webmanifest',
  icons: {
    apple: [{url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png'}],
  },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR_LIGHT,
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="theme-bootstrap" strategy="beforeInteractive">
          {THEME_BOOTSTRAP_SCRIPT}
        </Script>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
