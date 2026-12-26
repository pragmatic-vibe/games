import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Lora } from 'next/font/google';

import { Toaster } from '@/components/ui/sonner';

import './globals.css';

const bodyFont = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-body',
  display: 'swap',
});

const displayFont = Lora({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Bàn Cờ — Caro & Cờ Vua trực tuyến cho hai người',
  description:
    'Chơi Caro (Gomoku) và Cờ Vua 2 người trực tuyến: tạo phòng bằng một link, đồng bộ nước đi tức thì trên Supabase Realtime, hoặc chơi chung một máy. Gọn nhẹ, không cần đăng ký.',
  keywords: ['caro', 'gomoku', 'cờ vua', 'chess', 'chơi cờ online', '2 người', 'game bàn cờ'],
  openGraph: {
    title: 'Bàn Cờ — Caro & Cờ Vua trực tuyến',
    description: 'Hai người, một bàn cờ, một link mời. Caro và Cờ Vua đồng bộ realtime, chơi được trên điện thoại.',
    type: 'website',
    locale: 'vi_VN',
  },
};

export const viewport: Viewport = {
  themeColor: '#f6f3ec',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
