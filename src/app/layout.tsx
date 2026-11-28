import type { Metadata } from 'next';
import { appConfig } from '@/core/config/app';
import './globals.css';

export const metadata: Metadata = {
  title: appConfig.name,
  description: 'Georgian vacancy aggregation foundation',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={appConfig.defaultLocale}>
      <body>{children}</body>
    </html>
  );
}
