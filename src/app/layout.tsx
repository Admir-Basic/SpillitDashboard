import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter } from 'next/font/google';

import { themeCss } from '@/theme/css';
import { Providers } from './providers';
import './globals.css';

const display = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin', 'latin-ext'],
});

const body = Inter({
  variable: '--font-inter',
  subsets: ['latin', 'latin-ext'],
});

export const metadata: Metadata = {
  title: { default: 'Spillit Admin', template: '%s · Spillit Admin' },
  description: 'Internal admin dashboard for Spillit.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${body.variable} h-full`}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
