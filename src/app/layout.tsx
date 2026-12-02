import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'USAYield Admin CMS & Real-Time API Hub',
  description: 'Enterprise SaaS CMS and Real-Time API Management Panel for USAYield.com.',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-[#0F172A] antialiased">
        {children}
      </body>
    </html>
  );
}
