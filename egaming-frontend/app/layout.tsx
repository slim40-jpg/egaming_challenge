// frontend/app/layout.tsx

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin'] });
export const metadata = {
  title: 'Ninety Gaming House',
  description: 'Intelligent eSports Venue',
  manifest: '/manifest.json',
  themeColor: '#e94560',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Ninety',
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className={inter.className}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#1a1a2e',
              color: '#fff',
              border: '1px solid #2a2a4a',
            },
          }}
        />
      </body>
    </html>
  );
}