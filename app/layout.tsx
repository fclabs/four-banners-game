import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { THEME_SCRIPT } from './_client/theme';
import './globals.css';

// Self-hosted latin subsets: no request leaves this origin.
const display = localFont({
  src: './fonts/playfair-display-700-latin.woff2',
  weight: '700',
  display: 'swap',
  variable: '--font-display',
});

const body = localFont({
  src: './fonts/inter-variable-latin.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'Four Banners',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The inline script may set data-theme before React hydrates.
    <html lang="es" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
