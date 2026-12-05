import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sari-Smart',
  description: 'Neighborhood groceries, order online or offline',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
